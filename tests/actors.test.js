import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { makePose, gait } from '../src/actors/pose.js'
import { isolateGlove } from '../src/actors/focus.js'
import { travellerMaterial } from '../src/actors/finish.js'
import { load, gloveShell, variants } from '../art/actors/rig.mjs'

const close = (n, expected, tolerance = .00001) =>
  assert.ok(Math.abs(n - expected) < tolerance, 'expected ' + n + ' ≈ ' + expected)

// The old field model used a separate closed object for each finger. Counting
// vertices or checking for empty boundary loops would let this regression pass.
function checkGlove(mesh, side) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes
  const faces = mesh.geometry.index.array
  const { graph, vertices } = gloveShell(mesh, side)
  const joints = new Set()
  for (const i of vertices) {
    for (let k = 0; k < 4; k++) {
      if (skinWeight.getComponent(i, k) > .2) joints.add(mesh.skeleton.bones[skinIndex.getComponent(i, k)].name)
    }
  }
  for (const name of ['Hand', 'Index3', 'Middle3', 'Ring3', 'Little3', 'Thumb2']) {
    assert.ok(joints.has(name + '_' + side), 'disconnected digit or palm: ' + name)
  }
  const arcs = new Set()
  let count = 0
  for (let i = 0; i < faces.length; i += 3) {
    if (!vertices.has(faces[i])) continue
    count++
    for (let j = 0; j < 3; j++) {
      const key = faces[i + j] * position.count + faces[i + (j + 1) % 3]
      assert.ok(!arcs.has(key), 'non-manifold or reversed face')
      arcs.add(key)
    }
  }
  const edges = [], a = new Vector3(), b = new Vector3()
  for (const i of vertices) {
    a.fromBufferAttribute(position, i)
    for (const j of graph[i]) {
      assert.ok(arcs.has(i * position.count + j), 'open seam in glove')
      if (i < j) edges.push([i, j, a.distanceTo(b.fromBufferAttribute(position, j))])
    }
  }
  assert.equal(vertices.size - edges.length + count, 2, 'each glove must have a single closed shell')
  checkThumbGap(mesh, side, graph, vertices)
  return { vertices, edges }
}

// In the relaxed pose the thumb should read separately without forming a hook.
// Slice the actual shell through the interphalangeal joint, then project onto
// the preview's three-quarter dorsal axis. Normalise by the local thumb width
// so the two hand sizes and both levels of detail share one silhouette test.
function checkThumbGap(mesh, side, graph, vertices) {
  const { position, skinIndex } = mesh.geometry.attributes
  const bones = mesh.skeleton.bones
  const hinge = bones.find(bone => bone.name === 'Thumb2_' + side)
  const height = mesh.worldToLocal(hinge.getWorldPosition(new Vector3())).y
  const tilt = (side === 'R' ? 1 : -1) * (Math.PI / 2 - 1.19)
  const radial = i => position.getZ(i) * Math.cos(tilt) + position.getX(i) * Math.sin(tilt)
  let inner = Infinity, outer = -Infinity, palm = -Infinity
  for (const i of vertices) {
    const from = position.getY(i)
    if (from > height) continue
    const thumb = bones[skinIndex.getX(i)].name.startsWith('Thumb')
    for (const j of graph[i]) {
      const to = position.getY(j)
      if (to <= height) continue
      const point = radial(i) + (radial(j) - radial(i)) * (height - from) / (to - from)
      if (thumb) {
        inner = Math.min(inner, point)
        outer = Math.max(outer, point)
      } else palm = Math.max(palm, point)
    }
  }
  const gap = (inner - palm) / (outer - inner)
  assert.ok(gap > .2 && gap < .57, 'thumb gap outside the relaxed silhouette: ' + gap)
}

test('gait maintains planted soles, continuous stride and bounded joint velocity', () => {
  for (const run of [0, .25, .5, .75, 1]) {
    const stride = 1.48 + run * .68, contact = .52 - .17 * run
    const first = gait(0, run, 1)
    let previous = first, anchor = null
    for (let i = 1; i <= 240; i++) {
      const phase = i / 240
      const pose = gait(phase % 1, run, 1)
      const { thigh, shin, ankle, pitch, z, y } = pose.left
      close(thigh + shin + ankle, pitch)
      close(.414 * (Math.cos(thigh) + Math.cos(thigh + shin)), pose.hipY - y)
      close(-.414 * (Math.sin(thigh) + Math.sin(thigh + shin)), z)
      assert.ok(Math.abs(shin - previous.left.shin) < .055, 'knee snapped')
      assert.ok(Math.abs(pose.hipY - previous.hipY) < .006, 'pelvis popped')
      if (phase < contact && Math.abs(pitch) < 1e-6) {
        anchor ??= phase * stride + z
        close(phase * stride + z, anchor)
      }
      previous = pose
    }
    assert.notEqual(anchor, null)
    assert.deepEqual(previous, first)
  }
})

for (const role of variants) {
  test(role + ' exports finite rigged geometry and connected, articulate gloves', async () => {
    const { meshes, leather, scene } = await load(role)
    const light = role.endsWith('-field')
    assert.equal(meshes.length, light ? 1 : 6)
    let tris = 0, height = 0
    const v = new Vector3(), a = new Vector3(), b = new Vector3()
    for (const mesh of meshes) {
      assert.equal(mesh.skeleton.bones.length, 54)
      for (const [index, bone] of mesh.skeleton.bones.entries()) {
        assert.equal(bone, meshes[0].skeleton.bones[index], 'instances must share a single joint palette')
        assert.ok(mesh.skeleton.boneInverses[index].equals(meshes[0].skeleton.boneInverses[index]))
      }
      const { position, normal, color, skinWeight, skinIndex } = mesh.geometry.attributes
      const index = mesh.geometry.index.array
      tris += index.length / 3
      for (let i = 0; i < index.length; i += 3) {
        v.fromBufferAttribute(position, index[i])
        a.fromBufferAttribute(position, index[i + 1]).sub(v)
        b.fromBufferAttribute(position, index[i + 2]).sub(v)
        assert.ok(a.cross(b).length() > 1e-13, 'degenerate exported triangle')
      }
      assert.equal(color.count, position.count)
      assert.equal(normal.count, position.count)
      for (let i = 0; i < position.count; i++) {
        assert.ok(v.fromBufferAttribute(position, i).length() < 2)
        height = Math.max(height, v.y)
        close(v.fromBufferAttribute(normal, i).length(), 1, .002)
        let sum = 0
        for (let k = 0; k < 4; k++) {
          sum += skinWeight.getComponent(i, k)
          assert.ok(mesh.skeleton.bones[skinIndex.getComponent(i, k)])
        }
        close(sum, 1, .001)
      }
    }
    assert.ok(height > 1.69 && height < 1.78)
    assert.ok(tris < (light ? 13500 : 60000))
    const hands = ['L', 'R'].map(side => checkGlove(leather, side))
    const position = leather.geometry.attributes.position
    const points = Array.from({ length: position.count }, () => new Vector3())
    const animation = makePose(scene)
    for (const state of [{ speed: 0 }, { speed: 1, phase: .19 }, { speed: .5, phase: .48 },
      { examining: true }, { observing: true }, { speed: 1, phase: .65, observing: true }]) {
      for (let step = 0; step < 32; step++) {
        animation.advance(1 / 30, state)
        if (![1, 6, 31].includes(step)) continue
        scene.updateMatrixWorld(true)
        for (const { vertices, edges } of hands) {
          for (const i of vertices) leather.getVertexPosition(i, points[i])
          for (const [u, w, length] of edges) {
            const ratio = points[u].distanceTo(points[w]) / length
            assert.ok(ratio > .64 && ratio < 1.44, 'glove edge stretch or collapse: ' + ratio)
          }
        }
      }
    }
  })
}

for (const role of ['iris', 'iris-field']) {
  test(role + ' skinned footwear stays above the ground and touches it during stance', async () => {
    await checkBoots(role)
  })
}

async function checkBoots(role) {
  const { scene, leather } = await load(role)
  const animation = makePose(scene)
  const { position } = leather.geometry.attributes
  const soles = [[], []], v = new Vector3()
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < .045) soles[position.getX(i) < 0 ? 1 : 0].push(i)
  }
  assert.ok(soles.every(side => side.length > 48))
  for (const speed of [.5, 1]) {
    for (let i = 0; i < 100; i++) animation.advance(1 / 60, { speed, phase: 0 })
    for (let step = 0; step < 144; step++) {
      const phase = step / 144
      animation.advance(1 / 144, { speed, phase })
      scene.updateMatrixWorld(true)
      for (const [side, vertices] of soles.entries()) {
        let lowest = Infinity
        for (const i of vertices) lowest = Math.min(lowest, leather.getVertexPosition(i, v).y)
        const contact = (phase + .5 * side) % 1 < (speed === 1 ? .35 : .52)
        if (contact) close(lowest, 0, .0001)
        assert.ok(lowest >= -.0001, 'foot sank under the floor')
      }
    }
  }
}

test('two appearances sharing one GLB keep independent bones and a stopped actor settles', async () => {
  const { scene } = await load('iris')
  const a = clone(scene), b = clone(scene)
  const driver = makePose(a)
  const elbow = b.getObjectByName('Fore_R').quaternion.clone()
  for (let i = 0; i < 40; i++) driver.advance(1 / 30, { observing: true, speed: 1 })
  assert.ok(elbow.angleTo(a.getObjectByName('Fore_R').quaternion) > .7)
  assert.equal(elbow.equals(b.getObjectByName('Fore_R').quaternion), true)
  for (let i = 0; i < 80; i++) driver.advance(1 / 30)
  close(a.getObjectByName('Hip').position.y, .927)
  assert.ok(elbow.angleTo(a.getObjectByName('Fore_R').quaternion) < .09)
})

test('the glove check rejects a separated thumb even when all five digits are present', async () => {
  const { leather } = await load('iris')
  const geometry = leather.geometry
  const { skinIndex } = geometry.attributes
  const thumb = vertex => leather.skeleton.bones[skinIndex.getX(vertex)].name.startsWith('Thumb')
  const faces = geometry.index.array
  const cut = []
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]]
    if (thumb(a) === thumb(b) && thumb(a) === thumb(c)) cut.push(a, b, c)
  }
  geometry.setIndex(cut)
  assert.throws(() => checkGlove(leather, 'L'), /disconnected digit or palm: Thumb2/)
})

test('a connected thumb flared away from the palm fails the silhouette check', async () => {
  const { leather } = await load('iris')
  const { position, skinIndex } = leather.geometry.attributes
  const { vertices } = gloveShell(leather, 'R')
  for (const i of vertices) {
    if (leather.skeleton.bones[skinIndex.getX(i)].name.startsWith('Thumb')) {
      position.setZ(i, position.getZ(i) + .012)
    }
  }
  assert.throws(() => checkGlove(leather, 'R'), /thumb gap/)
})

test('the glove preview restores the field mesh without touching cached geometry or materials', async () => {
  const { scene, meshes } = await load('iris')
  const local = clone(scene)
  const copies = []
  local.traverse(node => { if (node.isSkinnedMesh) copies.push(node) })
  const sources = meshes.map(mesh => mesh.geometry)
  const dispose = isolateGlove(local)
  assert.deepEqual(copies.filter(mesh => mesh.visible).map(mesh => mesh.material.name).sort(),
    ['Cloth', 'Leather', 'Metal'])
  for (const [i, mesh] of copies.entries()) {
    const original = meshes[i]
    const localMaterial = travellerMaterial(original.material)
    assert.notEqual(localMaterial, original.material)
    assert.equal(localMaterial.name, original.material.name)
    localMaterial.dispose()
    if (mesh.visible) {
      assert.notEqual(mesh.geometry, sources[i])
      assert.ok(mesh.geometry.index.count < original.geometry.index.count)
      if (mesh.material.name === 'Leather') checkGlove(mesh, 'R')
    }
  }
  dispose()
  for (const [i, mesh] of copies.entries()) {
    assert.equal(mesh.geometry, sources[i])
    assert.equal(mesh.visible, true)
    assert.equal(meshes[i].geometry, sources[i])
  }
})

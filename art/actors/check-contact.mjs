// Optional Blender diagnostic. These vertices come from the actual field
// animation controller and GLB, including all transitions and skin weights.
import { spawnSync } from 'node:child_process'
import { mkdtemp, open, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Vector3 } from 'three'
import { makePose } from '../../src/actors/pose.js'
import { load, gloveShell, variants } from './rig.mjs'

function* poses() {
  yield ['idle', {}]
  yield ['inspect', { examining: true }]
  yield ['observe', { observing: true }]
  for (const speed of [.5, 1]) {
    for (let i = 0; i < 20; i++) yield ['stride-' + speed + '-' + i, { speed, phase: i / 20 }]
  }
  for (let i = 0; i < 10; i++) yield ['scan-' + i, { speed: 1, observing: true, phase: i / 10 }]
  for (const [mode, state] of Object.entries({ stop: {}, search: { examining: true },
    walk: { speed: .5 }, glance: { observing: true }, run: { speed: 1 } })) {
    for (const steps of [1, 2, 4, 8, 16]) yield [mode + '-' + steps, state, steps]
  }
}

// Optional --dense pass. Keep the same live rig between actions so the
// controller can blend the fingers, arms and coat across each change of gait.
function* transitions() {
  const actions = {
    idle: {}, walk: { speed: .5 }, run: { speed: 1 },
    scanRun: { speed: 1, observing: true }, scanWalk: { speed: .5, observing: true },
    observe: { observing: true }, inspect: { examining: true },
  }
  const path = [
    'idle', 'walk', 'run', 'scanRun', 'scanWalk', 'observe', 'inspect', 'walk',
    'observe', 'idle', 'inspect', 'run', 'inspect', 'scanWalk', 'idle', 'scanRun',
    'run', 'observe', 'walk', 'idle',
  ]
  let phase = 0
  for (const [segment, name] of path.entries()) {
    const state = actions[name]
    const speed = state.speed || 0
    const stride = speed === 1 ? 2.16 : 1.48
    for (let sample = 0; sample < 15; sample++) {
      phase = (phase + 2 / 30 * speed * 3.4 / stride) % 1
      yield [segment + '-' + name + '-' + sample, { ...state, phase }, 2]
    }
  }
}

async function sample(role, directory, framesToSample) {
  const { scene, meshes, leather } = await load(role)
  const pose = makePose(scene)
  const { vertices: left } = gloveShell(leather, 'L')
  const { vertices: right } = gloveShell(leather, 'R')
  const frames = [], hands = { L: [], R: [] }, body = [], heights = []
  for (const mesh of meshes) {
    const { position, skinIndex } = mesh.geometry.attributes
    const index = mesh.geometry.index.array
    const offset = heights.length
    for (let i = 0; i < position.count; i++) heights.push(position.getY(i))
    for (let i = 0; i < index.length; i += 3) {
      const first = index[i]
      const tri = [offset + first, offset + index[i + 1], offset + index[i + 2]]
      if (mesh === leather && left.has(first)) hands.L.push(tri)
      else if (mesh === leather && right.has(first)) hands.R.push(tri)
      // Piping is deliberately stitched into the back of the glove.
      else if (!mesh.skeleton.bones[skinIndex.getX(first)].name.startsWith('Hand_')) body.push(tri)
    }
  }
  const binary = await open(join(directory, role + '.f32'), 'w')
  const vertices = new Float32Array(heights.length * 3)
  const v = new Vector3()
  try {
    for (const [label, state, steps = 34] of framesToSample()) {
      for (let step = 0; step < steps; step++) pose.advance(1 / 30, state)
      scene.updateMatrixWorld(true)
      let offset = 0
      for (const mesh of meshes) {
        const size = mesh.geometry.attributes.position.count
        for (let i = 0; i < size; i++) {
          mesh.getVertexPosition(i, v).toArray(vertices, offset)
          offset += 3
        }
      }
      frames.push(label)
      await binary.writeFile(vertices)
    }
  } finally {
    await binary.close()
  }
  await writeFile(join(directory, role + '.json'), JSON.stringify({ frames, hands, heights, body }))
}

const blender = process.env.BLENDER_BIN || (process.platform === 'darwin'
  ? '/Applications/Blender.app/Contents/MacOS/Blender' : 'blender')
const script = fileURLToPath(new URL('./contact.py', import.meta.url))
const directory = await mkdtemp(join(tmpdir(), 'mist-actors-'))
try {
  const args = process.argv.slice(2)
  const names = args.filter(arg => arg !== '--dense')
  const framesToSample = args.includes('--dense') ? transitions : poses
  for (const role of names.length ? names : variants) await sample(role, directory, framesToSample)
  const result = spawnSync(blender, ['-b', '--factory-startup', '-t', '2', '--python-exit-code', '1',
    '-P', script, '--', directory], { stdio: 'inherit' })
  if (result.error) throw result.error
  process.exitCode = result.status ?? 1
} finally {
  await rm(directory, { recursive: true, force: true })
}

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import {
  ROOMS,
  distance,
  walkable,
  navigate,
  nearestSpot,
  slide,
  hitDistance,
  cameraReach,
  nearestFree,
} from '../src/world/navigation.js'
import { createDirector, tick, goToSpot, bindControls } from '../src/world/director.js'
import { arrangeMarkers } from '../src/world/markers.js'
import { qualityFor, fullDetail } from '../src/world/quality.js'
import { sceneSpots } from '../src/game/spots.js'

for (const [id, room] of Object.entries(ROOMS)) {
  test(`${id} · camera and bodies respect room bounds and obstacles`, () => {
    assert.equal(walkable(room, room.spawn), true)
    assert.equal(walkable(room, [20, 0]), false)
    for (const block of room.blocks) {
      const p = [(block[0] + block[2]) / 2, (block[1] + block[3]) / 2]
      assert.ok(walkable(room, nearestFree(room, p)))
    }
    for (const [dx, dz] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      let p = room.spawn
      for (let i = 0; i < 120; i++) {
        p = slide(room, p, dx * 0.12, dz * 0.12)
        assert.ok(walkable(room, p))
        const len = cameraReach(room, p, [0, 1], 4)
        assert.ok(len > 0 && len <= 4)
      }
    }
  })
  test(`${id} · all manual and assistant routes reach the correct prop without clipping`, () => {
    const starts = [room.spawn, ...room.points.map((p) => p.stand), ...room.corners]
    for (const end of room.points) {
      assert.ok(walkable(room, end.stand), end.id)
      assert.equal(nearestSpot(room, end.stand), end.id)
      for (const start of starts) {
        let current = start
        const route = navigate(room, start, end.stand)
        assert.ok(route.length, `${start} to ${end.id}`)
        for (const point of route) {
          assert.ok(walkable(room, point))
          for (const block of room.blocks) assert.equal(hitDistance(current, point, block), Infinity)
          current = point
        }
        assert.deepEqual(current, end.stand)
      }
    }
  })
}

const frame = () => new PerspectiveCamera(52, 16 / 9, 0.055, 110)
const advance = (d, props, camera, n = 1) => {
  for (let i = 0; i < n; i++) tick(d, props, camera, 1 / 60)
}

for (const [id, room] of Object.entries(ROOMS)) {
  test(`${id} · one arrival per command through a populated room`, () => {
    const d = createDirector(room)
    const viewed = [],
      steps = [],
      camera = frame()
    const companions = [1, 2, 3].map((i) => ({ id: i, stamina: 6, targetId: room.points[i].id }))
    const props = { companions, onInspect: (v) => viewed.push(v), onStep: (v) => steps.push(v) }
    room.points.forEach((point, i) => {
      props.goTo = { id: point.id, seq: i }
      advance(d, props, camera, 460)
      assert.equal(viewed.length, i + 1)
      assert.equal(viewed[i], point.id)
      assert.ok(walkable(room, d.player.pos))
      assert.ok(Array.from(d.party.values()).every((a) => walkable(room, a.pos)))
    })
    assert.ok(steps.length > 20)
    assert.ok(steps.every((s) => s.phase >= 0 && s.phase < 1 && s.distance > 0 && s.distance < 0.061))
    assert.ok(steps.some((s) => s.sprinting))
    assert.equal(steps.at(-1).phase, d.player.motion.current.phase)
    const count = steps.length
    props.paused = true
    goToSpot(d, props, room.points[0].id)
    advance(d, props, camera, 16)
    assert.equal(steps.length, count)
    assert.equal(viewed.length, room.points.length)
  })
  test(`${id} · pause, typing, blur and manual control cancel movement`, () => {
    const d = createDirector(room),
      camera = frame()
    const doc = new EventTarget(),
      canvas = new EventTarget()
    const live = { current: { onStep: (v) => traces.push(v) } },
      traces = []
    const detach = bindControls(d, live, camera, canvas, doc)
    const event = (type, code) => Object.assign(new Event(type), { code })
    goToSpot(d, live.current, room.points[0].id)
    advance(d, live.current, camera, 2)
    doc.dispatchEvent(event('keydown', 'KeyW'))
    assert.equal(d.pending, false)
    advance(d, live.current, camera, 9)
    assert.equal(traces.at(-1).sprinting, false)
    doc.dispatchEvent(new Event('blur'))
    const pos = [...d.player.pos]
    advance(d, live.current, camera, 9)
    assert.deepEqual(d.player.pos, pos)
    doc.closest = () => true
    doc.dispatchEvent(event('keydown', 'KeyS'))
    advance(d, live.current, camera, 9)
    assert.deepEqual(d.player.pos, pos)
    doc.closest = () => false
    doc.dispatchEvent(event('keydown', 'KeyS'))
    live.current.paused = true
    advance(d, live.current, camera, 9)
    assert.deepEqual(d.player.pos, pos)
    live.current.paused = false
    detach()
    doc.dispatchEvent(event('keydown', 'KeyS'))
    advance(d, live.current, camera, 9)
    assert.deepEqual(d.player.pos, pos)
  })
}

test('Public locations and bilingual prompts map to the same ten pick volumes', () => {
  for (const scene of ['hall', 'tower'])
    for (const lang of ['zh', 'en']) {
      const spots = sceneSpots('letter', scene, lang)
      assert.deepEqual(
        spots.map((s) => s.id),
        ROOMS[scene].points.map((s) => s.id)
      )
    }
})

test('Portrait observation uses non-overlapping directional tabs in the safe zone', () => {
  const probes = [
    { id: 'case', x: -400, y: 231, z: 0.9 },
    { id: 'letter', x: -540, y: 216, z: 0.9 },
    { id: 'ticket', x: 900, y: 135, z: 0.9 },
    { id: 'clock', x: 185, y: 217, z: 0.9 },
    { id: 'poster', x: 960, y: 143, z: 0.9 },
    { id: 'behind', x: 95, y: 193, z: 1.3 },
  ]
  const placed = arrangeMarkers(probes, 375, 812, true, 'clock')
  assert.equal(placed.length, 5)
  for (const pin of placed) {
    assert.ok(pin.x >= 23 && pin.x <= 375 - 23)
    assert.ok(pin.y >= 812 * 0.29 && pin.y <= 812 * 0.735)
    for (const other of placed) {
      if (other !== pin) assert.ok(Math.abs(pin.x - other.x) >= 46 || Math.abs(pin.y - other.y) >= 46)
    }
  }
  assert.equal(placed.find((p) => p.id === 'ticket').edge, 'right')
  assert.equal(placed.find((p) => p.id === 'case').edge, 'left')
  assert.equal(
    placed.find((p) => p.id === 'behind'),
    undefined
  )
  assert.equal(arrangeMarkers(probes, 375, 812, false, 'clock').length, 0)
})

for (const [id, room] of Object.entries(ROOMS)) {
  test(id + ' · shared inspections reserve distinct stances at 15, 30 and 60 fps', () => {
    const camera = frame()
    for (const hz of [15, 30, 60])
      for (const from of room.points)
        for (const to of room.points) {
          if (from === to) continue
          const d = createDirector(room)
          const companions = [1, 2, 3].map((id) => ({ id, stamina: 6 }))
          const props = { companions }
          for (const [seq, spot] of [from, to].entries()) {
            props.goTo = { id: spot.id, seq }
            companions.forEach((c) => (c.targetId = spot.id))
            for (let n = 0; n < hz * 9; n++) tick(d, props, camera, 1 / hz)
            assert.equal(d.near, spot.id)
            const occupied = [d.player.pos]
            for (const a of d.party.values()) {
              assert.ok(walkable(room, a.pos))
              assert.equal(a.motion.current.examining, true, from.id + ' to ' + to.id + ' at ' + hz)
              assert.equal(a.motion.current.speed, 0)
              assert.ok(occupied.every((p) => distance(a.pos, p) > 0.8))
              occupied.push(a.pos)
            }
          }
        }
  })

  test(id + ' · exhausted assistants never investigate or spend steps following the player', () => {
    const d = createDirector(room),
      camera = frame()
    const member = { id: 'tired', stamina: 0, targetId: room.points[0].id }
    const props = { companions: [member], observing: true }
    advance(d, props, camera)
    const assistant = d.party.get('tired'),
      first = [...assistant.pos]
    props.goTo = { id: room.points[1].id, seq: 1 }
    advance(d, props, camera, 360)
    assert.deepEqual(assistant.pos, first)
    assert.equal(assistant.motion.current.phase, 0)
    assert.equal(assistant.motion.current.examining, false)
    assert.equal(assistant.motion.current.observing, false)
    member.stamina = 4
    advance(d, props, camera, 360)
    assert.equal(assistant.motion.current.examining, true)
  })
}

test('The slip at the lower counter and the overhead clock lead to the same inspection', () => {
  for (const position of [
    [0, 4.2, -7.9],
    [0.31, 1.27, -7.66],
  ]) {
    const d = createDirector(ROOMS.hall),
      camera = frame(),
      doc = new EventTarget(),
      canvas = new EventTarget()
    const visits = [],
      props = { onInspect: (id) => visits.push(id) }
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1280, height: 720 })
    const detach = bindControls(d, { current: props }, camera, canvas, doc)
    advance(d, props, camera)
    const pixel = new Vector3(...position).project(camera)
    for (const type of ['pointerdown', 'pointerup'])
      canvas.dispatchEvent(
        Object.assign(new Event(type), {
          pointerId: 1,
          button: 0,
          clientX: (pixel.x + 1) * 640,
          clientY: (1 - pixel.y) * 360,
        })
      )
    advance(d, props, camera, 300)
    assert.deepEqual(visits, ['clock'])
    detach()
  }
})

test('Reduced motion keeps a stable bearing during travel and a fixed field of view during observation', () => {
  const d = createDirector(ROOMS.hall),
    camera = frame()
  const props = { reduced: true, observing: true, goTo: { id: 'ticket', seq: 1 } }
  advance(d, props, camera, 80)
  assert.equal(d.pending, true)
  assert.equal(d.orbit.yaw, 0)
  assert.equal(camera.fov, 52)
  advance(d, props, camera, 200)
  assert.equal(d.near, 'ticket')
  assert.equal(d.orbit.yaw, d.orbit.aim)
})

test('Software contexts use the lite assets while a hidden renderer string keeps the hardware default', () => {
  const gl = (renderer) => ({
    getContext: () => ({ getExtension: () => renderer && { UNMASKED_RENDERER_WEBGL: 1 }, getParameter: () => renderer }),
    capabilities: { maxTextureSize: 8192 },
  })
  assert.equal(qualityFor(gl('SwiftShader Device'), false).shadow, 0)
  assert.equal(qualityFor(gl('llvmpipe'), true).reflection, false)
  assert.equal(qualityFor(gl('Metal'), true).shadow, 1024)
  assert.equal(qualityFor(gl(null), false), fullDetail)
})

for (const [id, room] of Object.entries(ROOMS)) {
  for (const portrait of [false, true]) {
    test(id + ' · eye-level framing and camera changes in ' + (portrait ? 'portrait' : 'landscape'), () => {
      const d = createDirector(room, true, portrait)
      const camera = new PerspectiveCamera(52, portrait ? 390 / 844 : 1440 / 900, 0.055, 110)
      const visits = []
      const props = {
        firstPerson: true,
        caseId: id === 'hall' ? 'silver' : 'letter',
        onInspect: (spot) => visits.push(spot),
      }
      const details = {
        clock: [
          [0, 5.6, -7.9],
          [0.347, 1.38, -7.6],
        ],
        case: [
          [2.246, 0.66, 1.877],
          [3.5, 0.012, 2.78],
          [3.466, 0.01, 3],
        ],
        gear: [[0.32, 0.99, -4.54]],
        coat: [[4.58, 0.93, -2.5]],
        window: [
          [-19.5, 2.5, -4.4],
          [-19.5, 4.31, -6.2],
          [-19.5, 4.31, -1.9],
        ],
      }
      assert.ok(walkable(room, room.entrance))
      for (const [seq, spot] of room.points.entries()) {
        const expected = portrait ? spot.portraitViewer : spot.viewer
        assert.ok(walkable(room, expected))
        props.goTo = { id: spot.id, seq }
        advance(d, props, camera, 370)
        assert.deepEqual(d.player.pos, expected)
        assert.equal(d.near, spot.id)
        assert.equal(d.party.size, 0)
        assert.equal(camera.position.x, expected[0])
        assert.equal(camera.position.z, expected[1])
        const landmarks = details[spot.id] || [spot.at]
        for (const point of landmarks) {
          const v = new Vector3(...point).project(camera)
          assert.ok(Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.94 && v.z > 0 && v.z < 1, spot.id)
        }
        props.firstPerson = false
        advance(d, props, camera, 4)
        assert.deepEqual(d.player.pos, expected)
        assert.equal(d.near, spot.id)
        props.firstPerson = true
        advance(d, props, camera, 4)
      }
      assert.deepEqual(
        visits,
        room.points.map((spot) => spot.id)
      )
    })
  }
}

test('A portrait eye-level arrival keeps the silver trail and the clasp in the same field', () => {
  const d = createDirector(ROOMS.hall, true, true)
  const camera = new PerspectiveCamera(52, 390 / 844, 0.055, 110)
  const props = { firstPerson: true, caseId: 'silver', goTo: { id: 'case', seq: 0 } }
  advance(d, props, camera, 200)
  for (const point of [
    [2.72, 0.31, 1.94],
    [3.5, 0.012, 2.78],
  ]) {
    const v = new Vector3(...point).project(camera)
    assert.ok(Math.abs(v.x) < 0.89 && Math.abs(v.y) < 0.45)
  }
  const before = d.orbit.pitch
  const doc = new EventTarget(),
    canvas = new EventTarget()
  const detach = bindControls(d, { current: props }, camera, canvas, doc)
  doc.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyW' }))
  advance(d, props, camera, 50)
  assert.ok(before > 0.6 && d.orbit.pitch < 0.08)
  detach()
})

test('Switching from follow to first person frames the entire departure time without retriggering arrival', () => {
  const poster = ROOMS.hall.byId.get('poster')
  for (const aspect of [1440 / 900, 390 / 844, 320 / 768]) {
    for (const reduced of [false, true]) {
      const d = createDirector(ROOMS.hall)
      const camera = new PerspectiveCamera(52, aspect, 0.055, 110)
      const visits = [],
        steps = []
      const props = {
        firstPerson: false,
        caseId: 'silver',
        reduced,
        observing: true,
        goTo: { id: 'poster', seq: 1 },
        onInspect: (id) => visits.push(id),
        onStep: (step) => steps.push(step),
      }
      advance(d, props, camera, 340)
      assert.deepEqual(d.player.pos, poster.stand)
      const count = steps.length
      props.firstPerson = true
      advance(d, props, camera, 150)
      assert.deepEqual(d.player.pos, poster.stand)
      assert.equal(d.near, 'poster')
      assert.deepEqual(visits, ['poster'])
      assert.equal(steps.length, count)
      assert.deepEqual([camera.position.x, camera.position.z], aspect < 0.87 ? poster.portraitViewer : poster.viewer)
      for (const x of [-0.74, 0.74]) {
        const edge = new Vector3(x, 1.77, 0.089)
          .applyAxisAngle(new Vector3(0, 1, 0), -0.29)
          .add(new Vector3(4.5, 0, -4.45))
          .project(camera)
        assert.ok(Math.abs(edge.x) < 0.91 && Math.abs(edge.y) < 0.8 && edge.z > 0 && edge.z < 1)
      }
      const doc = new EventTarget()
      const canvas = new EventTarget()
      const detach = bindControls(d, { current: props }, camera, canvas, doc)
      const origin = [camera.position.x, camera.position.z]
      for (const [type, x] of [
        ['pointerdown', 210],
        ['pointermove', 230],
        ['pointerup', 230],
      ]) {
        canvas.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, button: 0, clientX: x, clientY: 120 }))
      }
      advance(d, props, camera, 5)
      assert.deepEqual([camera.position.x, camera.position.z], origin)
      assert.deepEqual(d.player.pos, poster.stand)
      doc.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyS' }))
      advance(d, props, camera)
      assert.ok(distance(origin, d.player.pos) < 0.05)
      assert.ok(Math.abs(distance(origin, d.player.pos) - steps.at(-1).distance) < 0.0001)
      advance(d, props, camera, 40)
      detach()
      assert.deepEqual([camera.position.x, camera.position.z], d.player.pos)
    }
  }
})

test('A projected clue behind the party panel remains clickable after dragging the camera', () => {
  const panel = { left: 1193, right: 1405, top: 91, bottom: 188 }
  const marks = arrangeMarkers([{ id: 'poster', x: 1301, y: 117, z: 0.92, label: 76 }], 1440, 900, true, null, [panel])
  assert.equal(marks.length, 1)
  assert.ok(marks[0].y >= panel.bottom + 24)
  assert.equal(marks[0].compact, true)
  const [above] = arrangeMarkers([{ id: 'ticket', x: 200, y: 200, z: 0.9 }], 1280, 720, true, null, [
    { left: 140, right: 280, top: 230, bottom: 300 },
  ])
  assert.equal(above.compact, true)
  assert.equal(above.y, 200)
})

test('Small landscape clue buttons have a full touch target outside the HUD', () => {
  const hud = [
    { left: 380, right: 556, top: 52, bottom: 101 },
    { left: 12, right: 246, top: 7, bottom: 48 },
    { left: 472, right: 556, top: 7, bottom: 48 },
  ]
  const marks = arrangeMarkers(
    [
      { id: 'clock', x: 302, y: 50, z: 0.9 },
      { id: 'ticket', x: 95, y: 61, z: 0.9 },
      { id: 'case', x: 310, y: 144, z: 0.86 },
      { id: 'poster', x: 429, y: 50, z: 0.94 },
    ],
    568,
    320,
    true,
    'case',
    hud
  )
  assert.equal(marks.length, 4)
  for (const { x, y } of marks) {
    for (const box of hud) {
      assert.ok(x + 23 <= box.left || x - 23 >= box.right || y + 23 <= box.top || y - 23 >= box.bottom)
    }
  }
})

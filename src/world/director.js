import { Box3, Plane, Raycaster, Vector2, Vector3 } from 'three'
import { cameraReach, clamp, distance, navigate, nearestFree, nearestSpot, slide, walkable } from './navigation.js'

const SPEED = 3.4
const WALK = 1.7
const motion = () => ({ current: { speed: 0, phase: 0, examining: false, observing: false, paused: false } })
const bearing = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1])
const towards = (from, to, amount) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount
const approach = (from, to, strength, dt) => from + (to - from) * (1 - Math.exp(-strength * dt))
const targetOf = (spot) => [spot.at[0], spot.at[2]]

function actor(pos) {
  return { pos, yaw: Math.PI, path: [], motion: motion(), target: null, nextPlan: 0 }
}

export function createDirector(room, firstPerson = false, portrait = false) {
  const hits = room.points.map((p) => ({
    spot: p,
    boxes: [p, ...p.extra].map(({ at, size }) => new Box3().setFromCenterAndSize(new Vector3(...at), new Vector3(...size))),
    anchor: new Vector3(p.at[0], p.labelY, p.at[2]),
  }))
  return {
    room,
    hits,
    firstPerson,
    portrait,
    player: actor(firstPerson ? room.entrance : room.spawn),
    party: new Map(),
    keys: new Set(),
    orbit: {
      yaw: 0,
      pitch: firstPerson ? 0.055 : 0.114,
      zoom: 4,
      radius: 4,
      aim: null,
      subject: null,
      focus: 0,
      level: false,
      inspectionPoint: null,
    },
    near: undefined,
    clock: 0,
    lastSeq: undefined,
    pending: false,
    ready: false,
    raycaster: new Raycaster(),
    floor: new Plane(new Vector3(0, 1, 0), 0),
    point: new Vector3(),
    screen: new Vector2(),
    pin: null,
    finger: null,
  }
}

export function companion(d, id, i) {
  if (!d.party.has(id)) {
    const [x, z] = d.firstPerson ? d.room.entrance : d.room.spawn
    const formation = !d.firstPerson
      ? [
          [-1.21, -1.12, 0.49],
          [1.11, -0.41, -0.45],
          [-2.56, -0.15, 0.36],
        ]
      : d.portrait
        ? [
            [-0.76, -3.73, -2.61],
            [0.74, -3.53, 2.55],
            [0, -4.83, 1.53],
          ]
        : [
            [-1.12, -3.71, -2.61],
            [1.08, -3.45, 2.55],
            [-2.07, -3.06, 1.53],
          ]
    const [dx, dz, yaw] = formation[i] || [-1.52, 0.43, 0.31]
    const guest = actor(nearestFree(d.room, [x + dx, z + dz]))
    guest.yaw += yaw
    d.party.set(id, guest)
  }
  return d.party.get(id)
}
const side = (i) => (i % 2 === 0 ? -1 : 1)

export function stopMovement(d) {
  d.finger = null
  d.keys.clear()
  d.pending = false
  d.player.target = null
  d.player.path = []
  d.player.motion.current.speed = 0
  d.orbit.aim = null
  d.pin = null
}

// After a camera change, a new walk starts at the visible, walkable eye
// position. Never count the lens offset as a footstep or a second arrival.
function resumeFromEye(d) {
  if (d.orbit.inspectionPoint) d.player.pos = d.orbit.inspectionPoint
  d.orbit.inspectionPoint = null
}

function moveTo(d, props, id, point) {
  if (props.paused || props.examining) return
  const p = d.player,
    spot = d.room.byId.get(id)
  const end = (props.firstPerson ? (d.portrait ? spot?.portraitViewer : spot?.viewer) : spot?.stand) || point
  if (!end) return
  resumeFromEye(d)
  d.orbit.level = props.firstPerson && !spot && d.orbit.aim !== null
  stopMovement(d)
  p.path = navigate(d.room, p.pos, end)
  if (!p.path.length) return
  p.target = spot || null
  d.pending = true
  d.pin = p.path[p.path.length - 1]
  if (spot) {
    // Show the clue over the detective's shoulder on arrival. Prefer the
    // open side of a counter instead of pushing the lens into its back wall.
    const rear = bearing(targetOf(spot), spot.stand)
    const shift = spot.id === 'window' ? 0.14 : spot.id === 'clock' ? 0.48 : spot.id === 'poster' ? 0.67 : 0.92
    const clearAt = (angle) => cameraReach(d.room, spot.stand, [Math.sin(angle), Math.cos(angle)], 3.68)
    d.orbit.aim = rear + shift
    if (clearAt(rear + shift) < 2.73 && clearAt(rear - shift) > clearAt(rear + shift)) d.orbit.aim = rear - shift
    d.orbit.subject = spot
  }
  props.onMoveStart?.(spot?.id || null)
}

export function goToSpot(d, props, id) {
  moveTo(d, props, id)
}

function select(d, props, camera, canvas, event) {
  const bounds = canvas.getBoundingClientRect()
  d.screen.set(
    ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
    1 - ((event.clientY - bounds.top) / bounds.height) * 2
  )
  const rc = d.raycaster
  rc.setFromCamera(d.screen, camera)
  let target = null,
    nearest = Infinity
  for (const { spot, boxes } of d.hits) {
    for (const box of boxes) {
      const hit = rc.ray.intersectBox(box, d.point)
      if (hit && hit.distanceTo(rc.ray.origin) < nearest) {
        target = spot
        nearest = hit.distanceTo(rc.ray.origin)
      }
    }
  }
  if (target) return moveTo(d, props, target.id)
  const ground = rc.ray.intersectPlane(d.floor, d.point)
  if (ground && ground.distanceTo(rc.ray.origin) < 32) moveTo(d, props, null, [ground.x, ground.z])
}

const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'])
const skipTarget = (target) =>
  target?.closest?.(
    'input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox],[role=slider],[role=combobox]'
  )

export function bindControls(d, live, camera, canvas, doc = window) {
  const canMove = () => !live.current.paused && !live.current.examining
  function keydown(event) {
    if (!canMove() || event.altKey || event.ctrlKey || event.metaKey || skipTarget(event.target)) return
    if (movement.has(event.code)) {
      event.preventDefault()
      if (!event.repeat) {
        if (live.current.firstPerson && d.orbit.aim !== null) d.orbit.level = true
        if (d.pending) stopMovement(d)
        resumeFromEye(d)
        d.orbit.aim = null
        d.keys.add(event.code)
      }
    } else if (event.code === 'KeyE' && d.near && !event.repeat) {
      event.preventDefault()
      stopMovement(d)
      if (live.current.firstPerson) {
        d.orbit.subject = d.room.byId.get(d.near)
        d.orbit.aim = bearing(targetOf(d.orbit.subject), d.player.pos)
      }
      live.current.onInspect?.(d.near)
    } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') d.keys.add(event.code)
  }
  function keyup(event) {
    d.keys.delete(event.code)
  }
  function down(event) {
    if (event.button !== 0 || !canMove() || d.finger) return
    d.finger = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false }
    canvas.setPointerCapture?.(event.pointerId)
  }
  function move(event) {
    const finger = d.finger
    if (finger?.id !== event.pointerId || !canMove()) return
    const dx = event.clientX - finger.x,
      dy = event.clientY - finger.y
    if (!finger.dragged && Math.hypot(dx, dy) < 6) return
    d.orbit.aim = null
    d.orbit.level = false
    d.orbit.yaw -= dx * 0.0068
    d.orbit.pitch = live.current.firstPerson
      ? clamp(d.orbit.pitch + dy * 0.0048, -1.16, 1.24)
      : clamp(d.orbit.pitch - dy * 0.0048, -0.126, 0.78)
    finger.dragged = true
    finger.x = event.clientX
    finger.y = event.clientY
  }
  function up(event) {
    const finger = d.finger
    if (finger?.id !== event.pointerId) return
    d.finger = null
    if (canMove() && !finger.dragged && Math.hypot(event.clientX - finger.x, event.clientY - finger.y) < 6)
      select(d, live.current, camera, canvas, event)
  }
  function zoom(event) {
    if (!canMove() || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    d.orbit.zoom = clamp(d.orbit.zoom + event.deltaY * 0.003, 2.28, 5.75)
  }
  function cancel() {
    d.finger = null
  }
  const blur = () => stopMovement(d)
  const visibility = () => {
    if (doc.document?.hidden) blur()
  }
  const contextLost = (e) => {
    e.preventDefault()
    stopMovement(d)
    live.current.onError?.(new Error('WebGL context lost'))
  }
  const entries = [
    [doc, 'keydown', keydown],
    [doc, 'keyup', keyup],
    [doc, 'blur', blur],
    [canvas, 'pointerdown', down],
    [canvas, 'pointermove', move],
    [canvas, 'pointerup', up],
    [canvas, 'pointercancel', cancel],
    [canvas, 'lostpointercapture', cancel],
    [canvas, 'wheel', zoom, { passive: false }],
    [canvas, 'webglcontextlost', contextLost],
  ]
  if (doc.document) entries.push([doc.document, 'visibilitychange', visibility])
  for (const [el, type, fn, opts] of entries) el.addEventListener(type, fn, opts)
  return () => {
    for (const [el, type, fn] of entries) el.removeEventListener(type, fn)
  }
}

function advancePath(a, dt, speed) {
  let remaining = speed * dt
  while (a.path.length && remaining > 0) {
    const next = a.path[0],
      dist = distance(next, a.pos)
    if (dist > 1e-5) a.yaw = towards(a.yaw, bearing(a.pos, next), 1 - Math.exp(-16 * dt))
    if (dist <= remaining) {
      a.pos = a.path.shift()
      remaining -= dist
    } else {
      const t = remaining / dist
      a.pos = [a.pos[0] + (next[0] - a.pos[0]) * t, a.pos[1] + (next[1] - a.pos[1]) * t]
      remaining = 0
    }
  }
}

function advanceStride(motion, start, end, dt, active, onStep) {
  const travelled = active ? distance(start, end) : 0
  const speed = clamp(travelled / (dt * SPEED), 0, 1)
  const sprinting = speed > 0.6
  motion.speed = speed
  if (travelled > 0.00001) {
    motion.phase = (motion.phase + travelled / (sprinting ? 2.16 : 1.48)) % 1
    onStep?.({ phase: motion.phase, distance: travelled, sprinting })
  }
}

function advanceHero(d, props, dt) {
  const { keys, orbit, player: p } = d
  const active = !props.paused && !props.examining
  const start = p.pos
  if (active) {
    const held = (a, b) => Number(keys.has(a) || keys.has(b))
    const x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
    const z = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp')
    if (x || z) {
      const speed = held('ShiftLeft', 'ShiftRight') ? SPEED : WALK
      const angle = orbit.yaw + Math.atan2(x, z)
      p.pos = slide(d.room, p.pos, dt * speed * Math.sin(angle), dt * speed * Math.cos(angle))
      p.yaw = towards(p.yaw, angle, 1 - Math.exp(-18 * dt))
    } else if (d.pending) advancePath(p, dt, SPEED)
  }
  const motion = p.motion.current
  advanceStride(motion, start, p.pos, dt, active, props.onStep)
  motion.observing = Boolean(props.observing)
  motion.examining = Boolean(props.examining)
  motion.paused = Boolean(props.paused && !props.examining)
  const near = nearestSpot(d.room, p.pos)
  if (d.near !== near) {
    d.near = near
    props.onNear?.(near)
  }
  if (active && d.pending && !p.path.length) {
    const spot = p.target
    p.target = null
    d.pin = null
    d.pending = false
    if (spot && near === spot.id) {
      p.yaw = bearing(p.pos, targetOf(spot))
      props.onInspect?.(spot.id)
    }
  }
}

function advanceParty(d, props, dt) {
  const { player: p, room } = d
  const members = props.companions || []
  const occupied = [p.pos]
  const reserved = [p.pos]
  if (p.target) reserved.push(p.target.stand)
  for (const member of members) {
    const guest = d.party.get(member.id)
    if (guest && member.stamina <= 0) {
      reserved.push(guest.pos)
      occupied.push(guest.pos)
    }
  }
  members.forEach((member, i) => {
    const a = companion(d, member.id, i)
    const target = room.byId.get(member.targetId)
    const start = a.pos
    const active = !props.paused && member.stamina > 0
    if (active) {
      const route = (to) => navigate(room, a.pos, to, target ? reserved.filter((p) => p !== to) : [])
      let stance
      if (target) {
        const free = target.stances.filter((v) => reserved.every((p) => distance(v, p) >= 0.82))
        if (free.includes(a.stance)) stance = a.stance
        else if (free.includes(target.stand)) stance = target.stand
        else stance = free.sort((a1, a2) => distance(a.pos, a1) - distance(a.pos, a2))[0] || target.stand
      }
      if (stance) reserved.push(stance)
      if (a.target !== target || (stance && a.stance !== stance) || d.clock >= a.nextPlan) {
        a.target = target
        a.stance = stance
        a.nextPlan = d.clock + 0.42
        const wing = (i === 2 ? 2.9 : 1.48) * side(i)
        const yaw = d.orbit.yaw
        const lead = d.firstPerson ? 2.24 : 0.12
        const desired = stance || [
          p.pos[0] + Math.cos(yaw) * wing - lead * Math.sin(yaw),
          p.pos[1] - Math.sin(yaw) * wing - lead * Math.cos(yaw),
        ]
        const dist = distance(a.pos, p.pos)
        const follow =
          dist > (d.firstPerson ? 5.05 : 3.7) ||
          dist < 0.86 ||
          (p.motion.current.speed > 0 && distance(a.pos, desired) > 1.1)
        a.path = target || follow ? route(desired) : []
      }
      advancePath(a, dt, target ? SPEED : Math.min(3.95, 1.61 + 0.53 * distance(a.pos, p.pos)))
      for (const other of occupied) {
        const dist = distance(a.pos, other)
        if (dist < 0.84) {
          const angle = dist < 0.001 ? side(i) * 1.52 : bearing(other, a.pos)
          const step = Math.max(0.69 - dist, (0.84 - dist) * (1 - Math.exp(-17 * dt)))
          const free = slide(room, a.pos, Math.sin(angle) * step, Math.cos(angle) * step)
          // Preserve a valid line of travel after a personal-space correction.
          if (walkable(room, free) && distance(free, a.pos) > 0.001) {
            a.pos = free
            if (a.path.length) a.path = route(a.path[a.path.length - 1])
          }
        }
      }
      if (stance && distance(a.pos, stance) < 0.08)
        a.yaw = towards(a.yaw, bearing(a.pos, targetOf(target)), 1 - Math.exp(-6 * dt))
    }
    if (active) occupied.push(a.pos)
    advanceStride(a.motion.current, start, a.pos, dt, active)
    Object.assign(a.motion.current, {
      examining: Boolean(active && a.stance && distance(a.pos, a.stance) < 0.24),
      observing: Boolean(active && props.observing),
      paused: Boolean(props.paused),
    })
  })
}

function projectCamera(camera, fov, reduced, dt) {
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = reduced ? fov : approach(camera.fov, fov, 8, dt)
    camera.updateProjectionMatrix()
  }
  camera.updateMatrixWorld()
}

// Switching from the follow camera at a prop must not move the investigation
// point or fire another arrival. Reframe the lens at its eye-level viewing
// point, and keep the same pivot if the player pans the camera afterwards.
function inspectionEye(d, portrait) {
  const { orbit, player, pending } = d
  const { subject } = orbit
  if (!pending && (orbit.aim !== null || orbit.inspectionPoint) && subject && d.near === subject.id) {
    const stops = [subject.stand, subject.viewer, subject.portraitViewer]
    if (stops.some((p) => distance(p, player.pos) < 0.01)) {
      const eye = portrait ? subject.portraitViewer : subject.viewer
      orbit.inspectionPoint = eye
      return eye
    }
  }
  orbit.inspectionPoint = null
  return player.pos
}

function eyeCamera(d, camera, dt, { caseId, observing, reduced }) {
  const { orbit, pending } = d
  const portrait = camera.aspect < 0.87
  const [x, z] = inspectionEye(d, portrait),
    eye = 1.616
  const subject = orbit.subject
  const shiftSlip = orbit.aim !== null && subject?.id === 'clock' && caseId !== 'letter'
  if (orbit.aim !== null && subject && !(pending && reduced)) {
    let [tx, ty, tz] = subject.at
    // In portrait include the loose fragments as well as the body of the
    // valise, and the affected teeth as well as the centre of the wheel.
    if (portrait && subject.id === 'case' && caseId === 'silver') {
      tx += x > 2.48 ? 0.203 : 0.282
      tz += 0.184
      ty = 0.08
    }
    if (portrait && subject.id === 'gear') {
      tx += 0.457
      ty -= 0.187
    }
    const y = shiftSlip ? 2.585 : subject.id === 'window' ? 2.01 : ty
    const horizontal = Math.hypot(tx - x, tz - z)
    const pitch = clamp(Math.atan2(eye - y, horizontal), -1.11, 1.19)
    const yaw = Math.atan2(x - tx, z - tz)
    orbit.yaw = pending ? towards(orbit.yaw, yaw, 1 - Math.exp(-8.3 * dt)) : yaw
    orbit.pitch = pending ? approach(orbit.pitch, pitch, 9, dt) : pitch
  } else if (orbit.level) {
    orbit.pitch = reduced ? 0.055 : approach(orbit.pitch, 0.055, 8, dt)
    if (Math.abs(orbit.pitch - 0.055) < 0.002) orbit.level = false
  }
  camera.position.set(x, eye, z)
  camera.lookAt(x - Math.sin(orbit.yaw), eye - Math.tan(orbit.pitch), z - Math.cos(orbit.yaw))
  const base = portrait
    ? Math.max(86, Math.min(105, (2 * Math.atan(0.42 / camera.aspect) * 180) / Math.PI))
    : shiftSlip
      ? 72
      : 65
  const fov = base + (orbit.zoom - 4) * 9 + (observing && !reduced ? 6 : 0)
  projectCamera(camera, fov, reduced, dt)
}

function frameCamera(d, camera, dt, props) {
  const { observing, reduced, firstPerson } = props
  const { orbit, room, player } = d
  if (d.firstPerson !== Boolean(firstPerson)) {
    d.firstPerson = Boolean(firstPerson)
    orbit.pitch = firstPerson ? 0.055 : 0.114
    orbit.focus = 0
    orbit.inspectionPoint = null
    orbit.zoom = 4
  }
  if (firstPerson) return eyeCamera(d, camera, dt, props)
  const subject = orbit.subject
  const [x, z] = player.pos
  const focus = orbit.aim !== null && subject ? 1 - clamp((distance(player.pos, subject.stand) - 0.35) / 3.25, 0, 1) : 0
  // Reduced motion keeps the player's bearing throughout the walk, then
  // uses one camera cut at the prop instead of an orbit and a zoom.
  orbit.focus = reduced ? (d.pending ? 0 : focus) : approach(orbit.focus, focus, 7, dt)
  const blend = orbit.focus
  if (orbit.aim !== null && subject && !(reduced && d.pending)) {
    // Start orbiting late enough that the destination stays in view along
    // the travel route. The final zoom is gentle enough to interrupt by drag.
    const desired = d.pending && focus < 0.58 ? bearing(subject.stand, player.pos) : orbit.aim
    orbit.yaw = reduced ? desired : towards(orbit.yaw, desired, 1 - Math.exp(-6.88 * dt))
    const pitch = subject.id === 'clock' ? 0.088 : subject.id === 'window' ? 0.196 : subject.at[1] < 1.31 ? 0.355 : 0.19
    orbit.pitch = reduced ? pitch : approach(orbit.pitch, 0.184 + (pitch - 0.184) * blend, 6.52, dt)
  }
  const sin = Math.sin(orbit.yaw),
    cos = Math.cos(orbit.yaw)
  const pitch = orbit.pitch
  const span = orbit.zoom * Math.cos(pitch) * (reduced ? 1 : 1 - (subject?.id === 'clock' ? -0.06 : 0.158) * blend)
  const desired = cameraReach(room, player.pos, [sin, cos], span, pitch < 0 ? 0.94 : 1.31)
  orbit.radius = Math.min(desired, approach(orbit.radius, desired, 7, dt))
  const r = orbit.radius
  const center = 1.324 + Math.max(0, 2 - r) * 0.098
  camera.position.set(x + sin * r, Math.max(1.23, center + r * Math.tan(pitch)), z + cos * r)
  const look = Math.max(1.42, r)
  let aimX = camera.position.x - sin * look
  let aimY = camera.position.y - look * Math.tan(pitch)
  let aimZ = camera.position.z - cos * look
  if (subject && blend > 0.001) {
    const left = subject.at[0] - subject.stand[0],
      forward = subject.at[2] - subject.stand[1]
    aimX += left * 0.56 * blend
    aimZ += forward * 0.56 * blend
    aimY += (subject.at[1] - center) * blend * (subject.id === 'clock' ? 0.46 : 0.39)
  }
  camera.lookAt(aimX, aimY, aimZ)
  const fov = (camera.aspect < 0.87 ? 64 : 52) + (observing && !reduced ? 7 : 0)
  projectCamera(camera, fov, reduced, dt)
}

export function tick(d, props, camera, delta) {
  const dt = clamp(delta, 1 / 240, 1 / 15)
  d.portrait = camera.aspect < 0.87
  d.clock += dt
  if (props.paused || props.examining) {
    if (d.pending || d.keys.size || d.finger) stopMovement(d)
  } else if (props.goTo && d.lastSeq !== props.goTo.seq) {
    d.lastSeq = props.goTo.seq
    goToSpot(d, props, props.goTo.id)
  }
  advanceHero(d, props, dt)
  advanceParty(d, props, dt)
  frameCamera(d, camera, dt, props)
}

import { Euler, Quaternion } from 'three'

const TAU = Math.PI * 2
const HIP = .927, ANKLE = .099
const REACH = HIP - ANKLE
const sides = [['_L', 1, 0], ['_R', -1, .5]]
const fingers = ['Index', 'Middle', 'Ring', 'Little']
const unit = x => Math.min(1, Math.max(0, x))
const smooth = x => unit(x) ** 2 * (3 - 2 * unit(x))
const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt))

// Convex underside of the boot last in tailoring.py, in metres, heel to
// toe. Integrating each rolling arc keeps horizontal position continuous
// when a new vertex becomes the lowest contact point.
const sole = []
for (const [z, y] of [[-.062, 0], [.0907641, 0], [.1206740, .000101735], [.161, .00994250]]) {
  const previous = sole.at(-1)
  const start = previous ? Math.atan2(y - previous.y, z - previous.z) : -Infinity
  const travel = previous
    ? previous.travel + (previous.z - z) * (1 - Math.cos(start)) + (y - previous.y) * Math.sin(start)
    : 0
  sole.push({ z, y, start, travel })
}

// Positive pitch lowers the toe. During stance the contact patch moves back
// exactly one world step per step travelled. Swing matches velocity at both ends.
export function footTarget(phase, run, amount, out = {}) {
  const contact = .52 - .17 * run
  const stride = 1.48 + .68 * run
  const stance = phase <= contact
  const q = stance ? phase / contact : (phase - contact) / (1 - contact)
  const heel = -.145 + .095 * run
  const toe = .47 + .23 * run
  const pitch = amount * (stance
    ? heel * (1 - smooth(q / .29)) + toe * smooth((q - .58) / .42)
    : toe + (heel - toe) * smooth((q - .23) / .64) + .14 * Math.sin(q * TAU) * Math.sin(q * Math.PI))
  const offset = stride * (stance
    ? contact * .5 - phase
    : smooth(q) - (1 - contact) * q - contact * .5)
  let pivot = sole[0]
  for (let i = 1; i < sole.length && pitch >= sole[i].start; i++) pivot = sole[i]
  const sin = Math.sin(pitch), cos = Math.cos(pitch)
  out.pitch = pitch
  out.z = amount * offset + (ANKLE - pivot.y) * sin + pivot.z * (1 - cos) + pivot.travel
  const lift = stance ? 0 : Math.sin(Math.PI * q) ** 1.45 * (.077 + .227 * run * (1.46 - q))
  out.y = (ANKLE - pivot.y) * cos + pivot.z * sin + amount * lift
  out.ceiling = out.y + Math.sqrt(Math.max(0, REACH * REACH - out.z * out.z))
  return out
}

// Closed form sagittal IK. The two leg segments measure .414 m each.
export function solveLeg(foot, hipY) {
  const height = hipY - foot.y
  const angle = Math.atan2(-foot.z, height)
  const halfKnee = Math.acos(unit(Math.hypot(foot.z, height) / REACH))
  foot.thigh = angle - halfKnee
  foot.shin = halfKnee * 2
  foot.ankle = foot.pitch - angle - halfKnee
  return foot
}

// A soft reach limit leaves a small knee bend before heel strike. A hard
// clamp here makes a running leg pop straight for several frames.
function absorb(height, limit, radius) {
  if (radius <= 0) return Math.min(height, limit)
  const overlap = Math.max(0, radius - Math.abs(height - limit))
  return Math.min(height, limit) - overlap * overlap / (4 * radius)
}

export function gait(phase, run, move, stance = { left: {}, right: {} }) {
  const left = footTarget(phase, run, move, stance.left)
  const right = footTarget((phase + .5) % 1, run, move, stance.right)
  const walkHeight = .876 - .034 * Math.cos(2 * TAU * phase)
  const runHeight = .858 - .042 * Math.cos(2 * TAU * (phase - .086))
  const desired = HIP + move * (walkHeight + (runHeight - walkHeight) * run - HIP)
  const clearance = .01 * move
  stance.hipY = absorb(desired, Math.min(left.ceiling, right.ceiling) - clearance, .037 * move)
  solveLeg(left, stance.hipY)
  solveLeg(right, stance.hipY)
  return stance
}

// Resolve FK axes once. Rotations below use the neutral model frame (+Y up,
// +Z forward), independent of the exported roll and the character's heading.
export function makePose(root) {
  const joints = Object.create(null)
  const q = new Quaternion()
  const e = new Euler()
  root.updateMatrixWorld(true)
  root.traverse(bone => {
    if (!bone.isBone) return
    joints[bone.name] = {
      bone,
      rest: bone.getWorldQuaternion(new Quaternion()),
      basis: bone.parent.getWorldQuaternion(new Quaternion()).invert(),
      offset: bone.position.clone(),
    }
  })
  function turn(name, pitch = 0, yaw = 0, roll = 0) {
    const { bone, basis, rest } = joints[name]
    q.setFromEuler(e.set(pitch, yaw, roll))
    bone.quaternion.copy(basis).multiply(q).multiply(rest)
  }
  const stance = { left: {}, right: {} }
  const { bone: pelvis, offset } = joints.Hip
  let t = 0, cycle = 0, move = 0, run = 0, inspect = 0, scan = 0

  function advance(delta, { speed = 0, phase, examining = false, observing = false } = {}) {
    const dt = Math.min(1 / 15, Math.max(0, delta))
    t += dt
    move = damp(move, smooth(speed * 2), 16, dt)
    run = damp(run, smooth((speed - .5) * 2), 12, dt)
    inspect = damp(inspect, Number(examining), 8, dt)
    scan = damp(scan, Number(observing && !examining), 10, dt)
    cycle = Number.isFinite(phase) ? phase % 1 : (cycle + dt * speed * 3.4 / (1.48 + .68 * run)) % 1
    gait(cycle, run, move, stance)
    pelvis.position.y = offset.y + stance.hipY - HIP
    const step = cycle * TAU
    const sway = Math.cos(step - .18) * move
    const breath = Math.sin(t * 1.93)
    const idle = (1 - move) * (1 - inspect) * (1 - scan)
    const lean = .039 * move + .099 * run + .23 * inspect + .045 * scan
    turn('Chest', .012 * breath + lean, .093 * sway - .115 * inspect, .013 * Math.sin(step) * move)
    turn('Neck', -.36 * lean, -.052 * sway)
    turn('Head', -.56 * lean + .2 * inspect + .015 * Math.sin(t * 1.3), .101 * Math.sin(t * .72) * idle - .038 * sway + .065 * scan, -.063 * inspect)
    const blink = (t + .1 * Math.sin(t * 1.7)) % 4.13
    joints.Blink.bone.scale.y = .055 + .945 * smooth(Math.abs(blink - 3.7) / .093)

    for (const [k, s, shift] of sides) {
      const leg = s > 0 ? stance.left : stance.right
      turn('Thigh' + k, leg.thigh)
      turn('Shin' + k, leg.shin)
      turn('Foot' + k, leg.ankle)
      const swing = Math.cos(step + shift * TAU - .29) * move
      const reach = s < 0 ? inspect : 0
      const shade = s < 0 ? scan : 0
      const carry = Math.max(reach, shade)
      // Hold a little clearance from the flared coat as the arm crosses the hip.
      const clearance = (1 - carry) * (.037 * inspect + .033 * scan + .034 * move + .02 * run)
      turn('Arm' + k,
        (.39 + .23 * run) * swing * (1 - carry) - .41 * reach - .48 * shade + .024 * idle * Math.sin(t * 1.44 + s),
        -s * (.19 * carry + .055 * move),
        s * (.04 + .06 * move + .04 * carry + clearance))
      turn('Fore' + k,
        -.04 - (.135 * move + .535 * run) * (1 - carry) - .66 * reach - 1.46 * shade,
        -s * (.15 * carry + .055 * run),
        -s * (.042 + .11 * carry))
      turn('Hand' + k, .093 * swing - .28 * reach + .09 * shade, s * (.18 + .51 * reach), -.045 * s)
      for (let i = 0; i < fingers.length; i++) {
        const digit = fingers[i]
        const curl = .013 * idle * breath + .085 * move + .14 * run +
          (i ? .14 : -.17) * reach - .091 * shade
        turn(digit + '1' + k, 0, 0, -s * curl * .56)
        turn(digit + '2' + k, 0, 0, -s * curl)
        turn(digit + '3' + k, 0, 0, -s * curl * .64)
      }
      turn('Thumb1' + k, .045 * run - .06 * reach, -s * .069 * carry)
      turn('Thumb2' + k, .081 * run, -s * .08 * reach)
      const back = Math.max(leg.thigh + leg.shin * .21, 0)
      turn('Coat' + k, .025 + .09 * move + .104 * run + back * .7, s * .038 * swing, s * (.013 + .069 * move))
      turn('Tail' + k, .044 * Math.sin(step - 1.2) * s * move + .13 * run + .025 * Math.sin(t * 1.94))
      turn('Lock' + k, .038 * Math.sin(t * 2.1 + s) + .14 * move + .079 * Math.sin(step * 2 - 1) * move - .14 * inspect,
        .085 * Math.sin(step) * move, s * (.036 + .024 * Math.sin(t * 1.57)))
    }
    if (joints.Case) turn('Case', Math.max(0, stance.left.thigh * .7) + .08 * move)
    turn('Ribbon', .05 * breath + .075 * move, .067 * Math.cos(step) * move)
  }
  return { advance }
}

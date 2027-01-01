// All distances in metres. Each station prop owns a pick volume, a label anchor
// and an accessible standing point. Both pointer picks and the case log use it.
const obj = (id, at, stand, size, labelY, extra = []) => ({ id, at, stand, size, labelY, extra })
const hall = {
  spawn: [0, 5.55],
  entrance: [0, 7.65],
  extent: [8.8, 11],
  bounds: [7.05, 8.2],
  points: [
    obj('ticket', [-4.62, 1.12, -1.6], [-3.25, -1.6], [1.2, 2.9, 4.4], 1.6),
    // The shift slip under the clock and its dial share a single clue.
    obj('clock', [0, 4.2, -7.9], [0, -5.65], [2.9, 2.9, 0.85], 2.84, [{ at: [0, 0.82, -7.65], size: [2.91, 1.64, 0.74] }]),
    obj('case', [2.72, 0.4, 1.75], [2.15, 2.85], [1, 0.9, 0.8], 1.08),
    obj('letter', [-3.28, 0.9, 3.35], [-2.2, 3.4], [1.4, 1.12, 1.2], 1.32),
    obj('poster', [4.5, 1.65, -4.45], [3.86, -3.23], [2.15, 2.8, 0.9], 3.19),
  ],
  // x min, z min, x max, z max, height. Footprint, not collision padding.
  obstacles: [
    [-8.75, -4.18, -4.42, 0.98, 3.95], // ticket booth
    [2.26, 1.47, 3.2, 2.04, 0.82],
    [2.68, 0.61, 5.9, 1.4, 1.1],
    [-3.92, 2.71, -2.64, 3.99, 1.1],
    [-5.86, 2.94, -4.42, 4.8, 1.6],
    [3.51, -4.98, 5.47, -3.9, 2.65],
    [-8.75, -8.58, 8.75, -7.37, 1.4], // gates
    [-6.43, -6.7, -4.42, -5.83, 1.7],
    [5.15, 4.65, 6.75, 5.65, 1.7],
    ...[-1, 1].flatMap((s) =>
      [-7.9, -2.7, 2.5, 7.7].map((z) => [s * 6.75 - 0.44, z - 0.44, s * 6.75 + 0.44, z + 0.44, 7.2])
    ),
  ],
}
const tower = {
  spawn: [0, 4.95],
  entrance: [0, 6.83],
  extent: [7.7, 9.75],
  bounds: [6.14, 7.22],
  points: [
    obj('gear', [-0.65, 1.49, -4.67], [-0.74, -3.28], [3.3, 3.2, 1.55], 2.52),
    obj('log', [3.0, 1.03, 2.43], [2.17, 3.4], [1.64, 1.3, 1.25], 1.4),
    obj('window', [-7.14, 2.05, -3.7], [-5.67, -3.7], [0.8, 4.25, 3.2], 3.44),
    obj('wire', [-4.03, 1.06, 1.8], [-2.75, 2.31], [1.65, 1.36, 2.75], 1.61),
    obj('coat', [4.28, 1.23, -2.59], [3.54, -1.52], [1.45, 2.45, 1.43], 2.27),
  ],
  obstacles: [
    [-2.5, -7.9, 2.54, -4.06, 3.42],
    [2.18, 1.9, 3.89, 2.96, 1.2],
    [-4.95, 0.33, -3.42, 3.24, 1.52],
    [3.78, -3.06, 4.78, -2.13, 1.98],
    [5.99, -6.32, 7.64, -3.87, 3.84],
    [-7.58, 4.39, -5.21, 6.5, 1.92],
    [-7.7, -8.4, 7.7, -6.76, 1.17],
    [5.58, 3.46, 7.68, 5.89, 2.5],
    ...[-1, 1].flatMap((s) => [-6, -1.35, 3.3, 7.95].map((z) => [s * 6.7 - 0.45, z - 0.45, s * 6.7 + 0.45, z + 0.45, 8])),
  ],
}

export const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])
export const clamp = (v, min, max) => Math.max(min, Math.min(v, max))
const pad = (rect, amount) => [rect[0] - amount, rect[1] - amount, rect[2] + amount, rect[3] + amount]
const inside = (p, r) => p[0] >= r[0] && p[0] <= r[2] && p[1] >= r[1] && p[1] <= r[3]

export function walkable(room, p) {
  return Math.abs(p[0]) <= room.bounds[0] && Math.abs(p[1]) <= room.bounds[1] && !room.blocks.some((r) => inside(p, r))
}

// Ray vs. axis-aligned rectangle, parameterized over a finite segment.
export function hitDistance(a, b, r) {
  let t0 = 0,
    t1 = 1
  for (let k = 0; k < 2; k++) {
    const dir = b[k] - a[k]
    if (Math.abs(dir) < 1e-9) {
      if (a[k] < r[k] || a[k] > r[k + 2]) return Infinity
      continue
    }
    const low = (r[k] - a[k]) / dir,
      high = (r[k + 2] - a[k]) / dir
    t0 = Math.max(t0, Math.min(low, high))
    t1 = Math.min(t1, Math.max(low, high))
    if (t0 > t1) return Infinity
  }
  return t0
}

const clear = (room, a, b) => !room.blocks.some((r) => hitDistance(a, b, r) !== Infinity)

// Four people can look at the same evidence. Reserve the central position for
// the detective, with two shoulders and a second row facing the same object.
function stances(room, { at, stand }) {
  const [x, z] = stand
  const yaw = Math.atan2(at[0] - x, at[2] - z)
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw)
  const sides = [
    [0.96, 0],
    [-0.96, 0],
    [0, 0.96],
    [0.96, 0.96],
    [-0.96, 0.96],
  ]
  const options = sides.map(([wing, back]) => [x + wing * cos - back * sin, z - wing * sin - back * cos])
  return [stand, ...options.filter((p) => walkable(room, p) && clear(room, p, stand))]
}

function cornersOf(rect) {
  const [l, n, r, s] = pad(rect, 0.035)
  return [
    [l, n],
    [l, s],
    [r, n],
    [r, s],
  ]
}

// At eye level a tall board needs more room in the frame than a tabletop.
// These offsets keep the viewer in the original interaction radius.
const eyeOffsets = {
  ticket: 0.57,
  clock: 1.52,
  case: 0.28,
  letter: 0.34,
  poster: 0.94,
  gear: 0.92,
  log: 0.49,
  window: 0.88,
  wire: 0.31,
  coat: 0.61,
}
function viewingPoint({ id, at: [x, , z], stand: [sx, sz] }) {
  const extra = eyeOffsets[id] / Math.hypot(x - sx, z - sz)
  return [sx + extra * (sx - x), sz + extra * (sz - z)]
}

// Precompute the visibility graph once. Find the shortest visible route with
// Dijkstra on rectangle corners, not a frame-by-frame pathfinding grid.
function prepare(room) {
  room.blocks = room.obstacles.map((rect) => pad(rect, 0.31))
  room.byId = new Map(room.points.map((p) => [p.id, p]))
  for (const point of room.points) {
    point.stances = stances(room, point)
    point.viewer = viewingPoint(point)
    // Looking diagonally along the loose scraps keeps the crack in the
    // portrait field of view without forcing the detective outside reach.
    point.portraitViewer = point.id === 'case' ? [2.83, 3.72] : point.viewer
  }
  room.corners = room.blocks.flatMap(cornersOf).filter((p) => walkable(room, p))
  room.edges = room.corners.map((a) => room.corners.map((b) => (clear(room, a, b) ? distance(a, b) : Infinity)))
  return room
}
export const ROOMS = { hall: prepare(hall), tower: prepare(tower) }

export function nearestFree(room, p) {
  const [x, z] = room.bounds.map((b, i) => clamp(p[i], -b, b))
  if (walkable(room, [x, z])) return [x, z]
  let best = room.spawn,
    length = Infinity
  function tryPoint(v) {
    const d = distance(v, p)
    if (d < length && walkable(room, v)) {
      best = v
      length = d
    }
  }
  room.corners.forEach(tryPoint)
  room.blocks.forEach((rect) => {
    const [l, n, r, s] = pad(rect, 0.035)
    tryPoint([l, z])
    tryPoint([r, z])
    tryPoint([x, n])
    tryPoint([x, s])
  })
  return best
}

// Temporarily add resting bodies to the graph. Shrink a personal-space box
// at either endpoint so that an approaching teammate can always step away.
function guests(a, b, occupied) {
  const boxes = []
  for (const [x, z] of occupied) {
    const reach = (p) => Math.max(Math.abs(p[0] - x), Math.abs(p[1] - z))
    const r = Math.min(0.79, reach(a) - 0.017, reach(b) - 0.017)
    if (r > 0.24) boxes.push([x - r, z - r, x + r, z + r])
  }
  return boxes
}

export function navigate(room, a, target, occupied = []) {
  const b = nearestFree(room, target)
  const extra = guests(a, b, occupied)
  const overlay = extra.length ? { bounds: room.bounds, blocks: [...room.blocks, ...extra] } : room
  if (clear(overlay, a, b)) return [b]
  const corners = extra.length
    ? [...room.corners, ...extra.flatMap(cornersOf).filter((p) => walkable(overlay, p))]
    : room.corners
  const visited = new Set()
  const cost = corners.map((p) => (clear(overlay, a, p) ? distance(a, p) : Infinity))
  const toEnd = corners.map((p) => (clear(overlay, p, b) ? distance(p, b) : Infinity))
  const prior = Array(corners.length).fill(-1)
  let best = Infinity,
    last = -1
  while (true) {
    let next = -1,
      min = best
    cost.forEach((v, i) => {
      if (v < min && !visited.has(i)) {
        next = i
        min = v
      }
    })
    if (next < 0) break
    visited.add(next)
    if (min + toEnd[next] < best) {
      best = min + toEnd[next]
      last = next
    }
    corners.forEach((point, i) => {
      if (visited.has(i)) return
      const from = corners[next]
      const d = room.edges[next]?.[i] ?? (clear(room, from, point) ? distance(from, point) : Infinity)
      if (extra.some((r) => hitDistance(from, point, r) !== Infinity)) return
      if (min + d < cost[i]) {
        cost[i] = min + d
        prior[i] = next
      }
    })
  }
  // A crowd may temporarily seal a narrow doorway. Re-plan on the static graph
  // in that case and let the local separation response handle the crossing.
  if (last < 0) return extra.length ? navigate(room, a, target) : []
  const route = [b]
  for (let i = last; i >= 0; i = prior[i]) route.unshift(corners[i])
  return route
}

export function nearestSpot(room, pos) {
  let near = null,
    closest = Infinity
  for (const { id, at, stand } of room.points) {
    // The clock hangs above a gate, so its interaction radius extends below it.
    const under = [at[0], at[2]]
    const d = Math.min(distance(pos, under), distance(pos, stand) + 0.77)
    if (d < closest && d < (id === 'clock' ? 2.65 : 1.95)) {
      near = id
      closest = d
    }
  }
  return near
}

// Movement vectors are horizontal and camera-relative. Slide on contact so
// diagonal movement never gets stuck along a prop edge.
export function slide(room, pos, dx, dz) {
  const result = [...pos]
  if (walkable(room, [pos[0] + dx, pos[1]])) result[0] += dx
  if (walkable(room, [result[0], pos[1] + dz])) result[1] += dz
  return result
}

export function cameraReach(room, from, direction, distance, eye = 1.54) {
  const end = [from[0] + distance * direction[0], from[1] + distance * direction[1]]
  let max = distance
  for (let i = 0; i < 2; i++) {
    const limit = (room.extent[i] - 0.48) * Math.sign(direction[i])
    if (Math.abs(direction[i]) > 1e-6) max = Math.min(max, (limit - from[i]) / direction[i])
  }
  for (const rect of room.obstacles) {
    if (rect[4] < eye) continue
    max = Math.min(max, distance * hitDistance(from, end, rect) - 0.16)
  }
  return Math.max(0.12, max)
}

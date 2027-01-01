import { clamp } from './navigation.js'

// Keep clue buttons clear of the action strips. In portrait inspection mode,
// nearby off-screen destinations get a directional tab at the corresponding
// edge. The dossier in the main HUD still lists everything, including behind.
export function arrangeMarkers(projected, width, height, observing, near, hud = []) {
  const vertical = width / height < 0.88
  const compact = width < 750 || height < 560
  const low = vertical ? height * 0.29 : Math.min(100, height * 0.155)
  const high = vertical ? height * 0.735 : height - Math.min(124, height * 0.192)
  const placed = []
  const covered = (x, y) => hud.some((r) => x > r.left - 24 && x < r.right + 24 && y > r.top - 24 && y < r.bottom + 24)
  const collides = (x, y) => placed.some((p) => Math.abs(x - p.x) < 46 && Math.abs(y - p.y) < 46)
  const visible = projected.filter(({ x, y, z }) => Number.isFinite(x) && Number.isFinite(y) && z > 0 && z < 1)
  visible.sort((a, b) => Number(b.id === near) - Number(a.id === near) || a.y - b.y)
  for (const { id, x, y, label } of visible) {
    const outside = x < 21 || x > width - 21
    if (outside && (!observing || !vertical)) continue
    if (!observing && (y < low || y > high)) continue
    let px = clamp(x, 24, width - 24)
    let py = clamp(y, low, high)
    const displaced = covered(px, py)
    if (displaced) {
      // Pick the closest free edge of a panel. A full-size click target
      // tucked just below a tool strip is still reachable by touch.
      const options = hud.flatMap(({ left, right, top, bottom }) => [
        [px, bottom + 27],
        [px, top - 27],
        [left - 27, py],
        [right + 27, py],
      ])
      const delta = ([u, v]) => Math.hypot(u - px, v - py)
      const best = options
        .filter(([u, v]) => u >= 24 && u <= width - 24 && v >= low && v <= high && !covered(u, v) && !collides(u, v))
        .sort((a, b) => delta(a) - delta(b))[0]
      if (!best || delta(best) > 144) continue
      ;[px, py] = best
    }
    const side = px < 110 ? 'left' : px > width - 110 ? 'right' : 'center'
    const marker = {
      id,
      x: px,
      y: py,
      side,
      edge: outside ? side : 'none',
      label: label || 154,
      compact: displaced || outside || (compact && side !== 'center'),
    }
    // Test the actual 46 x 46 interaction areas first. For ambiguous labels,
    // prefer compact pins over moving a labelled pin away from its prop.
    if (collides(px, py)) {
      const free = [52, -52, 104, -104, 156, -156]
        .map((k) => py + k)
        .find((v) => v >= low && v <= high && !collides(px, v) && !covered(px, v))
      if (free === undefined || (!outside && Math.abs(free - py) > 56)) continue
      marker.y = free
      marker.compact = true
    }
    const start = side === 'left' ? px - 23 : side === 'right' ? px + 23 - marker.label : px - marker.label / 2
    if (
      hud.some((r) => start < r.right && start + marker.label > r.left && marker.y + 51 > r.top && marker.y + 17 < r.bottom)
    ) {
      marker.compact = true
    }
    for (const p of placed) {
      const dx = Math.abs(p.x - px),
        dy = marker.y - p.y
      if (dx < p.label / 2 + 22 && dy > 0 && dy < 73) p.compact = true
      if (dx < marker.label / 2 + 22 && dy < 0 && dy > -73) marker.compact = true
      if (!p.compact && dx < (p.label + marker.label) / 2 + 4 && Math.abs(dy) < 34) marker.compact = true
    }
    placed.push(marker)
  }
  return placed
}

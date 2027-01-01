import { DoubleSide, MeshPhongMaterial } from 'three'
import { Workshop, dice, texture } from './masonry.js'
import { daylight, metalFinish } from './light.js'
import { exterior } from './exterior.js'
import { parquet } from './paint.js'
import {
  STEEL,
  DARK,
  TRIM,
  BRONZE,
  IVORY,
  WALNUT,
  MAHOGANY,
  fixture,
  hallObjects,
  towerObjects,
  silverTrace,
  nameplate,
} from './objects.js'
import { ROOMS } from './navigation.js'

const half = Math.PI / 2
const tau = Math.PI * 2
const STONE = '#ab9b83'
const JADE = '#293746'

function balustrade(k, w, y, z) {
  k.box(0, y + 0.08, z, w, 0.16, 0.245, DARK, 'iron')
  k.box(0, y + 1.014, z, w, 0.088, 0.119, TRIM, 'gold')
  k.box(0, y + 0.34, z, w, 0.045, 0.043, STEEL, 'iron')
  const n = Math.floor(w / 0.31)
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + (i * w) / n
    k.box(x, y + 0.547, z, 0.038, 0.836, 0.041, STEEL, 'iron')
    if (i % 3 === 0) k.box(x, y + 0.686, z, 0.115, 0.115, 0.064, BRONZE, 'gold', [0, 0, 0.785])
  }
}

function window(k, w, y, base, open = false) {
  const r = w / 2
  for (let j = -4; j <= 4; j++) {
    if (open && Math.abs(j) < 3) continue
    const x = (r * j) / 5
    const t = Math.sqrt(r * r - x * x)
    k.box(x, (base + y + t) / 2, 0, 0.043, y + t - base, 0.082, STEEL, 'iron')
  }
  for (const z of [-0.016, 0.044]) k.ring(0, y, z, r, 0.082, STEEL, 'iron', Math.PI, 0, 24)
  k.ring(0, y, 0.093, r - 0.127, 0.019, BRONZE, 'gold', Math.PI, 0, 24)
  for (const h of [base + 0.11, open ? y - 0.58 : (base + y) / 2, y]) k.box(0, h, 0, w, 0.064, 0.103, DARK, 'iron')
  for (let i = 1; i < 6; i++) {
    const a = (i * Math.PI) / 6
    k.beam([0, y, 0.024], [r * Math.cos(a), y + r * Math.sin(a), 0.024], 0.053, STEEL, 'iron')
  }
  k.ring(0, y, 0.091, r * 0.41, 0.044, BRONZE, 'gold', Math.PI, 0, 16)
  for (const s of [-1, 1]) {
    k.box(s * r, (base + y) / 2, 0, 0.148, y - base, 0.139, DARK, 'iron')
    k.box(s * (r + 0.197), y * 0.5, 0, 0.323, y, 0.396, STONE, 'stone')
  }
}

function pier(k, h, metal = false) {
  const a = metal ? JADE : IVORY,
    f = metal ? 'iron' : 'stone'
  k.post(0, h / 2, 0, 0.247, h, a, f, 0.302, 16)
  for (const [y, r, t, c] of [
    [0.163, 0.461, 0.326, STEEL],
    [0.411, 0.367, 0.179, a],
    [0.612, 0.327, 0.138, BRONZE],
    [0.71, 0.32, 0.046, TRIM],
    [h - 1, 0.283, 0.055, TRIM],
    [h - 0.764, 0.33, 0.214, a],
    [h - 0.576, 0.344, 0.066, TRIM],
    [h - 0.331, 0.421, 0.388, a],
    [h - 0.097, 0.509, 0.164, STEEL],
  ]) {
    k.post(0, y, 0, r, t, c, c === a ? f : c === STEEL ? 'iron' : 'gold', r, 16)
  }
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4
    k.at(0, 0, 0, a, () => {
      k.post(
        0,
        h * 0.488,
        0.269,
        0.013,
        h - 1.697,
        metal ? BRONZE : STONE,
        metal ? 'gold' : 'stone',
        0.015,
        6,
        [-0.012, 0, 0]
      )
    })
  }
}

function banner(k, height, color) {
  const mat = 'banner' + color
  if (!k.materials[mat])
    k.material(
      mat,
      texture(256, 640, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, w, 0)
        for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, i % 2 ? '#00000028' : '#ffc07716')
        c.fillStyle = color
        c.fillRect(0, 0, w, h)
        c.fillStyle = g
        c.fillRect(0, 0, w, h)
        c.lineWidth = 5
        c.strokeStyle = '#deb878'
        c.strokeRect(12, 14, w - 24, h - 28)
        c.lineWidth = 1.5
        c.strokeRect(22, 24, w - 44, h - 48)
        c.translate(w / 2, h * 0.45)
        c.lineWidth = 4
        for (const r of [82, 71, 39]) {
          c.beginPath()
          c.arc(0, 0, r, 0, tau)
          c.stroke()
        }
        c.fillStyle = '#eac784'
        for (let i = 0; i < 8; i++) {
          c.beginPath()
          c.moveTo(-9, -24)
          c.lineTo(0, i % 4 === 0 ? -166 : i % 2 === 0 ? -88 : -55)
          c.lineTo(9, -24)
          c.fill()
          c.rotate(Math.PI / 4)
        }
        c.font = 'bold 42px Georgia,serif'
        c.textAlign = 'center'
        c.fillText('ELM', 0, 244)
      }),
      { side: DoubleSide }
    )
  k.box(0, height, 0, 1.45, 0.047, 0.056, TRIM, 'gold')
  k.sheet(0, height - 1.48, 0, 1.184, 2.963, '#ffffff', mat)
  for (const s of [-1, 1]) k.post(0.569 * s, height - 3.052, 0, 0.022, 0.193, TRIM, 'gold', 0.051, 7)
}

function concourseSides(k) {
  for (const s of [-1, 1]) {
    k.at(s * 8.51, 0, 0, -s * half, () => {
      k.box(0, 0.561, 0, 22.01, 1.122, 0.326, MAHOGANY, 'wood')
      for (const y of [0.132, 0.893, 1.168]) k.box(0, y, 0.167, 22.1, 0.079, 0.107, TRIM, 'gold')
      for (let j = -9; j <= 9; j++) {
        k.box(j * 1.154, 0.519, 0.168, 0.963, 0.596, 0.068, WALNUT, 'wood')
        k.box(j * 1.154, 0.519, 0.211, 0.821, 0.438, 0.043, MAHOGANY, 'wood')
      }
      for (let i = 0; i < 4; i++) {
        k.at(-7.802 + i * 5.2, 0, 0, 0, () => window(k, 4.612, 4.168, 1.117))
      }
      k.box(0, 6.62, 0, 22.3, 0.824, 0.541, IVORY, 'stone')
      for (const y of [6.254, 6.45, 7.068]) k.box(0, y, 0.245, 22.33, 0.101, 0.154, STEEL, 'iron')
    })
  }
  for (const z of [-7.9, -2.7, 2.5, 7.7]) {
    for (const s of [-1, 1]) {
      k.at(s * 6.75, 0, z, -s * half, () => {
        pier(k, 5.17)
        k.box(0, 3.337, 0.525, 0.109, 0.104, 1.05, BRONZE, 'gold')
        k.beam([0, 2.817, 0.253], [0, 3.337, 0.813], 0.036, TRIM, 'gold')
        fixture(k, 0, 2.883, 0.942, 1.39)
      })
    }
    k.at(0, 5.02, z, 0, () => {
      // Arched truss with an inner chord, alternating diagonal bracing and
      // gilt rosette ties. Midpoint columns carry the outer gallery.
      for (const [r, t, c] of [
        [6.78, 0.131, STEEL],
        [6.444, 0.034, BRONZE],
        [6.14, 0.081, STEEL],
      ]) {
        k.ring(0, 0, 0, r, t, c, 'iron', Math.PI, 0, 36)
      }
      for (let i = 0; i < 30; i++) {
        const a = (i * Math.PI) / 30,
          b = a + Math.PI / 30
        const r = i % 2 === 0 ? 6.77 : 6.14
        k.beam(
          [Math.cos(a) * r, Math.sin(a) * r, 0],
          [Math.cos(b) * (12.91 - r), Math.sin(b) * (12.91 - r), 0],
          0.076,
          STEEL,
          'iron'
        )
      }
      for (const s of [-1, 1]) {
        k.beam([s * 6.74, -0.327, 0], [s * 6.745, 2.047, 0], 0.246, STEEL, 'iron')
        k.beam([s * 6.74, -0.812, 0], [s * 4.74, 1.191, 0], 0.105, STEEL, 'iron')
        k.ring(s * 6.065, 0.675, 0, 0.519, 0.043, BRONZE, 'gold', tau, 0, 18)
        k.box(s * 6.56, 2.046, 0, 4.117, 0.334, 0.408, DARK, 'iron')
        k.box(s * 6.56, 1.886, 0, 4.117, 0.024, 0.419, TRIM, 'gold')
        k.box(s * 4.74, 1.55, 0, 0.117, 0.777, 0.119, STEEL, 'iron')
        k.disc(s * 4.74, 1.19, 0.05, 0.098, 0.167, BRONZE, 'gold', 12)
        if (z < 4) {
          k.at(s * 5.087, 0.83, 0.17, 0, () => {
            for (const side of [-1, 1]) {
              k.post(side * 0.487, 0.55, 0, 0.017, 1.13, BRONZE, 'gold')
              k.ball(side * 0.487, 0.04, 0, 0.043, 0.073, 0.043, TRIM, 'gold')
            }
            banner(k, 0, s < 0 ? '#773136' : '#2a4a51')
          })
        }
      }
    })
  }
  for (const s of [-1, 1]) {
    k.box(s * 6.75, 5.115, 0, 0.381, 0.395, 22, STEEL, 'iron')
    k.box(s * 6.531, 5.043, 0, 0.091, 0.044, 22, TRIM, 'gold')
    k.box(s * 7.614, 5.22, 0, 1.924, 0.175, 22, STEEL, 'iron')
    k.at(s * 6.73, 5.362, 0, -s * half, () => balustrade(k, 22, 0, 0))
  }
  for (let i = 0; i <= 24; i++) {
    const a = (i * Math.PI) / 24
    k.box(6.748 * Math.cos(a), 5.024 + 6.75 * Math.sin(a), 0, 0.072, 0.066, 22.18, STEEL, 'iron', [0, 0, a])
  }
  for (const z of [-11.09, -10.45, -5.3, -0.1, 5.1, 10.3, 11.09]) {
    k.ring(0, 5.02, z, 6.75, 0.063, STEEL, 'iron', Math.PI, 0, 32)
  }
}

function mainGates(k) {
  for (const s of [-1, 1]) {
    k.at(0, 0, s * 10.715, s < 0 ? 0 : Math.PI, () => {
      k.ring(0, 5.02, 0, 6.75, 0.137, STEEL, 'iron', Math.PI, 0, 36)
      k.ring(0, 5.02, 0.025, 6.58, 0.028, BRONZE, 'gold', Math.PI, 0, 36)
      for (const side of [-1, 1]) {
        k.box(5.83 * side, 0.414, 0, 5.904, 0.83, 0.38, IVORY, 'stone')
        k.box(5.83 * side, 0.873, 0, 5.904, 0.077, 0.546, STEEL, 'iron')
      }
      for (const t of [-1, 1]) {
        k.at(t * 2.736, 0, 0.213, 0, () => pier(k, 4.483, true))
        k.ring(t * 1.968, 3.815, 0.221, 0.47, 0.048, BRONZE, 'gold', tau, 0, 20)
        k.beam([t * 2.74, 2.42, 0.111], [t * 1.052, 4.425, 0.111], 0.141, STEEL, 'iron')
      }
      for (let i = -3; i <= 3; i++) {
        const x = i * 2.273
        const top = 5.02 + Math.sqrt(Math.max(0, 6.73 ** 2 - x * x))
        const inset = s === -1 && Math.abs(x) < 3.4 ? 4.36 : 0
        k.box(x, (top + inset) / 2, 0, 0.176, top - inset, 0.19, STEEL, 'iron')
        if (i !== 3) {
          const mid = x + 1.137
          if (s === 1 || Math.abs(mid) > 3.44) k.at(mid, 0, 0, 0, () => window(k, 2.025, 3.268, 0.883))
        }
      }
      for (const y of [4.41, 4.69, 5.18, 7.38]) k.box(0, y, 0, y > 6 ? 12.6 : 17.75, 0.124, 0.216, STEEL, 'iron')
      for (let j = 0; j <= 12; j++) {
        const a = (j * Math.PI) / 12
        k.beam([0, 5.19, 0], [6.75 * Math.cos(a), 5.19 + 6.75 * Math.sin(a), 0], 0.074, STEEL, 'iron')
      }
      k.ring(0, 5.19, 0, 3.031, 0.091, STEEL, 'iron', Math.PI)
      k.box(0, 4.735, 0, 17.67, 0.67, 0.308, JADE, 'iron')
      k.box(0, 5.116, 0.157, 17.74, 0.066, 0.124, TRIM, 'gold')
      k.box(0, 4.337, 0.157, 17.74, 0.058, 0.123, BRONZE, 'gold')
      for (const t of [-1, 1]) {
        k.at(t * 4.19, 0, 0.13, 0, () => {
          nameplate(k, 'elm', '白 榆 总 站', 'E L M    T E R M I N U S', 3.196, 0.824, 0, 4.76, 0.15)
          k.box(0, 1.454, 0.127, 2.655, 2.915, 0.132, MAHOGANY, 'wood')
          k.box(0, 2.958, 0.185, 2.823, 0.149, 0.236, WALNUT, 'wood')
          for (const j of [-1, 1]) {
            k.box(j * 0.675, 1.809, 0.196, 1.15, 1.771, 0.068, '#496064', 'iron')
            k.box(j * 0.675, 0.492, 0.209, 1.15, 0.647, 0.063, WALNUT, 'wood')
            for (let n = -1; n <= 1; n++) k.box(j * 0.675 + n * 0.357, 1.809, 0.245, 0.026, 1.772, 0.03, BRONZE, 'gold')
            k.box(j * 0.159, 1.168, 0.28, 0.044, 0.406, 0.052, TRIM, 'gold')
          }
          k.beam([0, 4.059, 0.146], [0, 4.059, 0.639], 0.063, BRONZE, 'gold')
          k.beam([0, 4.259, 0.146], [0, 4.059, 0.537], 0.036, TRIM, 'gold')
          fixture(k, 0, 3.66, 0.619, 1.05)
        })
      }
    })
  }
  balustrade(k, 16.8, 0, -8.035)
  for (const x of [-5.33, -2.1, 2.1, 5.33]) {
    k.at(x, 0, -8.027, 0, () => {
      k.post(0, 1.091, 0, 0.071, 2.177, STEEL, 'iron', 0.105)
      for (const y of [0.126, 0.967, 2.041]) k.post(0, y, 0, 0.142, 0.115, TRIM, 'gold')
      fixture(k, 0, 2.339, 0, 1.09)
    })
  }
}

function fern(k, x, z, s = 1) {
  const random = dice(37.12)
  k.at(x, 0, z, 0, () => {
    k.post(0, 0.27, 0, 0.409 * s, 0.54, MAHOGANY, 'wood', 0.282 * s)
    k.post(0, 0.545, 0, 0.44 * s, 0.079, TRIM, 'gold')
    k.post(0, 0.582, 0, 0.374 * s, 0.029, '#331f1a')
    for (let j = 0; j < 21; j++) {
      const h = (0.28 + random() * 0.813) * s,
        w = (0.256 + random() * 0.387) * s
      k.at(0, 0.581, 0, j * 2.381, () => {
        const col = ['#294835', '#376046', '#4c6b41', '#54765a'][j % 4]
        k.beam([0, 0, 0], [w * 0.6, h * 0.83, 0], 0.022, col)
        k.ball(w * 0.553, h * 0.648, 0, 0.079 * s, h * 0.45, 0.026 * s, col, 'matte', [0, 0.37, -0.73])
      })
    }
  })
}

function machineRoom(k) {
  for (const s of [-1, 1]) {
    k.at(s * 7.52, 0, 0, -s * half, () => {
      k.box(0, 0.528, 0, 19.78, 1.055, 0.283, MAHOGANY, 'wood')
      for (const y of [0.119, 0.934, 1.072]) k.box(0, y, 0, 19.78, 0.078, 0.396, BRONZE, 'gold')
      for (let i = 0; i < 5; i++) {
        k.at(s * (-8.35 + i * 4.65), 0, 0, 0, () => window(k, 4.145, 4.42, 1.057, s === -1 && i === 1))
      }
      k.box(0, 7.078, 0, 19.75, 1.764, 0.815, STONE, 'stone')
      k.box(0, 5.575, 1.267, 19.8, 0.337, 2.925, DARK, 'iron')
      balustrade(k, 19.8, 5.742, 2.593)
    })
    for (const z of [-6, -1.35, 3.3, 7.95]) {
      k.at(s * 6.7, 0, z, -s * half, () => {
        pier(k, 5.522, true)
        k.box(0, 3.257, 0.58, 0.127, 0.136, 1.166, BRONZE, 'gold')
        fixture(k, 0, 2.765, 1, 1.394)
      })
    }
  }
  k.box(0, 8.022, 0, 15.61, 0.246, 19.71, MAHOGANY, 'wood')
  for (let i = -4; i <= 4; i++) k.box(0, 7.617, i * 2.18, 15.51, 0.54, 0.461, DARK, 'iron')
  for (const s of [-1, 1]) {
    k.at(0, 0, s * 9.54, s > 0 ? Math.PI : 0, () => {
      k.box(0, 4.1, 0, 15.34, 8.2, 0.291, s > 0 ? MAHOGANY : JADE, 'wood')
      for (let i = -5; i <= 5; i++) k.box(i * 1.446, 4.13, 0.187, 0.131, 8.26, 0.113, STEEL, 'iron')
      for (const y of [0.21, 2.1, 3.8, 5.577, 7.77]) k.box(0, y, 0.233, 15.38, 0.131, 0.201, BRONZE, 'gold')
      for (const x of [-4.84, 4.84]) {
        k.box(x, 3.846, 0.497, 0.431, 7.71, 0.534, STEEL, 'iron')
        for (let j = 0; j < 8; j++) k.disc(x, j + 0.5, 0.791, 0.068, 0.064, TRIM, 'gold', 8)
        k.beam([x, 2, 0.689], [x * 1.58, 5.82, 0.689], 0.169, BRONZE, 'gold')
      }
      if (s > 0) {
        k.box(0, 1.676, 0.327, 2.595, 3.363, 0.339, STEEL, 'iron')
        k.box(0, 1.676, 0.515, 2.238, 3.127, 0.071, WALNUT, 'wood')
        nameplate(k, 'machinery', 'E L M', 'C L O C K   W O R K S', 2.633, 0.687, 0, 3.891, 0.519)
        for (const t of [-1, 1]) {
          fixture(k, t * 1.696, 2.29, 0.931, 1.318)
          k.box(t * 0.567, 1.728, 0.594, 0.892, 2.759, 0.075, MAHOGANY, 'wood')
          k.box(t * 0.179, 1.034, 0.66, 0.061, 0.423, 0.094, TRIM, 'gold')
        }
      }
    })
  }
  balustrade(k, 14.72, 0, -7.246)
  for (const [x, z] of [
    [-6.385, 5.452],
    [6.758, -5.02],
    [6.738, 4.688],
  ]) {
    k.at(x, 0, z, -Math.sign(x) * half, () => {
      for (let i = 0; i < 4; i++) k.box(0, i * 0.615 + 0.122, 0, 1.912, 0.131, 1.037, WALNUT, 'wood')
      for (const a of [-1, 1])
        for (const b of [-1, 1]) k.box(a * 0.888, 1.02, b * 0.419, 0.093, 2.043, 0.092, MAHOGANY, 'wood')
      for (let i = 0; i < 3; i++) {
        for (const t of [-1, 1]) {
          k.box(t * 0.429, 0.426 + i * 0.62, 0, 0.717, 0.46, 0.747, STEEL, 'iron')
          k.box(t * 0.429, 0.426 + i * 0.62, 0.379, 0.214, 0.106, 0.026, TRIM, 'gold')
        }
      }
    })
  }
  // A broken pane and a narrow inward-opening window latch.
  k.at(-7.275, 0, -3.7, half, () => {
    k.box(0, 1.198, 0, 3.79, 0.084, 0.539, WALNUT, 'wood')
    k.box(0, 1.481, 0, 0.112, 0.627, 0.093, STEEL, 'iron')
    k.box(0.111, 1.573, 0.068, 0.306, 0.043, 0.085, TRIM, 'gold', [0, 0, 0.098])
    for (const x of [-0.442, -0.259, -0.694]) k.box(x, 1.248, 0.093, 0.119, 0.013, 0.056, '#c9e9e7', 'iron', [0, x * 8, 0])
  })
}

export function buildStation(sceneId, caseId, image, lite = false) {
  const k = new Workshop(lite)
  const room = ROOMS[sceneId]
  const tower = sceneId === 'tower'
  if (!lite) {
    metalFinish(k.materials.iron, false)
    metalFinish(k.materials.gold, true)
    daylight(k, tower)
  }
  exterior(k, tower, image)
  k.materials.floor = new MeshPhongMaterial({
    map: parquet(room, tower),
    specular: tower ? 0x665142 : 0x6e6553,
    shininess: tower ? 36 : 22,
    vertexColors: true,
  })
  k.sheet(0, 0, 0, room.extent[0] * 2, room.extent[1] * 2, '#ffffff', 'floor', [-half, 0, 0])
  if (tower) {
    machineRoom(k)
    towerObjects(k)
  } else {
    concourseSides(k)
    mainGates(k)
    hallObjects(k, caseId)
    fern(k, -5.41, -6.24, 1.12)
    fern(k, 5.93, 5.17, 1.33)
    if (caseId === 'silver') silverTrace(k)
  }
  return k.finish()
}

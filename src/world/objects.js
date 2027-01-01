import { LatheGeometry, Vector2 } from 'three'
import { dice, texture } from './masonry.js'
import { dial, departure, enamel, page } from './paint.js'

export const STEEL = '#202e38',
  DARK = '#141f2b',
  TRIM = '#cca261',
  BRONZE = '#926235'
export const IVORY = '#e2d3bb',
  MAHOGANY = '#5b3024',
  WALNUT = '#81503a',
  LAMP = '#fff4cc'
const LEATHER = '#563126',
  OXBLOOD = '#84282a'
const half = Math.PI / 2
const TAU = Math.PI * 2

export function fixture(k, x, y, z, s = 1) {
  k.at(x, y, z, 0, () => {
    k.post(0, 0.327 * s, 0, 0.033 * s, 0.147 * s, BRONZE, 'gold', 0.111 * s, 8)
    k.post(0, 0.26 * s, 0, 0.088 * s, 0.086 * s, DARK, 'iron', 0.243 * s, 8)
    k.post(0, 0.205 * s, 0, 0.254 * s, 0.037 * s, TRIM, 'gold', 0.257 * s, 8)
    k.post(0, 0, 0, 0.209 * s, 0.394 * s, '#ffd895', 'light', 0.129 * s, 8)
    k.ball(0, 0, 0, 0.158 * s, 0.196 * s, 0.158 * s, LAMP, 'light')
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4
      k.at(0, 0, 0, angle, () => {
        k.beam([0, 0.192 * s, 0.215 * s], [0, -0.197 * s, 0.135 * s], 0.021 * s, DARK, 'iron')
      })
    }
    k.post(0, -0.201 * s, 0, 0.153 * s, 0.027 * s, TRIM, 'gold', 0.153 * s, 8)
    k.post(0, -0.257 * s, 0, 0.135 * s, 0.09 * s, DARK, 'iron', 0.062 * s, 8)
    k.ball(0, -0.339 * s, 0, 0.047 * s, 0.074 * s, 0.047 * s, TRIM, 'gold')
    k.lamp(0, 0, 0.217 * s, 2.09 * s, '#ffb350', 1.11)
  })
}

function deskLamp(k, x, y, z) {
  k.at(x, y, z, 0, () => {
    k.post(0, 0.035, 0, 0.079, 0.07, TRIM, 'gold', 0.144)
    k.post(0, 0.24, 0, 0.023, 0.37, BRONZE, 'gold')
    k.ball(0, 0.41, 0, 0.082, 0.126, 0.082, LAMP, 'light')
    k.post(0, 0.418, 0, 0.096, 0.166, '#1b533f', 'iron', 0.211, 26)
    k.post(0, 0.392, 0, 0.17, 0.008, BRONZE, 'gold', 0.173, 26)
    k.post(0, 0.493, 0, 0.113, 0.017, TRIM, 'gold', 0.114, 26)
    for (const s of [-1, 1]) {
      k.ring(0.09 * s, 0.275, 0, 0.069, 0.009, TRIM, 'gold', Math.PI * 1.34, s > 0 ? -half : half, 14)
      k.beam([0, 0.191, 0], [0.159 * s, 0.323, 0], 0.017, TRIM, 'gold')
    }
    k.post(0, 0.34, 0, 0.216, 0.022, TRIM, 'gold', 0.216, 20)
    k.post(0, 0.52, 0, 0.025, 0.05, TRIM, 'gold', 0.063)
    k.lamp(0, 0.313, 0.176, 0.988, '#fdb95b', 1.4)
  })
}

export function nameplate(k, key, text, sub, w, h, x, y, z, bg) {
  if (!k.materials[key]) k.material(key, enamel(text, sub, bg))
  k.box(x, y, z, w + 0.085, h + 0.077, 0.075, TRIM, 'gold')
  k.sheet(x, y, z + 0.041, w, h, '#ffffff', key)
}

export function stationClock(k, r = 1.31, tower = false) {
  if (!k.materials.clock) k.material('clock', dial(), { unlit: true })
  k.disc(0, 0, 0, r * 1.065, 0.34, DARK, 'iron', 56)
  k.disc(0, 0, 0.131, r, 0.135, TRIM, 'gold', 56)
  k.ring(0, 0, 0.179, r * 0.994, 0.038 * r, BRONZE, 'gold')
  k.ring(0, 0, 0.173, r * 1.055, 0.015 * r, TRIM, 'gold')
  k.ring(0, 0, 0.198, r * 0.938, 0.016 * r, BRONZE, 'gold')
  // Clip the square canvas with a circular face using a thin cylinder and
  // its UV-mapped top. Mirroring a window does not mirror the time.
  k.at(0, 0, 0, [0, 0, half], () => k.disc(0, 0, 0.209, r * 0.926, 0.007, '#ffffff', 'clock', 64))
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    k.disc(Math.sin(a) * r * 1.016, Math.cos(a) * r * 1.016, 0.191, 0.013 * r, 0.031, TRIM, 'gold', 8)
  }
  k.disc(0, 0, 0.269, 0.072 * r, 0.12, DARK, 'iron')
  k.disc(0, 0, 0.343, 0.044 * r, 0.042, TRIM, 'gold')
  const hands = [
    [17 / 60, 0.79, 0.024, 0.24],
    [(10 + 17 / 60) / 12, 0.56, 0.043, 0.296],
  ]
  for (const [t, len, width, d] of hands) {
    k.at(0, 0, d, [0, 0, -TAU * t], () => {
      k.box(0, (len - 0.24) * 0.5 * r, 0, width * r, (len + 0.24) * r, 0.034, '#14191b', 'matte')
      k.disc(0, -0.205 * r, 0, 0.046 * r, 0.047, '#14191b', 'matte', 16)
      k.box(0, (len - 0.078) * r, 0, width * 2.1 * r, 0.087 * r, 0.047, '#14191b', 'matte', [0, 0, Math.PI / 4])
    })
  }
  if (tower) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      k.at(0, 0, 0, [0, 0, a], () => {
        k.box(0, r * 1.12, 0, 0.23, 1.18, 0.36, STEEL, 'iron')
        k.box(0, r * 1.105, 0.187, 0.048, 0.9, 0.034, TRIM, 'gold')
        k.disc(0, r * 1.155, 0.223, 0.112, 0.086, BRONZE, 'gold', 8)
      })
    }
  }
}

function ticketDesk(k, caseId) {
  k.at(-5.78, 0, -1.6, half, () => {
    k.box(0, 0.56, 0, 4.95, 1.12, 2.15, MAHOGANY, 'wood')
    for (const [y, h] of [
      [0.12, 0.12],
      [0.9, 0.082],
      [1.03, 0.08],
      [3.25, 0.19],
      [3.42, 0.13],
      [3.68, 0.17],
      [3.8, 0.091],
    ]) {
      k.box(0, y, 0, 5.07, h, 2.38, y > 3 ? STEEL : WALNUT, y > 3 ? 'iron' : 'wood')
      k.box(0, y + h / 2, 0, 5.1, 0.023, 2.4, TRIM, 'gold')
    }
    k.box(0, 2, -0.97, 4.96, 3.52, 0.155, DARK, 'wood')
    // Fascia wraps both ends of the mahogany booth.
    for (const s of [-1, 1]) {
      k.at(2.466 * s, 0, 0, s * half, () => {
        k.box(0, 3.461, 0.073, 2.37, 0.717, 0.183, STEEL, 'iron')
        nameplate(k, 'ticketEnd', '售票', 'TICKETS', 1.736, 0.51, 0, 3.469, 0.168)
        k.box(0, 2.133, 0, 1.834, 2.076, 0.091, '#23413b', 'wood')
        for (const x of [-0.781, 0.781]) {
          k.box(x, 2.178, 0.072, 0.142, 2.093, 0.158, WALNUT, 'wood')
          k.box(x, 2.178, 0.157, 0.042, 2.092, 0.021, BRONZE, 'gold')
          k.box(x, 1.211, 0.081, 0.196, 0.195, 0.176, TRIM, 'gold')
        }
        k.ring(0, 2.413, 0.08, 0.731, 0.041, TRIM, 'gold', Math.PI, 0, 24)
        for (let j = -2; j <= 2; j++) {
          const x = j * 0.239,
            h = 1.321 + Math.sqrt(0.731 ** 2 - x * x)
          k.box(x, 1.1 + h / 2, 0.069, 0.024, h, 0.039, BRONZE, 'gold')
        }
        k.box(0, 2.411, 0.086, 1.449, 0.057, 0.062, TRIM, 'gold')
        k.box(0, 1.08, 0.084, 2.13, 0.092, 0.183, BRONZE, 'gold')
      })
    }
    k.box(0, 3.917, 0, 4.632, 0.182, 2.114, MAHOGANY, 'wood')
    k.box(0, 4.063, 0, 4.474, 0.107, 1.934, DARK, 'iron')
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        k.post(s * 2.284, 4.075, 0.909 * t, 0.047, 0.44, BRONZE, 'gold', 0.105)
        k.ball(s * 2.284, 4.326, 0.909 * t, 0.073, 0.146, 0.073, TRIM, 'gold')
      }
      k.box(0, 4.143, 0.888 * s, 4.39, 0.034, 0.024, TRIM, 'gold')
    }
    for (let i = -3; i <= 3; i++) {
      k.box(i * 0.67, 0.493, 1.08, 0.58, 0.64, 0.043, WALNUT, 'wood')
      k.box(i * 0.67, 0.493, 1.107, 0.48, 0.53, 0.026, MAHOGANY, 'wood')
      k.box(i * 0.67, 2.047, -0.84, 0.624, 1.58, 0.08, '#5a402e', 'wood')
      for (let j = 0; j < 5; j++) k.box(i * 0.67, 1.37 + j * 0.31, -0.779, 0.35, 0.084, 0.051, TRIM, 'gold')
    }
    for (const i of [-2.32, -0.82, 0.82, 2.32]) {
      k.post(i, 2.15, 0.78, 0.076, 2.22, MAHOGANY, 'wood')
      for (const y of [1.19, 1.38, 2.96, 3.12]) k.post(i, y, 0.78, 0.107, 0.084, TRIM, 'gold')
    }
    for (const i of [-1.57, 0, 1.57]) {
      k.ring(i, 2.33, 0.78, 0.731, 0.053, TRIM, 'gold', Math.PI)
      for (let n = -3; n <= 3; n++) {
        const x = i + n * 0.184
        const bottom = Math.abs(n) < 2 ? 1.51 : 1.12
        const top = 2.33 + Math.sqrt(0.731 ** 2 - (n * 0.184) ** 2)
        k.post(x, (bottom + top) / 2, 0.78, 0.015, top - bottom, TRIM, 'gold', 0.015, 7)
      }
      for (const y of [1.5, 2.34]) k.box(i, y, 0.78, 1.46, 0.033, 0.064, BRONZE, 'gold')
      k.disc(i, 2.36, 0.82, 0.164, 0.025, TRIM, 'gold', 16)
      k.disc(i, 2.36, 0.84, 0.125, 0.025, DARK, 'iron', 16)
      k.ring(i, 2.34, 0.864, 0.346, 0.018, TRIM, 'gold', Math.PI, 0, 16)
      for (let n = 1; n < 8; n++) {
        const a = (n * Math.PI) / 8
        k.beam(
          [i + 0.157 * Math.cos(a), 2.34 + 0.157 * Math.sin(a), 0.866],
          [i + 0.718 * Math.cos(a), 2.34 + 0.718 * Math.sin(a), 0.866],
          0.019,
          TRIM,
          'gold'
        )
      }
      fixture(k, i, 2.72, 0.21, 0.8)
    }
    k.box(0, 3.462, 1.114, 4.81, 0.75, 0.2, STEEL, 'iron')
    nameplate(k, 'tickets', '售 票 处', 'T I C K E T S', 2.35, 0.612, 0, 3.469, 1.218)
    k.box(0, 1.092, 1, 4.94, 0.091, 0.72, WALNUT, 'wood')
    k.box(0, 1.135, 1.345, 4.95, 0.022, 0.034, TRIM, 'gold')
    k.at(0.03, 1.142, 1.15, -0.17, () => {
      k.box(0, 0, 0, 0.33, 0.007, 0.175, '#ffebb8')
      for (const x of [-0.13, 0.09]) k.box(x, 0.005, 0, 0.012, 0.005, 0.165, OXBLOOD)
      for (const z of [-0.051, -0.037, -0.019, 0.053]) k.box(-0.024, 0.005, z, 0.14, 0.005, 0.005, MAHOGANY)
      k.post(0.124, 0.005, 0.017, 0.022, 0.005, BRONZE, 'matte')
    })
    if (caseId === 'letter') {
      k.at(-0.116, 1.177, 1.139, -0.25, () => {
        k.box(0, 0, 0, 0.245, 0.016, 0.048, STEEL, 'iron')
        k.box(0, 0.036, 0, 0.245, 0.016, 0.048, TRIM, 'gold', [0, 0, -0.146])
        k.disc(0.097, 0.018, 0.028, 0.016, 0.019, TRIM, 'gold', 10)
        k.post(0.095, 0.014, 0, 0.014, 0.032, DARK, 'iron')
      })
    } else {
      if (!k.materials.waybill) k.material('waybill', page())
      k.at(0.412, 1.488, 0.814, [0, 0, 0.046], () => {
        k.box(0, 0, 0, 0.369, 0.447, 0.012, IVORY)
        k.sheet(0, 0, 0.009, 0.359, 0.435, '#ffffff', 'waybill')
        k.box(0, 0.218, 0.025, 0.081, 0.045, 0.045, TRIM, 'gold')
      })
    }
    deskLamp(k, -1.9, 1.141, 1.02)
    deskLamp(k, 1.9, 1.141, 1.02)
  })
}

function suitcase(k, x, y, z, yaw, s = 1, caseId = null) {
  k.at(x, y, z, yaw, () => {
    k.trimmed(0, 0.326 * s, 0, 0.86 * s, 0.643 * s, 0.45 * s, 0.048 * s, LEATHER, 'wood')
    k.trimmed(0, 0.333 * s, 0, 0.871 * s, 0.055 * s, 0.459 * s, 0.019 * s, '#38221e', 'wood')
    if (caseId === 'letter') {
      k.trimmed(0, 0.342 * s, 0.042 * s, 0.865 * s, 0.047 * s, 0.422 * s, 0.021 * s, DARK, 'matte')
      k.at(0.074, 0.356, 0.183, -0.18, () => {
        k.post(0, 0, 0.099, 0.025, 0.291, IVORY, 'matte', 0.026, 16, [0, 0, half])
        k.box(0.035, 0.003, 0.082, 0.146, 0.009, 0.157, '#ffdaab')
      })
    }
    for (const a of [-1, 1]) {
      k.trimmed(a * 0.262 * s, 0.326 * s, 0, 0.063 * s, 0.659 * s, 0.469 * s, 0.018 * s, '#361f1c', 'wood')
      k.trimmed(a * 0.262 * s, 0.376 * s, 0.24 * s, 0.091 * s, 0.094 * s, 0.018 * s, 0.008 * s, TRIM, 'gold')
      k.box(a * 0.262 * s, 0.376 * s, 0.254 * s, 0.061 * s, 0.061 * s, 0.018 * s, DARK, 'matte')
      k.box(a * 0.262 * s, 0.376 * s, 0.269 * s, 0.009 * s, 0.048 * s, 0.011 * s, TRIM, 'gold')
      for (let i = 0; i < 19; i++)
        k.box(a * 0.319 * s, (0.088 + i * 0.026) * s, 0.226 * s, 0.004 * s, 0.013 * s, 0.004 * s, '#ba8258')
      for (const b of [0.069, 0.591])
        for (const d of [-1, 1]) {
          k.trimmed(a * 0.38 * s, b * s, d * 0.201 * s, 0.112 * s, 0.118 * s, 0.067 * s, 0.028 * s, BRONZE, 'gold')
          k.disc(a * 0.374 * s, b * s, 0.237 * s, 0.015 * s, 0.016 * s, TRIM, 'gold', 8)
        }
      k.post(a * 0.125 * s, 0.69 * s, 0, 0.017 * s, 0.097 * s, BRONZE, 'gold')
    }
    k.trimmed(0, 0.737 * s, 0, 0.29 * s, 0.046 * s, 0.065 * s, 0.018 * s, LEATHER, 'wood')
    if (caseId === 'silver') {
      k.box(0, 0.329 * s, 0, 0.047 * s, 0.664 * s, 0.483 * s, '#8f392c')
      k.disc(0, 0.358 * s, 0.253 * s, 0.081 * s, 0.041 * s, OXBLOOD, 'wood', 11)
      k.ring(0, 0.358 * s, 0.278 * s, 0.059 * s, 0.006, BRONZE, 'gold', TAU, 0, 17)
      k.ball(0, 0.361, 0.277, 0.018, 0.042, 0.005, '#bd7143', 'gold', [0, 0, -0.34])
      k.disc(0.332, 0.064, 0.244, 0.008, 0.013, DARK, 'matte', 6)
      k.box(0.089, 0.659, 0.081, 0.055, 0.017, 0.058, '#cbe4f0', 'light', [0, 0.476, 0])
    } else if (caseId === 'job') {
      k.at(-0.119, 0.484, 0.284, [0, 0, -0.438], () => {
        k.box(0, 0, 0, 0.124, 0.196, 0.021, TRIM, 'gold')
        k.disc(0, 0.061, 0.012, 0.014, 0.016, DARK, 'iron', 8)
        k.ring(0, 0.114, 0.008, 0.061, 0.004, TRIM, 'gold', TAU, 0, 16)
        for (const y of [-0.028, -0.061]) k.box(0, y, 0.014, 0.084, 0.008, 0.01, LEATHER)
      })
    }
  })
}

function paperAndBench(k, caseId) {
  k.at(4.29, 0, 1, 0, () => {
    for (const x of [-1.38, 1.38]) {
      for (const z of [-0.27, 0.27]) k.post(x, 0.255, z, 0.046, 0.5, STEEL, 'iron', 0.066, 8)
      k.box(x, 0.439, 0, 0.105, 0.076, 0.83, STEEL, 'iron')
      k.box(x, 0.805, -0.308, 0.087, 0.804, 0.079, STEEL, 'iron', [-0.14, 0, 0])
      k.trimmed(x, 0.722, 0, 0.107, 0.062, 0.68, 0.027, MAHOGANY, 'wood')
      k.at(x, 0.656, 0.098, [0, half, 0], () => {
        k.ring(0, 0, 0, 0.183, 0.024, BRONZE, 'gold', Math.PI * 1.67, -0.39, 18)
        k.ring(-0.075, 0, 0, 0.092, 0.016, STEEL, 'iron', Math.PI * 1.83, 0.1, 12)
      })
      for (const z of [-0.27, 0.27]) k.post(x, 0.048, z, 0.061, 0.087, BRONZE, 'gold', 0.089, 10)
      for (let j = 0; j < 4; j++) k.disc(x, 0.644 + j * 0.143, -0.199 - j * 0.023, 0.021, 0.019, TRIM, 'gold', 8)
      k.post(x, 0.579, 0.268, 0.029, 0.32, TRIM, 'gold')
      k.ball(x, 1.202, -0.375, 0.067, 0.097, 0.067, TRIM, 'gold')
    }
    for (let i = 0; i < 5; i++) {
      k.trimmed(0, 0.51, -0.27 + i * 0.14, 3.16, 0.076, 0.123, 0.014, WALNUT, 'wood')
      if (i < 4)
        k.trimmed(0, 0.647 + i * 0.143, -0.244 - i * 0.023, 3.16, 0.123, 0.068, 0.019, WALNUT, 'wood', [-0.14, 0, 0])
    }
  })
  suitcase(k, 2.72, 0, 1.75, -0.19, 1, caseId)
  k.at(-3.28, 0, 3.35, 0.2, () => {
    k.post(0, 0.066, 0, 0.26, 0.132, STEEL, 'iron', 0.419)
    k.post(0, 0.45, 0, 0.054, 0.8, STEEL, 'iron', 0.101)
    for (const y of [0.163, 0.249, 0.676]) k.post(0, y, 0, 0.116, 0.04, TRIM, 'gold')
    k.post(0, 0.8, 0, 0.669, 0.091, WALNUT, 'wood', 0.627, 28)
    k.post(0, 0.847, 0, 0.674, 0.019, TRIM, 'gold', 0.674, 28)
    k.post(0, 0.868, 0, 0.64, 0.024, '#243e36', 'matte', 0.64, 28)
    k.at(0.11, 0.897, 0.138, -0.112, () => {
      k.box(0, 0, 0, 0.526, 0.021, 0.312, '#fff1c9')
      for (const s of [-1, 1]) k.beam([s * 0.25, 0.012, -0.151], [0, 0.012, 0.03], 0.008, '#917457')
      k.post(0, 0.024, 0.031, 0.051, 0.022, OXBLOOD, 'wood')
      k.post(0, 0.036, 0.031, 0.026, 0.009, TRIM, 'gold', 0.026, 6)
    })
    if (caseId === 'silver') {
      k.material(
        'sketch',
        texture(480, 320, (c, w, h) => {
          c.fillStyle = '#eed5a9'
          c.fillRect(0, 0, w, h)
          c.strokeStyle = '#724528'
          c.lineWidth = 5
          c.strokeRect(51, 85, 215, 146)
          c.strokeRect(55, 193, 211, 38)
          c.beginPath()
          c.moveTo(51, 85)
          c.lineTo(96, 47)
          c.lineTo(312, 47)
          c.lineTo(266, 85)
          c.moveTo(312, 47)
          c.lineTo(312, 194)
          c.lineTo(266, 231)
          c.stroke()
          c.fillStyle = '#724528'
          c.font = 'italic 49px Georgia,serif'
          c.fillText('2.46', 332, 246)
        })
      )
      k.sheet(0.098, 0.898, -0.179, 0.462, 0.29, '#ffffff', 'sketch', [-half, 0.05, 0.076])
    }
    deskLamp(k, -0.276, 0.886, -0.234)
  })
  // Brass luggage trolley near the writing table.
  k.at(-5.15, 0, 3.86, -0.26, () => {
    for (const x of [-0.56, 0.56]) {
      for (const z of [-0.35, 0.35]) k.disc(x, 0.174, z, 0.16, 0.102, STEEL, 'iron', 14)
      k.post(x, 0.942, -0.31, 0.029, 1.37, TRIM, 'gold')
    }
    k.box(0, 0.342, 0, 1.36, 0.136, 1, MAHOGANY, 'wood')
    k.box(0, 1.624, -0.31, 1.18, 0.054, 0.064, TRIM, 'gold')
    suitcase(k, -0.14, 0.414, 0.06, 0.04, 0.98)
    suitcase(k, -0.097, 1.079, 0.02, -0.05, 0.67)
  })
}

function poster(k, caseId) {
  k.at(4.5, 0, -4.45, -0.29, () => {
    k.material('poster', departure(caseId))
    for (const x of [-0.9, 0.9]) {
      k.post(x, 1.38, 0, 0.057, 2.76, STEEL, 'iron')
      k.post(x, 0.167, 0, 0.113, 0.277, STEEL, 'iron', 0.18)
      k.post(x, 0.348, 0, 0.138, 0.099, TRIM, 'gold')
      k.ball(x, 2.775, 0, 0.081, 0.16, 0.081, TRIM, 'gold')
    }
    k.box(0, 1.652, 0, 1.867, 1.988, 0.17, WALNUT, 'wood')
    k.sheet(0, 1.652, 0.089, 1.72, 1.89, '#ffffff', 'poster')
    k.box(0, 2.694, 0, 2.01, 0.106, 0.265, STEEL, 'iron')
    k.box(0, 2.752, 0, 2.04, 0.017, 0.271, TRIM, 'gold')
    k.box(0, 2.797, 0.141, 0.065, 0.094, 0.371, TRIM, 'gold')
    k.post(0, 2.643, 0.319, 0.111, 0.114, STEEL, 'iron', 0.223)
    k.lamp(0, 2.541, 0.313, 1.29)
    k.trimmed(0, 0.437, 0, 1.81, 0.431, 0.201, 0.024, MAHOGANY, 'wood')
    k.box(0, 0.429, 0.104, 1.599, 0.293, 0.038, WALNUT, 'wood')
    for (const s of [-1, 1]) {
      k.ring(0.273 * s, 2.772, 0.087, 0.264, 0.033, BRONZE, 'gold', Math.PI, 0, 16)
      k.post(0.9 * s, 2.731, 0, 0.098, 0.077, BRONZE, 'gold')
      k.post(0.9 * s, 2.634, 0, 0.081, 0.033, TRIM, 'gold')
    }
    k.disc(0, 3.012, 0, 0.115, 0.12, DARK, 'iron', 16)
    k.ring(0, 3.012, 0.061, 0.104, 0.017, TRIM, 'gold', TAU, 0, 16)
    if (caseId === 'silver') {
      k.at(-0.655, 0.632, 0.132, [0, 0, 0.093], () => {
        k.sheet(0, 0, 0, 0.359, 0.435, '#ffffff', 'waybill')
        k.box(0, 0.17, 0.016, 0.058, 0.043, 0.024, BRONZE, 'gold')
      })
    }
  })
}

export function hallObjects(k, caseId) {
  ticketDesk(k, caseId)
  paperAndBench(k, caseId)
  poster(k, caseId)
  k.at(0, 0, -7.675, 0, () => {
    k.trimmed(0, 0.489, 0, 2.746, 0.979, 0.481, 0.036, MAHOGANY, 'wood')
    k.trimmed(0, 1.041, 0, 2.896, 0.143, 0.614, 0.019, WALNUT, 'wood')
    k.box(0, 0.974, 0.274, 2.889, 0.041, 0.071, TRIM, 'gold')
    k.box(0, 0.098, 0.241, 2.795, 0.149, 0.09, MAHOGANY, 'wood')
    for (const s of [-1, 1]) {
      k.box(s * 0.645, 0.548, 0.249, 1.199, 0.697, 0.031, WALNUT, 'wood')
      k.box(s * 0.645, 0.548, 0.27, 1.054, 0.559, 0.018, MAHOGANY, 'wood')
      k.disc(s * 0.208, 0.549, 0.286, 0.047, 0.038, BRONZE, 'gold', 12)
      k.ball(s * 0.208, 0.549, 0.334, 0.037, 0.037, 0.042, TRIM, 'gold')
      for (const y of [0.348, 0.738]) k.box(s * 1.233, y, 0.277, 0.119, 0.061, 0.026, BRONZE, 'gold')
    }
    if (caseId === 'letter') {
      nameplate(k, 'interlock', 'LINE   IV', 'INTERLOCK   ·   18', 1.59, 0.427, 0, 0.53, 0.403, '#765223')
    } else {
      k.material('slip', page())
      k.box(0, 1.135, 0, 0.821, 0.061, 0.46, LEATHER, 'wood')
      k.sheet(0, 1.174, 0, 0.781, 0.433, '#ffffff', 'slip', [-half, 0, 0])
      k.sheet(0.347, 1.379, 0.091, 0.471, 0.518, '#ffffff', 'slip', [0, 0, 0.051])
      k.box(0.347, 1.612, 0.099, 0.094, 0.052, 0.028, TRIM, 'gold')
      k.box(0.347, 1.356, 0.057, 0.501, 0.594, 0.04, WALNUT, 'wood')
    }
  })
  k.at(0, 4.2, -7.9, 0, () => {
    for (const s of [-1, 1]) {
      k.post(s * 0.52, 4.095, 0, 0.038, 5.72, DARK, 'iron')
      for (const y of [2.26, 4.642, 6.804]) {
        k.post(s * 0.52, y, 0, 0.077, 0.143, STEEL, 'iron', 0.077, 8)
        k.post(s * 0.52, y + 0.07, 0, 0.079, 0.023, TRIM, 'gold', 0.079, 8)
      }
      k.beam([s * 0.54, 2.26, 0], [s * 1.22, 0.602, 0], 0.077, TRIM, 'gold', true)
      k.ring(s * 0.96, 1.17, 0, 0.274, 0.027, TRIM, 'gold', TAU, 0, 24)
    }
    k.box(0, 6.893, 0, 1.531, 0.207, 0.281, STEEL, 'iron')
    k.box(0, 6.796, 0, 1.549, 0.027, 0.293, TRIM, 'gold')
    k.box(0, 2.205, 0, 1.12, 0.054, 0.1, STEEL, 'iron')
    k.ring(0, 1.942, 0, 0.233, 0.027, TRIM, 'gold', TAU, 0, 24)
    k.post(0, 1.529, 0, 0.177, 0.371, STEEL, 'iron', 0.354)
    k.post(0, 1.724, 0, 0.214, 0.041, TRIM, 'gold')
    stationClock(k)
    k.post(0, -1.427, 0, 0.172, 0.162, TRIM, 'gold', 0.084)
    k.ball(0, -1.568, 0, 0.083, 0.13, 0.083, TRIM, 'gold')
  })
}

// Both the physical scraps and their inspection glints follow the same trace.
const tracePoint = (t) => [2.76 + 0.76 * t + 0.053 * Math.sin(16 * t), 0.006, 2.097 + 0.641 * t]
const scraps = (() => {
  const random = dice(77)
  return Array.from({ length: 35 }, () => {
    const t = random()
    const [x, , z] = tracePoint(t)
    return [x + (random() - 0.5) * 0.22, 0.012 + random() * 0.009, z + (random() - 0.5) * 0.139]
  })
})()
export const silverGlints = new Float32Array(scraps.filter((_, i) => i % 4 === 1).flat())

export function silverTrace(k) {
  const random = dice(204)
  for (const [i, [x, y, z]] of scraps.entries()) {
    const w = 0.008 + random() * 0.018,
      length = 0.012 + random() * 0.017
    k.at(x, y, z, random() * Math.PI, () => {
      k.box(0, 0, 0, w, 0.002, length, ['#fff5d8', '#c5dde8', '#7d9caf'][i % 3], 'light', [0.35, 0, 0.133])
      k.box(0, 0.001, -length * 0.58, w * 0.77, 0.002, length * 0.55, '#eaf6ff', 'light', [-0.664, 0.05, 0.173])
    })
  }
  for (let i = 0; i < 31; i++) {
    const a = tracePoint(i / 31),
      b = tracePoint((i + 1) / 31)
    k.beam(a, b, 0.006 + 0.006 * random(), '#583520', 'matte')
    if (i % 5 === 2) {
      k.beam(a, [a[0] + 0.055, 0.006, a[2] - 0.03], 0.005, '#684530', 'matte')
    }
  }
  const [x, , z] = tracePoint(1)
  k.beam([x + 0.01, 0.006, z - 0.155], [x, 0.006, z + 0.177], 0.012, '#311e15', 'matte')
  k.beam([x, 0.006, z + 0.177], [x - 0.034, 0.006, z + 0.262], 0.007, '#452615', 'matte')
}

function gear(k, r, teeth, metal, mark = false) {
  k.ring(0, 0, 0, r * 0.91, 0.089 * r, metal, 'gold', TAU, 0, teeth * 2)
  k.ring(0, 0, 0.081 * r, r * 0.88, 0.014 * r, TRIM, 'gold', TAU, 0, teeth * 2)
  k.disc(0, 0, 0, 0.236 * r, 0.217 * r, metal, 'gold', 32)
  k.disc(0, 0, 0.105 * r, 0.142 * r, 0.085 * r, STEEL, 'iron', 16)
  k.disc(0, 0, 0.163 * r, 0.09 * r, 0.067 * r, TRIM, 'gold', 8)
  for (let i = 0; i < teeth; i++) {
    const a = (TAU * i) / teeth
    k.at(0, 0, 0, [0, 0, a], () => {
      k.box(0, r, 0, (r * 2.67) / teeth, 0.139 * r, 0.134 * r, metal, 'gold')
      if (i % 4 === 0) {
        k.box(0, 0.534 * r, 0, 0.081 * r, 0.68 * r, 0.101 * r, metal, 'gold')
        k.disc(0, 0.91 * r, 0.089 * r, 0.026 * r, 0.027 * r, STEEL, 'iron', 8)
      }
    })
  }
  if (mark) {
    const random = dice(15)
    for (let i = 0; i < 12; i++) {
      const a = -0.63 + random() * 0.23
      k.ball(
        Math.cos(a) * r * 0.931,
        Math.sin(a) * r * 0.931,
        0.072 * r,
        0.072 * r,
        (0.019 + random() * 0.091) * r,
        0.029 * r,
        OXBLOOD,
        'wood'
      )
    }
    k.ball(0.781 * r, -0.622 * r, 0.082 * r, 0.031, 0.099, 0.026, '#952821', 'wood')
    k.disc(0.819 * r, -0.531 * r, 0.115 * r, 0.061, 0.039, BRONZE, 'gold', 24)
    k.ring(0.819 * r, -0.531 * r, 0.142 * r, 0.053, 0.006, TRIM, 'gold', TAU, 0, 20)
    for (const x of [-0.011, 0.011]) k.disc(0.819 * r + x, -0.531 * r, 0.143 * r, 0.006, 0.013, DARK, 'matte', 6)
  }
}

function drivetrain(k) {
  k.at(0, 0, -5.47, 0, () => {
    k.box(0, 0.19, 0, 4.99, 0.38, 2.81, STEEL, 'iron')
    k.box(0, 0.34, 0.012, 5, 0.051, 2.833, TRIM, 'gold')
    for (const x of [-2.19, 2.19]) {
      k.box(x, 1.88, -0.26, 0.243, 3.22, 0.55, DARK, 'iron')
      k.box(x, 1.88, 0.023, 0.154, 2.81, 0.063, BRONZE, 'gold')
      for (const y of [0.61, 3.06]) k.disc(x, y, 0.074, 0.07, 0.076, TRIM, 'gold', 8)
    }
    for (const y of [0.71, 2.86, 3.44]) k.box(0, y, -0.31, 4.5, 0.173, 0.33, STEEL, 'iron')
    for (const [x, y, z, r, n, m, mark] of [
      [-0.65, 1.59, 0.829, 1.155, 36, BRONZE, true],
      [1.288, 1.41, 0.679, 0.735, 24, TRIM],
      [0.705, 2.916, 0.551, 0.631, 20, BRONZE],
      [-1.48, 3.153, 0.415, 0.488, 16, TRIM],
    ]) {
      k.disc(x, y, (z - 0.82) / 2, 0.112, z + 0.82, STEEL, 'iron', 16)
      k.at(x, y, z, 0, () => gear(k, r, n, m, mark))
    }
    for (const s of [-1, 1]) {
      k.post(s * 1.798, 4.683, -0.858, 0.031, 8.412, DARK, 'iron')
      k.post(s * 1.798, 4.038, -0.858, 0.186, 1.016, BRONZE, 'gold')
      for (const y of [3.591, 4.503]) k.post(s * 1.798, y, -0.858, 0.209, 0.097, TRIM, 'gold')
    }
  })
}

function worktable(k, w, d) {
  k.box(0, 0.9, 0, w, 0.089, d, WALNUT, 'wood')
  k.box(0, 0.755, 0, w - 0.11, 0.218, d - 0.11, MAHOGANY, 'wood')
  k.box(0, 0.858, 0, w + 0.011, 0.017, d + 0.011, TRIM, 'gold')
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x = s * (w / 2 - 0.151),
        z = t * (d / 2 - 0.137)
      k.post(x, 0.368, z, 0.071, 0.741, MAHOGANY, 'wood', 0.052, 8)
      for (const y of [0.061, 0.598]) k.post(x, y, z, 0.079, 0.065, TRIM, 'gold', 0.079, 8)
    }
    k.box(s * w * 0.218, 0.755, d / 2 - 0.044, w * 0.413, 0.152, 0.032, WALNUT, 'wood')
    k.disc(s * w * 0.218, 0.755, d / 2 - 0.005, 0.03, 0.073, TRIM, 'gold', 12)
  }
}

function telegraph(k) {
  k.at(-4.19, 0, 1.8, half - 0.1, () => {
    worktable(k, 2.66, 1.14)
    k.box(0.01, 0.96, -0.038, 1.217, 0.038, 0.837, '#263e38')
    k.at(0, 1.012, 0, -0.041, () => {
      k.box(0, 0, 0, 0.748, 0.082, 0.38, WALNUT, 'wood')
      k.box(0, 0.041, 0, 0.678, 0.02, 0.306, TRIM, 'gold')
      for (const s of [-1, 1]) {
        k.post(s * 0.188, 0.127, 0, 0.068, 0.152, DARK, 'iron')
        k.post(s * 0.188, 0.205, 0, 0.078, 0.017, TRIM, 'gold')
      }
      k.box(0.019, 0.238, 0, 0.739, 0.038, 0.061, TRIM, 'gold', [0, 0, -0.087])
      k.post(0.342, 0.263, 0, 0.072, 0.062, DARK, 'iron')
      k.post(-0.028, 0.159, 0, 0.019, 0.233, BRONZE, 'gold')
      k.box(-0.267, 0.254, -0.137, 0.038, 0.497, 0.042, BRONZE, 'gold')
      k.disc(-0.267, 0.497, -0.149, 0.156, 0.129, TRIM, 'gold', 24)
      k.disc(-0.267, 0.497, -0.07, 0.13, 0.052, paperColor, 'matte', 24)
      k.disc(-0.267, 0.497, -0.038, 0.035, 0.052, STEEL, 'iron', 8)
    })
    k.box(0.668, 0.957, 0.121, 0.077, 0.009, 0.798, paperColor)
    k.box(0.668, 0.837, 0.513, 0.077, 0.247, 0.009, paperColor)
    k.disc(0.664, 0.761, 0.522, 0.033, 0.011, OXBLOOD, 'matte', 12)
    for (let i = 0; i < 31; i++) {
      k.box(0.653, 0.962, -0.23 + i * 0.023, i % 4 === 0 ? 0.031 : 0.008, 0.006, 0.008, '#372421')
      if (i % 3 === 0) k.box(0.684, 0.962, -0.23 + i * 0.023, 0.011, 0.006, 0.008, '#372421')
    }
    deskLamp(k, -0.924, 0.946, -0.179)
    k.box(1.053, 0.976, -0.228, 0.244, 0.067, 0.297, OXBLOOD, 'wood', [0, 0.237, 0])
  })
}

const paperColor = '#fae0b9'
function ledger(k) {
  k.at(3.02, 0, 2.43, -0.065, () => {
    worktable(k, 1.68, 1.04)
    k.material('ledger', page())
    k.at(-0.133, 0.969, 0.066, -0.154, () => {
      for (const s of [-1, 1]) {
        k.box(s * 0.213, 0, 0, 0.423, 0.054, 0.558, LEATHER, 'wood')
        k.box(s * 0.207, 0.042, 0, 0.404, 0.054, 0.538, paperColor)
        k.sheet(s * 0.207, 0.071, 0, 0.404, 0.533, '#ffffff', 'ledger', [-half, 0, 0])
      }
      k.box(0, 0.069, 0, 0.017, 0.014, 0.536, BRONZE)
      k.box(0.173, 0.073, 0.143, 0.024, 0.008, 0.386, OXBLOOD)
    })
    k.post(0.484, 1.017, -0.033, 0.068, 0.154, DARK, 'iron', 0.088)
    k.post(0.484, 1.103, -0.033, 0.063, 0.022, TRIM, 'gold')
    k.beam([0.484, 1.103, -0.033], [0.58, 1.33, -0.047], 0.017, LEATHER, 'wood')
    k.ball(0.58, 1.33, -0.047, 0.041, 0.126, 0.016, paperColor, 'matte', [0, 0, -0.337])
    deskLamp(k, -0.571, 0.946, -0.28)
  })
}

function overcoat(k) {
  k.at(4.28, 0, -2.59, -0.48, () => {
    k.post(0, 0.061, 0, 0.226, 0.121, STEEL, 'iron', 0.373)
    k.post(0, 1.04, -0.146, 0.039, 2.068, WALNUT, 'wood')
    k.ball(0, 2.139, -0.146, 0.067, 0.115, 0.067, TRIM, 'gold')
    for (const s of [-1, 1]) {
      k.beam([0, 1.756, -0.146], [s * 0.373, 2.016, -0.146], 0.043, BRONZE, 'gold', true)
      k.ball(s * 0.373, 2.016, -0.146, 0.043, 0.043, 0.043, TRIM, 'gold')
    }
    k.at(0.046, 0, 0.114, 0.071, () => {
      const blue = '#1c3150'
      // An oval coat hem, tapered shoulders and dropped, piped sleeves.
      const g = k.geometry(
        'uniform',
        () =>
          new LatheGeometry(
            [
              [0.02, 0.478],
              [0.345, 0.473],
              [0.34, 0.57],
              [0.188, 1.163],
              [0.223, 1.472],
              [0.315, 1.633],
              [0.192, 1.711],
              [0.075, 1.728],
            ].map((p) => new Vector2(...p)),
            16
          )
      )
      k.add(g, 0, 0, 0, 1, 1, 0.664, blue, 'matte')
      for (const s of [-1, 1]) {
        k.at(s * 0.281, 1.281, 0, [0.047, 0, s * 0.157], () => {
          k.post(0, 0, 0, 0.099, 0.742, blue, 'matte', 0.072)
          k.ball(0, 0.343, 0, 0.105, 0.12, 0.106, blue)
          for (const y of [-0.31, -0.28]) k.post(0, y, 0, 0.081, 0.015, TRIM, 'gold')
          k.box(s * -0.046, 0.454, 0, 0.164, 0.031, 0.157, BRONZE, 'gold', [0, 0, -s * 0.117])
        })
        k.box(s * 0.094, 1.549, 0.147, 0.089, 0.401, 0.031, '#344d69', 'matte', [0, 0, -s * 0.474])
        for (let i = 0; i < 4; i++) k.disc(s * 0.063, 1.043 + i * 0.104, 0.165, 0.017, 0.022, TRIM, 'gold', 8)
      }
      k.post(0, 1.723, 0, 0.126, 0.134, blue, 'matte', 0.171)
      k.post(0, 1.79, 0, 0.129, 0.013, TRIM, 'gold')
      k.box(-0.112, 1.493, 0.174, 0.094, 0.027, 0.012, OXBLOOD)
      k.disc(-0.331, 0.992, 0.084, 0.024, 0.012, TRIM, 'gold', 16)
      k.beam([0.331, 0.994, 0.08], [0.348, 0.951, 0.086], 0.006, IVORY)
      k.beam([0.348, 0.951, 0.086], [0.337, 0.917, 0.089], 0.006, IVORY)
      k.ball(0.155, 0.5, 0.195, 0.033, 0.017, 0.016, OXBLOOD)
    })
  })
}

export function towerObjects(k) {
  k.at(0, 4.43, -8.89, 0, () => stationClock(k, 3.69, true))
  drivetrain(k)
  telegraph(k)
  ledger(k)
  overcoat(k)
}

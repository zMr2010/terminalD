import { texture, dice } from './masonry.js'

const TAU = Math.PI * 2
const paper = '#f5e9c3'
const ivory = '#fff8dd'
const gold = '#debb77'
const ink = '#153135'
const strokeCircle = (ctx, x, y, r) => {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.stroke()
}

export function dial() {
  return texture(1024, 1024, (c, w) => {
    const random = dice(39)
    const center = w / 2
    c.translate(center, center)
    const fill = c.createRadialGradient(-100, -180, 0, 0, 0, center)
    fill.addColorStop(0, '#fffce9')
    fill.addColorStop(0.76, '#fff2c9')
    fill.addColorStop(1, '#b98954')
    c.fillStyle = fill
    c.fillRect(-center, -center, w, w)
    c.strokeStyle = '#725231'
    for (const r of [497, 478, 433, 426, 302, 294, 282, 121, 84]) {
      c.lineWidth = r === 433 || r === 302 ? 6 : 2
      strokeCircle(c, 0, 0, r)
    }
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#493a2f'
    c.font = 'bold 94px "Times New Roman", serif'
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    for (let i = 0; i < 60; i++) {
      c.fillStyle = '#35281e'
      c.fillRect(i % 5 === 0 ? -6 : -2, -475, i % 5 === 0 ? 12 : 4, i % 5 === 0 ? 36 : 18)
      if (i % 5 === 0) {
        c.fillText(numerals[i / 5], 0, -357)
        c.fillStyle = '#bd8840'
        c.beginPath()
        c.moveTo(-12, -182)
        c.lineTo(0, -270)
        c.lineTo(12, -182)
        c.lineTo(0, -123)
        c.fill()
      }
      c.rotate(TAU / 60)
    }
    c.fillStyle = '#715038'
    c.font = 'bold 33px Georgia,serif'
    c.fillText('E L M', 0, -165)
    c.font = 'italic 24px Georgia,serif'
    c.fillText('Terminus', 0, 173)
    for (let i = 0; i < 5400; i++) {
      c.fillStyle = random() > 0.5 ? '#bf84451c' : '#ffffff27'
      c.fillRect((random() - 0.5) * w, (random() - 0.5) * w, random() * 3, 1)
    }
  })
}

function type(ctx, content, size, x, y, color = paper, face = 'Georgia, "Songti SC", serif') {
  ctx.font = 'bold ' + size + 'px ' + face
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(content, x, y)
}

export function enamel(text, sub, bg = ink) {
  return texture(1024, 256, (c, w, h) => {
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    c.strokeStyle = gold
    c.lineWidth = 5
    c.strokeRect(13, 13, w - 26, h - 26)
    c.lineWidth = 2
    c.strokeRect(24, 24, w - 48, h - 48)
    for (const x of [57, w - 57]) {
      strokeCircle(c, x, h / 2, 15)
      c.fillStyle = gold
      c.fillRect(x - 7, h / 2 - 7, 14, 14)
    }
    type(c, text, sub ? 90 : 103, w / 2, sub ? 102 : 132, ivory)
    if (sub) type(c, sub, 39, w / 2, 186, gold)
  })
}

export function departure(caseId) {
  return texture(640, 704, (c, w, h) => {
    c.fillStyle = ink
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#852f2a'
    c.fillRect(21, 22, w - 42, 117)
    c.strokeStyle = gold
    c.lineWidth = 6
    c.strokeRect(10, 10, w - 20, h - 20)
    if (caseId === 'job') {
      type(c, '换 班 通 告', 58, 320, 82, ivory)
      type(c, 'S H I F T    N O T I C E', 35, 320, 212, gold)
      type(c, 'A   B   C', 81, 320, 336)
      type(c, '白 榆 总 站', 46, 320, 543)
      type(c, 'E L M   T E R M I N U S', 32, 320, 620, gold)
      return
    }
    type(c, '末 班 列 车', 58, 320, 82, ivory)
    type(c, 'L A S T   D E P A R T U R E', 31, 320, 187, gold)
    c.fillStyle = '#0c1b1a'
    c.fillRect(34, 237, 566, 142)
    type(c, '22:30', 106, 213, 318)
    if (caseId === 'letter') {
      c.save()
      c.translate(498, 318)
      c.rotate(-0.075)
      c.fillStyle = '#d5b77a'
      c.fillRect(-91, -72, 182, 132)
      type(c, '04', 106, 0, 0, '#492927')
      c.restore()
    } else type(c, '04', 106, 498, 318, '#ffce6e')
    type(c, 'TIME', 31, 213, 422, gold)
    type(c, 'PLATFORM', 31, 498, 422, gold)
    c.strokeStyle = '#9e8c68'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(385, 237)
    c.lineTo(385, 455)
    c.stroke()
    c.beginPath()
    c.moveTo(38, 485)
    c.lineTo(602, 485)
    c.stroke()
    type(c, '白 榆 总 站', 46, 320, 543)
    type(c, 'E L M   T E R M I N U S', 32, 320, 620, gold)
  })
}

export function page() {
  return texture(512, 640, (c, w, h) => {
    const random = dice(219)
    c.fillStyle = '#f4ddb2'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#ae8b61'
    c.lineWidth = 3
    c.strokeRect(22, 23, w - 44, h - 46)
    type(c, 'ELM TERMINUS', 36, w / 2, 61, '#684b35')
    type(c, 'N I G H T    R E G I S T E R', 19, w / 2, 100, '#8c6444')
    c.lineWidth = 1.8
    for (const x of [110, 340]) {
      c.beginPath()
      c.moveTo(x, 120)
      c.lineTo(x, h - 38)
      c.stroke()
    }
    for (let i = 0; i < 15; i++) {
      const y = 123 + 32 * i
      c.strokeStyle = '#9e8c75'
      c.beginPath()
      c.moveTo(36, y)
      c.lineTo(476, y)
      c.stroke()
      if (i > 11) break
      c.strokeStyle = '#523d33'
      for (const x of [42, 118, 348]) {
        c.beginPath()
        for (let j = 0; j < 22; j++) c.lineTo(x + j * (x === 42 ? 2.2 : x === 118 ? 6 : 4), y + 7 + random() * 16)
        c.stroke()
      }
    }
    c.strokeStyle = '#983f2e'
    c.lineWidth = 6
    strokeCircle(c, 397, 538, 46)
    c.lineWidth = 2
    strokeCircle(c, 397, 538, 36)
  })
}

// The floor texture carries joints, marquetry, contact shadows and low-frequency
// bounced light. Directional shadow edges remain real 3D geometry.
export function parquet(room, tower) {
  return texture(2048, 2048, (c, w, h) => {
    const random = dice(13)
    const [rx, rz] = room.extent
    c.translate(w / 2, h / 2)
    c.scale(w / (2 * rx), h / (2 * rz))
    c.fillStyle = '#473d34'
    c.fillRect(-rx, -rz, 2 * rx, 2 * rz)
    function carpet(x, y, width, depth) {
      c.save()
      c.translate(x, y)
      const plankWidth = 0.235
      for (let i = 0; i < width / plankWidth; i++) {
        for (let z = -random() * 1.8; z < depth; ) {
          const l = 1.5 + random()
          c.fillStyle = ['#845e43', '#72543f', '#80634c', '#83583e', '#916e55', '#91664c'][Math.floor(random() * 6)]
          const t = Math.max(0, z),
            b = Math.min(depth, z + l)
          c.fillRect(i * plankWidth + 0.005, t + 0.006, plankWidth - 0.01, b - t - 0.012)
          for (let k = 0; k < 14; k++) {
            const alpha = random() * 0.12
            c.strokeStyle = random() > 0.5 ? 'rgba(239,201,134,' + alpha + ')' : 'rgba(22,13,8,' + alpha + ')'
            const ix = (i + random()) * plankWidth
            c.lineWidth = 0.003 + random() * 0.015
            c.beginPath()
            c.moveTo(ix, t)
            c.quadraticCurveTo(ix + 0.02, (b + t) / 2, ix - 0.01, b)
            c.stroke()
          }
          z += l
        }
      }
      c.restore()
    }
    if (tower) carpet(-rx, -rz, 2 * rx, 2 * rz)
    else {
      // Octagonal slate tiles with enamel cabochons, laid straight in the
      // concourse. Oak planks sit under the seating, where iron feet catch.
      const tile = 0.825
      for (let i = -12; i < 12; i++)
        for (let j = -15; j < 15; j++) {
          const x = i * tile,
            y = j * tile
          const d = 0.12,
            s = tile - 0.008
          c.fillStyle = ['#636573', '#585c6a', '#596066', '#686675', '#5e646e'][Math.floor(random() * 5)]
          c.beginPath()
          c.moveTo(x + d, y)
          c.lineTo(x + s - d, y)
          c.lineTo(x + s, y + d)
          c.lineTo(x + s, y + s - d)
          c.lineTo(x + s - d, y + s)
          c.lineTo(x + d, y + s)
          c.lineTo(x, y + s - d)
          c.lineTo(x, y + d)
          c.closePath()
          c.fill()
          c.strokeStyle = '#f9e0b85c'
          c.lineWidth = 0.014
          c.stroke()
          c.fillStyle = '#c4b795'
          c.beginPath()
          c.moveTo(x - d, y)
          c.lineTo(x, y - d)
          c.lineTo(x + d, y)
          c.lineTo(x, y + d)
          c.fill()
          for (let n = 0; n < 5; n++) {
            c.strokeStyle = random() > 0.6 ? '#f5eee638' : '#5c53451f'
            c.lineWidth = random() * 0.01
            const xx = x + s * 0.5 + random() * 0.4,
              yy = y + random() * 0.5
            c.beginPath()
            c.moveTo(xx, yy)
            c.lineTo(xx - 0.13, yy + 0.13)
            c.lineTo(xx - 0.26, yy + 0.18)
            c.lineTo(xx - 0.36, yy + 0.33)
            c.stroke()
          }
        }
      for (const s of [-1, 1]) {
        c.fillStyle = '#6e513a'
        c.fillRect(s === 1 ? 2.47 : -rx, -rz, rx - 2.47, rz * 2)
        carpet(s === 1 ? 2.47 : -rx, -rz, rx - 2.47, rz * 2)
        c.fillStyle = '#2a303c'
        c.fillRect(s * 2.47 - 0.17, -rz, 0.34, rz * 2)
        c.fillStyle = '#cda56f'
        for (const offset of [-0.14, -0.11, 0.11, 0.14]) c.fillRect(s * 2.47 + offset, -rz, 0.019, rz * 2)
        for (let z = -11; z < 11; z += 0.45) {
          c.save()
          c.translate(s * 2.47, z)
          c.rotate(Math.PI / 4)
          c.fillRect(-0.045, -0.045, 0.09, 0.09)
          c.restore()
        }
      }
    }
    // Central compass rose and two fine circular scales.
    c.save()
    c.translate(0, tower ? -0.7 : -0.35)
    const r = tower ? 3.16 : 1.98
    c.lineWidth = 0.15
    c.strokeStyle = tower ? '#332719' : '#203e3f'
    strokeCircle(c, 0, 0, r)
    if (!tower) {
      c.fillStyle = '#263342'
      c.fill()
      c.beginPath()
      c.arc(0, 0, r * 0.87, 0, TAU)
      c.fillStyle = '#74787f'
      c.fill()
    }
    c.strokeStyle = '#ddba72'
    for (const k of [1.046, 1.02, 0.962, 0.865, 0.832, 0.315, 0.25]) {
      c.lineWidth = k === 0.865 ? 0.034 : 0.014
      strokeCircle(c, 0, 0, r * k)
    }
    for (let i = 0; i < 80; i++) {
      c.fillStyle = '#dfc892'
      c.fillRect(-0.012, -r * 0.96, 0.024, r * (i % 5 === 0 ? 0.085 : 0.038))
      c.rotate(TAU / 80)
    }
    for (let i = 0; i < 16; i++) {
      const len = r * (i % 4 === 0 ? 0.84 : i % 2 === 0 ? 0.67 : 0.49)
      for (const s of [-1, 1]) {
        c.fillStyle = s === 1 ? '#ac8857' : tower ? '#301d16' : '#244548'
        c.beginPath()
        c.moveTo(0, -len)
        c.lineTo(0.102 * s, -r * 0.24)
        c.lineTo(0, -r * 0.19)
        c.fill()
      }
      c.rotate(TAU / 16)
    }
    c.restore()
    function haze(x, z, sx, sz, color) {
      c.save()
      c.translate(x, z)
      c.scale(sx, sz)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
      g.addColorStop(0, color)
      g.addColorStop(1, color.slice(0, 7) + '00')
      c.fillStyle = g
      c.fillRect(-1, -1, 2, 2)
      c.restore()
    }
    // Recesses beneath the upper landing and behind ticket counters.
    for (const s of [-1, 1]) {
      haze(s * rx, 0, rx * 0.7, 2 * rz, '#140f14cc')
      haze(0, s * rz, rx * 2, rz * 0.61, '#120f18c2')
    }
    for (const [x1, z1, x2, z2] of room.obstacles) {
      const x = (x1 + x2) / 2,
        z = (z1 + z2) / 2
      haze(x, z, x2 - x1 + 0.47, z2 - z1 + 0.53, '#1e171ce8')
      haze(x, z, x2 - x1 + 0.12, z2 - z1 + 0.17, '#0f0d12ef')
    }
    const contacts = tower
      ? [
          [-4.19, 1.8, 1.32, 1.97],
          [3.02, 2.43, 1.38, 0.91],
          [4.28, -2.59, 0.63, 0.63],
          [-0.1, -5.52, 3.71, 2.4],
        ]
      : [
          [-3.28, 3.35, 0.8, 0.79],
          [2.72, 1.75, 0.84, 0.52],
          [4.29, 1, 2.26, 0.83],
          [4.5, -4.45, 1.93, 0.43],
        ]
    for (const [x, z, rx, rz] of contacts) haze(x, z, rx, rz, '#130f18c9')
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        if (tower) {
          haze(3.02 + s * 0.69, 2.43 + t * 0.399, 0.264, 0.227, '#0d0d17ee')
          haze(-4.19 + s * 0.41, 1.8 + t * 1.173, 0.31, 0.26, '#0d0d17ee')
        } else {
          haze(4.29 + s * 1.38, 1 + 0.27 * t, 0.218, 0.179, '#0d0d17ee')
          haze(4.5 + s * 0.85, -4.45 + s * 0.26, 0.356, 0.319, '#0d0d17ee')
        }
      }
    c.globalCompositeOperation = 'screen'
    for (const [x, z] of tower
      ? [
          [-4, 1.5],
          [3, 2.9],
          [0, -6],
          [6, -2],
        ]
      : [
          [-4.4, -2.5],
          [4.4, -4.1],
          [-3.2, 3.3],
          [6.4, 2.5],
          [-6, 2.5],
        ]) {
      haze(x, z, 1.8, 2.2, '#f9983e83')
      haze(x, z + 0.55, 0.15, 1.6, '#fff3bc77')
    }
    haze(0, -6, 6, 5, '#73b9ef5c')
    c.globalCompositeOperation = 'source-over'
    c.save()
    c.transform(1, -0.42, 0, 1, 0, 0)
    for (let k = -7; k <= 7; k++) {
      const z = 2.14 * k
      c.fillStyle = '#ffdf8c16'
      c.fillRect(-6, z, 13, 1.88)
      c.fillStyle = '#3229381c'
      c.fillRect(-6, z + 1.88, 13, 0.26)
    }
    c.restore()
    const data = c.getImageData(0, 0, w, h)
    for (let i = 0; i < data.data.length; i += 4) {
      const a = (random() - 0.5) * 19
      data.data[i] += a
      data.data[i + 1] += a
      data.data[i + 2] += a
    }
    c.putImageData(data, 0, 0)
  })
}

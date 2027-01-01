import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three'

// Repeatable drawing for wood, stone, brass and dust; re-entering a scene does
// not reshuffle the furniture, skyline or floor wear.
export function dice(seed) {
  let state = seed
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 4294967296
  }
}

export function texture(w, h, draw, repeat = false) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping
  return t
}

function materialGrain(wood) {
  const random = dice(696)
  return texture(
    256,
    256,
    (c, w, h) => {
      const grid = c.createImageData(w, h)
      for (let y = 0; y < h; y++) {
        const variation = random() * 0.4
        for (let x = 0; x < w; x++) {
          const offset = 4 * (x + w * y)
          const grain = wood
            ? 39 * (variation + 0.4 * Math.sin(y * 0.65 + Math.sin(x / 32 + y / 8) + y / 8) + 0.25 * random())
            : 14 * random() + 3 * Math.cos(y / 8 + x / 8)
          const val = 254 - grain
          grid.data.set([val, val, val, 255], offset)
        }
      }
      c.putImageData(grid, 0, 0)
      if (wood) {
        for (let i = 0; i < 90; i++) {
          const y = random() * h
          c.strokeStyle = 'rgba(36,13,8,0.07)'
          c.beginPath()
          c.moveTo(0, y)
          c.bezierCurveTo(90, y + 4, 130, y - 4, w, y)
          c.stroke()
        }
      }
    },
    true
  )
}

export function softCircle() {
  return texture(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.14, '#ffffff8c')
    g.addColorStop(0.43, '#ffffff34')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  })
}

const unit = new Vector3(1, 1, 1)
const up = new Vector3(0, 1, 0)
const identity = new Quaternion()
const TAU = 2 * Math.PI
const orient = (rot) => (!rot ? identity : rot.isQuaternion ? rot : new Quaternion().setFromEuler(new Euler(...rot)))
const pos = (x, y, z) => new Vector3(x, y, z)
const material = (specular, shininess, map) =>
  new MeshPhongMaterial({
    specular,
    shininess,
    vertexColors: true,
    ...(map ? { map } : {}),
  })

// Small mouldings share geometry while authoring. At the end, transform every
// static surface into the same world-space buffer per finish, including normals,
// UVs and tint. A row of detailed lamps costs no additional mesh draw calls.
export class Workshop {
  constructor(lite = false) {
    this.lite = lite
    this.group = new Group()
    this.frame = new Matrix4()
    this.cache = new Map()
    this.palette = new Map()
    this.buffers = new Map()
    this.materials = {
      matte: material(0x111515, 19),
      stone: material(0x2a3035, 22, materialGrain(false)),
      wood: material(0x473020, 34, materialGrain(true)),
      iron: material(0x515864, 42),
      gold: material(0xd1a653, 47),
      light: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      far: new MeshBasicMaterial({ vertexColors: true }),
    }
    this.glow = softCircle()
    this.glows = new Map()
    this.lights = []
  }

  material(key, map, options = {}) {
    if (this.materials[key]) return key
    const { unlit, ...props } = options
    const init = { map, vertexColors: true, ...props }
    this.materials[key] = unlit
      ? new MeshBasicMaterial({ ...init, toneMapped: false })
      : new MeshPhongMaterial({ ...init, shininess: 22, specular: 0x202326 })
    return key
  }

  geometry(key, create) {
    if (!this.cache.has(key)) this.cache.set(key, create())
    return this.cache.get(key)
  }

  at(x, y, z, rot, fn) {
    const previous = this.frame
    const delta = new Matrix4().compose(pos(x, y, z), typeof rot === 'number' ? orient([0, rot, 0]) : orient(rot), unit)
    this.frame = new Matrix4().multiplyMatrices(previous, delta)
    fn(this)
    this.frame = previous
  }

  add(g, x, y, z, w, h, d, color, finish = 'matte', rot) {
    let b = this.buffers.get(finish)
    if (!b) {
      b = { positions: [], normals: [], colors: [], uvs: [], indices: [] }
      this.buffers.set(finish, b)
    }
    const mat = new Matrix4().compose(pos(x, y, z), orient(rot), pos(w, h, d)).premultiply(this.frame)
    const normals = new Matrix3().getNormalMatrix(mat)
    if (!this.palette.has(color)) this.palette.set(color, new Color(color))
    const tone = this.palette.get(color)
    const { position, normal, uv } = g.attributes
    const start = b.positions.length / 3
    const v = new Vector3(),
      n = new Vector3()
    const lit = finish !== 'light' && finish !== 'far' && !this.materials[finish].isMeshBasicMaterial
    const mapped = finish === 'wood' || finish === 'stone'
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(mat)
      n.fromBufferAttribute(normal, i).applyNormalMatrix(normals)
      b.positions.push(v.x, v.y, v.z)
      b.normals.push(n.x, n.y, n.z)
      const contact = lit && finish !== 'floor' ? 0.59 + 0.41 * Math.min(1, Math.max(0, v.y * 1.44)) : 1
      b.colors.push(tone.r * contact, tone.g * contact, tone.b * contact)
      if (mapped) {
        const tx = Math.abs(n.x) > 0.72 ? v.z : v.x
        const ty = Math.abs(n.y) > 0.72 ? v.z : v.y
        b.uvs.push(tx * 0.95, ty * 1.1)
      } else {
        b.uvs.push(uv.getX(i), uv.getY(i))
      }
    }
    const index = g.index
    if (index) for (const i of index.array) b.indices.push(start + i)
    else for (let i = 0; i < position.count; i++) b.indices.push(start + i)
  }

  box(x, y, z, w, h, d, c, f, rot) {
    this.add(
      this.geometry('box', () => new BoxGeometry()),
      x,
      y,
      z,
      w,
      h,
      d,
      c,
      f,
      rot
    )
  }

  trimmed(x, y, z, w, h, d, r, c, f, rot) {
    if (this.lite) return this.box(x, y, z, w, h, d, c, f, rot)
    const g = this.geometry([w, h, d, r].join('-'), () => new RoundedBoxGeometry(w, h, d, 1, r))
    this.add(g, x, y, z, 1, 1, 1, c, f, rot)
  }

  sheet(x, y, z, w, h, c, f, rot) {
    this.add(
      this.geometry('quad', () => new PlaneGeometry()),
      x,
      y,
      z,
      w,
      h,
      1,
      c,
      f,
      rot
    )
  }

  ball(x, y, z, rx, ry, rz, c, f, rot) {
    this.add(
      this.geometry('ball', () => new SphereGeometry(1, this.lite ? 7 : 12, this.lite ? 5 : 8)),
      x,
      y,
      z,
      rx,
      ry,
      rz,
      c,
      f,
      rot
    )
  }

  post(x, y, z, r, h, c, f, bottom = r, sides = 12, rot) {
    if (this.lite && sides >= 10 && sides < 40) sides = Math.max(8, Math.ceil(sides * 0.71))
    const ratio = r / bottom
    const g = this.geometry('post' + sides + ':' + ratio, () => new CylinderGeometry(ratio, 1, 1, sides))
    this.add(g, x, y, z, bottom, h, bottom, c, f, rot)
  }

  // Disc and ring face the local +Z axis. Arc angles are counterclockwise
  // from the right, to match the arched windows and roof ribs.
  disc(x, y, z, r, d, c, f, sides = 40) {
    this.post(x, y, z, r, d, c, f, r, sides, [Math.PI / 2, 0, 0])
  }

  ring(x, y, z, r, t, c, f, arc = TAU, start = 0, segments = 40) {
    const g = this.geometry(
      [r, t, arc, segments].join(':'),
      () => new TorusGeometry(r, t, this.lite ? 4 : 6, segments, arc)
    )
    this.add(g, x, y, z, 1, 1, 1, c, f, [0, 0, start])
  }

  beam(a, b, size, c, f, round = false) {
    const vec = pos(...b).sub(pos(...a))
    const center = pos(...a).lerp(pos(...b), 0.5)
    const len = vec.length()
    if (!len) return
    const q = new Quaternion().setFromUnitVectors(up, vec.normalize())
    if (round) this.post(center.x, center.y, center.z, size / 2, len, c, f, size / 2, 7, q)
    else this.box(center.x, center.y, center.z, size, len, size, c, f, q)
  }

  // With depth testing, a lamp on the other side of a solid wall cannot glow
  // through it. The inverse square of each visible lamp is baked into vertices.
  lamp(x, y, z, diameter = 1.65, color = '#ffb04b', strength = 1) {
    const key = color + strength
    if (!this.glows.has(key))
      this.glows.set(
        key,
        new SpriteMaterial({
          map: this.glow,
          transparent: true,
          color,
          opacity: strength * 0.58,
          depthWrite: false,
          blending: AdditiveBlending,
          fog: true,
          toneMapped: false,
        })
      )
    const sprite = new Sprite(this.glows.get(key))
    sprite.scale.setScalar(diameter)
    sprite.position.copy(pos(x, y, z).applyMatrix4(this.frame))
    this.group.add(sprite)
    this.lights.push({ p: sprite.position, strength: diameter * 0.21 * strength })
  }

  finish() {
    for (const [key, data] of this.buffers) {
      const mat = this.materials[key]
      const geometry = new BufferGeometry()
      const { positions, normals, colors } = data
      if (!mat.isMeshBasicMaterial && key !== 'floor') {
        const lamps = this.lights
        for (let i = 0; i < positions.length; i += 3) {
          let k = 0
          for (const { p, strength } of lamps) {
            const x = p.x - positions[i],
              y = p.y - positions[i + 1],
              z = p.z - positions[i + 2]
            const d = x * x + y * y + z * z
            if (d > 14) continue
            const direct = (x * normals[i] + y * normals[i + 1] + z * normals[i + 2]) / Math.sqrt(d + 0.1)
            k += (0.21 + Math.max(0, direct)) * strength * (1 / (0.33 + d) - 1 / 14.33)
          }
          // Restrained amber bounce, including an indirect component on dark iron.
          colors[i] = colors[i] * (1 + k * 2.3) + k * 0.14
          colors[i + 1] = colors[i + 1] * (1 + k * 1.15) + k * 0.045
          colors[i + 2] = colors[i + 2] * (1 + k * 0.43) + k * 0.009
        }
      }
      for (const [attr, dataArray, dim] of [
        ['position', positions, 3],
        ['normal', normals, 3],
        ['color', colors, 3],
        ['uv', data.uvs, 2],
      ]) {
        geometry.setAttribute(attr, new Float32BufferAttribute(dataArray, dim))
      }
      const Index = positions.length / 3 > 65535 ? Uint32Array : Uint16Array
      geometry.setIndex(new BufferAttribute(new Index(data.indices), 1))
      geometry.computeBoundingSphere()
      const mesh = new Mesh(geometry, mat)
      mesh.name = key
      mesh.castShadow = ['matte', 'stone', 'wood', 'gold', 'iron'].includes(key)
      mesh.receiveShadow = !mat.isMeshBasicMaterial
      this.group.add(mesh)
    }
    for (const g of this.cache.values()) g.dispose()
    this.cache.clear()
    this.buffers.clear()
    return this.group
  }
}

export function disposeModel(group) {
  const textures = new Set(),
    materials = new Set(),
    geometries = new Set()
  group.traverse((obj) => {
    if (obj.material) {
      materials.add(obj.material)
      if (obj.material.map) textures.add(obj.material.map)
    }
    // Sprite geometries are shared internally across scenes by three.js.
    if (obj.geometry && !obj.isSprite) geometries.add(obj.geometry)
  })
  for (const set of [textures, materials, geometries]) for (const item of set) item.dispose()
}

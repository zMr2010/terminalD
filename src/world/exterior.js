import { BackSide, Color, SphereGeometry, Mesh, MeshBasicMaterial, MirroredRepeatWrapping, SRGBColorSpace } from 'three'
import { dice } from './masonry.js'
import { DARK, STEEL, TRIM, BRONZE, LAMP, WALNUT } from './objects.js'

const half = Math.PI / 2
const signalRed = '#ff4937'

// Keep the perspective of a 108 m cylindrical panorama at eye level. Above the
// windows its top row dissolves into a closed sky dome so that a player can
// look straight up through the vault without seeing the edge of the painting.
export function exterior(k, tower, image) {
  const sky = image.clone()
  sky.colorSpace = SRGBColorSpace
  sky.wrapS = MirroredRepeatWrapping
  sky.repeat.set(2, 1)
  sky.anisotropy = 4
  sky.needsUpdate = true
  const dome = new SphereGeometry(54, 80, 52, half)
  const { position, uv } = dome.attributes
  for (let i = 0; i < uv.count; i++) {
    const radius = Math.max(0.01, Math.hypot(position.getX(i), position.getZ(i)))
    const h = (54 * position.getY(i)) / radius
    uv.setY(i, Math.min(2.6, Math.max(-0.75, (h - 7.5) / 64 + 0.5)))
  }
  const paint = new MeshBasicMaterial({ map: sky, side: BackSide, fog: false, toneMapped: false })
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.haze = { value: new Color(tower ? '#173d6c' : '#96b4df') }
    shader.uniforms.zenith = { value: new Color(tower ? '#071738' : '#537dbc') }
    shader.fragmentShader =
      'uniform vec3 haze; uniform vec3 zenith;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        float above = smoothstep(.84, 1.00, vMapUv.y);
        vec3 skyLight = mix(haze, zenith, smoothstep(.93, 2.43, vMapUv.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, skyLight, above);
        diffuseColor.rgb = mix(haze * .46, diffuseColor.rgb, smoothstep(.0, .11, vMapUv.y));
      `
      )
  }
  const panorama = new Mesh(dome, paint)
  panorama.rotation.y = 0.76
  panorama.name = 'Distant skyline'
  k.group.add(panorama)
  if (tower) {
    westBridge(k)
    rooftops(k)
  } else {
    platform(k)
    locomotive(k)
  }
}

function rooftops(k) {
  const random = dice(109)
  for (const side of [-1, 1]) {
    k.at(side * 22, 0, 0, -side * half, () => {
      for (let i = -5; i <= 5; i++) {
        const x = i * 4.87 + 0.35 * random()
        const y = -2.92 + random() * 2.16
        const z = random() * 6 - 3
        k.box(x, y - 4.5, z, 4.12, 9, 4.9, '#343741', 'far')
        k.post(x, y + 0.87, z, 1.47, 1.9, '#20283d', 'far', 3.03, 4, [0, 0.785, 0])
        k.box(x, y + 1.91, z, 2.22, 0.26, 2.27, '#27334d', 'far')
        if (i % 2 === 0) {
          k.box(x + 0.4, y + 2.61, z, 0.521, 1.23, 0.47, '#27334d', 'far')
          k.box(x + 0.4, y + 3.24, z, 0.582, 0.179, 0.532, '#27334d', 'far')
        }
        for (const j of [-1, 0, 1]) {
          k.box(x + j * 1.116, y - 1.13, z + 2.48, 0.63, 1.46, 0.093, random() > 0.52 ? '#f6c47b' : '#101423', 'far')
          k.box(x + j * 1.116, y - 1.13, z + 2.53, 0.035, 1.46, 0.036, DARK, 'far')
        }
      }
    })
  }
}

function westBridge(k) {
  // The rail deck is visibly interrupted. Further steel has twisted down,
  // while both surviving approaches are illuminated by a pair of red lamps.
  k.at(-19.5, 1.87, -4.49, half, () => {
    for (const side of [-1, 1]) {
      k.at(0, 0, 0, side < 0 ? Math.PI : 0, () => {
        const lip = side === 1 ? 2.39 : 2.05,
          pierX = 6.03
        const width = 22 - lip
        const tone = '#131b2a',
          rail = '#25334b'
        k.box(lip + width / 2, 0, 0, width, 0.329, 3.15, tone, 'far')
        for (const s of [-1, 1]) {
          k.box(lip + width / 2, 0.212, s * 0.929, width, 0.136, 0.14, '#536170', 'far')
          k.box(lip + width / 2, -0.19, s * 1.53, width, 0.183, 0.24, rail, 'far')
          k.box(lip + width / 2, 0.182, s * 1.53, width, 0.14, 0.233, rail, 'far')
          const end = lip + (s === side ? 0.246 : -0.25)
          // Truss chord rises from the broken edge to the stone abutment.
          for (let i = 0; i <= 14; i++) {
            const x = end + 1.31 * i,
              h = 2.19 + 1.45 * Math.sin(0.42 + i * 0.59)
            const nextY = 2.19 + 1.45 * Math.sin(0.42 + (i + 1) * 0.59)
            k.beam([x, h, 1.48 * s], [x + 1.31, nextY, 1.48 * s], 0.184, tone, 'far')
            k.beam([x, 0.15, 1.48 * s], [x, h, 1.48 * s], 0.151, tone, 'far')
            k.beam([x, 0.15, 1.48 * s], [x + 1.31, nextY, 1.48 * s], 0.091, rail, 'far')
            if (i % 3 === 0) k.beam([x, h, -1.48], [x, h, 1.48], 0.134, tone, 'far')
          }
          k.beam([lip, 0, s * 1.44], [lip - 1.194, -1.31 * side - 0.28, s * 1.43], 0.094, tone, 'far')
          k.beam([end, 2.716, 1.5 * s], [end - 0.85, 2.44, 1.5 * s], 0.162, tone, 'far')
          k.beam([end, 2.74, 1.49 * s], [end - 0.54, 1.07, 1.49 * s], 0.092, rail, 'far')
          const lean = side === 1 ? 0.183 : 0
          k.box(pierX + 5 * Math.sin(lean), -5.02, s * 1.377, 1.21, 10.16, 0.596, rail, 'far', [0, 0, lean])
          k.beam([pierX, -2.94, 1.37 * s], [lip + 0.21, -0.208, s * 1.37], 0.274, tone, 'far')
          k.box(pierX, 2.103, 1.378 * s, 0.588, 4.62, 0.62, tone, 'far')
          k.post(pierX, 4.948, s * 1.378, 0.021, 1.161, tone, 'far', 0.64, 4, [0, 0.785, 0])
        }
        // Exposed cross-ties and bent rail at each broken edge.
        for (let i = 0; i < 24; i++) k.box(lip + i * 0.7, 0.143, 0, 0.184, 0.097, 2.87, WALNUT, 'far')
        k.at(lip, 0.071, 0, [0, 0.064 * side, side > 0 ? 1.13 : 0.64], () => {
          k.box(-0.819, 0, 0, 1.662, 0.233, 2.877, rail, 'far')
          for (const z of [-0.84, 0.84]) k.box(-1.083, 0.194, z, 2.302, 0.114, 0.146, tone, 'far')
        })
        if (side === 1) {
          k.box(4.862, 0.642, 0, 2.01, 0.454, 2.182, '#be5a36', 'far')
          for (const x of [4.226, 5.473]) {
            k.disc(x, 0.469, 1.051, 0.277, 0.13, DARK, 'far', 12)
            k.post(x, 1.08, 0, 0.052, 0.715, DARK, 'far')
          }
          k.box(4.865, 1.466, 0, 1.376, 0.087, 0.253, DARK, 'far')
          k.box(4.207, 1.077, 0.821, 0.101, 0.527, 0.101, '#de9037', 'far')
          k.ball(4.207, 1.366, 0.821, 0.147, 0.202, 0.147, LAMP, 'light')
          k.lamp(4.207, 1.366, 1.073, 1.875)
        }
        k.post(lip + 0.57, 1.21, 1.585 * side, 0.049, 2.424, tone, 'far')
        k.post(lip + 0.57, 2.448, 1.585 * side, 0.138, 0.283, signalRed, 'light')
        k.lamp(lip + 0.57, 2.469, 1.777 * side, 1.68, signalRed, 1.16)
      })
    }
  })
}

function platform(k) {
  for (let side = 0; side < 4; side++) {
    k.at(0, 0, 0, side * half, () => {
      k.box(0, -0.39, -14.25, 34, 0.633, 7.112, '#858684', 'far')
      for (const z of [-14.85, -15.35, -16.02, -16.52]) k.box(0, -0.027, z, 36, 0.085, 0.117, STEEL, 'far')
      for (let j = -5; j <= 5; j++) {
        const x = 3.35 * j
        k.post(x, 2.313, -13.31, 0.091, 4.63, DARK, 'far', 0.133)
        k.beam([x, 3.813, -13.31], [x + 1.07, 4.572, -13.31], 0.077, STEEL, 'far')
        k.beam([x, 3.813, -13.31], [x - 1.07, 4.572, -13.31], 0.077, STEEL, 'far')
        k.ball(x, 3.58, -13.31, 0.123, 0.212, 0.123, LAMP, 'light')
        k.box(x, 3.467, -13.31, 0.23, 0.065, 0.23, TRIM, 'far')
      }
      k.box(0, 4.67, -13.31, 37, 0.145, 2.563, '#424b50', 'far')
      k.box(0, 4.587, -12.023, 37, 0.179, 0.236, STEEL, 'far')
      for (let j = -3; j <= 3; j++) {
        const x = j * 5.85
        k.box(x, 3.11, -23.82, 0.317, 6.494, 0.417, '#6e7980', 'far')
        k.ring(x + 2.925, 0.697, -23.82, 2.931, 0.168, '#657078', 'far', Math.PI, 0, 18)
      }
      k.box(0, 4.073, -23.82, 42, 0.72, 0.876, '#66747d', 'far')
      k.box(0, 4.486, -23.82, 42, 0.074, 1.03, '#3d4d5c', 'far')
      k.box(0, 5.238, -23.82, 42, 0.069, 0.129, '#3d4d5c', 'far')
      for (let j = -30; j <= 30; j++) k.box(j * 0.711, 4.858, -23.82, 0.047, 0.725, 0.077, STEEL, 'far')
    })
  }
}

function locomotive(k) {
  k.at(-0.234, 0, -15.79, 0.064, () => {
    // Tank engine, riveted boiler, brass bell, steps and connecting rods.
    k.box(0, 0.643, 0, 5.47, 0.481, 2.32, DARK, 'iron')
    k.post(-0.825, 1.582, 0, 0.769, 3.876, STEEL, 'iron', 0.769, 24, [0, 0, half])
    for (let i = 0; i < 5; i++) k.post(-2.681 + i * 0.823, 1.582, 0, 0.781, 0.086, BRONZE, 'gold', 0.781, 24, [0, 0, half])
    k.post(-2.359, 2.618, 0, 0.291, 0.76, DARK, 'iron', 0.221, 16)
    k.post(-2.359, 3.084, 0, 0.41, 0.267, DARK, 'iron', 0.274, 16)
    k.post(-2.359, 3.247, 0, 0.43, 0.066, TRIM, 'gold')
    k.ball(-0.89, 2.269, 0, 0.262, 0.36, 0.262, BRONZE, 'gold')
    k.post(-0.89, 2.258, 0, 0.294, 0.18, TRIM, 'gold')
    k.box(1.976, 1.866, 0, 1.779, 2.397, 2.164, '#532d27', 'wood')
    k.box(1.976, 2.328, 1.09, 1.265, 0.928, 0.077, '#f6d694', 'light')
    k.box(1.976, 2.328, 1.147, 0.082, 1, 0.091, DARK, 'iron')
    k.box(1.976, 3.111, 0, 2.103, 0.166, 2.409, DARK, 'iron')
    for (const x of [-1.954, -0.59, 0.802, 2.185]) {
      k.disc(x, 0.511, 1.024, 0.517, 0.253, DARK, 'iron', 18)
      k.disc(x, 0.511, 1.163, 0.423, 0.047, MAHOGANY_COLOR, 'iron', 18)
      k.ring(x, 0.511, 1.185, 0.458, 0.047, BRONZE, 'gold', Math.PI * 2, 0, 20)
      k.disc(x, 0.511, 1.218, 0.082, 0.14, TRIM, 'gold', 10)
    }
    k.box(0.123, 0.511, 1.288, 4.363, 0.092, 0.075, TRIM, 'gold')
    k.ball(-2.68, 2.007, 0.659, 0.17, 0.17, 0.17, LAMP, 'light')
    k.lamp(-2.783, 2.014, 0.858, 2.22)
    for (let n = 0; n < 2; n++) {
      const x = 7.542 + 8.767 * n
      k.box(x, 1.625, 0, 8.287, 2.422, 2.376, MAHOGANY_COLOR, 'wood')
      k.box(x, 2.951, 0, 8.467, 0.246, 2.527, DARK, 'iron')
      for (let i = -3; i <= 3; i++) k.box(x + 1.056 * i, 2.009, 1.196, 0.779, 0.907, 0.099, '#e8c685', 'light')
      for (const y of [0.656, 1.394, 2.581]) k.box(x, y, 1.235, 8.131, 0.043, 0.056, TRIM, 'gold')
    }
  })
}
const MAHOGANY_COLOR = '#663126'

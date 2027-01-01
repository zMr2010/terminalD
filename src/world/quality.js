// Only the drawing buffer is scaled. DOM pins, picking and camera projections
// always use CSS pixels, even on a high-DPI display or a software renderer.
export const fullDetail = { dpr: [1, 1.45], shadow: 2048, reflection: true }
const handheld = { dpr: [1, 1.2], shadow: 1024, reflection: false }
const software = { dpr: 0.68, shadow: 0, reflection: false }

export function qualityFor(gl, coarsePointer) {
  const context = gl.getContext()
  const info = context.getExtension('WEBGL_debug_renderer_info')
  const device = info && context.getParameter(info.UNMASKED_RENDERER_WEBGL)
  if (/swiftshader|llvmpipe|software rasterizer|softpipe/i.test(device)) return software
  if (coarsePointer || gl.capabilities.maxTextureSize < 4096) return handheld
  return fullDetail
}

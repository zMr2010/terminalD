// R3F can fail before its error boundary has mounted when a browser disallows
// GPU contexts. A single disposable probe also avoids importing Three on those
// devices. A lost context after mounting is handled by the scene/preview.
let supported
export function hasGraphics() {
  if (supported !== undefined) return supported
  let probe
  try { probe = document.createElement('canvas').getContext('webgl2') }
  catch { return false }
  supported = Boolean(probe)
  probe?.getExtension('WEBGL_lose_context')?.loseContext()
  return supported
}

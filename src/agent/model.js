import { say } from './shared.js'

export const hasExactKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))

export function abortIfCancelled(signal) {
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError')
}

// No URL, access token, tool registration or network transport in the game engine.
// The host can opt in with a single, cancellable structured-generation function.
export async function choose({ options, request, accept, fallback }) {
  const { generate, signal, lang } = options
  abortIfCancelled(signal)
  if (typeof generate !== 'function') return { value: fallback, source: 'rules', notice: '' }

  const controller = new AbortController()
  const timeout = Number.isFinite(options.timeoutMs) ? Math.min(120000, Math.max(1, options.timeoutMs)) : 10000
  const cancel = () => controller.abort()
  signal?.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(cancel, timeout)
  let badFormat = false
  try {
    // race also covers providers that ignore the abort signal or never resolve.
    const raw = await Promise.race([
      new Promise((_, reject) => controller.signal.addEventListener('abort', () => reject(new Error('Cancelled')), { once: true })),
      generate({ ...request, signal: controller.signal }),
    ])
    abortIfCancelled(signal)
    badFormat = true
    if (typeof raw === 'string' && raw.length > 4096) throw new Error('Response too long')
    const result = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!accept(result)) throw new Error('Invalid model output')
    return { value: result, source: 'model', notice: '' }
  } catch (error) {
    abortIfCancelled(signal)
    const notice = controller.signal.aborted || error?.name === 'TimeoutError'
      ? say(lang, '模型超时，已改用本地规则。', 'Model timed out. Used local rules.')
      : badFormat
        ? say(lang, '模型答复未通过校验，已改用本地规则。', 'Model response failed validation. Used local rules.')
        : say(lang, '模型未连接，已改用本地规则。', 'Model unavailable. Used local rules.')
    return { value: fallback, source: 'fallback', notice }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}

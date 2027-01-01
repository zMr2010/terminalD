import { spawn } from 'node:child_process'
import { accessSync, constants, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const maxBytes = 16000 * 2 * 20
export const speechRevision = '536b0662742c02347bc0e980a01041f333bce120'
export const speechFiles = [
  ['config.json', 2370, 'b55496ac7940a7ae47d2c01eab40edfd8701feec1229d9cce3b40014383fb828'],
  ['tokenizer.json', 2203239, 'fb7b63191e9bb045082c79fd742a3106a12c99513ab30df4a0d47fa6cb6fd0ab'],
  ['vocabulary.txt', 459861, '34ce3fe1c5041027b3f8d42912270993f986dbc4bb34cf27f951e34a1e453913'],
  ['model.bin', 483546902, '3e305921506d8872816023e4c273e75d2419fb89b24da97b4fe7bce14170d671'],
]

export function speechPaths(dir = join(process.cwd(), '.local/speech')) {
  return {
    dir: resolve(dir), model: resolve(dir, 'small'), ready: resolve(dir, '.ready-v1'),
    venv: resolve(dir, '.venv'),
    python: resolve(dir, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'),
    script: resolve('scripts/speech.py'),
  }
}

function installed({ python, script, model, ready }) {
  try {
    accessSync(python, constants.X_OK)
    accessSync(script, constants.R_OK)
    const marker = statSync(ready)
    if (!marker.isFile() || marker.size !== speechRevision.length + 1 ||
        readFileSync(ready, 'utf8').trim() !== speechRevision) return false
    return speechFiles.every(([name, size]) => {
      const info = statSync(join(model, name))
      return info.isFile() && info.size === size
    })
  } catch {
    return false
  }
}

function problem(code) {
  return Object.assign(new Error(code), { code })
}

function isSilent(audio) {
  if (audio.length < 3840) return true
  let low = 32767, high = -32768
  for (let i = 0; i < audio.length; i += 2) {
    const sample = audio.readInt16LE(i)
    low = Math.min(low, sample)
    high = Math.max(high, sample)
    if (high - low >= 48) return false
  }
  return true
}

// One short-lived, local CPU worker. Audio goes straight to stdin. Avoid
// command-line audio, files, socket listeners and diagnostic transcripts.
function recognize({ python, script, model }, audio, lang, signal, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(python, ['-I', '-B', script, model, lang], {
      stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true,
      env: {
        PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
        HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1', HF_HUB_DISABLE_TELEMETRY: '1',
        TOKENIZERS_PARALLELISM: 'false', OMP_NUM_THREADS: '4', OPENBLAS_NUM_THREADS: '1',
        VECLIB_MAXIMUM_THREADS: '4',
      },
    })
    const parts = []
    let count = 0, error
    const force = () => child.kill('SIGKILL')
    const stop = reason => {
      if (error) return
      error = reason ?? problem('speechFailed')
      force()
    }
    const abort = () => stop(signal.reason)
    const timer = setTimeout(() => stop(problem('speechTimeout')), timeoutMs)
    process.once('exit', force)
    signal.addEventListener('abort', abort, { once: true })
    child.once('error', () => stop())
    child.stdin.on('error', () => stop())
    child.stdout.on('error', () => stop())
    child.stdout.on('data', part => {
      count += part.length
      if (count > 8192) stop()
      else parts.push(part)
    })
    child.once('close', code => {
      process.off('exit', force)
      signal.removeEventListener('abort', abort)
      clearTimeout(timer)
      if (error) return reject(error)
      if (code !== 0) return reject(problem('speechFailed'))
      try {
        const result = JSON.parse(Buffer.concat(parts).toString('utf8'))
        if (typeof result !== 'string') return reject(problem('speechFailed'))
        resolve(result.trim())
      } catch {
        reject(problem('speechFailed'))
      }
    })
    child.stdin.end(audio)
  })
}

export function localSpeech({ dir, enabled = process.env.MIST_SPEECH !== 'off', timeoutMs = 30000 } = {}) {
  const paths = speechPaths(dir)
  let active, closed = false
  const available = () => enabled && !closed && installed(paths)

  async function transcribe({ audio, lang, signal }) {
    signal?.throwIfAborted()
    if (!Buffer.isBuffer(audio) || audio.length % 2 || !['zh', 'en'].includes(lang)) {
      throw new TypeError('Expected mono PCM16 with language zh or en')
    }
    if (audio.length > maxBytes) throw new RangeError('Recording exceeds 20 seconds')
    if (!available()) throw problem('speechUnavailable')
    if (active) throw problem('speechBusy')
    if (isSilent(audio)) return ''
    const controller = new AbortController()
    const combined = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal
    const done = recognize(paths, audio, lang, combined, timeoutMs)
    active = { controller, done }
    try { return await done }
    finally { active = undefined }
  }

  async function close() {
    closed = true
    if (active) {
      active.controller.abort(problem('speechUnavailable'))
      await active.done.catch(() => {})
    }
  }
  return { get available() { return available() }, transcribe, close }
}

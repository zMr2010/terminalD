import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdir, mkdtemp, open, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { localSpeech, speechPaths, speechFiles, speechRevision } from '../server/speech.js'

const posix = { skip: process.platform === 'win32', timeout: 9000 }
const audio = Buffer.alloc(32000)
audio.writeInt16LE(1400)
const request = { lang: 'zh', audio }

async function fixture(t, mode = 'success', timeoutMs = 4000) {
  const dir = await mkdtemp(join(tmpdir(), 'mist-speech-'))
  const paths = speechPaths(dir)
  const log = join(dir, 'pids')
  const service = localSpeech({ enabled: true, dir, timeoutMs })
  t.after(async () => {
    await service.close()
    await rm(dir, { recursive: true, force: true })
  })
  await mkdir(paths.model)
  await mkdir(dirname(paths.python), { recursive: true })
  // Sparse placeholders let us exercise truncation detection with no model,
  // installed Python, network traffic or actual voice recording.
  for (const [name, size] of speechFiles) {
    const file = await open(join(paths.model, name), 'wx')
    try { await file.truncate(size) }
    finally { await file.close() }
  }
  // PID registration must precede the real timeout, even with a cold Node
  // runtime under load. exec leaves sleep with the same PID as the shell.
  const hang = `#!/bin/sh
trap '' TERM
cat >/dev/null
echo "$$" > "\${0%/*}/../../pids"
exec sleep 60
`
  await writeFile(paths.python, mode === 'hang' ? hang : `#!/usr/bin/env node
const { appendFileSync } = require('node:fs')
appendFileSync(${JSON.stringify(log)}, process.pid + '\\n')
const mode = ${JSON.stringify(mode)}
if (process.env.HF_HUB_OFFLINE !== '1' || process.env.TRANSFORMERS_OFFLINE !== '1') process.exit(2)
let bytes = 0
process.stdin.on('data', part => bytes += part.length)
process.stdin.on('end', () => {
  if (mode === 'bad') {
    process.stderr.write('hidden diagnostic')
    process.stdout.write('not a transcript')
  } else if (mode === 'huge') process.stdout.write('x'.repeat(16000))
  else process.stdout.write(JSON.stringify(process.argv.at(-1) + ' ' + bytes))
})
`, { mode: 0o700 })
  await writeFile(paths.ready, speechRevision + '\n')
  const started = async () => {
    for (let i = 0; i < 150; i++) {
      const value = await readFile(log, 'utf8').catch(() => '')
      if (value.trim()) return Number(value.trim())
      await delay(10)
    }
    assert.fail('Speech fixture failed to start')
  }
  return { service, paths, started, log }
}

test('uninstalled or explicitly disabled speech never starts a worker', async () => {
  const service = localSpeech({ enabled: false })
  assert.equal(service.available, false)
  await assert.rejects(service.transcribe(request), { code: 'speechUnavailable' })
  await service.close()
  const absent = localSpeech({ dir: join(tmpdir(), 'mist-speech-no-installation') })
  assert.equal(absent.available, false)
  await assert.rejects(absent.transcribe(request), { code: 'speechUnavailable' })
  await absent.close()
})

test('rejects incompatible input, accepts silence and recognises an incomplete installation', posix, async t => {
  const { service, paths, log } = await fixture(t)
  assert.equal(service.available, true)
  for (const invalid of [{ lang: 'fr' }, { audio: new Uint8Array(32) }, { audio: Buffer.alloc(7) }]) {
    await assert.rejects(service.transcribe({ ...request, ...invalid }), TypeError)
  }
  await assert.rejects(service.transcribe({ ...request, audio: Buffer.alloc(640002) }), RangeError)
  for (const silent of [Buffer.alloc(0), Buffer.alloc(3200), Buffer.alloc(640000), Buffer.alloc(32000, 42)]) {
    assert.equal(await service.transcribe({ audio: silent, lang: 'en' }), '')
  }
  await assert.rejects(service.transcribe({ ...request, signal: AbortSignal.abort() }), { name: 'AbortError' })
  await writeFile(paths.ready, '0'.repeat(40) + '\n')
  assert.equal(service.available, false)
  await writeFile(paths.ready, speechRevision + '\n')
  await writeFile(join(paths.model, 'tokenizer.json'), '{}')
  assert.equal(service.available, false)
  await assert.rejects(service.transcribe(request), { code: 'speechUnavailable' })
  await assert.rejects(readFile(log), { code: 'ENOENT' })
})

test('transfers PCM by stdin, limits concurrent input and accepts exactly twenty seconds', posix, async t => {
  const { service } = await fixture(t)
  const first = service.transcribe(request)
  await assert.rejects(service.transcribe(request), { code: 'speechBusy' })
  assert.equal(await first, 'zh 32000')
  assert.equal(await service.transcribe({ lang: 'en', audio: Buffer.concat(Array(20).fill(audio)) }), 'en 640000')
  await service.close()
  assert.equal(service.available, false)
  await assert.rejects(service.transcribe(request), { code: 'speechUnavailable' })
})

for (const mode of ['bad', 'huge']) {
  test(mode + ' recognizer output does not leak text or diagnostics', posix, async t => {
    const { service } = await fixture(t, mode)
    await assert.rejects(service.transcribe(request), { code: 'speechFailed', message: 'speechFailed' })
  })
}

for (const reason of ['cancel', 'shutdown', 'timeout']) {
  test(reason + ' reaps the CPU worker before returning', posix, async t => {
    const { service, started } = await fixture(t, 'hang', reason === 'timeout' ? 1300 : 5000)
    const controller = new AbortController()
    const job = service.transcribe({ ...request, signal: controller.signal })
    const expected = reason === 'cancel' ? { name: 'AbortError' }
      : { code: reason === 'shutdown' ? 'speechUnavailable' : 'speechTimeout' }
    const rejection = assert.rejects(job, expected)
    const pid = await started()
    if (reason === 'shutdown') await service.close()
    if (reason === 'cancel') controller.abort()
    await rejection
    assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' })
    await service.close()
  })
}

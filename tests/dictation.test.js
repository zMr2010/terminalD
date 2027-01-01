import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dictation } from '../server/dictation.js'
import { RuleError } from '../server/engine/checks.js'

const desk = { id: 'synthetic-desk' }
const headers = {
  'content-type': 'application/octet-stream',
  'x-speech-lang': 'zh',
  'x-desk-id': desk.id,
}
const limit = 20 * 16000 * 2
const failure = (status, code) => e => e instanceof RuleError && e.status === status && e.code === code

function body(chunks, override = {}) {
  return {
    headers: { ...headers, ...override },
    async *[Symbol.asyncIterator]() { yield* chunks },
  }
}

test('dictation checks session, model, format and declared size before consuming audio', async () => {
  const cases = [
    [401, 'expired', {}, null],
    [409, 'conflict', { 'x-desk-id': 'another-desk' }],
    [503, 'speechUnavailable', {}, desk, false],
    [415, 'invalid', { 'content-type': 'audio/wav' }],
    [400, 'invalid', { 'x-speech-lang': 'fr' }],
    [413, 'tooLarge', { 'content-length': String(limit + 1) }],
  ]
  for (const [status, code, override, account = desk, available = true] of cases) {
    const request = body([], override)
    request[Symbol.asyncIterator] = () => assert.fail('Unexpected audio read')
    const worker = { available, transcribe: () => assert.fail('Unexpected transcription') }
    await assert.rejects(dictation(request, account, worker, new AbortController().signal), failure(status, code))
  }
})

test('chunked audio enforces the total byte limit and whole PCM16 samples', async () => {
  const worker = { available: true, transcribe: () => assert.fail('Unexpected transcription') }
  const send = chunks => dictation(body(chunks), desk, worker, new AbortController().signal)
  await assert.rejects(send([]), failure(400, 'invalid'))
  await assert.rejects(send([Buffer.alloc(4), Buffer.alloc(1)]), failure(400, 'invalid'))
  await assert.rejects(send([Buffer.alloc(limit - 1), Buffer.alloc(3)]), failure(413, 'tooLarge'))
})

test('a sample split across chunks is joined, forwarded once and cleared after success', async () => {
  const signal = new AbortController().signal
  const parts = [Buffer.from([0xf1]), Buffer.alloc(limit - 2, 0x1f), Buffer.from([0xff])]
  let retained, calls = 0
  const worker = {
    available: true,
    async transcribe(input) {
      calls++
      retained = input.audio
      assert.equal(input.lang, 'en')
      assert.equal(input.signal, signal)
      assert.equal(retained.length, limit)
      assert.equal(retained.readInt16LE(0), 0x1ff1)
      assert.equal(retained.readInt16LE(limit - 2), -225)
      return 'A synthetic clock'
    },
  }
  const response = await dictation(body(parts, { 'x-speech-lang': 'en' }), desk, worker, signal)
  assert.deepEqual(response, { text: 'A synthetic clock' })
  assert.equal(calls, 1)
  assert.ok(retained.equals(Buffer.alloc(limit)))
})

test('worker errors are mapped without exposing diagnostics and the input copy is cleared', async () => {
  for (const [code, status, exposed = code] of [
    ['speechBusy', 429], ['speechTimeout', 503], ['speechUnavailable', 503],
    ['speechFailed', 503], ['unexpected', 503, 'speechFailed'],
  ]) {
    let retained
    const worker = {
      available: true,
      async transcribe({ audio }) {
        retained = audio
        throw Object.assign(new Error('private diagnostic'), { code })
      },
    }
    const request = body([Buffer.alloc(128, 42)])
    await assert.rejects(dictation(request, desk, worker, new AbortController().signal), error =>
      failure(status, exposed)(error) && !error.message.includes('private') && !error.detail)
    assert.ok(retained.equals(Buffer.alloc(128)))
  }
})

test('an aborted request cannot start a worker, and a mid-flight abort stays cancelled', async () => {
  const controller = new AbortController()
  let retained, called = 0
  const worker = {
    available: true,
    async transcribe({ signal, audio }) {
      called++
      retained = audio
      controller.abort()
      signal.throwIfAborted()
    },
  }
  const request = () => body([Buffer.alloc(32, 11)])
  await assert.rejects(dictation(request(), desk, worker, AbortSignal.abort()), { name: 'AbortError' })
  assert.equal(called, 0)
  await assert.rejects(dictation(request(), desk, worker, controller.signal), { name: 'AbortError' })
  assert.equal(called, 1)
  assert.ok(retained.equals(Buffer.alloc(32)))
})

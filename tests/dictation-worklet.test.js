import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const source = await readFile(new URL('../public/voice-input.js', import.meta.url), 'utf8')

// Exercise the shipped worklet with virtual audio quanta. No browser
// permission, audio device or local speech model is needed for these checks.
function microphone(rate) {
  const messages = []
  let Processor
  class AudioWorkletProcessor {
    port = { postMessage: packet => messages.push(packet) }
  }
  runInNewContext(source, {
    AudioWorkletProcessor, sampleRate: rate, Math,
    registerProcessor(name, type) {
      assert.equal(name, 'voice-input')
      Processor = type
    },
  })
  const node = new Processor()
  return {
    process: (input, output) => node.process([[input]], [[output]]),
    finish: () => node.port.onmessage({ data: 'finish' }),
    messages,
  }
}

test('the recording worklet produces little-endian mono samples with no speaker feedback', () => {
  const { process, finish, messages } = microphone(48000)
  const input = Float32Array.from([1.3, -1.3, 0, .5, -.5].flatMap(n => [n, n, n]))
  const output = new Float32Array(input.length)
  assert.equal(process(input, output), true)
  assert.equal(messages.length, 0)
  assert.ok(output.every(value => value === 0))
  finish()
  finish()
  assert.equal(messages.length, 1)
  assert.ok(messages[0].done)
  const data = Buffer.from(messages[0].bytes)
  assert.equal(data.length, 10)
  assert.deepEqual([0, 2, 4, 6, 8].map(i => data.readInt16LE(i)), [32767, -32768, 0, 16384, -16384])
  assert.equal(process(input, output), false)
})

test('the worklet ends once at exactly twenty seconds across common capture rates', () => {
  for (const rate of [16000, 44100, 48000, 96000]) {
    const { process, finish, messages } = microphone(rate)
    const quantum = new Float32Array(128).fill(.03125)
    const frames = Math.ceil(rate * 20 / quantum.length)
    for (let i = 0; i < frames; i++) assert.equal(process(quantum), i < frames - 1)
    finish()
    assert.equal(process(quantum), false)
    assert.equal(messages.length, 200)
    assert.ok(messages.slice(0, -1).every(packet => !packet.done))
    assert.equal(messages.at(-1).done, true)
    assert.equal(messages.reduce((sum, packet) => sum + packet.bytes.byteLength, 0), 640000)
  }
})

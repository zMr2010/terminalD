// Synthetic fixtures only. Never open a microphone or play audio.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { localSpeech, speechPaths } from '../server/speech.js'

const execute = promisify(execFile)
const service = localSpeech({ enabled: true })

function pcm16(wave) {
  assert.equal(wave.toString('ascii', 0, 4), 'RIFF')
  assert.equal(wave.toString('ascii', 8, 12), 'WAVE')
  let mono = false
  for (let offset = 12; offset + 8 <= wave.length;) {
    const name = wave.toString('ascii', offset, offset + 4)
    const size = wave.readUInt32LE(offset + 4)
    const data = offset + 8
    assert.ok(data + size <= wave.length)
    if (name === 'fmt ') {
      assert.equal(wave.readUInt16LE(data), 1)
      assert.equal(wave.readUInt16LE(data + 2), 1)
      assert.equal(wave.readUInt32LE(data + 4), 16000)
      assert.equal(wave.readUInt16LE(data + 14), 16)
      mono = true
    }
    if (mono && name === 'data') return wave.subarray(data, data + size)
    offset = data + size + size % 2
  }
  throw new Error('No audio in speech fixture')
}

async function synthetic(dir, lang, voice, sentence, matches) {
  const file = join(dir, lang + '.wav')
  await execute('/usr/bin/say', ['-v', voice, '-r', '161', '-o', file, '--file-format=WAVE',
    '--data-format=LEI16@16000', sentence], { timeout: 15000 })
  const audio = pcm16(await readFile(file))
  const start = performance.now()
  const text = await service.transcribe({ audio, lang })
  console.log(lang + ' (' + Math.round(performance.now() - start) + ' ms) ' + text)
  for (const match of matches) assert.match(text, match)
}

try {
  if (!service.available) throw new Error('Run npm run setup:speech first.')
  const paths = speechPaths()
  await execute(paths.python, ['-I', '-B', paths.script, paths.model, '--verify'], { timeout: 60000 })
  for (const lang of ['zh', 'en']) {
    assert.equal(await service.transcribe({ lang, audio: Buffer.alloc(640000) }), '')
  }
  const hum = Buffer.alloc(64000)
  for (let i = 0; i < hum.length; i += 2) hum.writeInt16LE(Math.round(1400 * Math.sin(i * Math.PI / 40)), i)
  assert.equal(await service.transcribe({ lang: 'zh', audio: hum }), '')
  console.log('Silence and synthetic tone returned no text.')
  if (process.platform === 'darwin') {
    const dir = await mkdtemp(join(paths.dir, '.check-'))
    try {
      await synthetic(dir, 'zh', 'Tingting', '请问车站的时钟是什么时候停下来的？', [/车站/, /时钟/])
      await synthetic(dir, 'en', 'Samantha', 'When did the clock at the station stop?', [/clock/i, /station/i])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  } else {
    console.log('Skipped macOS synthetic voices. Both language codes were verified at model load.')
  }
} finally {
  await service.close()
}

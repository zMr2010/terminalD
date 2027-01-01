// Browser integration against the real game and local Whisper, using ONLY
// a synthetic Chromium capture device. No user browser, profile or microphone.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import voice from '../src/locale/voice.js'

const port = 5212
const host = '127.0.0.1'
const origin = 'http://' + host + ':' + port
const execute = promisify(execFile)
const prompts = {
  zh: ['Tingting', '车站的时钟是不是已经停了？', /车站/, /时钟/],
  en: ['Samantha', 'Has the clock at the station stopped?', /clock/i, /station/i],
}

// Repack Apple's WAVE output as a plain mono WAV with leading silence for
// AudioWorklet startup and a silent tail so the fake track cannot loop early.
async function synthetic(dir, lang) {
  const [speaker, line] = prompts[lang]
  const path = join(dir, lang + '.wav')
  await execute('/usr/bin/say', ['-v', speaker, '-r', '161', '-o', path,
    '--file-format=WAVE', '--data-format=LEI16@48000', line], { timeout: 15000 })
  const wave = await readFile(path)
  let format, samples
  for (let pos = 12; pos + 8 <= wave.length;) {
    const name = wave.toString('ascii', pos, pos + 4)
    const length = wave.readUInt32LE(pos + 4)
    const start = pos + 8
    assert.ok(start + length <= wave.length)
    if (name === 'fmt ') format = wave.subarray(start, start + 16)
    if (name === 'data') samples = wave.subarray(start, start + length)
    pos = start + length + length % 2
  }
  assert.equal(format.readUInt16LE(), 1)
  assert.equal(format.readUInt16LE(2), 1)
  assert.equal(format.readUInt32LE(4), 48000)
  assert.equal(format.readUInt16LE(14), 16)
  assert.ok(samples.length > 32000)
  const audio = Buffer.concat([Buffer.alloc(48000), samples, Buffer.alloc(288000)])
  const header = Buffer.alloc(44)
  header.write('RIFF')
  header.writeUInt32LE(audio.length + 36, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  format.copy(header, 20)
  header.write('data', 36)
  header.writeUInt32LE(audio.length, 40)
  await writeFile(path, Buffer.concat([header, audio]))
  return { path, duration: Math.ceil(samples.length / 96) + 900 }
}

async function withService(enabled, run) {
  process.env.MIST_DB = ':memory:'
  process.env.MIST_AI = 'off'
  process.env.MIST_SPEECH = enabled ? 'on' : 'off'
  const app = await createServer({
    cacheDir: 'node_modules/.vite-dictate-check', logLevel: 'error',
    server: { host, port, strictPort: true, watch: null, hmr: false, open: false },
  })
  try {
    await app.listen()
    assert.equal(app.httpServer.address().port, port)
    const info = await (await fetch(origin + '/api/session')).json()
    assert.equal(info.model, false)
    assert.equal(info.speech, enabled, 'Local speech unavailable. Run npm run setup:speech first.')
    await run()
  } finally {
    await app.close()
  }
}

async function syntheticBrowser(fixture, lang, mode) {
  const deny = mode === 'denied'
  const args = ['--enable-automation', '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=' + fixture.path,
    deny ? '--deny-permission-prompts' : '--use-fake-ui-for-media-stream', '--mute-audio']
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args,
  })
  try {
    const session = await browser.newBrowserCDPSession()
    const command = await session.send('Browser.getBrowserCommandLine')
    for (const arg of args) assert.ok(command.arguments.includes(arg), 'Missing synthetic capture flag ' + arg)
    await session.detach()
    const context = await browser.newContext({ locale: lang === 'zh' ? 'zh-CN' : 'en-US',
      permissions: deny ? [] : ['microphone'], viewport: { width: 1350, height: 900 } })
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    const captures = [], errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('request', request => {
      if (request.url() === origin + '/api/dictate') captures.push(request.headers()['x-speech-lang'])
    })
    // Observe release of the genuine Chromium fake tracks. Do not supply a
    // mock stream, override AudioWorklet, intercept fetch or stub responses.
    await page.addInitScript(() => {
      localStorage.setItem('mist.settings', JSON.stringify({ sound: false, reduced: true }))
      const media = navigator.mediaDevices
      const get = media.getUserMedia.bind(media)
      const audit = window.captureAudit = { calls: 0, tracks: [] }
      media.getUserMedia = async options => {
        audit.calls++
        const stream = await get(options)
        audit.tracks.push(...stream.getAudioTracks())
        return stream
      }
    })
    await page.goto(origin + '/?lang=' + lang)
    if (mode === 'record' && lang === 'zh') {
      const anonymous = await page.request.post(origin + '/api/dictate', { data: Buffer.alloc(2) })
      assert.equal(anonymous.status(), 401)
    }
    await page.getByTestId('guest').click()
    await page.getByTestId('build-balanced').click()
    await page.getByTestId('profile-next').click()
    const question = page.locator('textarea[name="question"]')
    const before = lang === 'zh' ? '车票上写有日期吗？' : 'Does the ticket show a date?'
    await question.fill(before)
    const readSession = async () => (await page.request.get(origin + '/api/session')).json()
    const initial = await readSession()
    assert.ok(initial.user.guest)
    const dialog = page.locator('dialog.mic-dialog')
    const open = () => page.getByTestId('dictate').click()
    const cancel = async () => {
      await dialog.locator('.button-row .outline').click()
      await dialog.waitFor({ state: 'hidden' })
      assert.equal(await question.inputValue(), before)
    }
    const start = () => page.getByTestId('start-mic').click()
    const stop = page.getByTestId('stop-mic')
    const verifyReleased = () => page.waitForFunction(() =>
      window.captureAudit.tracks.length > 0 && window.captureAudit.tracks.every(t => t.readyState === 'ended'))

    await open()
    assert.equal(await page.evaluate(() => window.captureAudit.calls), 0)
    if (mode !== 'record') {
      if (deny) {
        await start()
        await dialog.getByText(voice.micAccess[1], { exact: true }).waitFor()
        assert.equal(await page.evaluate(() => window.captureAudit.calls), 1)
      } else {
        await dialog.getByText(voice.error_speechUnavailable[0], { exact: true }).waitFor()
        assert.equal(await page.getByTestId('start-mic').count(), 0)
        await rejectInvalid(page.request, initial.user.id, true)
      }
      await cancel()
      await question.fill(before + ' 2')
      assert.equal(await question.inputValue(), before + ' 2')
      assert.equal(captures.length, 0)
      assert.deepEqual(errors, [])
      console.log(mode + ' fallback kept keyboard input usable')
      return
    }

    if (lang === 'zh') await rejectInvalid(page.request, initial.user.id, false)
    await cancel()
    const beginCapture = async (context=page) => {
      await context.getByTestId('dictate').click()
      await start()
      await stop.waitFor()
      // The file plays at real-time speed through Chromium and the worklet.
      await page.waitForTimeout(fixture.duration)
    }
    const record = async (context=page,input=question,old=before) => {
      await beginCapture(context)
      const [result] = await Promise.all([
        page.waitForResponse(origin + '/api/dictate', { timeout: 36000 }), stop.click(),
      ])
      assert.equal(result.status(), 200)
      assert.equal(result.headers()['cache-control'], 'no-store')
      const { text } = await result.json()
      assert.equal(captures.at(-1), lang)
      const bytes = Number(await result.request().headerValue('content-length'))
      assert.ok(bytes > 32000 && bytes <= 640000 && bytes % 2 === 0)
      for (const word of prompts[lang].slice(2)) assert.match(text, word)
      const review = dialog.locator('textarea')
      await review.waitFor()
      assert.equal(await review.inputValue(), text)
      assert.equal(await input.inputValue(), old)
      await verifyReleased()
      return { review, text }
    }
    if (lang === 'zh') {
      // Cover the three distinct ways to cancel an active voice interaction.
      await open()
      await start()
      await stop.waitFor()
      await cancel()
      await verifyReleased()
      assert.equal(captures.length, 0)
      await beginCapture()
      const cancelPending = async () => {
        await stop.click()
        await dialog.getByText(voice.dictating[0], { exact: true }).waitFor()
        await cancel()
      }
      const [aborted] = await Promise.all([
        page.waitForEvent('requestfailed', { predicate: request => request.url() === origin + '/api/dictate' }),
        cancelPending(),
      ])
      assert.match(aborted.failure().errorText, /ABORTED/)
      await verifyReleased()
      await record()
      await cancel()
      console.log('Recording, active request and transcript review cancelled without changing the draft')
    }
    const { review, text } = await record()
    const accept = page.getByTestId('accept-mic')
    const limit = await question.evaluate(el => el.maxLength)
    await review.fill('x'.repeat(limit + 1))
    assert.ok(await accept.isDisabled())
    await review.fill('   ')
    assert.ok(await accept.isDisabled())
    const edited = lang === 'zh' ? '请核实，' + text : 'Please check. ' + text
    await review.fill(edited)
    assert.equal(await question.inputValue(), before)
    await accept.click()
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(await question.inputValue(), edited)
    const draft = await readSession()
    assert.equal(draft.version, initial.version)
    assert.equal(draft.game.agents.length, 0)
    const [saved] = await Promise.all([
      page.waitForResponse(origin + '/api/act'), page.getByTestId('save-flow').click(),
    ])
    assert.equal(saved.status(), 200)
    const agent = (await readSession()).game.agents[0]
    assert.equal(agent.workflow.nodes.find(n => n.id === agent.workflow.start).question, edited)
    assert.equal(captures.length, lang === 'zh' ? 3 : 1)
    assert.deepEqual(errors, [])
    console.log(lang + ' reviewed, confirmed and saved. Synthetic text ' + text)
    // Reuse the same recorded phrase. Editing it in each review tests that
    // player input, rather than the raw transcript, is what gets filed.
    const c=key=>page.getByTestId(key).click()
    const zh=lang==='zh'
    const editIn=async (parent,input,value)=>{
      const old=await input.inputValue()
      const original=await readSession()
      const {review}=await record(parent,input,old)
      await review.fill(value)
      assert.equal(await input.inputValue(),old)
      await accept.click()
      await dialog.waitFor({state:'hidden'})
      assert.equal(await input.inputValue(),value)
      assert.equal((await readSession()).version,original.version,'Review must not send or charge')
    }
    await c('enter-hall')
    await page.locator('main[data-screen=field][data-ready=true]').waitFor()
    await c('auto')
    await page.getByTestId('step').waitFor()
    await c('command')
    await editIn(page.locator('.command-form'),page.locator('input[name=command]'),
      zh?'调查售票台':'Inspect the ticket office')
    await c('send-command');await c('collect');await c('back-field')
    await c('spots');await c('spot-clock');await c('collect');await c('back-field')
    await c('field-board');await c('ask-witness');await c('witness-person-clerk')
    const witness=zh?'入库那天真的称过吗？':'Did you weigh the case on arrival?'
    await editIn(page.locator('dialog[open]'),page.getByTestId('witness-question'),witness)
    await c('witness-send');await c('witness-pin')
    await page.locator('.clue-card[data-kind=testimony]').waitFor()
    await page.locator('[data-card=ticket] .card-body').click()
    const askClerk=zh?'两栏都是 2.40，能证明是空箱吗？':'Both entries say 2.40 kg. Was the case empty?'
    await editIn(page.locator('.debate-composer'),page.locator('.debate textarea[name=question]'),askClerk)
    await c('discuss')
    await page.getByTestId('answer-0').waitFor()
    const r=(await readSession()).game.cases.silver
    assert.equal(r.notes[0].message,askClerk)
    assert.equal(r.thoughts.find(t=>t.kind==='testimony').question,witness)
    await c('add-hypothesis')
    const theory=zh?'也许两个数只抄了一遍。':'The clerk may have copied the empty weight.'
    await editIn(page.locator('.write-opinion'),page.locator('textarea[name=hypothesis]'),theory)
    await c('save-hypothesis')
    await page.locator('.clue-card[data-kind=hypothesis]').waitFor()
    assert.equal((await readSession()).game.cases.silver.thoughts.find(t=>t.kind==='hypothesis').text,theory)
    await c('report');await c('confirm-leave-report')
    const final=zh?'箱子一开始是空的。':'The case was empty from the start.'
    await editIn(page.locator('main[data-screen=report]'),page.locator('textarea[name=statement]'),final)
    await c('submit-report')
    await page.getByTestId('ending-title').waitFor()
    const closing=(await readSession()).game.cases.silver.ending
    assert.equal(closing.statement,final)
    assert.equal(closing.total,180)
    assert.deepEqual(errors,[])
    console.log(lang+' confirmed draft only, then explicitly sent command, witness question, assistant question, theory and report')
  } finally {
    await browser.close()
  }
}

async function rejectInvalid(request, owner, disabled) {
  const expect = async (status, code, data, override = {}) => {
    const response = await request.post(origin + '/api/dictate', { data, headers: {
      'Content-Type': 'application/octet-stream', 'X-Desk-Id': owner, 'X-Speech-Lang': 'zh', ...override,
    } })
    assert.equal(response.status(), status, code)
    assert.equal((await response.json()).error, code)
  }
  const short = Buffer.alloc(32)
  if (disabled) return expect(503, 'speechUnavailable', short)
  await expect(403, 'origin', short, { Origin: 'https://unrelated.test' })
  await expect(409, 'conflict', short, { 'X-Desk-Id': 'unrelated-test-guest' })
  await expect(415, 'invalid', short, { 'Content-Type': 'audio/wav' })
  await expect(400, 'invalid', short, { 'X-Speech-Lang': 'fr' })
  await expect(400, 'invalid', Buffer.alloc(0))
  await expect(400, 'invalid', Buffer.alloc(13))
  await expect(413, 'tooLarge', Buffer.alloc(640002))
  console.log('Malformed dictation requests rejected')
}

if (process.platform !== 'darwin') throw new Error('This speech fixture requires macOS say and Chrome.')
const dir = await mkdtemp(join(tmpdir(), 'mist-dictation-'))
try {
  const zh = await synthetic(dir, 'zh')
  const en = await synthetic(dir, 'en')
  await withService(true, async () => {
    await syntheticBrowser(zh, 'zh', 'record')
    await syntheticBrowser(en, 'en', 'record')
    await syntheticBrowser(en, 'en', 'denied')
  })
  await withService(false, () => syntheticBrowser(zh, 'zh', 'disabled'))
} finally {
  await rm(dir, { recursive: true, force: true })
}

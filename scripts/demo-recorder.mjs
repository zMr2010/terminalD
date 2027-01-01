// Film the actual game in a same-origin frame. The subtitle strip, pointer and
// click highlight live in the surrounding page, outside the game document.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const fps = 30
const stage = `<!doctype html><html lang="zh-CN">
<meta charset="utf-8"><title>Terminal Detective · 失银案实录</title><link rel="icon" href="data:,">
<style>
*{box-sizing:border-box}body{margin:0;background:#152c3d;overflow:hidden;color:#fffaf0;
  font-family:"PingFang SC","Microsoft YaHei",sans-serif}
iframe{display:block;width:100vw;height:calc(100vh - 84px);border:0}
footer{height:84px;display:grid;grid-template-columns:202px minmax(0,1fr) 174px;align-items:center;
  padding-inline:30px;border-top:2px solid #c6a262;background:linear-gradient(108deg,#132939,#1e394b)}
#step{display:flex;align-items:center;gap:16px;color:#f5ddb3;font-size:21px;font-weight:500;
  height:38px;border-right:1px solid #ceb78366}
#number{font:italic 28px Georgia,serif;color:#dfb974;}
#caption{font-size:26px;line-height:38px;letter-spacing:.35px;font-weight:500;text-align:center;white-space:nowrap}
#mode{font-size:17px;letter-spacing:.8px;text-align:right;line-height:25px;color:#d7e3e8}
#mode strong{font-size:18px;letter-spacing:2px;color:#f2ce92;font-weight:500}
#cursor,#pulse{position:fixed;left:0;top:0;pointer-events:none;z-index:2;will-change:transform}
#cursor{filter:drop-shadow(0 2px 2px #11273480);transform:translate(-80px,-80px)}
#pulse{width:46px;height:46px;margin:-23px;border:3px solid #ab3e25;background:#ffd67f88;
  box-shadow:0 0 0 2px #fff9ed,0 0 7px 2px #1116;border-radius:50%;opacity:0}
#cursor b{display:none;position:absolute;left:26px;top:-6px;width:59px;text-align:center;
  background:#173145;font-size:17px;padding:4px;color:#ffe7aa}
#cursor.right b{display:block}
</style>
<iframe id="game" name="game" title="Terminal Detective"></iframe>
<footer><div id="step"><span id="number"></span><span id="label"></span></div>
<div id="caption"></div><div id="mode"><strong>本地规则</strong><br>失银案 · 含剧透</div></footer>
<div id="pulse"></div><div id="cursor">
<svg width="30" height="35" viewBox="0 0 30 35"><path fill="#132a40" stroke="#fffcf2" stroke-linejoin="round" stroke-width="2.5"
  d="M2 2L25 19L15 20L21 31L15 34L9 22L2 29Z"/><path d="M5 8L15 16L8 17L5 21Z" fill="#f6c96b"/></svg>
<b>右键</b></div>
<script>
const frame=document.querySelector('iframe')
const cursor=document.querySelector('#cursor'), pulse=document.querySelector('#pulse')
frame.addEventListener('load',()=>{
  const win=frame.contentWindow
  function move(e){
    cursor.style.transform='translate('+(e.clientX-2)+'px,'+(e.clientY-2)+'px)'
  }
  win.addEventListener('pointermove',move,true)
  win.addEventListener('pointerdown',e=>{
    move(e)
    cursor.classList.toggle('right', e.button===2)
    pulse.style.left=e.clientX+'px'
    pulse.style.top=e.clientY+'px'
    pulse.animate([{opacity:1,transform:'scale(.52)'},{opacity:0,transform:'scale(1.28)'}],{duration:490})
  },true)
  win.addEventListener('pointerup',()=>cursor.classList.remove('right'),true)
})
frame.src='/?lang=zh'
</script></html>`

// Chrome supplies presentation timestamps, with no new frames during static
// reading time. Hold the last real frame until the next one arrives. Sampling
// by time keeps the final cut at normal speed even on slower hardware.
async function record(page, file) {
  const {width, height} = page.viewportSize()
  const capture = await page.context().newCDPSession(page)
  const ffmpeg = spawn('ffmpeg', [
    '-nostdin', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps),
    '-threads', '2', '-c:v', 'mjpeg', '-i', 'pipe:0', '-an',
    '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setsar=1',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast', '-threads', '3', '-g', '60',
    '-movflags', '+faststart', '-metadata', 'title=Terminal Detective · 失银案实录', file,
  ], { stdio: ['pipe', 'ignore', 'inherit'] })
  let failure, start, prior, output = 0
  const closed = once(ffmpeg, 'close').catch(error => { failure = error })
  ffmpeg.stdin.on('error', error => { failure = error })
  const extendUntil = time => {
    if (!prior || failure) return
    const target = Math.round((time - start) * fps)
    while (output < target) {
      if (ffmpeg.stdin.writableLength > 96 * 1024 * 1024) {
        failure = Error('Encoder fell behind, stopping before further buffering')
        return
      }
      ffmpeg.stdin.write(prior)
      output++
    }
  }
  capture.on('Page.screencastFrame', ({ sessionId, metadata, data }) => {
    capture.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    start ??= metadata.timestamp
    extendUntil(metadata.timestamp)
    prior = Buffer.from(data, 'base64')
  })
  await capture.send('Page.startScreencast', { format: 'jpeg', quality: 97,
    maxWidth: width, maxHeight: height, everyNthFrame: 1 })
  // A still screen can produce no CDP event for several seconds. Feed the
  // encoder gradually, with a small allowance for late frames from Chrome.
  const hold = setInterval(() => extendUntil(Date.now() / 1000 - .25), 250)
  return async () => {
    clearInterval(hold)
    await capture.send('Page.stopScreencast').catch(() => {})
    extendUntil(Date.now() / 1000)
    ffmpeg.stdin.end()
    const status = await closed
    if (failure) throw failure
    assert.equal(status[0], 0, 'Encoding failed')
    assert.ok(output > fps, 'No video captured')
    console.log('Captured', output, 'frames at', fps, 'fps')
    return output / fps
  }
}

export async function openStudio({ rehearse = false, onDevice = false } = {}) {
  Object.assign(process.env, { MIST_DB: ':memory:', MIST_AI: onDevice ? 'on' : 'off', MIST_SPEECH: 'off' })
  const dir = await mkdtemp('/tmp/mist-demo-')
  console.log('Working directory', dir)
  const host = '127.0.0.1', port = 5213
  const origin = 'http://' + host + ':' + port
  const file = join(dir, 'recording.mp4')
  const errors = []
  const app = await createServer({
    cacheDir: join(dir, 'vite'), logLevel: 'error',
    server: { host, port, strictPort: true, watch: null, hmr: false, open: false },
    plugins: [{
      name: 'local-recording-stage',
      configureServer(server) {
        server.middlewares.use('/__record__', (_, res) => {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(onDevice ? stage.replace('本地规则', '本机模型').replace('失银案 · 含剧透', '重查 · 双助手') : stage)
        })
      },
    }],
  })
  let browser, finish
  async function close() {
    try { return finish ? await finish() : 0 }
    finally {
      await browser?.close()
      await app.close()
    }
  }
  try {
    await app.listen()
    assert.equal(app.httpServer.address().port, port)
    const capabilities = await (await fetch(origin + '/api/session')).json()
    assert.equal(capabilities.model, onDevice, 'Check local model availability before recording')
    assert.equal(capabilities.speech, false)
    assert.equal(capabilities.user, null)
    browser = await chromium.launch({
      executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      headless: true, args: ['--mute-audio', '--enable-gpu'],
    })
    const viewport = onDevice ? { width: 1600, height: 1000 } : { width: 1440, height: 900 }
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1, locale: 'zh-CN' })
    page.setDefaultTimeout(onDevice ? 38000 : 15000)
    page.on('pageerror', error => errors.push(error.message))
    page.on('requestfailed', req => {
      if (!req.failure().errorText.includes('ABORTED')) errors.push(req.url())
    })
    await page.goto(origin + '/__record__')
    const game = page.frame('game')
    await game.getByTestId('guest').waitFor()
    await game.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map(img => img.decode()))
    })
    const snapshot = name => (rehearse || name === 'failure')
      ? page.screenshot({ path: join(dir, name + '.png') })
      : Promise.resolve()
    const start = async () => {
      if (!rehearse) finish = await record(page, file)
    }
    return { dir, file, game, page, errors, start, snapshot, close }
  } catch (error) {
    await close()
    throw error
  }
}

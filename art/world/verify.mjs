// Run "node art/world/verify.mjs". Add --update to refresh the review images.
// The temporary server contains the field only, with no API or account data.
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = join(root, 'art/world/validation')
const update = process.argv.includes('--update')
const software = process.argv.includes('--software')
const port = 5211
const desktop = { width: 1440, height: 900 }
const portrait = { width: 390, height: 844 }
const url = 'http://127.0.0.1:' + port + '/art/world/fixture.html?'
const failures = []
const shots = new Map()
const cacheDir = await mkdtemp(join(process.platform === 'win32' ? tmpdir() : '/tmp', 'mist-world-check-'))

async function launch() {
  const args = ['--enable-webgl']
  if (software) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader')
  else if (process.platform === 'darwin') args.push('--use-angle=metal')
  return chromium.launch({ channel: 'chrome', args }).catch(() => chromium.launch({ args }))
}

async function open(browser, query, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? portrait : desktop,
    hasTouch: mobile,
    isMobile: mobile,
  })
  page.setDefaultTimeout(software ? 65000 : 16000)
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') failures.push(msg.text())
  })
  page.on('response', (response) => {
    if (!response.ok()) failures.push(response.url() + ' ' + response.status())
  })
  await page.goto(url + query)
  await page.waitForFunction(() => window.fixture?.ready.length || window.fixture?.errors.length)
  assert.deepEqual(await page.evaluate(() => window.fixture.errors), [])
  const models = await page.evaluate(() => ({
    lite: document.querySelector('.elm-world').dataset.lite === 'true',
    files: performance
      .getEntriesByType('resource')
      .map((r) => r.name)
      .filter((n) => n.endsWith('.glb')),
  }))
  const params = new URLSearchParams(query)
  const expected = Number(params.get('party') || '0') + Number(!params.has('eye'))
  assert.equal(new Set(models.files).size, expected)
  assert.ok(models.files.every((n) => n.endsWith('-field.glb') === models.lite))
  if (params.has('eye')) assert.ok(!models.files.some((n) => n.includes('/iris')))
  return page
}

const set = (page, state) => page.evaluate((values) => window.fixture.set(values), state)
const pin = (page, id) => page.locator('.elm-pin[data-id="' + id + '"]')
const steps = (page) => page.evaluate(() => window.fixture.steps.length)
const waitMotion = (page, n) => page.waitForFunction((n) => window.fixture.steps.length > n, n)

async function capture(page, name) {
  const frame = await page.screenshot()
  const stats = await sharp(frame).greyscale().stats()
  assert.ok(stats.channels[0].stdev > 12, name + ' is blank or unusually flat')
  if (update) shots.set(name, await sharp(frame).webp({ quality: 86 }).toBuffer())
}

async function frameRate(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        const gl = document.querySelector('canvas').getContext('webgl2')
        const info = gl.getExtension('WEBGL_debug_renderer_info')
        const renderer = info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
        let start,
          count = 0
        function sample(now) {
          if (count === 0) start = now
          if (count++ < 48) return requestAnimationFrame(sample)
          resolve({
            renderer,
            buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
            rAF: Math.round(48000 / (now - start)),
            readyMs: Math.round(window.fixture.ready[0]),
          })
        }
        requestAnimationFrame(sample)
      })
  )
}

async function arrive(page, id, number) {
  await page.waitForFunction((n) => window.fixture.visits.length >= n, number)
  await page.waitForTimeout(500)
  const last = await page.evaluate(() => {
    const f = window.fixture
    return [f.moves.at(-1), f.near.at(-1), f.visits.at(-1), f.visits.length]
  })
  assert.deepEqual(last, [id, id, id, number], 'One arrival for ' + id)
}

async function route(browser, room) {
  const hall = room === 'hall'
  const page = await open(browser, 'room=' + room + '&party=3&eye')
  const route = hall ? ['case', 'poster', 'clock', 'ticket', 'letter'] : ['log', 'coat', 'gear', 'wire', 'window']
  console.log(room, await frameRate(page))
  assert.equal(await page.locator('.elm-pin:visible').count(), 5)
  await capture(page, room)
  await page.evaluate(
    (ids) =>
      window.fixture.set({
        companions: window.fixture.party.map((p, i) => ({ ...p, targetId: ids[i + 1], stamina: i === 2 ? 0 : 6 })),
      }),
    route
  )
  for (const [seq, id] of route.entries()) {
    if (seq === 0 && hall) {
      // Tap leather in the scene, below the separate DOM pin.
      const rect = await pin(page, id).boundingBox()
      await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2 + desktop.height * 0.094)
    } else if (seq === 0) {
      await pin(page, id).click()
    } else {
      await set(page, { goTo: { id, seq } })
    }
    await arrive(page, id, seq + 1)
    if (id === 'window') await capture(page, 'west-bridge')
    if (id === 'case') {
      await set(page, { observing: true })
      await page.waitForTimeout(420)
      await capture(page, 'silver')
      await set(page, { observing: false })
    }
    await set(page, { found: route.slice(0, seq + 1) })
    await pin(page, id).and(page.locator('[data-filed=true]')).waitFor({ state: 'attached' })
  }
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.fixture.visits.length === 6)
  const record = await page.evaluate(() => ({
    visits: window.fixture.visits,
    moved: window.fixture.steps.some((s) => s.sprinting),
    finite: window.fixture.steps.every((s) => s.distance > 0 && s.phase >= 0 && s.phase < 1),
    ready: window.fixture.ready.length,
    errors: window.fixture.errors,
  }))
  assert.deepEqual(record, { visits: [...route, route.at(-1)], moved: true, finite: true, ready: 1, errors: [] })
  console.log('✓', route.join(' → '), '· E')
  await page.close()
}

async function touch(browser) {
  const page = await open(browser, 'room=hall&lang=en&party=3&eye', true)
  await set(page, { observing: true, found: ['case'] })
  await page.waitForTimeout(520)
  const pins = await page.locator('.elm-pin:visible').evaluateAll((buttons) =>
    buttons.map((button) => {
      const r = button.getBoundingClientRect()
      return { left: r.x, y: r.y + r.height / 2, right: r.right, edge: button.dataset.edge }
    })
  )
  assert.equal(pins.length, 5)
  assert.ok(pins.some((p) => p.edge === 'left') && pins.some((p) => p.edge === 'right'))
  assert.ok(
    pins.every(
      (p) => p.left >= 0 && p.right <= portrait.width && p.y >= portrait.height * 0.28 && p.y <= portrait.height * 0.74
    )
  )
  assert.equal(await pin(page, 'case').getAttribute('aria-label'), 'Inspect Sealed valise · Filed')
  await capture(page, 'portrait')
  await pin(page, 'letter').tap()
  await arrive(page, 'letter', 1)
  await set(page, { lang: 'zh' })
  await page.locator('[aria-label="查看 封缄皮箱 · 已取证"]').waitFor({ state: 'attached' })
  await page.close()
  console.log('✓ 390 × 844 touch, safe zone, bilingual filed marker')
}

async function controls(browser) {
  const page = await open(browser, 'room=hall&case=job&paused&eye')
  await page.keyboard.down('w')
  await page.waitForTimeout(240)
  await page.keyboard.up('w')
  assert.equal(await steps(page), 0)
  await set(page, { paused: false })
  await pin(page, 'letter').waitFor()
  await page.keyboard.down('ArrowUp')
  await waitMotion(page, 2)
  await page.keyboard.up('ArrowUp')
  assert.ok(await page.evaluate(() => window.fixture.steps.every((s) => !s.sprinting)))
  await page.keyboard.down('Shift')
  await page.keyboard.down('d')
  await page.waitForFunction(() => window.fixture.steps.some((s) => s.sprinting))
  await page.keyboard.up('d')
  await page.keyboard.up('Shift')
  const original = await pin(page, 'clock').getAttribute('data-xy')
  await page.mouse.move(695, 650)
  await page.mouse.down()
  await page.mouse.move(761, 628, { steps: 5 })
  await page.mouse.up()
  await page.waitForFunction((xy) => document.querySelector('[data-id=clock]').dataset.xy !== xy, original)
  assert.deepEqual(await page.evaluate(() => window.fixture.moves), [])
  const n = await steps(page)
  // After the rightward look, the valise lies on the centre ray. Pick the
  // near paving to its left instead of the case's projected volume.
  await page.mouse.click(520, 817)
  await waitMotion(page, n)
  assert.deepEqual(await page.evaluate(() => window.fixture.moves), [null])
  await set(page, { paused: true })
  await pin(page, 'clock').waitFor({ state: 'hidden' })
  const count = await steps(page)
  await page.waitForTimeout(240)
  assert.equal(await steps(page), count)
  await set(page, { paused: false })
  await page.waitForTimeout(240)
  assert.equal(await steps(page), count)
  await page.evaluate(() =>
    document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
  )
  await page.waitForFunction(() => window.fixture.errors.length > 0)
  assert.deepEqual(await page.evaluate(() => window.fixture.errors), ['WebGL context lost'])
  await page.close()
  console.log('✓ pause at boot, walk, sprint, drag, floor pick, pause/resume, context loss')
}

async function viewpoints(browser, room) {
  const page = await open(browser, 'room=' + room + '&party=3')
  const first = room === 'hall' ? 'case' : 'log'
  await capture(page, room + '-follow')
  await pin(page, first).click()
  await arrive(page, first, 1)
  const count = await steps(page)
  await set(page, { firstPerson: true })
  await page.waitForTimeout(350)
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.fixture.visits.length === 2)
  await set(page, { firstPerson: false })
  await page.waitForTimeout(350)
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.fixture.visits.length === 3)
  assert.equal(await steps(page), count)
  assert.deepEqual(await page.evaluate(() => window.fixture.visits), [first, first, first])
  assert.equal(await page.evaluate(() => window.fixture.ready.length), 1)
  await page.close()
  console.log('✓', room, '· same location while switching cameras twice')
}

// Closing a browser tab skips React's normal component teardown. Unmount in a
// live page instead to cover both leaving the field and leaving from a board.
async function teardown(browser) {
  const page = await open(browser, 'room=hall&party=1&eye')
  for (const paused of [false, true]) {
    await set(page, { reduced: true, paused: true })
    await page.locator('.elm-world[data-paused=true]').waitFor()
    if (!paused) {
      await set(page, { paused: false })
      await page.locator('.elm-world[data-paused=false]').waitFor()
    }
    await set(page, { removed: true })
    await page.locator('.elm-world').waitFor({ state: 'detached' })
    // R3F releases the renderer on a timer after the root has been removed.
    await page.waitForTimeout(720)
    assert.deepEqual(await page.evaluate(() => window.fixture.errors), [])
    assert.deepEqual(failures, [])
    if (!paused) {
      await set(page, { removed: false })
      await page.waitForFunction(() => window.fixture.ready.length === 2)
    }
  }
  await page.close()
  console.log('✓ reduced motion · resume, unmount, remount and leave while paused')
}

async function solo(browser, room) {
  const page = await open(browser, 'room=' + room + '&party=1&eye')
  await set(page, { observing: true })
  // SwiftShader can still be on the first frame when a fixed timer expires.
  // Wait for the actual fade, then check geometry independently of visibility.
  await page.waitForFunction(() => {
    const labels = [...document.querySelectorAll('.elm-pin:not([hidden]) span')]
    return labels.length === 5 && labels.every((label) => getComputedStyle(label).opacity === '1')
  }, undefined, { timeout: software ? 10000 : 3000 })
  const labels = await page.locator('.elm-pin:visible span').evaluateAll((spans) =>
    spans.map((el) => {
      const r = el.getBoundingClientRect()
      return {
        visible: getComputedStyle(el).opacity === '1',
        x: r.x / innerWidth,
        right: r.right / innerWidth,
        top: r.y / innerHeight,
        bottom: r.bottom / innerHeight,
      }
    })
  )
  assert.equal(labels.length, 5)
  // Conservative bounds around the closest assistant in the starting view.
  assert.ok(labels.every((l) => l.visible && (l.right < 0.326 || l.x > 0.411 || l.bottom < 0.435 || l.top > 0.79)))
  await capture(page, room + '-observe')
  await page.close()
  console.log('✓', room, '· five legible labels around one assistant')
}

let server, browser
try {
  server = await createServer({
    root,
    configFile: false,
    cacheDir,
    plugins: [react()],
    logLevel: 'error',
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      watch: null,
      hmr: false,
      fs: { allow: [cacheDir, ...['src', 'art/world', 'public', 'node_modules'].map((part) => join(root, part))] },
    },
    optimizeDeps: { entries: ['art/world/fixture.html'] },
  })
  await server.listen()
  browser = await launch()
  await teardown(browser)
  await route(browser, 'hall')
  await route(browser, 'tower')
  await touch(browser)
  await controls(browser)
  await viewpoints(browser, 'hall')
  await viewpoints(browser, 'tower')
  await solo(browser, 'hall')
  await solo(browser, 'tower')
  assert.deepEqual(failures, [])
  if (update) {
    await mkdir(output, { recursive: true })
    for (const [name, image] of shots) await writeFile(join(output, name + '.webp'), image)
  }
} finally {
  await browser?.close()
  await server?.close()
  await rm(cacheDir, { force: true, recursive: true })
}

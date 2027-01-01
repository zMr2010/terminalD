// Record a throwaway game from its title screen. No preloaded storage,
// development shortcuts or writes to the game API from this driver.
// From the repo root, with Chrome, ffmpeg and ffprobe installed:
//   node scripts/demo.mjs --rehearse  (fast screenshots in /tmp)
//   node scripts/demo.mjs --review    (real-time MP4 in /tmp)
//   node scripts/demo.mjs             (verify and publish the complete run)
//   node scripts/demo.mjs --voices    (separate two-assistant film in /tmp, requires Qwen)
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { openStudio } from './demo-recorder.mjs'
import { syncDemo,timedText } from './demo-assets.mjs'

const rehearse = process.argv.includes('--rehearse')
const opening = process.argv.includes('--opening')
const throughWitness = process.argv.includes('--witness')
const voices = process.argv.includes('--voices')
if (voices && (opening || throughWitness)) throw Error('Record either the opening or the two-assistant case')
const studio = await openStudio({ rehearse, onDevice: voices })
const { page, game, snapshot } = studio
const id = key => game.getByTestId(key)
const el = selector => game.locator(selector)
const screen = name => el('main:visible[data-screen="' + name + '"]').waitFor()
const box = () => el('dialog[open]').last()
const wait = ms => sleep(rehearse ? Math.min(ms, 160) : ms)
const subtitles = []
let pointer = { x: 816, y: 555 }, began
const dot = async (x, y) => {
  await page.mouse.move(Math.round(x), Math.round(y))
  pointer = { x, y }
}

async function cue(number, label, text) {
  const elapsed = began ? Math.floor((performance.now() - began) / 1000) : 0
  console.log('+' + elapsed, label, text)
  const fits = await page.evaluate(({ number, label, text }) => {
    document.getElementById('number').textContent = String(number).padStart(2, '0')
    document.getElementById('label').textContent = label
    const caption = document.getElementById('caption')
    caption.textContent = text
    return caption.scrollWidth <= caption.clientWidth && caption.getBoundingClientRect().right <
      document.getElementById('mode').getBoundingClientRect().right
  }, { number, label, text })
  assert.ok(fits, 'Subtitle is too long: ' + text)
  subtitles.push({ start: began ? Math.round(performance.now() - began) : 0, number, label, text })
}

// Move the actual pointer at wall-clock speed, easing into each destination.
async function glide(x, y, ms) {
  const dx = x - pointer.x, dy = y - pointer.y, d = Math.hypot(dx, dy)
  if (d < 2 || rehearse) return dot(x, y)
  const duration = ms ?? Math.min(920, 250 + d * .54)
  const bend = Math.min(34, d * .043)
  const from = pointer, start = performance.now()
  for (let t = 0; t < 1; t = (performance.now() - start) / duration) {
    const u = t * t * (3 - 2 * t), arc = Math.sin(u * Math.PI) * bend
    await dot(from.x + dx * u + arc * dy / d, from.y + dy * u - arc * dx / d)
    await sleep(11)
  }
  await dot(x, y)
}

async function hover(locator, fraction = .5, fy = .5) {
  await locator.waitFor()
  await locator.scrollIntoViewIfNeeded()
  const rect = await locator.boundingBox()
  const x = rect.x + fraction * rect.width
  const y = rect.y + fy * rect.height
  const viewport = page.viewportSize()
  assert.ok(x >= 0 && x < viewport.width && y >= 0 && y < viewport.height - 84, 'Off screen ' + locator)
  await glide(x, y)
  await wait(185)
}
async function click(target, x, y) {
  const locator = typeof target === 'string' ? id(target) : target
  await locator.click({ trial: true })
  await hover(locator, x, y)
  const over = await locator.evaluate((target, point) =>
    target.contains(document.elementFromPoint(point.x, point.y)), pointer)
  assert.ok(over, 'Target obscured during move: ' + locator)
  await page.mouse.down()
  await wait(85)
  await page.mouse.up()
  await wait(205)
}
const close = () => click(box().locator('.dialog-cap > .icon-btn').last())
async function type(locator, text) {
  await click(locator, .16)
  const rect = await locator.boundingBox()
  await glide(rect.x + rect.width - 14, rect.y + rect.height - 11, 270)
  if (await locator.inputValue()) await page.keyboard.press('ControlOrMeta+a')
  await wait(130)
  for (const char of text) {
    await page.keyboard.insertText(char)
    if (!rehearse) await wait(/[，。？！]/.test(char) ? 235 : 102)
  }
  assert.equal(await locator.inputValue(), text)
  await wait(460)
}

// Observe the real response to this click. The driver never supplies its own
// result, creates a clue or advances the state without a visible action.
async function act(type, target) {
  const [response] = await Promise.all([
    page.waitForResponse(response => {
      const r = response.request()
      return r.url().endsWith('/api/act') && r.method() === 'POST' && r.postDataJSON().action.type === type
    }),
    typeof target === 'function' ? target() : click(target),
  ])
  const data = await response.json()
  assert.equal(response.status(), 200, data.error)
  return data.game
}

async function recruit() {
  await cue(1, '失银案', '本片使用本地规则，本机模型另测。以下会揭晓隐藏结局。')
  await wait(550)
  await studio.start()
  began = performance.now()
  await wait(3500)
  await cue(1, '失银案', '封蜡没破，箱里的银却不见了。先查车站到底称过几次。')
  await wait(1050)
  await click('guest')
  await screen('hire')
  await wait(1100)
  await cue(1, '招募助手', '先给助手分配 12 点。选「均衡」，四项各 3 点。')
  await click('build-balanced')
  assert.deepEqual(await el('.skill-edit b').allTextContents(), ['3', '3', '3', '3'])
  await wait(1700)
  await snapshot('01-balanced')
  await click('profile-next')
  await screen('workflow')
  await cue(1, '编排工作流', '给判断节点换一句话。能取证就查，不能就跳到下一个目标。')
  await wait(750)
  await type(el('textarea[name="question"]'), '这个目标能取证吗？')
  await glide(685, 362)
  await wait(1050)
  await snapshot('02-workflow')
  await cue(1, '编排工作流', '先试运行。判断和取证各花 1 点，6 点体力最多拿三件。')
  await click('trial')
  await el('.trial-dialog li').nth(5).waitFor()
  await wait(2850)
  await snapshot('03-trial')
  await close()
  await cue(1, '招募助手', '确认招募花掉 120 银珠。带她去白榆总站取证。')
  const hired = await act('recruit', 'save-flow')
  assert.equal(hired.wallet, 0)
  assert.equal(hired.agents.length, 1)
  await screen('hub')
  await wait(2100)
  await snapshot('04-office')
}

async function field() {
  await cue(2, '进站勘查', '入场花 30 体力。先暂停自动行动，看看助手怎么判断。')
  const state = await act('enter', 'enter-hall')
  assert.equal(state.energy, 90)
  await el('[data-screen="field"][data-ready="true"][data-view="webgl"]').waitFor()
  await act('auto', 'auto')
  await id('step').waitFor()
  await wait(900)
  await snapshot('05-hall')
  await cue(2, '进站勘查', '按住鼠标右键进入观察模式，先认清售票台、挂钟和皮箱的位置。')
  await glide(780, 529)
  await page.mouse.down({ button: 'right' })
  await el('[data-observing="true"].field').waitFor()
  await wait(1950)
  await snapshot('06-observe')
  await page.mouse.up({ button: 'right' })
  const hints = [
    '点一次「执行一步」，看右上角。她先判断能不能查。',
    '再点一次，才拿到第一件证物。还剩 4 点体力。',
    '再跑两轮。她会自己选下一个目标。',
  ]
  let next
  for (let i = 0; i < 6; i++) {
    if (i < hints.length) await cue(2, '单步取证', hints[i])
    next = await act('tick', 'step')
    assert.equal(next.live.actors[0].stamina, 5 - i)
    await wait(i < 2 ? 1750 : 630)
  }
  assert.deepEqual(Object.keys(next.cases.silver.found).sort(), ['case', 'clock', 'ticket'])
  await cue(2, '单步取证', '货单、寄存条和皮箱都查到了。她力竭了，还能参与讨论。')
  await click('log')
  await el('.activity-history').waitFor()
  await wait(2800)
  await snapshot('07-log')
  await close()
}

async function collect(key, note) {
  const view = el('.evidence-dialog')
  await view.waitFor()
  assert.equal(await view.locator('img').first().getAttribute('src'), '/art/' + key + '.webp')
  await wait(600)
  const result = await act('inspect', 'collect')
  assert.ok(result.cases.silver.found[key])
  await id('back-field').waitFor()
  await cue(3, '亲自搜证', note)
  await wait(3250)
  await snapshot('08-' + key)
  await click('back-field')
}
async function investigate() {
  await cue(3, '亲自搜证', '还缺装箱时的记录。我自己输入指令，去看写字台上的信。')
  await click('command')
  await type(el('input[name="command"]'), '调查写字台的信')
  await click('send-command')
  await collect('letter', '装箱人的素描写着总重 2.46 公斤。银箔还裱在纸上。')
  await cue(3, '亲自搜证', '再打开「现场目标」，去月台告示看看谁检查过这间大厅。')
  await click('spots')
  await wait(620)
  await click('spot-poster')
  await collect('poster', '木匠两次发现细泥线。先把这张图留下，等会儿核对方向。')
}

async function interview() {
  await cue(4, '询问证人', '拿着寄存条问值班员。他能说清入库那一栏是怎么填的。')
  await click('field-witness')
  await click('witness-person-clerk')
  await type(id('witness-question'), '你们入库时称过吗？')
  await click('witness-send')
  const answer = id('witness-answer').locator('p')
  await answer.waitFor()
  assert.match(await answer.innerText(), /没称.*秤坏.*空箱/)
  await glide(1078, 406)
  await cue(4, '询问证人', '他说秤坏了，抄的是空箱重。把证词放上板，留下原话。')
  await wait(5700)
  await snapshot('09-witness')
  const state = await act('interview', 'witness-pin')
  await screen('board')
  await glide(965, 701)
  await wait(2350)
  await snapshot('10-statement')
  const key = state.cases.silver.lastTestimonyId
  assert.match(key, /^idea\d+$/)
  return key
}

const card = key => el('[data-card="' + key + '"] .card-body')
const selected = () => el('[data-card] .card-body[aria-pressed=true]').evaluateAll(buttons =>
  buttons.map(button => button.closest('[data-card]').dataset.card).sort())
const checkPicked = async (...keys) => assert.deepEqual(await selected(), keys.sort())

async function dragCase() {
  const target = card('case')
  const before = await target.boundingBox()
  await hover(target)
  await act('layout', async () => {
    await page.mouse.down()
    await wait(165)
    await glide(pointer.x - 25, pointer.y + 19, 570)
    await wait(245)
    await page.mouse.up()
    await wait(375)
  })
  const after = await target.boundingBox()
  assert.ok(Math.hypot(before.x - after.x, before.y - after.y) > 8)
}

async function discuss(keys, question, slug, link) {
  await checkPicked(...keys)
  await type(el('.debate textarea[name="question"]'), question)
  await snapshot(slug + '-question')
  const result = await act('discuss', 'discuss')
  const note = result.cases.silver.notes[0]
  assert.equal(note.message, question)
  assert.equal(note.source, voices ? 'model' : 'rules', note.notice)
  assert.deepEqual([...note.inputs].sort(), [...keys].sort())
  if (link) assert.ok(note.linkIds.includes(link), JSON.stringify(note))
  await id('answer-0').waitFor()
  assert.equal(await id('answer-0').innerText(), note.replies[0].text)
  const replyVisible = await id('answer-0').evaluate(node => {
    const parent = node.closest('.debate-reader').getBoundingClientRect()
    const rect = node.getBoundingClientRect()
    return rect.top >= parent.top && rect.bottom <= parent.bottom
  })
  assert.ok(replyVisible, 'Reply must fit in the reading area')
  console.log(slug, note.replies[0].text)
  if (note.thoughtId) {
    const thought = el('[data-card="' + note.thoughtId + '"]')
    await thought.waitFor()
    assert.equal(await thought.getAttribute('data-kind'), 'deduction')
  }
  await glide(967, 684)
  await wait(590)
  await snapshot(slug + '-answer')
  return note
}

// The game keeps supplementary leads below the reply. Use a real wheel to
// bring the supporting and opposing arguments into the reading area.
async function showCandidate(index, slug) {
  const first = index === 0
  const region = await el('.debate-reader').boundingBox()
  const item = id('readings').locator('article').nth(index)
  await item.waitFor()
  const top = (await (first ? id('readings') : item).boundingBox()).y
  const delta = Math.round(top - region.y - (first ? 58 : 12))
  await glide(region.x + region.width - 38, region.y + region.height * .63)
  const steps = rehearse ? 1 : Math.min(34, Math.max(15, Math.round(Math.abs(delta) / 12)))
  let advanced = 0
  for (let i = 1; i <= steps; i++) {
    const next = Math.round(delta * (.5 - .5 * Math.cos(Math.PI * i / steps)))
    await page.mouse.wheel(0, next - advanced)
    advanced = next
    if (!rehearse) await sleep(14)
  }
  await wait(220)
  await glide(region.x - 44, region.y + region.height - 24)
  const box = await item.boundingBox()
  assert.ok(box.y >= region.y - 2 && box.y + box.height <= region.y + region.height + 2,
    'Obscured suggestion ' + JSON.stringify({ box, region }))
  await snapshot(slug + '-suggestion')
  return item
}

async function compare(testimony) {
  await checkPicked(testimony)
  assert.equal(await el('[data-card="' + testimony + '"]').getAttribute('data-kind'), 'testimony')
  await cue(5, '核对证词', '点卡片就能选中。先清空选择，单看货单能读出什么？')
  await click('clear-selection')
  await click(card('ticket'))
  await wait(600)
  const single = await discuss(['ticket'], '两栏都是 2.40 公斤，能证明箱子是空的吗？', '11-alone')
  assert.deepEqual(single.ids, ['ticket'])
  assert.doesNotMatch(single.replies[0].text, /秤坏|2\.46|米浆/)
  await cue(5, '核对证词', '货单没说这两个数怎么来的。再点刚才的证词，补上这个缺口。')
  await wait(4900)
  await click(card(testimony))
  const checked = await discuss(['ticket', testimony], '这份证词算一次独立称重吗？', '12-check', 'tare')
  assert.match(checked.replies[0].text, /证词|称过|又称/)
  await cue(5, '核对证词', '证词印证了寄存条。两份材料说的是同一次抄写。')
  await wait(5600)

  await cue(6, '三件对读', '拖动只会整理位置。现在选货单、寄存条和装箱人的素描。')
  await click('clear-selection')
  await click(card('ticket'))
  await dragCase()
  await checkPicked('ticket')
  await click(card('clock'))
  await click(card('letter'))
  const trio = ['ticket', 'clock', 'letter']
  await cue(6, '三件对读', '把装箱人写的总重和车站的空箱重放在一起比。')
  const loading = await discuss(trio, '入库栏也是 2.40 公斤，箱子从头是空的吗？', '13-trio', 'loading')
  const reply = loading.replies[0].text
  for (const part of ['秤坏', '2.40', '2.46', '60']) assert.ok(reply.includes(part), reply)
  await cue(6, '三件对读', '2.46 减去 2.40，多出 60 克。看左边，这个推论上板了。')
  await wait(8350)
  await cue(6, '检验猜想', '往下看。空箱的猜想解释不了素描上的数，也可以再问装箱人。')
  const alternative = await showCandidate(0, '13-trio')
  assert.match(await alternative.innerText(), /2\.46/)
  await alternative.getByTestId('cross-check-0').waitFor()
  await wait(4800)
  await cue(6, '追问助手', '保留这三件，接着问。多出来的分量里可能还有包装。')
  const pure = await discuss(trio, '60 克都是银吗？', '14-pure')
  assert.match(pure.replies[0].text, /纸/)
  assert.match(pure.replies[0].text, /米浆/)
  await cue(6, '追问助手', '纸和米浆也有分量。要证明装过银，还得找实物痕迹。')
  await wait(5700)
  assert.equal(pure.thoughtId, loading.thoughtId)
  await click('use-conclusion')
  await checkPicked(loading.thoughtId)
  await snapshot('15-selected')
  await cue(7, '复用推论', '「用这条推论」只选中刚才的新卡。再点「封蜡下的银屑」。')
  await wait(1700)
  await click(card('case'))
  await wait(840)
  const passage = await discuss([loading.thoughtId, 'case'], '锁没开，银怎么出去的？', '16-passage', 'passage')
  assert.match(passage.replies[0].text + passage.conclusion, /针孔|小孔/)
  await cue(7, '复用推论', '箱底的针孔能让碎屑通过。可是谁带走了它们？')
  await wait(6400)
  await cue(7, '核对出处', '点开推论标题。上一轮的推论和这次补的银屑都能追溯到原件。')
  await click(id('conclusion').locator('button'))
  await el('.idea-dialog').waitFor()
  const parents = el('.idea-dialog .cite-links').first()
  assert.match(await parents.innerText(), /60/)
  assert.match(await parents.innerText(), /银屑/)
  await wait(3880)
  await snapshot('16-sources')
  await close()
  await cue(7, '检验猜想', '夹层也可能藏银，但那就很难解释针孔外的碎屑。')
  const second = await showCandidate(1, '16-passage')
  assert.match(await second.innerText(), /夹层/)
  await wait(4300)
}

async function trace() {
  await cue(8, '复查地缝', '我们还在大厅。点左下角返回现场，开观察，再查一次皮箱。')
  await click('board-back')
  await el('[data-screen="field"][data-ready="true"]').waitFor()
  if (await id('observe').getAttribute('aria-pressed') !== 'true') await click('observe')
  await wait(980)
  await click('spots')
  await click('spot-case')
  await id('trace').waitFor()
  await cue(8, '复查地缝', '顺着针孔往下找。现在可以检查皮箱下的地缝了。')
  await snapshot('17-gap')
  await wait(1850)
  const state = await act('trace', 'trace')
  assert.ok(state.cases.silver.found.seam)
  assert.equal(state.energy, 90)
  await el('.evidence-dialog img[src="/art/seam.webp"]').waitFor()
  await glide(1089, 560)
  await cue(8, '复查地缝', '小虫正沿泥管搬运沾银的纸。还记得木匠画的那条泥线吗？')
  await wait(4800)
  await snapshot('18-trace')
  await click('back-field')
  await click('field-board')
  await screen('board')
  await cue(8, '复查地缝', '同时选中「地板下的星群」和「木匠的修缮单」。')
  if (await id('clear-selection').isEnabled()) await click('clear-selection')
  await click(card('seam'))
  await click(card('poster'))
  const note = await discuss(['seam', 'poster'], '这条泥线能解释银的去向吗？', '19-nest', 'nest')
  assert.match(note.replies[0].text + note.conclusion, /白蚁/)
  await cue(8, '复查地缝', '方向和旧图吻合。银箔跟着纸进了巢，搬了多少还不清楚。')
  await wait(6700)
}

async function fileReport() {
  await cue(9, '亲笔结案', '现在才离场。把刚才两件证物作为依据，自己写下解释。')
  await click('report')
  await wait(970)
  await act('leave', 'confirm-leave-report')
  await screen('report')
  for (const key of ['seam', 'poster']) assert.equal(await id('cite-' + key).getAttribute('aria-pressed'), 'true')
  assert.equal(await el('.citation[aria-pressed=true]').count(), 2)
  const statement = '白蚁叼走了沾银的纸。'
  await type(el('textarea[name="statement"]'), statement)
  await wait(1880)
  await snapshot('20-report')
  const result = await act('submit', 'submit-report')
  const ending = result.cases.silver.ending
  assert.equal(ending.statement, statement)
  assert.equal(ending.id, 'nest')
  assert.equal(ending.total, 180)
  assert.equal(result.wallet, 180)
  await screen('ending')
  await id('ending-title').waitFor()
  await glide(1286, 639)
  await cue(9, '亲笔结案', '找到隐藏结局「搬星星的白蚁」。首次结案到账 180 银珠。')
  await wait(6200)
  await snapshot('21-ending')
}

async function publish() {
  const result = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format',
    '-of', 'json', studio.file], { encoding: 'utf8' }))
  assert.equal(result.streams.length, 1)
  const [{ codec_name, width, height, pix_fmt, avg_frame_rate }] = result.streams
  const size = voices ? [1600, 1000] : [1440, 900]
  assert.deepEqual([codec_name, width, height, pix_fmt, avg_frame_rate], ['h264', ...size, 'yuv420p', '30/1'])
  assert.ok(voices ? +result.format.duration > 42 && +result.format.duration < 120 :
    +result.format.duration > 120 && +result.format.duration < 270)
  const cues = subtitles.map((cue, i) => ({
    ...cue, end: subtitles[i + 1]?.start ?? Math.round(+result.format.duration * 1000),
  }))
  await writeFile(join(studio.dir, 'cues.json'), JSON.stringify(cues, null, 2))
  if (voices) {
    const { bilingual } = await import('./demo-voices.mjs')
    await writeFile(join(studio.dir, 'voices.en.vtt'), timedText(cues, bilingual).vtt)
    return
  }
  if (process.argv.includes('--review')) return
  timedText(cues)
  const dest = join('docs', 'demo')
  const temporary = join(dest, '.silver-case-' + process.pid + '.mp4')
  await mkdir(dest, { recursive: true })
  try {
    const three = cues.find(cue => cue.text.includes('减去 2.40'))
    const poster = join(studio.dir, 'poster.jpg')
    execFileSync('ffmpeg', ['-v', 'error', '-ss', String((three.start + three.end) / 2000), '-i', studio.file,
      '-frames:v', '1', '-q:v', '1', '-pix_fmt', 'yuvj444p', poster])
    await copyFile(studio.file, temporary)
    await rename(temporary, join(dest, 'silver-case.mp4'))
    await copyFile(poster, join(dest, 'silver-case.jpg'))
    await syncDemo(cues)
    console.log('Saved docs/demo/silver-case.mp4')
  } finally {
    await rm(temporary, { force: true })
  }
}

async function filmMainCase() {
  await recruit()
  await field()
  await investigate()
  if (!opening) {
    const key = await interview()
    if (!throughWitness) {
      await compare(key)
      await trace()
      await fileReport()
    }
  }
}
try {
  if (voices) {
    const { filmVoices } = await import('./demo-voices.mjs')
    const start = async () => { await studio.start(); began = performance.now() }
    await filmVoices({ id, el, screen, act, card, click, close, wait, hover, glide,
      cue, start, discuss, showCandidate, checkPicked, snapshot })
  } else await filmMainCase()
  assert.deepEqual(studio.errors, [])
} catch (error) {
  await snapshot('failure').catch(() => {})
  throw error
} finally {
  console.log('Captured duration', await studio.close())
}
if (!rehearse && !opening && !throughWitness) await publish()

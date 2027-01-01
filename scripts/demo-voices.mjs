// A second, independent guest file. Earn the reward using normal controls
// before starting the camera. Never supply a game state or a model response.
import assert from 'node:assert/strict'

export const bilingual = [
  ['重查失银案。首案酬金 180 银珠，正好请来第二位助手。', 'I hired a second assistant with the 180 pearls from my first report.'],
  ['我选货单、寄存条和素描。车站写了两次 2.40 公斤。', 'I select the waybill, night slip and sketch. Both station entries read 2.40 kg.'],
  ['我怀疑箱子从一开始就是空的。两位助手怎么看？', 'Could the case have been empty all along? I ask both assistants.'],
  ['艾芮丝擅长逻辑。入库时没复秤，素描比空箱重 60 克。', 'Iris uses Logic. No second weighing. The sketch suggests 60 g above tare.'],
  ['诺尔擅长观察。纸背只看清一个 6，不能当作第二次称重。', 'Noel notices a single 6 on the back. It is not a second reading.'],
  ['「没装银」解释不了差额。我点绿色的问题，去问装箱人。', 'The empty-case theory leaves a gap. I take the question to the packer.'],
  ['问题可以改。确认后我才发问，听他自己怎么说。', 'I can edit the question. I choose when to ask the packer.'],
  ['2.46 是整箱总重。纸和米浆也有分量，还不能算出银重。', '2.46 kg includes the box, paper and paste. We still cannot weigh the silver alone.'],
  ['我保留「多出 60 克」这条推论，加上封蜡下的银屑。', 'I reuse the 60 g deduction and add the silver flecks under the seal.'],
  ['现在换个猜法。银箔会不会就藏在夹层里？', 'A new theory. Could the silver leaf still be in the lining?'],
  ['双层木底确实有空隙。可针孔外面为什么也有银屑？', 'There is space in the base. Why are there flecks outside the pinhole?'],
  ['夹层、调包都有漏洞。我还要找一件能分辨它们的物证。', 'A hidden lining or a switch? I need a physical trace to tell them apart.'],
  ['我会花 30 体力回大厅，开观察，再查皮箱下的地缝。', 'Next I will spend 30 energy to return. Use Observe and check the floor under the case.'],
]

async function startReinvestigation({ id, el, screen, act, card }) {
  const tap = key => id(key).click()
  const hire = async (build, balance) => {
    await screen('hire')
    await tap('build-' + build)
    await tap('profile-next')
    await screen('workflow')
    const state = await act('recruit', () => tap('save-flow'))
    assert.equal(state.wallet, balance)
    return state
  }
  await tap('guest')
  await hire('logic', 0)
  await screen('hub')
  await act('enter', () => tap('enter-hall'))
  await el('[data-screen="field"][data-ready="true"]').waitFor()
  await act('auto', () => tap('auto'))
  for (const key of ['ticket', 'clock', 'letter', 'case', 'poster']) {
    await tap('spots')
    await tap('spot-' + key)
    await act('inspect', () => tap('collect'))
    await tap('back-field')
  }
  await tap('field-board')
  await screen('board')
  if (await id('clear-selection').isEnabled()) await tap('clear-selection')
  for (const key of ['ticket', 'clock']) await card(key).click()
  const first = await act('discuss', () => tap('discuss'))
  assert.ok(first.cases.silver.notes[0].linkIds.includes('tare'))
  await tap('report')
  await act('leave', () => tap('confirm-leave-report'))
  await screen('report')
  await el('textarea[name="statement"]').fill('起初没有装银')
  const filed = await act('submit', () => tap('submit-report'))
  assert.equal(filed.cases.silver.ending.id, 'empty')
  assert.equal(filed.wallet, 180)
  await tap('reopen')
  await screen('hub')
  await tap('crew')
  await tap('hire')
  const state = await hire('perception', 0)
  assert.equal(state.team.length, 2)
  await screen('crew')
  await el('main:visible .screen-header .back').click()
  await screen('hub')
  await tap('board')
  await screen('board')
  if (await id('clear-selection').isEnabled()) await tap('clear-selection')
}

export async function filmVoices(driver) {
  const { id, card, click, close, wait, hover, glide, cue, start, discuss, showCandidate, checkPicked, snapshot } = driver
  await startReinvestigation(driver)
  const say = (i, step, label) => cue(step, label, bilingual[i][0])
  await checkPicked()
  await glide(794, 626)
  await say(0, 1, '双人重查')
  await wait(550)
  await start()
  await wait(4550)
  const three = ['ticket', 'clock', 'letter']
  await say(1, 2, '三件对读')
  for (const key of three) {
    await click(card(key))
    await wait(530)
  }
  await say(2, 2, '三件对读')
  const load = await discuss(three, '入库栏也是 2.40 公斤，箱子从头是空的吗？', 'voices-a', 'loading')
  assert.deepEqual(load.replies.map(r => r.skill), ['logic', 'perception'])
  assert.match(load.replies[0].text, /60/)
  assert.match(load.replies[1].text, /纸背|压痕/)
  assert.equal(await id('answer-1').innerText(), load.replies[1].text)
  assert.ok(await id('use-conclusion').evaluate(button => {
    const bounds = button.closest('.debate-reader').getBoundingClientRect()
    return button.getBoundingClientRect().bottom <= bounds.bottom
  }), 'The player must see the action underneath both objections.')
  await say(3, 3, '逻辑')
  await wait(6700)
  await say(4, 3, '观察')
  await hover(id('answer-1'), .01)
  await glide(978, 490)
  await wait(5500)
  await say(5, 4, '追问证人')
  const reading = await showCandidate(0, 'voices-b')
  assert.match(await reading.innerText(), /2\.46/)
  await wait(4550)
  await click('cross-check-0')
  assert.equal(await id('witness-answer').count(), 0)
  assert.match(await id('witness-question').inputValue(), /2\.46/)
  await say(6, 4, '追问证人')
  await wait(3060)
  await click('witness-send')
  const testimony = await id('witness-answer').innerText()
  for (const term of ['装箱人', '2.46', '米浆']) assert.ok(testimony.includes(term), testimony)
  await glide(250, 680)
  await say(7, 4, '装箱人')
  await snapshot('voices-c-witness')
  await wait(7160)
  await close()
  await say(8, 5, '复用推论')
  await click('use-conclusion')
  await checkPicked(load.thoughtId)
  await wait(2350)
  await click(card('case'))
  await wait(1260)
  await say(9, 5, '检验夹层')
  const lining = await discuss([load.thoughtId, 'case'], '如果银藏在暗层里呢？', 'voices-d', 'passage')
  assert.equal(new Set(lining.ids).size, 4)
  assert.match(lining.replies[0].text, /双层木底/)
  assert.match(lining.replies[0].text, /针孔/)
  assert.ok(lining.candidates.length >= 2)
  assert.doesNotMatch(JSON.stringify([load, lining]), /白蚁|termites/i)
  await say(10, 6, '反证')
  await wait(7940)
  await say(11, 6, '比较漏洞')
  const gap = await showCandidate(1, 'voices-e')
  assert.match(await gap.innerText(), /针孔/)
  await wait(6060)
  await say(12, 6, '回现场')
  assert.match(await id('follow-guide').innerText(), /候车|现场/)
  await hover(id('follow-guide'))
  await wait(4600)
  await snapshot('voices-f-next')
}

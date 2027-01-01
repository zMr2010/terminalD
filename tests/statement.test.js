import assert from 'node:assert/strict'
import test from 'node:test'
import { parseStatement } from '../src/game/statement.js'

function check(caseId, text, answer, ambiguous = false) {
  assert.deepEqual(parseStatement(caseId, text), { answer, ambiguous }, text)
}

function letter(text, who = null, how = null, why = null, ambiguous = false) {
  check('letter', text, { who, how, why }, ambiguous)
}

test('silver understands all four report prompts, dictation and brief keywords', () => {
  const samples = {
    empty: ['没装银子', '原本没装', '空箱', '箱子一开始就是空的。', '银箔从未装进皮箱。', 'It was empty from the start.', 'The silver was never packed.'],
    lining: ['箱底夹层', '暗层', '银箔藏在了皮箱底', '箱子有个暗格', 'The silver was hidden in a false bottom.', 'hidden compartment', 'lining'],
    swap: ['调包', '途中被掉包了', '有人偷换了皮箱。', 'The luggage was swapped.', 'SWITCHED', 'someone replaced the luggage.'],
    nest: ['白蚁把银箔带进蚁巢', '虫子把银箔搬走了', '被小虫叼走', '白衣把纸搬走', 'Termites carried it away.', 'Ants took the paper into their nest.'],
  }
  for (const [answer, phrases] of Object.entries(samples)) for (const text of phrases) check('silver', text, answer)
})

test('silver avoids incidental evidence, questions, rejected and conflicting alternatives', () => {
  for (const text of ['', '不确定', '封蜡完好，空箱重2.40公斤。', 'The empty weight was copied.', '不是调包', '是调包吗？', 'Was it a swap?', 'There was no false bottom.', 'Termites were ruled out.']) {
    check('silver', text, null)
  }
  check('silver', '不是空箱，也没有夹层，而是途中被人调包。', 'swap')
  check('silver', '不是调包而是白蚁。', 'nest')
  check('silver', 'Not empty, not a swap. It was the lining.', 'lining')
  check('silver', 'It was not a false bottom but a swap.', 'swap')
  check('silver', 'No one swapped it. Termites carried it away.', 'nest')
  check('silver', '夹层或调包', null, true)
  check('silver', 'Empty or termites?', null, true)
  check('silver', '调包，不是调包。', null, true)
})

test('letter keeps partial results and supports every supplied option, including alternative claims', () => {
  letter('')
  letter('只有表面的刻痕和红色火漆。')
  letter('米拉', 'mira')
  letter('纽扣', null, 'button')
  letter('阻止列车过桥', null, null, 'bridge')
  letter('米拉 / 纽扣 / 阻止列车过桥', 'mira', 'button', 'bridge')
  letter('奥伦剪断电线是为了盗窃。', 'oren', 'wire', 'theft')
  letter('韦尔 · 火灾 · 逃跑', 'vale', 'fire', 'escape')
  letter('威尔用袖扣卡住齿轮为了逃走', 'vale', 'button', 'escape')
  letter('Mira / button / stop the train from crossing the bridge', 'mira', 'button', 'bridge')
  letter('Oren · cut wire · theft', 'oren', 'wire', 'theft')
  letter('Vale started a fire to escape.', 'vale', 'fire', 'escape')
  letter('米 啦，扭扣，救下乘客。', 'mira', 'button', 'bridge')
  letter('奥仑 电线 偷窃', 'oren', 'wire', 'theft')
  letter('维尔 起火 潜逃', 'vale', 'fire', 'escape')
  letter('ＭＩＲＡ ＢＵＴＴＯＮ ＢＲＩＤＧＥ', 'mira', 'button', 'bridge')
})

test('letter distinguishes the actor from senders, signatories and surrounding evidence', () => {
  letter('奥伦发出电报，站长威尔签了字，米拉用黄铜纽扣卡住齿轮，避免列车驶过断桥。', 'mira', 'button', 'bridge')
  letter('米拉听了奥伦的警告，用制服上的扣子卡住大钟，为了救人。', 'mira', 'button', 'bridge')
  letter('米拉收到奥伦的信后卡住了擒纵轮。', 'mira')
  letter('Oren sent a wire from West Bridge. Vale signed the notice. Mira jammed the escape wheel with a button to save passengers.', 'mira', 'button', 'bridge')
  letter('Oren sent a wire from West Bridge. Vale signed a notice.')
  letter("After Oren’s warning, Mira stopped the clock with her brass button to prevent a crash.", 'mira', 'button', 'bridge')
  letter('奥伦写信，米拉用红蜡把纽扣固定住了。', 'mira', 'button')
  letter('The escape wheel stopped in the clock tower.')
})

test('negations remove only rejected claims and conflicts clear only the affected fields', () => {
  letter('不是奥伦，也不是韦尔。米拉用纽扣卡住了钟，不为逃跑而是阻止列车过桥。', 'mira', 'button', 'bridge')
  letter('米拉没有剪断电线，而是用纽扣让列车别上桥。', 'mira', 'button', 'bridge')
  letter('Not Oren but Mira. A button, not a wire. To save passengers, not theft.', 'mira', 'button', 'bridge')
  letter('Mira, not Vale, used a button to stop the train from crossing the bridge.', 'mira', 'button', 'bridge')
  letter('米拉或奥伦，纽扣，逃跑。', null, 'button', 'escape', true)
  letter('Mira or Vale, fire and a wire, theft or escape.', null, null, null, true)
  letter('奥伦，用纽扣或剪断电线，盗窃。', 'oren', null, 'theft', true)
  letter('Oren, button, bridge or escape.', 'oren', 'button', null, true)
  letter('Not Mira. No button. No theft.')
  letter('米拉，不是米拉。', null, null, null, true)
})

test('job preserves index zero and resolves shift descriptions without deciding from a roster', () => {
  for (const text of ['莉娅', '换班后，实际当班的是丽雅。', 'Leah', 'LEA', 'Lia']) check('job', text, 0)
  for (const text of ['诺曼', '当班人是诺满', 'Norman', 'It was Norman.']) check('job', text, 1)
  for (const text of ['苏南', '柜台应该交给苏楠。', 'Sunan', 'Su Nan']) check('job', text, 2)
  check('job', '原定莉娅，换班后实际当班的是诺曼。', 1)
  check('job', '莉娅和诺曼换班，实际收件人是苏南。', 2)
  check('job', 'Leah swapped shifts with Norman. Sunan is on duty now.', 2)
  check('job', '不是莉娅而是诺曼', 1)
  check('job', 'Not Leah, not Norman, but Sunan.', 2)
  check('job', 'Norman was not on duty. It was Leah.', 0)
  check('job', '诺曼或莉娅', null, true)
  check('job', '苏南和莉娅', null, true)
  check('job', 'Leah and Norman.', null, true)
  check('job', 'A 柜', null)
  check('job', 'The scheduled porter was Norman.', null)
})

test('unsupported input, other cases and unrelated words do not provide answers', () => {
  for (const value of [null, 15, undefined, { note: 'Leah' }]) {
    check('silver', value, null)
    check('job', value, null)
    letter(value)
  }
  check('missing', 'Leah', null)
  check('job', 'A lean little Normanby village.', null)
  check('silver', 'Mira used a button.', null)
  letter('Norman, Leah, Sunan')
  letter('A miracle in Florence.')
})

test('speech without commas preserves clear corrections and distinguishes means from accidental mentions', () => {
  check('silver', '不是空箱是白蚁', 'nest')
  check('silver', '货主没有把银箔装进去', 'empty')
  check('silver', '箱子从一开始就是空的', 'empty')
  check('silver', '箱子里什么也没有', 'empty')
  check('silver', 'No silver was ever put in the case', 'empty')
  check('silver', 'The silver was not in the box to begin with.', 'empty')
  check('job', '不是莉娅是苏南', 2)
  check('job', '诺曼跟莉娅换班后实际是苏南值班', 2)
  check('job', '莉雅与苏南调换了柜台，今晚实际当班的是苏南。', 2)
  check('job', 'Leah and Norman swapped desks, now Norman is on duty', 1)
  check('job', 'Leah was supposed to work but Sunan is on duty now.', 2)
  letter('不是米拉也不是奥伦是威尔剪断电线为了逃跑', 'vale', 'wire', 'escape')
  letter('奥伦不是凶手米拉才是，她用的是纽扣而不是电线，为了阻止火车上桥', 'mira', 'button', 'bridge')
  letter('Mira never used a wire but used a button.', 'mira', 'button')
  letter('Oren wrote the warning to Mira who used a button to protect passengers.', 'mira', 'button', 'bridge')
  letter('Vale and Oren said Mira jammed the clock with her button due to the bridge.', 'mira', 'button', 'bridge')
  letter('Mira used a button to prevent theft.', 'mira', 'button')
  letter('奥伦写信，站长威尔签了字。')
})

test('all 54 bilingual report combinations map literally, with no preferred answer', () => {
  const actors = { mira: '米拉', oren: '奥伦', vale: '韦尔' }
  const methods = { button: '纽扣', wire: '剪断电线', fire: '火灾' }
  const motives = { bridge: '阻止列车过桥', theft: '盗窃', escape: '逃跑' }
  for (const [who, name] of Object.entries(actors)) {
    for (const [how, method] of Object.entries(methods)) {
      for (const [why, motive] of Object.entries(motives)) {
        letter(name + ' · ' + method + ' · ' + motive, who, how, why)
        letter(who + ' / ' + how + ' / ' + why, who, how, why)
      }
    }
  }
})

test('sending traffic onto the bridge cannot be read as blocking traffic', () => {
  for (const text of ['让列车继续过桥', '使火车能驶过大桥', '保证火车照常通过西桥', '催促列车开上断桥',
    'let the train cross the bridge', 'so it could cross the bridge', 'allowed trains onto the damaged bridge',
    'to ensure it would go over the West Bridge']) letter(text)
  for (const text of ['制止列车继续过桥', '不让火车驶过大桥', '让火车别再过桥',
    'keep the train off the bridge', 'prevent it from continuing across the bridge', 'so that the train could not cross the bridge']) {
    letter(text,null,null,'bridge')
  }
  letter('为了防止列车过桥，又想让列车继续过桥',null,null,null,true)
})

test('descriptions of preventing a crash remain distinct from the location alone', () => {
  letter('Mira used her button to avoid a crash at the bridge.','mira','button','bridge')
  letter('米拉用纽扣卡住齿轮，避免列车脱轨。','mira','button','bridge')
  letter('To avert a train collision.',null,null,'bridge')
  letter('Mira was at the bridge.')
})

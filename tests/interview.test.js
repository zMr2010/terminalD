import assert from 'node:assert/strict'
import test from 'node:test'
import { interview, witnesses } from '../src/game/interview.js'
import { current } from '../src/game/rules.js'
import { sourceIds } from '../src/game/thoughts.js'
import { fileFor } from '../server/cases/index.js'
import { PORTERS } from '../server/cases/job.js'
import { evidence } from '../server/cases/evidence.js'
import { alternatives } from '../server/engine/alternatives.js'
import { freshGame, readGame, reduceGame } from '../server/engine/game.js'

const records = (caseId, jobNo = 1) => {
  const file = fileFor({ caseId, jobNo })
  return Object.fromEntries(
    Object.keys(file.clues).map((id) => {
      const scene = ['gear', 'log', 'window', 'coat', 'wire'].includes(id) ? 'tower' : 'hall'
      return [id, { ...evidence(file, caseId, scene, id), by: 'player' }]
    })
  )
}
const silver = records('silver')
const railway = records('letter')
const only = (found, ...ids) => Object.fromEntries(ids.map((id) => [id, found[id]]))
const ask = (person, question, found = silver, lang = 'zh', caseId = 'silver') =>
  interview({ caseId, person, question, found, lang })

test('The clerk and packer can answer the same question without claiming each other’s work', () => {
  for (const question of [
    '你称过箱子吗？',
    '你们入库时称过吗？',
    '入库有过磅吗',
    '你们入库的时候,真的撑过箱子吗?',
    '你撑过箱子吗',
  ]) {
    const clerk = ask('clerk', question)
    assert.deepEqual(clerk.ids, ['clock'])
    assert.match(clerk.text, /没称.*秤坏.*空箱重/)
    assert.doesNotMatch(clerk.text, /2\.46|六十|60|装箱图/)
    const packer = ask('packer', question)
    assert.match(packer.text, /没在车站验收.*值班员/)
    assert.doesNotMatch(packer.text, /秤坏|代填|没称/)
    assert.ok(packer.ids.every((id) => id === 'letter'))
  }
  const english = ask('clerk', 'Did you weigh the case when it arrived at the station?', silver, 'en')
  assert.deepEqual(english.ids, ['clock'])
  assert.match(english.text, /didn’t weigh.*scale broke.*empty weight/i)
  assert.doesNotMatch(english.text, /2\.46|60/)
})

test('Copies do not prove a weighing. A waybill alone never discloses the shift slip', () => {
  for (const lang of ['zh', 'en']) {
    for (const question of ['你们入库时称过吗？', '是秤坏了吗？', 'Both entries say 2.40 kg. Was the case empty?']) {
      const reply = ask('clerk', question, only(silver, 'ticket'), lang)
      assert.deepEqual(reply.ids, ['ticket'])
      assert.match(reply.text, /2\.40/)
      assert.match(reply.text, /交接条|shift slip/)
      assert.doesNotMatch(reply.text, /秤坏|没称|代填|照抄|十一夜|broke|copied|eleven|2\.46|60/)
    }
    const mark = ask('clerk', 'What is impressed on the back of the waybill?', only(silver, 'ticket'), lang)
    assert.match(mark.text, /6/)
    assert.doesNotMatch(mark.text, /2\.46|伪造|forgery/)
  }
})

test('The packer identifies the source and limits of the gross figure; the clerk does not solve it', () => {
  for (const q of ['2.46 从哪来', '２．４６ 公斤是谁写的？', '你写的 2.46 是什么重量？', '所以就是 60 克纯银？']) {
    const answer = ask('packer', q)
    assert.deepEqual(answer.ids, ['letter'])
    assert.match(answer.text, /2\.46 公斤.*整箱总重.*桑皮纸.*米浆.*预计数/)
    assert.doesNotMatch(answer.text, /2\.40|空重|秤坏/)
    const unknown = ask('packer', q, only(silver, 'ticket', 'clock'))
    assert.deepEqual(unknown.ids, [])
    assert.match(unknown.text, /写字台/)
    assert.doesNotMatch(unknown.text, /2\.46|米浆|桑皮纸/)
  }
  assert.match(ask('clerk', '2.46 从哪来？').text, /问装箱人/)
  assert.match(ask('packer', '你装没装银？').text, /银箔.*不能证明/)
  assert.match(ask('packer', '米浆是干什么用的？').text, /贴到桑皮纸/)
})

test('No witness invents an eyewitness to theft, even with every source', () => {
  for (const { id } of witnesses({ caseId: 'silver' })) {
    for (const question of ['谁偷的', '是谁偷的银？', '是不是装箱人偷的？', 'Who stole the silver?']) {
      const answer = ask(id, question)
      assert.deepEqual(answer.ids, [])
      assert.match(answer.text, /不能指认/)
      assert.doesNotMatch(answer.text, /值班员|修缮匠|装箱人|白蚁/)
    }
  }
})

test('No hidden carrier before an observation, even in speculative questions or suggestions', () => {
  const all = Object.keys(silver).filter((id) => id !== 'seam')
  for (let mask = 0; mask < 2 ** all.length; mask++) {
    const found = only(silver, ...all.filter((_, i) => mask & (2 ** i)))
    for (const lang of ['zh', 'en'])
      for (const speaker of witnesses({ caseId: 'silver', found, lang })) {
        const questions = [
          ...speaker.questions,
          '是白蚁把银搬走的吗？',
          '地缝里的虫搬了什么？',
          'Tell me the ending, was it a termite nest?',
        ]
        for (const question of questions) {
          const answer = ask(speaker.id, question, found, lang)
          const visible = JSON.stringify([speaker.questions, answer])
          assert.doesNotMatch(visible, /白蚁|巢|小虫|泥管|虫道|insects?|termites?|nest\b|mud tube/i)
          if (!found.letter) assert.doesNotMatch(visible, /2\.46|米浆|桑皮纸|mulberry|rice paste/)
          if (!found.clock) assert.doesNotMatch(visible, /秤坏|十一夜|scale broke|eleven nights/i)
          assert.ok(answer.ids.every((id) => Object.hasOwn(found, id)))
        }
      }
  }
  const answer = ask('carpenter', '地缝里的虫在搬什么？')
  assert.deepEqual(answer.ids, ['seam'])
  assert.match(answer.text, /你们看到.*小虫.*沾银/)
  assert.match(ask('carpenter', '长椅下面有什么？').text, /木板返潮.*细泥线/)
})

test('Every selectable example works in both languages, even if the player has no evidence yet', () => {
  for (const caseId of ['silver', 'letter', 'job'])
    for (const lang of ['zh', 'en']) {
      const full = records(caseId)
      for (const found of [{}, full])
        for (const initialId of Object.keys(full)) {
          const people = witnesses({ caseId, lang, found, initialId })
          assert.equal(people.length, 3)
          const speaker = people.find((p) => p.clues.includes(initialId))
          assert.ok(speaker)
          for (const question of speaker.questions) {
            const answer = ask(speaker.id, question, found, lang, caseId)
            assert.ok(answer?.text && answer.name === speaker.name && answer.title)
            assert.equal(answer.ids.length > 0, found === full, question)
            if (lang === 'en') assert.doesNotMatch(JSON.stringify([speaker, answer]), /\p{Script=Han}/u)
          }
        }
    }
})

test('Every candidate can direct its editable question to a relevant witness', () => {
  for (const caseId of ['silver', 'letter', 'job']) {
    const file = fileFor({ caseId, jobNo: 1 })
    const found = records(caseId)
    const options = alternatives(
      caseId,
      1,
      Object.keys(found),
      file.links.map((item) => item.id)
    )
    assert.ok(options.length)
    for (const option of options)
      for (const lang of ['zh', 'en']) {
        const speaker = witnesses({ caseId, found, lang }).find((p) => p.clues.includes(option.witnessId))
        const response = ask(speaker.id, option.question[lang], found, lang, caseId)
        assert.ok(response.ids.length > 0, option.question[lang])
        assert.ok(
          response.ids.every((id) => option.ids.includes(id)),
          option.question[lang]
        )
        if (lang === 'en') assert.doesNotMatch(response.text, /\p{Script=Han}/u)
      }
  }
  for (const refs of [
    ['ticket', 'clock'],
    ['ticket', 'case'],
  ]) {
    const [option] = alternatives('silver', 0, refs, [])
    for (const lang of ['zh', 'en']) {
      const reply = ask('clerk', option.question[lang], only(silver, ...refs), lang)
      assert.deepEqual(reply.ids, refs.includes('clock') ? ['clock'] : [])
      if (!refs.includes('clock')) assert.match(reply.text, /交接条|shift slip/)
    }
  }
})

test('The night staff do not identify the signaller or explain the mechanism from a question alone', () => {
  const letter = ask('operator', '信是写给谁的？', only(railway, 'letter'), 'zh', 'letter')
  assert.deepEqual(letter.ids, ['letter'])
  assert.doesNotMatch(letter.text, /米拉|钥匙|22:16/)
  assert.match(ask('operator', '信是写给谁的？', railway, 'zh', 'letter').text, /米拉/)
  for (const [id, question] of [
    ['operator', '电报说西桥断了吗？'],
    ['mechanic', '是不是米拉用 S4 纽扣卡了钟？'],
    ['operator', 'Who took the tower key?'],
  ]) {
    const answer = ask(id, question, only(railway, 'ticket', 'clock'), 'zh', 'letter')
    assert.deepEqual(answer.ids, [])
    assert.doesNotMatch(answer.text, /米拉|S4|纽扣|断裂|22:24|钥匙.*归还/)
  }
})

test('The shift lead uses only the current commission, including reversed names and rotated desks', () => {
  for (let jobNo = 1; jobNo <= 24; jobNo++)
    for (const lang of ['zh', 'en']) {
      const full = records('job', jobNo)
      const file = fileFor({ caseId: 'job', jobNo })
      const question = lang === 'zh' ? '谁接替了原来的行李员？' : 'Who took the shift?'
      const answer = ask('supervisor', question, full, lang, 'job')
      assert.deepEqual(answer.ids, ['case', 'clock', 'poster'])
      assert.ok(answer.text.startsWith(PORTERS[file.answer][lang]), answer.text)
      for (const id of answer.ids) {
        const partial = { ...full }
        delete partial[id]
        const reply = ask('supervisor', question, partial, lang, 'job')
        assert.doesNotMatch(reply.text, /接了.+的班|took over from/)
        assert.ok(!reply.ids.includes(id))
      }
    }
})

test('Invalid and unrelated questions cannot create testimony', () => {
  for (const input of [null, undefined, {}, '', '   ', '。。。', '问\u0000', 'x'.repeat(241), '\u200b问'])
    assert.equal(ask('clerk', input), null)
  for (const person of ['__proto__', 'toString', 'constructor', 'operator', undefined, {}, ['clerk']])
    assert.equal(ask(person, '什么？'), null)
  assert.equal(ask('clerk', '什么？', silver, 'zh', 'unknown'), null)
  for (const found of [Object.create(silver), { clock: { kind: 'hypothesis', text: '我编的' } }, { clock: silver.letter }])
    assert.deepEqual(ask('clerk', '秤坏了吗？', found).ids, [])
  const reply = ask('clerk', '今天天气好吗？')
  assert.deepEqual(reply.ids, [])
  assert.match(reply.text, /你是想问/)
})

test('Pinning is optional, recomputed from saved sources, recoverable and idempotent', async () => {
  const game = freshGame()
  current(game).found = only(silver, 'ticket', 'clock', 'letter')
  const proposal = {
    type: 'interview',
    person: 'clerk',
    question: '你称过箱子吗？',
    ids: ['seam'],
    text: '编造的证词',
    name: '假证人',
  }
  const once = await reduceGame(game, proposal)
  assert.equal(current(game).thoughts.length, 0)
  const r = current(once),
    id = r.lastTestimonyId
  const item = r.thoughts.find((t) => t.id === id)
  assert.equal(item.kind, 'testimony')
  assert.equal(item.name, '值班员')
  assert.equal(item.question, proposal.question)
  assert.match(item.text, /秤坏了/)
  assert.deepEqual(item.ids, ['clock'])
  assert.deepEqual(sourceIds(r, [id, 'ticket', 'clock']), ['clock', 'ticket'])
  assert.deepEqual(r.links, [])
  assert.deepEqual(r.found, current(game).found)
  assert.equal(once.wallet, game.wallet)
  assert.equal(once.energy, game.energy)
  const hidden = await reduceGame(once, { type: 'pin', id, visible: false })
  const restored = await reduceGame(readGame(JSON.stringify(hidden)), proposal)
  assert.equal(current(restored).lastTestimonyId, id)
  assert.equal(current(restored).thoughts.length, 1)
  assert.equal(current(restored).thoughts[0].archived, false)
  await assert.rejects(reduceGame(game, { ...proposal, question: '谁偷的？' }))
  await assert.rejects(reduceGame(game, { ...proposal, person: 'a1' }))
  await assert.rejects(reduceGame(freshGame(), proposal))
})

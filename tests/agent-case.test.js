import test from 'node:test'
import assert from 'node:assert/strict'
import { discuss } from '../src/agent/index.js'
import { pointsFor } from '../src/game/rules.js'
import { silver } from '../server/cases/silver.js'
import { evidence, readEvidence } from '../server/cases/evidence.js'

const team = ['logic', 'perception', 'craft'].map((id, i) => ({ id, name: ['Ava', 'Ivy', 'Eli'][i], stats: pointsFor(id) }))

function investigate(ids, message, lang = 'zh', options = {}) {
  const clues = ids.split(' ').map(id => readEvidence(evidence(silver, 'silver', 'hall', id), lang))
  const links = silver.links.map(link => ({ ...link, text: link.text[lang] }))
  return discuss({ agents: team, clues, links, message }, { ...options, lang })
}

test('questions have priority over a strong but irrelevant character bias when several links are available', async () => {
  const ids = 'ticket clock case letter poster'
  const weight = await investigate(ids, '为什么两个重量相同？')
  assert.deepEqual(weight.linkIds, ['loading'])
  assert.match(weight.replies[0].text, /秤坏.{1,30}抄/)
  assert.match(weight.replies[0].text, /60 克/)
  assert.deepEqual((await investigate('ticket clock', '为什么两栏相同？')).linkIds, ['tare'])
  const mud = await investigate(ids, '木匠看到的那条泥线通向哪里？')
  assert.deepEqual(mud.linkIds, ['hollow'])
  assert.ok(mud.citations.includes('poster'))
  assert.match(JSON.stringify(mud), /行李柜/)
  const accounts = await investigate(ids, 'Where does the mud line lead?', 'en')
  assert.deepEqual(accounts.linkIds, ['hollow'])
  assert.match(JSON.stringify(accounts), /locker/)
  const original = await investigate(ids, '货单背后的 6 能印证 2.46 吗？')
  assert.deepEqual(original.linkIds, ['loading'])
  assert.match(original.replies[0].text, /压痕.{0,20}2\.46.{0,10}吻合/)
  assert.deepEqual((await investigate('ticket letter', '纸背有什么？')).linkIds, ['rubbing'])
})

test('an actionable link takes priority over a generic instruction and cannot expose unpublished evidence', async () => {
  const response = await investigate('case letter', '下一步怎么查？')
  assert.deepEqual(response.linkIds, ['paper'])
  assert.match(response.replies[0].text, /底角.*地板/)
  assert.match(response.conclusion, /银箔.*纸.*针孔/)
  assert.match(response.nextStep, /观察模式.*地缝/)
  assert.doesNotMatch(response.conclusion, /谁最先知道|时间线|容易忽略/)
  assert.doesNotMatch(JSON.stringify(response), /白蚁|虫道|泥管|seam/)
  const other = await investigate('case letter', 'Who moved the silver?', 'en', {
    generate: ({ user }) => {
      assert.doesNotMatch(user, /termite|insect|seam|nest/i)
      return { focus: ['case', 'letter', 'case'], link: 'paper', angle: 'person' }
    },
  })
  assert.equal(other.source, 'model')
  assert.deepEqual(other.linkIds, ['paper'])
  assert.doesNotMatch(JSON.stringify(other), /termite|insect|seam|nest/i)
})

test('an unlocked additional clue has a matching, cited inference in both languages', async () => {
  for (const lang of ['zh', 'en']) {
    const response = await investigate('poster seam', 'How did the insects move the silver?', lang)
    assert.deepEqual(response.linkIds, ['nest'])
    assert.ok(response.citations.includes('seam'))
    assert.match(response.conclusion, lang === 'zh' ? /白蚁/ : /termites/i)
    assert.doesNotMatch(response.conclusion, /重现|reproduce/)
  }
})

test('a complete case can be interrogated in either language without blindly taking the first link', async () => {
  const { letter } = await import('../server/cases/letter.js')
  const { ALL_SCENES } = await import('../src/game/rules.js')
  const questions = [
    ['两处时间差了几分钟？', 'How many minutes apart are the two clocks?', 'delay'],
    ['一个纽扣是怎么卡住钟的？', 'How did the S4 button work?', 'device'],
    ['谁拿过钥匙？', 'Who took the key?', 'reader'],
    ['奥伦的信是交给谁的？', 'Who received the letter?', 'reader'],
    ['为什么要停钟？', 'Why did anyone need to stop the clock?', 'danger'],
    ['桥墩出了什么问题？', 'What exactly was wrong with the bridge?', 'danger'],
    ['列车改走什么路线？', 'What route was the train taking?', 'route'],
  ]
  for (const lang of ['zh', 'en']) {
    const clues = Object.keys(letter.clues).map(id => readEvidence(evidence(letter, 'letter', ALL_SCENES.hall.includes(id) ? 'hall' : 'tower', id), lang))
    const links = letter.links.map(link => ({ ...link, text: link.text[lang] }))
    const context = { agents: team, clues, links }
    for (const [cn, en, expected] of questions) {
      for (const message of [cn, en]) {
        const response = await discuss({ ...context, message }, { lang })
        assert.deepEqual(response.linkIds, [expected], lang + ' / ' + message)
        if (expected === 'delay') {
          assert.match(response.conclusion, lang === 'zh' ? /7 分钟/ : /7 minutes/)
        }
      }
    }
    const next = await discuss({ ...context, clues: clues.slice(0, 2), message: '下一步该查什么？' }, { lang })
    assert.equal(next.conclusion, links[0].text)
  }
})

test('an explicit material question narrows the available model choices to related links', async () => {
  let choices
  const result = await investigate('case letter poster', '箱内的银箔是靠什么托住的？', 'zh', {
    generate: request => {
      choices = request.schema.properties.link.enum
      return { focus: ['case', 'letter', 'poster'], link: 'hollow', angle: 'route' }
    },
  })
  assert.deepEqual(choices, ['paper'])
  assert.equal(result.source, 'fallback')
  assert.deepEqual(result.linkIds, ['paper'])
})

test('an incomplete lead is acknowledged instead of unlocking an unrelated link from other selected clues', async () => {
  const { letter } = await import('../server/cases/letter.js')
  const { ALL_SCENES } = await import('../src/game/rules.js')
  for (const lang of ['zh', 'en']) {
    const clues = ALL_SCENES.hall.map(id => readEvidence(evidence(letter, 'letter', 'hall', id), lang))
    const links = letter.links.map(link => ({ ...link, text: link.text[lang] }))
    const input = { agents: team, clues, links }
    const message = lang === 'zh' ? '奥伦的信是交给谁的？' : 'Who received the letter?'
    const result = await discuss({ ...input, message }, { lang })
    assert.deepEqual(result.linkIds, [])
    assert.ok(result.citations.includes('letter'))
    assert.match(result.conclusion, lang === 'zh' ? /还不够/ : /not enough/)
    assert.doesNotMatch(JSON.stringify(result), /Mira|米拉/)
    assert.doesNotMatch(result.conclusion, /22:17|解锁|Inspect the clock/)
    const generic = await discuss(input, { lang })
    assert.equal(generic.linkIds.length, 1)
  }
})

test('questions about an actor, method or hazard stay on topic in a full bilingual case', async () => {
  const { letter } = await import('../server/cases/letter.js')
  const { ALL_SCENES } = await import('../src/game/rules.js')
  const questions = [
    ['是谁让大钟停下的？', 'Who stopped the clock?', 'reader'],
    ['谁卡住了大钟？', 'Who jammed the clock?', 'device'],
    ['大钟是怎么停下来的？', 'How did the clock stop?', 'device'],
    ['米拉用什么让钟停了？', 'What did Mira use to stop the clock?', 'device'],
    ['用什么卡住了齿轮？', 'How were the gears jammed?', 'device'],
    ['西桥发生了什么？', 'What happened at West Bridge?', 'danger'],
    ['为什么西桥很危险？', 'Why was the bridge dangerous?', 'danger'],
    ['为什么需要七分钟？', 'Why did Mira need seven minutes?', 'danger'],
    ['两个时钟差几分钟？', 'How far apart were the clocks?', 'delay'],
    ['大钟停了多久？', 'How long did the clock stop?', 'delay'],
    ['列车改走哪条路线？', 'What route did the train take?', 'route'],
  ]
  for (const lang of ['zh', 'en']) {
    const clues = Object.keys(letter.clues).map(id => readEvidence(evidence(letter, 'letter', ALL_SCENES.hall.includes(id) ? 'hall' : 'tower', id), lang))
    const links = letter.links.map(link => ({ ...link, text: link.text[lang] }))
    for (const build of ['balanced', 'craft', 'logic', 'empathy', 'perception']) {
      const agents = [{ id: 'a', name: 'Lee', stats: pointsFor(build) }]
      for (const [cn, en, expected] of questions) {
        for (const message of [cn, en]) {
          const result = await discuss({ agents, clues, links, message }, { lang })
          assert.deepEqual(result.linkIds, [expected], [lang, build, message].join('/'))
          if (expected === 'device' || expected === 'reader') {
            assert.doesNotMatch(result.conclusion, /Inspect the clock tower|去钟楼机房查明原因/)
          }
        }
      }
    }
  }
})

test('new evidence IDs and a different machine still distinguish access from obstruction and readings', async () => {
  const agents = [{ id: 's', name: 'Sage', stats: pointsFor('balanced') }]
  const clues = [
    { id: 'aa', title: 'Fuse A', text: 'The engine stopped at 11:40.', tags: ['time'], skill: 'logic' },
    { id: 'bb', title: 'Fuse B', text: 'The engine was repaired at 11:58.', tags: ['time'], skill: 'logic' },
    { id: 'cc', title: 'The checkout', text: 'Fern signed the key out.', tags: ['log', 'signature'], skill: 'empathy' },
    { id: 'dd', title: 'The shift', text: 'Fern was on duty.', tags: ['people'], skill: 'empathy' },
    { id: 'ee', title: 'Red screw', text: 'A screw jammed the flywheel.', tags: ['mechanism'], skill: 'craft' },
    { id: 'ff', title: 'Red grooves', text: 'A groove matches the screw.', tags: ['trace'], skill: 'craft' },
  ]
  const links = [
    { id: 'dates', ids: ['aa', 'bb'], text: 'The engine stopped for eighteen minutes.', skill: 'logic' },
    { id: 'holder', ids: ['cc', 'dd'], text: 'Fern held the key during the shift.', skill: 'empathy' },
    { id: 'screw', ids: ['ee', 'ff'], text: 'The screw jammed the flywheel.', skill: 'craft' },
  ]
  for (const [message, expected] of [['Who stopped the engine?', 'holder'], ['How did the engine stop?', 'screw']]) {
    let shown
    const result = await discuss({ agents, clues, links, message }, { lang: 'en', generate: ({ schema }) => {
      shown = schema.properties.link.enum
      return { link: 'dates', focus: ['aa'], angle: 'timeline' }
    } })
    assert.deepEqual(shown, [expected], message)
    assert.deepEqual(result.linkIds, [expected])
    assert.equal(result.source, 'fallback')
    assert.deepEqual(result.citations, links.find(link => link.id === expected).ids)
  }
})

test('unrelated time readings cannot establish a person or a mechanism when the matching evidence is absent', async () => {
  const { letter } = await import('../server/cases/letter.js')
  for (const lang of ['zh', 'en']) {
    const clues = ['ticket', 'clock'].map(id => readEvidence(evidence(letter, 'letter', 'hall', id), lang))
    const links = letter.links.map(link => ({ ...link, text: link.text[lang] }))
    for (const message of ['Who stopped the clock?', '大钟是怎么停下来的？']) {
      let shown
      const note = await discuss({ agents: team, clues, links, message }, { lang, generate: request => {
        shown = JSON.parse(request.user)
        return { focus: ['ticket', 'clock', 'ticket'], link: 'delay', angle: 'timeline' }
      } })
      assert.deepEqual(shown.links, [])
      assert.deepEqual(note.linkIds, [])
      assert.match(note.conclusion, lang === 'zh' ? /还不够/ : /not enough/)
      assert.doesNotMatch(JSON.stringify([shown, note]), /纽扣|米拉|Mira|button|danger|device|reader/i)
    }
    const general = await discuss({ agents: team, clues, links }, { lang })
    assert.deepEqual(general.linkIds, ['delay'])
  }
})

test('an incident question about a different object should not be forced onto a hazard', async () => {
  const { letter } = await import('../server/cases/letter.js')
  for (const lang of ['zh', 'en']) {
    const clues = ['gear', 'coat', 'window', 'wire'].map(id => readEvidence(evidence(letter, 'letter', 'tower', id), lang))
    const links = letter.links.map(link => ({ ...link, text: link.text[lang] }))
    for (const message of ['What happened to the S4 button?', '纽扣发生了什么事？']) {
      const note = await discuss({ agents: team, clues, links, message }, { lang })
      assert.deepEqual(note.linkIds, ['device'])
    }
  }
})

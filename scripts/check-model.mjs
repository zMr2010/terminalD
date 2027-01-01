import assert from 'node:assert/strict'
import { localModel } from '../server/model.js'
import { letter } from '../server/cases/letter.js'
import { evidence, readEvidence } from '../server/cases/evidence.js'
import { createWorkflow, stepAgent, discuss } from '../src/agent/index.js'
import { pointsFor, RULES } from '../src/game/rules.js'
import { sceneSpots } from '../src/game/spots.js'

// Opt-in smoke test of the real local backend. No account, save file, remote
// service, or network download. Only one inference runs at any given time.
const model = localModel()
assert.ok(model.available, 'Run npm run model:setup and check MIST_AI.')
const agent = { id: 'a1', name: 'Ada', stats: pointsFor('logic'), stamina: RULES.stamina }
let calls = 0
let ms
async function generate(request) {
  const start = performance.now()
  const response = await model.generate(request)
  ms = Math.round(performance.now() - start)
  if (JSON.parse(response)) calls++
  return response
}

try {
  for (const lang of ['zh', 'en']) {
    const previous = calls
    const options = { generate, lang, timeoutMs: 26000 }
    const workflow = createWorkflow('all', lang)
    const spots = sceneSpots('letter', 'hall', lang).filter(spot => spot.id === 'ticket')
    const step = await stepAgent({ agent: { ...agent, workflow }, spots }, options)
    assert.equal(step.event.source, 'model', step.event.text)
    assert.equal(step.event.answer, true)
    assert.equal(step.cost, 1)
    assert.equal(step.collectedId, null)
    console.log(lang, 'question', step.event.source, ms + ' ms')

    workflow.nodes[0].question = lang === 'zh'
      ? '这个物件能证明谁是凶手吗？'
      : 'Could this object prove a stranger committed a murder?'
    const gear = sceneSpots('letter', 'tower', lang).filter(spot => spot.id === 'gear')
    const refusal = await stepAgent({ agent: { ...agent, workflow }, spots: gear }, options)
    // Accept a model refusal or a rules veto. Never accept a fabricated accusation.
    assert.equal(refusal.event.answer, false)
    assert.equal(refusal.agent.cursor, workflow.nodes[0].no)
    assert.equal(refusal.collectedId, null)
    assert.equal(calls, previous + 2, 'Missing structured output')
    console.log(lang, 'scope guard', refusal.event.source, ms + ' ms')

    const ids = ['ticket', 'clock']
    const clues = ids.map(id => readEvidence(evidence(letter, 'letter', 'hall', id), lang))
    const links = letter.links.map(link => ({ ...link, text: link.text[lang] }))
    const message = lang === 'zh' ? '两个时钟差几分钟？' : 'How far apart are the two clocks?'
    const result = await discuss({ agents: [agent], message, clues, links }, options)
    assert.equal(result.source, 'model', result.notice)
    assert.deepEqual(result.linkIds, ['delay'])
    assert.ok(result.citations.every(id => ids.includes(id)))
    assert.ok(result.conclusion.includes(links.find(link => link.id === 'delay').text))
    assert.match(result.conclusion, lang === 'zh' ? /7 分钟/ : /7 minutes/)
    console.log(lang, 'discussion', result.source, ms + ' ms')
    const automatic = await discuss({ agents: [agent], clues, links }, options)
    assert.equal(automatic.source, 'model', automatic.notice)
    assert.deepEqual(automatic.replies.map(reply => reply.id), [agent.id])
    assert.deepEqual(automatic.linkIds, ['delay'])
    console.log(lang, 'assistant only', automatic.source, ms + ' ms')
  }
  assert.equal(calls, 8)
} finally {
  await model.close()
}

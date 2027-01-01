import test from 'node:test'
import assert from 'node:assert/strict'
import { RULES } from '../src/game/rules.js'
import {
  createWorkflow, getQuestionHints, localizeWorkflow, validateWorkflow, resetAgent,
  MAX_NODES, MAX_QUESTION, stepAgent,
} from '../src/agent/index.js'

const stats = { perception: 5, logic: 4, empathy: 2, craft: 1 }
const ticket = { id: 't', title: '票根', hint: '留有时间记录', tags: ['ticket', 'time'], skill: 'logic', difficulty: 3 }
const dust = { id: 'd', title: '门闩', hint: '一处划痕', tags: ['trace'], skill: 'perception', difficulty: 3 }
const hard = { id: 'h', title: '螺栓', hint: '陈旧的机械零件', tags: ['mechanism'], skill: 'craft', difficulty: 3 }

function agent(patch) {
  return { id: 'r1', name: '林', stats, workflow: createWorkflow(), stamina: RULES.stamina, ...patch }
}
function flow(question) {
  const workflow = createWorkflow()
  workflow.nodes[0].question = question
  return workflow
}
function run(current, spots, found = [], options = {}) {
  return stepAgent({ agent: current, spots, found }, options)
}

test('presets are separate editable graphs and translate built-in questions only', () => {
  for (const preset of ['all', 'time', 'trace', 'people', 'mechanism']) {
    const workflow = createWorkflow(preset)
    const english = createWorkflow(preset, 'en')
    assert.notEqual(english.nodes[0].question, workflow.nodes[0].question)
    assert.deepEqual(localizeWorkflow(english, 'zh'), workflow)
    assert.deepEqual(validateWorkflow(workflow), { ok: true, errors: [], warnings: [] })
    workflow.nodes[0].question = '最近可有人敲门？'
    assert.deepEqual(localizeWorkflow(workflow, 'en'), workflow)
    assert.notEqual(createWorkflow(preset).nodes[0].question, workflow.nodes[0].question)
  }
  assert.equal(getQuestionHints('en').length, getQuestionHints('zh').length)
  assert.ok(getQuestionHints('en').every(hint => !/\p{Script=Han}/u.test(hint)))
})

test('rejects malformed, overlong, ambiguous and sealed question graphs in both languages', () => {
  const q = { id: 'q', type: 'question', question: '有时间吗？', yes: 'q', no: 'q' }
  const stop = { id: 's', type: 'stop' }
  const cases = [
    null, {}, { start: 'q', nodes: [] }, { start: 'q', nodes: [null] },
    { start: 'missing', nodes: [stop] }, { start: 's', nodes: [stop, stop] },
    { start: 'q', nodes: [q, stop] }, { start: 'q', nodes: [{ ...q, no: 'absent' }] },
    { start: 'q', nodes: [{ id: 'q', type: 'collect', next: 'bad' }] },
    { start: 's', nodes: [{ ...stop, type: 'unlock-all' }] },
    { start: 's', nodes: [{ ...stop, x: Infinity }] },
    { start: 's', nodes: Array.from({ length: MAX_NODES + 1 }, (_, i) => ({ id: 's' + i, type: 'stop' })) },
    flow('  '), flow('x'.repeat(MAX_QUESTION + 1)),
  ]
  for (const bad of cases) {
    for (const lang of ['en', 'zh']) {
      const result = validateWorkflow(bad, lang)
      assert.equal(result.ok, false)
      assert.ok(result.errors.length)
      assert.equal(/\p{Script=Han}/u.test(result.errors.join('')), lang === 'zh')
    }
  }
})

test('one tick consumes exactly one node, safely resumes from JSON, excludes already collected items', async () => {
  const original = agent()
  const before = JSON.stringify(original)
  const first = await run(original, [ticket, dust, hard])
  assert.equal(JSON.stringify(original), before)
  assert.equal(first.event.targetId, 'd')
  assert.equal(first.event.action, 'question')
  assert.equal(first.event.answer, true)
  assert.equal(first.cost, 1)
  assert.equal(first.agent.stamina, original.stamina - 1)
  assert.equal(first.collectedId, null)
  const next = await run(JSON.parse(JSON.stringify(first.agent)), [ticket, dust, hard])
  assert.equal(next.agent.stamina, original.stamina - 2)
  assert.equal(next.collectedId, 'd')
  assert.equal(next.event.action, 'collect')
  assert.deepEqual(next.agent.visited, ['d'])
  assert.equal(next.status, 'running')
  const another = await run(next.agent, [ticket, dust, hard], ['d'])
  assert.equal(another.event.targetId, 't')
  const last = await run(another.agent, [ticket, dust, hard], ['d', 't'])
  assert.equal(last.event.action, 'question')
  assert.equal(last.event.targetId, 'h')
  assert.equal(last.event.answer, false)
  assert.equal(last.collectedId, null)
  const skipped = await run(last.agent, [ticket, dust, hard], ['d', 't'])
  assert.equal(skipped.status, 'done')
  assert.equal(skipped.event.action, 'skip')
  assert.equal(skipped.agent.stamina, original.stamina - 5)
  assert.equal((await run(skipped.agent, [ticket, dust, hard], ['d', 't'])).cost, 0)
})

test('the final stamina point can finish a collection, but cannot fund a second node', async () => {
  const first = await run(agent({ stamina: 1 }), [ticket])
  assert.equal(first.status, 'exhausted')
  assert.equal(first.agent.stamina, 0)
  assert.equal(first.collectedId, null)
  const second = await run(first.agent, [ticket])
  assert.equal(second.cost, 0)
  assert.equal(second.status, 'exhausted')
  assert.equal(second.collectedId, null)
  const enough = await run(agent({ stamina: 2 }), [ticket])
  const paid = await run(enough.agent, [ticket])
  assert.equal(paid.collectedId, 't')
  assert.equal(paid.status, 'exhausted')
  assert.equal(resetAgent(first.agent).stamina, 0)
})

test('guards the collect action even for direct and looping workflows', async () => {
  const workflow = { start: 'c', nodes: [{ id: 'c', type: 'collect', next: 'c' }] }
  const result = await run(agent({ workflow }), [hard])
  assert.equal(result.status, 'done')
  assert.equal(result.collectedId, null)
  assert.equal(result.cost, 1)
  assert.match(result.event.text, /技艺/)
  const fresh = resetAgent(result.agent)
  assert.deepEqual(fresh.visited, [])
  const renewed = await run({ ...fresh, stats: { ...stats, craft: 3, logic: 2 } }, [hard])
  assert.equal(renewed.collectedId, 'h')
})

test('stale target resets to the start, preserving the user question for the replacement', async () => {
  const first = await run(agent({ workflow: createWorkflow('time') }), [ticket])
  assert.equal(first.event.answer, true)
  const next = await run(first.agent, [ticket, dust], ['t'])
  assert.equal(next.event.action, 'question')
  assert.equal(next.event.answer, false)
  assert.equal(next.event.targetId, 'd')
  assert.equal(next.collectedId, null)
  const complete = await run(first.agent, [ticket], ['t'])
  assert.equal(complete.status, 'done')
  assert.equal(complete.cost, 0)
})

test('stop is sticky, restart resets only runtime fields', async () => {
  const workflow = { start: 's', nodes: [{ id: 's', type: 'stop' }] }
  const original = agent({ workflow })
  const result = await run(original, [ticket])
  assert.equal(result.status, 'stopped')
  assert.equal(result.agent.halted, true)
  assert.equal(result.cost, 1)
  assert.equal((await run(result.agent, [ticket])).cost, 0)
  assert.equal(resetAgent(result.agent).halted, false)
  assert.equal(resetAgent(result.agent).stamina, original.stamina - 1)
})

test('soft cycles warn and skip that target if the same question would repeat', async () => {
  const workflow = createWorkflow('time')
  workflow.nodes[0].yes = workflow.start
  const report = validateWorkflow(workflow)
  assert.equal(report.ok, true)
  assert.ok(report.warnings.length)
  const result = await run(agent({ workflow }), [ticket])
  assert.equal(result.status, 'done')
  assert.equal(result.cost, 1)
  assert.equal(result.collectedId, null)
  assert.match(result.event.text, /循环/)
})

test('invalid data is rejected before spending or consulting a model', async () => {
  let calls = 0
  const options = { generate: () => { calls++ } }
  for (const patch of [
    { stamina: -1 }, { stamina: 1.5 }, { stamina: '8' }, { stamina: RULES.stamina + 1 },
    { stats: { ...stats, logic: 6 } },
    { stats: null }, { workflow: flow('') }, { cursor: 'unknown' },
  ]) {
    const result = await run(agent(patch), [ticket], [], options)
    assert.equal(result.cost, 0)
    assert.equal(result.status, 'invalid')
    assert.equal(result.collectedId, null)
  }
  for (const spots of [[ticket, ticket], [null], [{ ...ticket, skill: 'other' }], [{ ...ticket, difficulty: -2 }]]) {
    assert.equal((await run(agent(), spots, [], options)).status, 'invalid')
  }
  assert.equal(calls, 0)
  assert.equal((await run(agent(), [])).status, 'done')
})

test('cooperating agents can avoid occupied targets', async () => {
  const result = await stepAgent({ agent: agent(), spots: [ticket, dust], found: [], reserved: ['d'] })
  assert.equal(result.event.targetId, 't')
})

test('a legal but unaffordable path warns before entering, and a shorter exit clears the warning', () => {
  const nodes = Array.from({ length: RULES.stamina }, (_, i) => ({
    id: 'a' + i, type: 'question', question: '有记录吗？',
    yes: i + 1 === RULES.stamina ? 'get' : 'a' + (i + 1), no: 'end',
  }))
  nodes.push({ id: 'get', type: 'collect', next: 'a0' }, { id: 'end', type: 'stop' })
  const workflow = { start: 'a0', nodes }
  const report = validateWorkflow(workflow)
  assert.equal(report.ok, true)
  assert.match(report.warnings.join(), /体力/)
  assert.match(validateWorkflow(workflow, 'en').warnings.join(), /stamina/)
  nodes[1].no = 'get'
  assert.deepEqual(validateWorkflow(workflow).warnings, [])
})

test('identical exits still run but explain why changing the question alone cannot change the action', () => {
  const workflow = createWorkflow()
  workflow.nodes[0].no = workflow.nodes[0].yes
  const report = validateWorkflow(workflow)
  assert.equal(report.ok, true)
  assert.match(report.warnings.join(), /同一/)
  assert.match(validateWorkflow(workflow, 'en').warnings.join(), /same/)
})

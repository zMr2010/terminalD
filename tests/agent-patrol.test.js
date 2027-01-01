import test from 'node:test'
import assert from 'node:assert/strict'
import { CASE_IDS, PRESETS, RULES, availableScenes, pointsFor, recommendedPreset, validStats } from '../src/game/rules.js'
import { sceneSpots } from '../src/game/spots.js'
import { createWorkflow, getQuestionHints, stepAgent } from '../src/agent/index.js'

const visits = CASE_IDS.flatMap(caseId => availableScenes(caseId).map(sceneId => ({ caseId, sceneId })))

function visitor(preset, lang) {
  const stats = typeof preset === 'string' ? pointsFor(preset) : preset
  return {
    id: 'a1', stats, name: 'S', stamina: RULES.stamina,
    workflow: createWorkflow(recommendedPreset(stats), lang),
  }
}

async function patrol(caseId, sceneId, preset, lang) {
  const spots = sceneSpots(caseId, sceneId, lang)
  const found = []
  let agent = visitor(preset, lang)
  for (let index = 0; index < RULES.stamina; index++) {
    const step = await stepAgent({ agent: structuredClone(agent), spots, found }, { lang })
    assert.equal(step.cost, 1)
    assert.equal(step.agent.stamina, RULES.stamina - index - 1)
    if (step.collectedId) {
      assert.ok(!found.includes(step.collectedId))
      const source = spots.find(spot => spot.id === step.collectedId)
      assert.ok(agent.stats[source.skill] >= source.difficulty)
      found.push(step.collectedId)
    }
    agent = step.agent
    if (step.status !== 'running') break
  }
  return found
}

test('each recommended build can earn evidence in every scene, with identical outcomes in both languages', async () => {
  for (const { caseId, sceneId } of visits) {
    for (const preset of Object.keys(PRESETS).filter(key => key !== 'fresh')) {
      const cn = await patrol(caseId, sceneId, preset, 'zh')
      const en = await patrol(caseId, sceneId, preset, 'en')
      const message = [caseId, sceneId, preset].join('/')
      assert.ok(cn.length, message)
      assert.deepEqual(cn, en, message)
    }
  }
})

test('every public spot returns the same branch for built-in Chinese and English questions', async () => {
  assert.doesNotMatch(getQuestionHints('zh').join(''), /虫|白蚁/)
  assert.doesNotMatch(getQuestionHints('en').join(''), /insect|termite/i)
  for (const { caseId, sceneId } of visits) {
    const responses = {}
    for (const lang of ['zh', 'en']) {
      const agent = visitor('balanced', lang)
      for (const spot of sceneSpots(caseId, sceneId, lang)) {
        for (const [index, question] of getQuestionHints(lang).entries()) {
          agent.workflow.nodes[0].question = question
          const step = await stepAgent({ agent, spots: [spot] }, { lang })
          assert.equal(step.event.action, 'question')
          const key = spot.id + '-' + index
          if (lang === 'zh') responses[key] = step.event.answer
          else assert.equal(step.event.answer, responses[key], [caseId, sceneId, spot.id, question].join('/'))
        }
      }
    }
  }
})

test('no legal matching character and recommended flow end a fresh solo field visit empty-handed', async () => {
  let builds = 0
  for (let perception = RULES.min; perception <= RULES.cap; perception++) {
    for (let logic = RULES.min; logic <= RULES.cap; logic++) {
      for (let empathy = RULES.min; empathy <= RULES.cap; empathy++) {
        const stats = { perception, logic, empathy, craft: RULES.points - perception - logic - empathy }
        if (!validStats(stats)) continue
        builds++
        for (const { caseId, sceneId } of visits) {
          const cn = await patrol(caseId, sceneId, stats, 'zh')
          const en = await patrol(caseId, sceneId, stats, 'en')
          assert.ok(cn.length >= 1, JSON.stringify({ caseId, sceneId, stats }))
          assert.deepEqual(cn, en)
        }
      }
    }
  }
  assert.equal(builds, 125)
})

test('three assistants take turns without duplicating a clue or charging for idle turns', async () => {
  for (const { caseId, sceneId } of visits) {
    const agents = ['logic', 'perception', 'craft'].map((key, i) => ({
      ...visitor(key, 'zh'), id: 'a' + i, workflow: createWorkflow('all'), status: 'running',
    }))
    const spots = sceneSpots(caseId, sceneId, 'zh')
    const found = []
    for (let round = 0; round <= RULES.stamina; round++) {
      for (const [i, agent] of agents.entries()) {
        if (agent.status !== 'running') continue
        const reserved = agents.filter(other => other !== agent && other.targetId).map(other => other.targetId)
        const step = await stepAgent({ agent, spots, found, reserved })
        agents[i] = { ...step.agent, status: step.status }
        assert.equal(agent.stamina - step.cost, step.agent.stamina)
        if (step.event.action === 'idle') assert.equal(step.cost, 0)
        if (step.collectedId) {
          assert.ok(!found.includes(step.collectedId))
          found.push(step.collectedId)
        }
      }
    }
    assert.ok(agents.every(agent => ['done', 'exhausted'].includes(agent.status)))
    assert.deepEqual(found.sort(), spots.map(spot => spot.id).sort())
  }
})

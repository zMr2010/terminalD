import { isId, nonEmpty, say, skillName, skills, validScore, validScores } from './shared.js'
import { abortIfCancelled } from './model.js'
import { evaluateQuestion } from './question.js'
import { resetAgent, validateWorkflow } from './workflow.js'
import { RULES } from '../game/rules.js'

function idle(agent, status, text) {
  return {
    agent: { ...agent, cursor: agent?.workflow?.start, targetId: null, trail: [] },
    collectedId: null, cost: 0, status,
    event: {
      nodeId: null, targetId: null, action: 'idle', question: null, answer: null, text, source: 'rules',
      nextNodeId: null, staminaBefore: agent?.stamina ?? null, staminaAfter: agent?.stamina ?? null,
    },
  }
}

const isIdList = ids => Array.isArray(ids) && ids.every(isId)
const isSpot = spot => isId(spot?.id) && nonEmpty(spot.title) && skills.includes(spot.skill) && validScore(spot.difficulty)

function chooseTarget(candidates, stats, reserved) {
  // Prefer a free target we can collect, then our strongest skill, then an
  // easier check. Original case order settles ties and survives saving/reload.
  const rank = spot => {
    const score = stats[spot.skill]
    return (score >= spot.difficulty ? 1000 : 0) + (reserved.includes(spot.id) ? 0 : 100) +
      score * 10 - spot.difficulty
  }
  return candidates.reduce((best, spot) => rank(spot) > rank(best) ? spot : best)
}

/**
 * Execute one node. The caller owns scheduling and commits the returned agent
 * and collectedId together. Input objects are never mutated.
 */
export async function stepAgent({ agent, spots, found = [], reserved = [] }, options = {}) {
  const { lang, signal } = options
  abortIfCancelled(signal)
  const t = (zh, en) => say(lang, zh, en)
  const invalid = text => idle(agent, 'invalid', text)
  if (!validScores(agent?.stats) || !Number.isInteger(agent.stamina) || agent.stamina < 0 || agent.stamina > RULES.stamina) {
    return invalid(t('助手的属性或体力有误，请核对档案。', 'Check the assistant’s scores and stamina.'))
  }
  if (!agent.stamina) return idle(agent, 'exhausted', t('已力竭，回所休整后再出发。', 'Exhausted. Rest at the office before the next visit.'))
  if (agent.halted) return idle(agent, 'stopped', t('流程已停止。', 'Workflow stopped.'))
  const graph = validateWorkflow(agent.workflow, lang)
  if (!graph.ok) return invalid(graph.errors[0])
  if (!Array.isArray(spots) || !spots.every(isSpot) || new Set(spots.map(spot => spot.id)).size !== spots.length ||
      !isIdList(found) || !isIdList(reserved) || !isIdList(agent.visited ?? []) || !isIdList(agent.trail ?? [])) {
    return invalid(t('调查记录有误，请重新进入现场。', 'Invalid field record. Re-enter the scene.'))
  }

  const visited = new Set(agent.visited ?? [])
  const taken = new Set(found)
  const candidates = spots.filter(spot => !taken.has(spot.id) && !visited.has(spot.id))
  if (!candidates.length) {
    return idle(agent, 'done', t('已看完现场所有目标。', 'Finished surveying this scene.'))
  }
  const current = candidates.find(spot => spot.id === agent.targetId)
  // A second investigator may have taken this clue since the previous tick.
  // Do not carry a previous Yes decision over to a replacement object.
  const state = agent.targetId && !current ? { ...resetAgent(agent), visited: [...visited] } : agent
  const target = current ?? chooseTarget(candidates, agent.stats, reserved)
  const cursor = state.cursor ?? state.workflow.start
  const node = state.workflow.nodes.find(candidate => candidate.id === cursor)
  if (!node) return invalid(t('找不到下一步，请重新启动流程。', 'Next node missing. Restart the workflow.'))

  const next = {
    ...state, stamina: state.stamina - 1, halted: false, visited: [...visited],
    cursor: node.next ?? state.workflow.start, targetId: null, trail: [],
  }
  const event = {
    nodeId: node.id, targetId: target.id, action: node.type, answer: null, source: 'rules', text: '',
    question: node.type === 'question' ? node.question : null, nextNodeId: null,
    staminaBefore: state.stamina, staminaAfter: next.stamina,
  }
  const title = t(`「${target.title}」`, `“${target.title}”`)
  let collectedId = null

  if (node.type === 'question') {
    const { answer, reason, source, notice } = await evaluateQuestion(node.question, state, target, options)
    abortIfCancelled(signal)
    event.answer = answer
    event.source = source
    const branch = answer ? t('是', 'Yes') : t('否', 'No')
    event.text = t(`${title}${branch} · ${reason}。`, `${title} ${branch} · ${reason}.`)
    if (notice) event.text += ' ' + notice
    next.cursor = answer ? node.yes : node.no
    next.targetId = target.id
    next.trail = [...(state.trail ?? []), node.id]
    if (next.trail.includes(next.cursor)) {
      event.text += t(' 此处形成循环，已跳过。', ' Question loop detected. Skipped this object.')
      next.cursor = state.workflow.start
      next.targetId = null
      next.trail = []
      next.visited.push(target.id)
    }
  } else if (node.type === 'stop') {
    next.halted = true
    event.text = t('按指令停止调查。', 'Stopped as instructed.')
  } else {
    next.visited.push(target.id)
    if (node.type === 'skip') {
      event.text = t(`已跳过${title}。`, `Skipped ${title}.`)
    } else if (state.stats[target.skill] < target.difficulty) {
      const label = skillName(target.skill, lang)
      const check = `${label} ${state.stats[target.skill]} / ${target.difficulty}`
      event.text = t(`${title}${check}，请亲自复核。`, `${title} ${check}. Inspect it yourself.`)
    } else {
      collectedId = target.id
      event.text = t(`已收集${title}。`, `Collected ${title}.`)
    }
  }

  const finished = candidates.every(spot => next.visited.includes(spot.id))
  const status = !next.stamina ? 'exhausted' : next.halted ? 'stopped' : finished ? 'done' : 'running'
  if (status === 'running') event.nextNodeId = next.cursor
  if (status === 'exhausted') {
    next.cursor = state.workflow.start
    next.targetId = null
    next.trail = []
  }
  return { agent: next, collectedId, cost: 1, status, event }
}

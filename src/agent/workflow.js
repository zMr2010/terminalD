import { isId, nonEmpty, say } from './shared.js'
import { RULES } from '../game/rules.js'

export const MAX_NODES = 12
export const MAX_QUESTION = 80
export const MAX_MESSAGE = 240

const hints = [
  ['有可收集的线索吗？', 'Can I collect this clue?'],
  ['有时间记录吗？', 'Is there a time record?'],
  ['有实物痕迹或需要观察吗？', 'Are there physical traces or is Perception required?'],
  ['与某个人有关吗？', 'Does this relate to a person?'],
  ['有机械零件或需要技艺吗？', 'Are there mechanical parts or is Craft required?'],
  ['需要技艺吗？', 'Does this require Craft?'],
  ['有笔迹或署名吗？', 'Is there handwriting or a signature?'],
  ['是我的专长吗？', 'Is this my specialty?'],
  ['难度不超过 3 吗？', 'Is the difficulty at most 3?'],
  ['体力至少还剩 2 点吗？', 'Do I have at least 2 stamina left?'],
  ['与银箔或纸张有关吗？', 'Does it involve silver foil or paper?'],
  ['有实物痕迹吗？', 'Are there physical traces?'],
  ['有机械零件吗？', 'Are there mechanical parts?'],
]

export function getQuestionHints(lang = 'zh') {
  return hints.map(entry => say(lang, ...entry))
}
export const questionHints = Object.freeze(getQuestionHints())

export function createWorkflow(preset = 'all', lang = 'zh') {
  const index = ['all', 'time', 'trace', 'people', 'mechanism'].indexOf(preset)
  const question = say(lang, ...hints[Math.max(0, index)])
  return {
    start: 'a',
    nodes: [
      { id: 'a', type: 'question', question, yes: 'b', no: 'c', x: 245, y: 45 },
      { id: 'b', type: 'collect', next: 'a', x: 65, y: 235 },
      { id: 'c', type: 'skip', next: 'a', x: 425, y: 235 },
    ],
  }
}

// Free-form questions are authored data. Translate only exact matches to built-ins.
export function localizeWorkflow(workflow, lang = 'zh') {
  return {
    ...workflow,
    nodes: workflow.nodes.map(node => {
      const hint = node.type === 'question' && hints.find(entry => entry.includes(node.question))
      return hint ? { ...node, question: say(lang, ...hint) } : { ...node }
    }),
  }
}

export function resetAgent(agent) {
  return { ...agent, cursor: agent.workflow.start, targetId: null, visited: [], trail: [], halted: false }
}

function edges(node) {
  if (node.type === 'question') return [node.yes, node.no]
  if (node.type === 'stop') return []
  return [node.next]
}

function reachable(start, byId, questionsOnly = false) {
  // Breadth first, since every executed node has exactly the same price.
  const cost = new Map([[start, 1]])
  const queue = [start]
  for (const id of queue) {
    const node = byId.get(id)
    if (questionsOnly && node.type !== 'question') continue
    for (const child of edges(node)) {
      if (cost.has(child)) continue
      cost.set(child, cost.get(id) + 1)
      queue.push(child)
    }
  }
  return cost
}

export function validateWorkflow(workflow, lang = 'zh') {
  const errors = []
  const warnings = []
  const t = (zh, en) => say(lang, zh, en)
  const finish = () => ({ ok: !errors.length, errors, warnings })
  const nodes = workflow?.nodes
  if (!Array.isArray(nodes) || !nodes.length || nodes.length > MAX_NODES) {
    errors.push(t(`请保留 1 到 ${MAX_NODES} 个节点。`, `Keep 1 to ${MAX_NODES} nodes.`))
    return finish()
  }

  const byId = new Map()
  for (const [index, node] of nodes.entries()) {
    const ref = t(`节点 ${index + 1}`, `Node ${index + 1}`)
    if (!isId(node?.id) || byId.has(node.id)) {
      errors.push(t(`${ref} 的编号缺失、无效或重复。`, `${ref} has a missing, invalid or duplicate ID.`))
      continue
    }
    byId.set(node.id, node)
    if (!['question', 'collect', 'skip', 'stop'].includes(node.type)) {
      errors.push(t(`${ref} 的操作无法识别。`, `${ref} has an unknown action.`))
    }
    if (node.type === 'question' && (!nonEmpty(node.question) || node.question.length > MAX_QUESTION)) {
      errors.push(t(`请给${ref}填写不超过 ${MAX_QUESTION} 字的是非题。`, `Enter a yes/no question of up to ${MAX_QUESTION} characters for node ${index + 1}.`))
    }
    if (['x', 'y'].some(key => node[key] !== undefined && !Number.isFinite(node[key]))) {
      errors.push(t(`${ref} 的位置无效。`, `${ref} has an invalid position.`))
    }
  }
  if (!byId.has(workflow.start)) errors.push(t('请指定一个现有节点作为起点。', 'Choose an existing node as the starting point.'))
  if (errors.length) return finish()
  for (const [index, node] of nodes.entries()) {
    if (edges(node).some(id => !byId.has(id))) {
      errors.push(t(`节点 ${index + 1} 有未连接的出口。`, `Node ${index + 1} has an unconnected exit.`))
    }
  }
  if (errors.length) return finish()

  const active = reachable(workflow.start, byId)
  const reachableNodes = nodes.filter(node => active.has(node.id))
  const collectionCosts = reachableNodes.filter(node => node.type === 'collect').map(node => active.get(node.id))
  if (!collectionCosts.length) {
    warnings.push(t('这条路线不会收集线索。', 'This route will not collect clues.'))
  } else if (Math.min(...collectionCosts) > RULES.stamina) {
    const min = Math.min(...collectionCosts)
    warnings.push(t(
      `首次取证至少需要 ${min} 点体力，入场只有 ${RULES.stamina} 点。请缩短流程。`,
      `First collection costs at least ${min} stamina. Only ${RULES.stamina} are available. Shorten the path.`,
    ))
  }
  if (reachableNodes.some(node => node.type === 'question' && node.yes === node.no)) {
    warnings.push(t('有问题的「是」和「否」连到同一处。', 'A question has both exits leading to the same node.'))
  }
  if (active.size !== nodes.length) warnings.push(t('有节点从起点无法到达。', 'Some nodes cannot be reached from the start.'))
  // Loops through actions consume a finite set of targets. A closed loop of
  // questions, however, can never leave the current object.
  for (const node of reachableNodes) {
    if (node.type !== 'question') continue
    const exits = reachable(node.id, byId, true)
    if (![...exits.keys()].some(id => byId.get(id).type !== 'question')) {
      errors.push(t('问题形成了死循环。请接到取证、跳过或停止。', 'A question loop has no exit. Connect it to Collect, Skip or Stop.'))
      return finish()
    }
    if (edges(node).some(id => reachable(id, byId, true).has(node.id))) {
      const warning = t('同一目标若重复遇到相同问题，将自动跳过。', 'A repeated question on the same object will skip it.')
      if (!warnings.includes(warning)) warnings.push(warning)
    }
  }
  return finish()
}

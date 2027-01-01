import { RULES, APPEARANCES, SKILLS, validStats } from '../../src/game/rules.js'
import { validateWorkflow } from '../../src/agent/index.js'

export class RuleError extends Error {
  constructor(code, status=400, detail='') {
    super(code)
    this.code=code
    this.status=status
    this.detail=detail
  }
}
export function requireRule(condition,code='invalid',status=400,detail='') {
  if (!condition) throw new RuleError(code,status,detail)
}
export function profile(input,id) {
  const {name,appearance,stats} = input
  requireRule(typeof name==='string' && name.trim().length >= 1 && name.trim().length <= RULES.nameLength &&
    !/[\p{Cc}\p{Cf}]/u.test(name),'badName')
  requireRule(validStats(stats),'badStats')
  requireRule(APPEARANCES.includes(appearance),'appearance')
  return {id, name:name.trim(), appearance,stats:Object.fromEntries(SKILLS.map(k=>[k,stats[k]]))}
}
export function checkedGraph(workflow,lang) {
  const result = validateWorkflow(workflow,lang)
  requireRule(result.ok, 'badGraph',400,result.errors[0])
  const nodes = workflow.nodes.map(({id,type,x=0,y=0,question,yes,no,next})=>{
    const common = {id,type,x:Math.max(0,Math.min(1760,Math.round(x))),y:Math.max(0,Math.min(1180,Math.round(y)))}
    if (type === 'question') return {...common,question:question.trim(),yes,no}
    if (type === 'stop') return common
    return {...common,next}
  })
  return {start:workflow.start,nodes}
}
export function checkReferences(ids, found) {
  requireRule(Array.isArray(ids) && ids.length>=2 && ids.length<=Object.keys(found).length &&
    new Set(ids).size===ids.length && ids.every(id=>typeof id==='string' && Object.hasOwn(found,id)), 'citations')
}

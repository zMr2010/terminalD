import {parseStatement} from '../../src/game/statement.js'
import { RULES, current } from '../../src/game/rules.js'
import { fileFor } from '../cases/index.js'
import { checkReferences, requireRule } from './checks.js'
import { validateInputs } from './thoughts.js'
import { sourceIds } from '../../src/game/thoughts.js'

export function transact(game, amount, kind, id) {
  requireRule(game.wallet+amount >= 0, 'funds')
  game.wallet += amount
  game.ledger.unshift({kind, amount, id, balance:game.wallet})
  game.ledger = game.ledger.slice(0,60)
}

function verdict(game, action, file) {
  const {found,links,notes} = current(game)
  requireRule(notes.length, 'needDiscussion')
  checkReferences(action.ids,found)
  if (game.caseId==='silver') {
    const key=action.answer
    requireRule(typeof key==='string' && Object.hasOwn(file.outcomes,key))
    const choice=file.outcomes[key]
    requireRule(choice.needs.every(id=>action.ids.includes(id)), 'needSupport')
    requireRule(!choice.requires || links.includes(choice.requires),'needProof')
    return key
  }
  if (game.caseId==='letter') {
    for (const id of ['delay','reader','device','danger']) {
      requireRule(links.includes(id),'missing_'+id)
    }
    const answers=action.answer
    requireRule(answers?.who==='mira','wrongPerson')
    requireRule(answers?.how==='button','wrongMethod')
    requireRule(answers?.why==='bridge','wrongMotive')
    for (const group of [['ticket','clock'],['gear','coat'],['letter','log'],['wire','window']]) {
      requireRule(group.some(id=>action.ids.includes(id)), 'fourProofs')
    }
    return 'rescued'
  }
  requireRule(links.includes('roster') && ['clock','poster','case'].every(id=>action.ids.includes(id)), 'needRoster')
  requireRule(action.answer === file.answer, 'wrongPorter')
  return 'returned'
}

export function submit(game,action) {
  const record = current(game)
  requireRule(!record.ending && !game.live,'closed')
  const file = fileFor(game)
  const statement=action.statement
  requireRule(typeof statement==='string' && statement.trim() && statement.length<=RULES.statementLength,'statement')
  const {answer,ambiguous}=parseStatement(game.caseId,statement)
  requireRule(!ambiguous && answer!==null && (game.caseId!=='letter'||!Object.values(answer).includes(null)),'statement')
  validateInputs(record,action.ids)
  const ids=sourceIds(record,action.ids)
  const outcome = verdict(game,{ids,answer},file)
  const fresh = !record.seen.length
  const base = fresh ? RULES[game.caseId] : 0
  const extras = fresh && game.caseId==='job' ? ['pin','recital'].filter(k=>record.links.includes(k)) : []
  const total=base + extras.length * RULES.bonus
  const ending={id:outcome,...file.outcomes[outcome],base,extras,total,ids,statement:statement.trim()}
  record.ending=ending
  if (!record.seen.includes(outcome)) record.seen.push(outcome)
  record.endings[outcome]=ending
  if (base>0) transact(game,base,game.caseId,game.caseId==='job' ? game.jobNo : outcome)
  for (const extra of extras) transact(game,RULES.bonus,extra,game.jobNo)
}

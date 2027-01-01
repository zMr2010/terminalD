import {
  RULES, recruitPrice, current, unlocked, towerOpen, availableScenes, canTrace,
  nextPosition, clampCard, CASE_IDS,
} from '../../src/game/rules.js'
import {sceneSpots} from '../../src/game/spots.js'
import {interview} from '../../src/game/interview.js'
import * as assistants from '../../src/agent/index.js'
import {boardLocations,premiseOf,sourceIds,thoughtFor} from '../../src/game/thoughts.js'
import {applicableLinks,hypothesis,migrateRecord,noteToCard,setPinned,testimony,validateInputs} from './thoughts.js'
import {alternatives} from './alternatives.js'
import {localizeWorkflow, resetAgent, stepAgent} from '../../src/agent/index.js'
import {fileFor} from '../cases/index.js'
import {evidence,readEvidence} from '../cases/evidence.js'
import {requireRule,profile,checkedGraph} from './checks.js'
import {submit,transact} from './report.js'

function newRecord() {
  return {found:{}, positions:{}, thoughts:[], nextThought:1, links:[], notes:[], seen:[], ending:null, endings:{}, visits:0, nextNote:1}
}
export function freshGame() {
  return {schema:3,agents:[],team:[],wallet:RULES.grant,energy:RULES.energy,caseId:'silver', jobNo:0,
    cases:{silver:newRecord(),letter:newRecord(),job:newRecord()},live:null,
    ledger:[{kind:'grant',amount:RULES.grant,id:'account',balance:RULES.grant}],log:[]}
}

// Preserve existing progress from early preview builds without granting twice.
export function readGame(state) {
  const game=JSON.parse(state)
  if(game.schema===1){
    if(!game.player)transact(game,RULES.grant,'grant','account')
    delete game.player
    game.schema=2
  }
  if(game.schema===2 || game.schema===3){
    for(const [caseId,record] of Object.entries(game.cases)){
      migrateRecord(record)
      for(const note of record.notes){
        if(!note.candidates) note.candidates=alternatives(caseId,game.jobNo,note.ids,record.links)
      }
    }
    game.schema=3
  }
  return game
}
const teamOf = game => game.team.map(id=>game.agents.find(a=>a.id === id))
const free = game => requireRule(!game.live,'inField')
const working = state => requireRule(!current(state).ending,'closed')
function recordEvent(game, event) {
  game.log.unshift({...event,caseId:game.caseId,jobNo:game.caseId==='job'?game.jobNo:0,sceneId:game.live.sceneId,visit:current(game).visits})
  game.log=game.log.slice(0,60)
}
function collect(game,id,by) {
  const record = current(game)
  requireRule(!Object.hasOwn(record.found,id),'collected')
  const clue = evidence(fileFor(game), game.caseId, game.live.sceneId,id)
  requireRule(clue,'noObject')
  record.positions[id] = nextPosition(boardLocations(record))
  record.found[id]={...clue,by}
}

function recruit(game,action,lang) {
  free(game)
  const cost = recruitPrice(game.agents.length)
  const agent = profile(action, 'a'+(game.agents.length+1))
  requireRule(game.agents.every(person => person.name.normalize('NFKC').toLowerCase() !==
    agent.name.normalize('NFKC').toLowerCase()),'duplicateName')
  agent.workflow=checkedGraph(action.workflow,lang)
  transact(game,-cost,'recruit',agent.id)
  game.agents.push(agent)
  if (game.team.length<RULES.maxTeam) game.team.push(agent.id)
}

function enter(game,{sceneId}) {
  free(game)
  working(game)
  requireRule(game.team.length>=1 && game.team.length<=RULES.maxTeam,'badTeam')
  requireRule(availableScenes(game.caseId).includes(sceneId) && (sceneId!=='tower'||towerOpen(current(game))), 'lockedScene')
  requireRule(game.energy>=RULES.entry,'tired')
  game.energy-=RULES.entry
  current(game).visits++
  game.live={sceneId,index:0,auto:true,actors:teamOf(game).map(a=>resetAgent({...a,stamina:RULES.stamina,status:'running'}))}
}

async function tick(game, action, options) {
  const live = game.live
  requireRule(live,'outside')
  const {actors,sceneId} = live
  requireRule(live.auto || action.manual,'paused')
  const order = actors.slice(live.index).concat(actors.slice(0,live.index))
  const next = order.find(a=>a.status==='running' && (!action.id||a.id===action.id))
  requireRule(next,'finished')
  const spots = sceneSpots(game.caseId,sceneId,options.lang)
  const before = {...next, workflow:localizeWorkflow(next.workflow,options.lang)}
  const result=await stepAgent({agent:before, spots,found:Object.keys(current(game).found),
    reserved:actors.filter(a=>a!==next && a.targetId).map(a=>a.targetId)}, options)
  requireRule(result.status!=='invalid' && result.agent.stamina>=0 && result.cost<2 &&
    next.stamina-result.cost===result.agent.stamina && (!result.collectedId || result.cost===1), 'badGraph')
  const index=actors.indexOf(next)
  actors[index]={...result.agent,workflow:next.workflow,status:result.status}
  live.index=(index+1)%actors.length
  if(result.collectedId) collect(game,result.collectedId,next.id)
  recordEvent(game,{...result.event,by:next.id,lang:options.lang,collectedId:result.collectedId,
    staminaAfter:actors[index].stamina,staminaBefore:next.stamina})
  if(actors.every(a=>a.status!=='running')) live.auto=false
}

async function debate(game,{ids,message=''},options) {
  const record=current(game),lang=options.lang
  requireRule(game.team.length>0,'badTeam')
  requireRule(typeof message==='string','discussion')
  validateInputs(record,ids)
  const chosen=ids.map(id=>thoughtFor(record,id)).filter(Boolean)
  const sources=sourceIds(record,ids)
  requireRule(sources.length>=2||sources.length===1&&(message.trim()||chosen.length),'citations')
  const file=fileFor(game)
  const links=applicableLinks(file,record,sources,chosen,message,lang)
  const last=record.notes[0]
  const sameSelection=last && last.ids.length===sources.length && last.ids.every(id=>sources.includes(id))
  const material={caseId:game.caseId,agents:teamOf(game),message,
    previousMessage:sameSelection?last.message:'',
    clues:sources.map(id=>readEvidence(record.found[id],lang)),
    premises:chosen.map(item=>premiseOf(item,lang)),links}
  const converse=sources.length===1?assistants.discussSingle:assistants.discuss
  requireRule(typeof converse==='function','citations')
  const result=await converse(material,options)
  requireRule(result.ok,'discussion',400,result.error)
  // A chosen opinion is context. It can never mint a physical object or
  // supply evidence from a different dossier, even through multiple steps.
  requireRule(result.citations.every(id=>sources.includes(id))&&
    result.linkIds.every(key=>links.some(link=>link.id===key)),'citations')
  for (const key of result.linkIds) {
    if(!record.links.includes(key))record.links.push(key)
    if(key==='passage'&&!record.links.includes('paper'))record.links.push('paper')
  }
  const note={...result,id:record.nextNote++,inputs:ids,ids:sources,lang,message:message.trim(),
    candidates:alternatives(game.caseId,game.jobNo,sources,record.links)}
  noteToCard(record,note)
  record.notes.unshift(note)
  record.notes=record.notes.slice(0,40)
}

// A request returns a complete next state or throws. The caller uses a revision
// check after awaited inference, so a stale result cannot overwrite a later action.
export async function reduceGame(state,action,options={}) {
  requireRule(action && typeof action.type==='string')
  const game=structuredClone(state)
  const r=current(game)
  const lang=options.lang==='en'?'en':'zh'
  const modelOptions = {...options,lang}
  switch (action.type) {
    case 'recruit': recruit(game,action,lang); break
    case 'workflow': {
      free(game)
      const agent=game.agents.find(a=>a.id===action.id)
      requireRule(agent,'unknownAgent')
      agent.workflow=checkedGraph(action.workflow,lang)
      break
    }
    case 'team': {
      free(game)
      const {ids}=action
      requireRule(Array.isArray(ids) && ids.length>0 && ids.length<=RULES.maxTeam &&
        new Set(ids).size===ids.length && ids.every(id=>game.agents.some(a=>a.id===id)),'badTeam')
      game.team=[...ids]
      break
    }
    case 'select': {
      free(game)
      requireRule(CASE_IDS.includes(action.id) && unlocked(game,action.id),'lockedCase')
      if(action.id==='job' && !game.jobNo) game.jobNo=1
      game.caseId=action.id
      if (game.caseId==='job') current(game).title=fileFor(game).title
      break
    }
    case 'nextJob': {
      free(game)
      requireRule(game.caseId==='job' && r.ending,'unfinished')
      game.jobNo++
      game.cases.job={...newRecord(),title:fileFor(game).title}
      break
    }
    case 'reopen': {
      free(game)
      requireRule(game.caseId!=='job' && r.ending,'unfinished')
      r.ending=null
      break
    }
    case 'enter': enter(game,action); break
    case 'leave': requireRule(game.live,'outside'); game.live=null; break
    case 'rest': free(game); game.energy=RULES.energy; break
    case 'auto': requireRule(game.live,'outside'); game.live.auto=Boolean(action.value); break
    case 'tick': await tick(game,action,modelOptions); break
    case 'restartAgent': {
      requireRule(game.live,'outside')
      const agent=game.live.actors.find(a=>a.id===action.id)
      requireRule(agent && agent.stamina>0,'finished')
      Object.assign(agent, resetAgent(agent),{status:'running'})
      break
    }
    case 'inspect': {
      requireRule(game.live,'outside')
      requireRule(typeof action.id==='string' && action.id!=='seam','noObject')
      collect(game,action.id,'player')
      break
    }
    case 'trace': {
      requireRule(game.live?.sceneId==='hall' && game.caseId==='silver' &&
        action.focused===true && canTrace(r),'noTrace')
      collect(game,'seam','player')
      break
    }
    case 'layout': {
      requireRule(action.positions && typeof action.positions==='object')
      for(const [id,point] of Object.entries(action.positions)){
        const thought=thoughtFor(r,id)
        requireRule((thought||Object.hasOwn(r.found,id)) && Number.isFinite(point?.x) && Number.isFinite(point?.y),'layout')
        const position=clampCard(point.x,point.y)
        if(thought)thought.position=position
        else r.positions[id]=position
      }
      break
    }
    case 'interview': {
      working(game)
      const {person,question}=action
      const answer=interview({caseId:game.caseId,found:r.found,person,question,lang})
      r.lastTestimonyId=testimony(game,answer,question,lang).id
      break
    }
    case 'hypothesis': working(game); r.lastHypothesisId=hypothesis(game,action,lang).id; break
    case 'pin': setPinned(r,action); break
    case 'discuss': working(game); await debate(game,action,modelOptions); break
    case 'submit': submit(game,action); break
    default: requireRule(false)
  }
  return game
}

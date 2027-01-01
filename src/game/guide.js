import {canTrace, current, SKILLS} from './rules.js'
import {crewOf} from './stage.js'
import {onBoard,sourceIds} from './thoughts.js'

// One short, authored observation about an object the player just collected.
// No skill check gates access to a clue and no later evidence enters here.
export function fieldRemark(game,clue){
  if(!clue?.insights)return null
  let best=null
  for(const person of crewOf(game)){
    for(const skill of SKILLS){
      const points=person.stats[skill]
      if(points<4||!clue.insights[skill])continue
      const related=skill===clue.skill
      if(!best||(related&&!best.related)||(related===best.related&&points>best.points)){
        best={person,points,skill,related,line:clue.insights[skill]}
      }
    }
  }
  return best
}

// Hints name an unexamined location, never the text of the object there.
// An earlier deduction can replace its source documents in a suggested pair.
export function nextLead(game) {
  const r=current(game), has=id=>Object.hasOwn(r.found,id)
  const seen=key=>r.links.includes(key)
  const prior=key=>r.thoughts?.find(t=>t.kind==='deduction' && t.link===key && !t.archived)?.id
  const spot=(step,key,id,scene='hall')=>({step,key,spot:id,scene})
  const ask=(step,key,...ids)=>({step,key,ids})
  if(r.ending)return null
  if(game.caseId==='silver'){
    if(seen('nest'))return {step:6,key:'report',report:true}
    if(has('seam')){
      if(!has('poster'))return spot(5,'poster','poster')
      return ask(5,'mud','seam','poster')
    }
    if(canTrace(r))return {...spot(4,'floor','case'),trace:true}
    if(!has('ticket'))return spot(1,'ticket','ticket')
    if(!has('clock'))return spot(1,'clock','clock')
    if(!seen('tare')&&!seen('loading'))return ask(2,'weigh','ticket','clock')
    if(!has('letter'))return spot(3,'sketch','letter')
    if(!seen('loading'))return ask(3,'load',...(prior('tare')?[prior('tare')]:['ticket','clock']),'letter')
    if(!has('case'))return spot(4,'valise','case')
    return ask(4,'hole',prior('loading')||'letter','case')
  }
  const tasks=game.caseId==='job'?[['roster','case','clock','poster']]:[
    ['delay','ticket','clock'],['reader','letter','log'],['device','gear','coat'],['danger','wire','window'],
  ]
  const stage=tasks.findIndex(([key])=>!seen(key))
  if(stage<0)return {step:tasks.length+1,key:'report',report:true}
  const [key,...ids]=tasks[stage]
  const missing=ids.find(id=>!has(id))
  if(!missing)return ask(stage+1,key,...ids)
  return spot(stage+1,key,missing,['log','window','gear','wire','coat'].includes(missing)?'tower':'hall')
}

export function exampleFor(game,selection) {
  const r=current(game), ids=sourceIds(r,selection)
  const has=(...keys)=>keys.every(k=>ids.includes(k))
  if(game.caseId==='silver'){
    if(has('seam','poster'))return 'mud'
    if(has('case','letter'))return 'hole'
    if(has('ticket','letter'))return 'load'
    if(has('ticket','clock'))return 'weigh'
    if(has('case','poster'))return 'hollow'
    if(has('ticket','case'))return 'seal'
    if(has('clock'))return 'night'
    if(has('ticket'))return 'receipt'
    if(has('letter'))return 'paper'
    if(has('case'))return 'valise'
    if(has('poster'))return 'wood'
  }
  if(game.caseId==='letter'){
    if(has('ticket','clock'))return 'delay'
    if(has('log','letter'))return 'reader'
    if(has('gear','coat'))return 'device'
    if(has('wire','window'))return 'danger'
  }
  if(game.caseId==='job' && has('clock','case','poster'))return 'roster'
  return ids.length===1?'one':'compare'
}
export const sameCards=(first,second)=>first.length===second.length&&first.every(id=>second.includes(id))

export function usableSelection(record, selected, message) {
  const ids=sourceIds(record,selected)
  return selected.every(id=>onBoard(record).includes(id)) &&
    (ids.length>1 || (ids.length===1 && (!!message.trim() || selected.length>=2)))
}

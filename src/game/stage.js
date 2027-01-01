import {canTrace, current, localized} from './rules.js'
export const caseName=(game,t,lang,id=game.caseId)=>id==='job'&&game.cases.job.title?
  localized(game.cases.job.title,lang):t('case_'+id)
export const mainLinks=['delay','reader','device','danger']
export function guidance(game){
  const id=game.caseId,r=current(game)
  if(r.ending)return 'hint_closed'
  if(id==='letter'){
    const missing=mainLinks.find(l=>!r.links.includes(l))
    if(missing==='reader'&&!Object.values(r.found).some(c=>c.sceneId==='tower'))return 'hint_tower'
    return 'hint_'+(missing??'ready')
  }
  if(id==='job')return r.links.includes('roster')?'hint_jobDone':'hint_job'
  if(canTrace(r))return 'hint_trace'
  if(r.found.seam&&!r.links.includes('nest'))return 'hint_seam'
  if(!Object.keys(r.found).length)return 'hint_first'
  if(Object.keys(r.found).length===1)return 'hint_more'
  return !r.notes.length?'hint_discuss':r.links.includes('nest')?'hint_ready':'hint_report'
}
export const crewOf=game=>game.team.map(id=>game.agents.find(a=>a.id===id))
export function readyToFile(game){
  const r=current(game)
  if(r.ending||!r.notes.length)return false
  if(game.caseId==='job')return r.links.includes('roster')
  if(game.caseId==='letter')return mainLinks.every(id=>r.links.includes(id))
  return [['case','letter'],['ticket','clock'],['ticket','case'],['seam','poster']].some(ids=>ids.every(id=>r.found[id]))
}

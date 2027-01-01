import {useState} from 'react'
import {Check,Eye,FileSearch,MessageCircleQuestion,ScanSearch,Search,SquareStack} from 'lucide-react'
import {canTrace,localized} from '../game/rules.js'
import {Avatar,Dialog,Feedback,Primary} from './common.jsx'
import {fieldRemark} from '../game/guide.js'
import {Skill} from './Profile.jsx'
import {useDesk} from './desk.jsx'

// The illustrated texture is decorative. Mask the hands in chapter two
// with the time established by the scene and ticket record.
export function StationDial() {
  return <svg viewBox="0 0 100 100" className="station-dial" aria-label="22:17" role="img">
    <circle cx="50" cy="50" r="48" fill="#f4ebcf" stroke="#927148" strokeWidth="3"/>
    <circle cx="50" cy="50" r="44" fill="none" stroke="#614730" strokeWidth=".7"/>
    {Array.from({length:60},(_,i)=><path key={i} d={'M50 6v'+(i%5?2:5)} transform={'rotate('+i*6+' 50 50)'} stroke="#4a3824" strokeWidth={i%5?.6:1.4}/>)}
    {['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'].map((n,i)=>
      <text x="50" y="20.8" textAnchor="middle" fill="#4b3924" fontSize="10" fontWeight="600" fontFamily="Georgia,serif" key={i} transform={'rotate('+i*30+' 50 50)'}>{n}</text>)}
    <g fill="#242b30"><path d="M50 19l2.4 22-1.1 18h-2.6l-1.1-18z" transform="rotate(102 50 50)"/>
      <path d="M50 25l3.4 14-2 18h-2.8l-2-18z" transform="rotate(308.5 50 50)"/></g>
    <circle cx="50" cy="50" r="3" fill="#ab732e" stroke="#261906" strokeWidth="1"/>
  </svg>
}
export function ClueArt({id,className=''}) {
  const {game}=useDesk()
  return <div className={'clue-art '+className}>
    <img src={'/art/'+id+'.webp'} alt="" draggable="false"/>
    {id==='clock'&&game.caseId==='letter'&&<StationDial/>}
  </div>
}
export function filedBy(game,by,t) {
  return by==='player'?t('you'):game.agents.find(a=>a.id===by)?.name??t('assistant')
}

export function Evidence({id,spot=null,focused=false,onClose,observe=null,ask}) {
  const {record,t,lang,game,busy,act,go,selected,setSelected,setOpenNote}=useDesk()
  const [error,fail]=useState('')
  const [traced,showTrace]=useState(false)
  const [collected,collectedNow]=useState(false)
  const key=traced?'seam':id
  const clue=record.found[key]
  const remark=collected&&spot&&fieldRemark(game,clue)
  const canDig=spot && game.caseId==='silver'&&key==='case'&&canTrace(record)
  const selectedHere=selected.includes(key)
  if(!clue&&!spot)return null
  const take=async()=>{
    fail('')
    const next=await act({type:'inspect',id},{onError:fail})
    if(next)collectedNow(true)
  }
  const trace=async()=>{
    const next=await act({type:'trace',focused},{onError:fail})
    if(next){showTrace(true);collectedNow(true)}
  }
  const sendToBoard=()=>{
    if(!selectedHere)setSelected(s=>[...s,key])
    setOpenNote(false)
    onClose()
    go('board')
  }
  return <Dialog className="evidence-dialog" title={clue?localized(clue.title,lang):spot.title}
    onClose={onClose} subtitle={t(clue?(collected?'taken':'clueFile'):(focused?'inspectMode':'inspect'))} icon={clue?FileSearch:Search}>
    <div className="exhibit"><ClueArt id={key}/>
      <div>
        <div className="eyebrow"><Skill name={clue?.skill||spot.skill}/>{t(clue?.skill||spot.skill)}
          {clue&&<span> · {t('acquiredBy')} {filedBy(game,clue.by,t)}</span>}</div>
        <p>{clue?localized(clue.text,lang):spot.hint}</p>
        {!clue&&<p className="muted">{t('collectRule',{skill:t(spot.skill),n:spot.difficulty})}</p>}
      </div>
    </div>
    {remark&&<aside className="field-remark" data-testid="field-remark">
      <Avatar person={remark.person} size={34}/>
      <div><strong dir="auto">{remark.person.name}</strong> <span>{t(remark.skill)} · {remark.points}</span>
        <p>{localized(remark.line,lang)}</p></div>
    </aside>}
    {canDig&&<div className="trace-box">
      <p>{t(focused?'traceLit':'traceHelp')}</p>
      <button className="text-link" data-testid={focused?'trace':'focus-from-dialog'} disabled={busy}
        onClick={focused?trace:observe}>{focused?<ScanSearch size={18}/>:<Eye size={18}/>}{t(focused?'traceGap':'inspectMode')}</button>
    </div>}
    <Feedback text={error}/>
    <div className="button-row">
      {clue&&ask&&!record.ending&&<button type="button" data-testid="question-witness" className="text-link"
        onClick={()=>ask(key)}><MessageCircleQuestion size={17}/>{t('openNearWitness')}</button>}
      {spot?
        !clue?<><button className="outline" onClick={onClose}>{t('cancel')}</button>
          <Primary icon={Search} disabled={busy} onClick={take} data-testid="collect">{t('takeClue')}</Primary></>:
          <><button className="outline" onClick={sendToBoard}><SquareStack size={17}/>{t('pinThis')}</button>
            <Primary onClick={onClose} data-testid="back-field" icon={Check}>{t('backField')}</Primary></>
        :<><button className="outline" onClick={onClose}>{t('close')}</button>
          <Primary onClick={()=>{setSelected(s=>s.includes(key)?s.filter(v=>v!==key):[...s,key]);setOpenNote(false);onClose()}}>{t(selectedHere?'unselectClue':'selectClue')}</Primary></>}
    </div>
  </Dialog>
}

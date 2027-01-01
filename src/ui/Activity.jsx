import {ArrowRight,ChevronsRight,Footprints,GitBranch,LoaderCircle,Pause,Play,RotateCcw,StepForward,Zap} from 'lucide-react'
import {useDesk} from './desk.jsx'
import {Avatar,Dialog,IconButton,Primary} from './common.jsx'
import {nodeName,sourceTitle,typeTitle} from './agentLabels.js'
import {RULES} from '../game/rules.js'

export const statusKey=(a,auto)=>a.status==='done'?'finished':a.status==='running'&&!auto?'paused':a.status
export const eventsOf=(game,record)=>game.log.filter(e=>e.caseId===game.caseId&&(game.caseId!=='job'||e.jobNo===game.jobNo)&&e.sceneId===game.live.sceneId&&e.visit===record.visits)
export function Charge({stamina}){
  const {t}=useDesk()
  return <span className={'charge '+(stamina===0?'empty':'')} aria-label={t('stamina')+' '+stamina+' / '+RULES.stamina}>
    {Array.from({length:RULES.stamina},(_,i)=><i key={i} className={i<stamina?'on':''}/>)}
  </span>
}
export function TeamHud({onOpen}){
  const {t,game,busy,act,thinking,record}=useDesk()
  const {actors,auto}=game.live
  const running=actors.some(a=>a.status==='running')
  const event=eventsOf(game,record)[0]
  return <div className="team-hud">
    <div className="hud-actors">{actors.map(a=><button key={a.id} onClick={onOpen} data-field-agent={a.id} data-stamina={a.stamina}
      aria-label={[a.name,t(statusKey(a,auto)),t('stamina'),a.stamina+' / '+RULES.stamina,t('assistLog')].join(' · ')}
      title={a.name+' · '+t(statusKey(a,auto))+' · '+a.stamina+'/'+RULES.stamina}>
      <Avatar person={a} size={38}/><span><b>{a.name}</b><Charge stamina={a.stamina}/></span>
      <span className="actor-state">{a.status==='running'?a.stamina:t(statusKey(a,auto))}</span>
    </button>)}</div>
    <div className="team-actions"><button onClick={onOpen} data-testid="log">
      {thinking?<LoaderCircle className="spin" size={16}/>:<GitBranch size={16}/>}<span>{t(thinking?'inProgress':'logShort')}</span>
    </button>
      {running&&<>
        <IconButton icon={auto?Pause:Play} label={t(auto?'stopLoop':'resumeLoop')} data-testid="auto" disabled={busy}
          onClick={()=>act({type:'auto',value:!auto})}/>
        {!auto&&<IconButton label={t('nextStep')} icon={StepForward} data-testid="step" disabled={busy||thinking}
          onClick={()=>act({type:'tick',manual:true})}/>}
      </>}
    </div>
    {event&&<button className="field-last" onClick={onOpen} title={event.text}><ChevronsRight size={15}/><span>{event.text}</span></button>}
  </div>
}
export function Activity({onClose}){
  const {t,act,game,record,busy,thinking}=useDesk()
  const {actors,auto}=game.live
  const events=eventsOf(game,record)
  return <Dialog title={t('assistLog')} icon={Footprints} className="activity-dialog" onClose={onClose}>
    <p className="muted">{t('logInstructions')}</p>
    <section className="activity-agents">{actors.map(a=>{
      const run=a.status==='running'
      return <div key={a.id}>
        <Avatar person={a} size={46}/>
        <div><strong>{a.name}</strong><span><Charge stamina={a.stamina}/>{a.stamina} / {RULES.stamina}</span></div>
        <p>{run?t('nextNode')+' · '+nodeName(a.workflow,a.cursor,t):t(a.status==='exhausted'?'noStamina':statusKey(a,auto))}</p>
        {a.stamina>0&&a.status!=='done'&&<button className="outline" disabled={busy||thinking} data-testid={'step-'+a.id} onClick={()=>
          act(run?{type:'tick',manual:true,id:a.id}:{type:'restartAgent',id:a.id})}>
          {run?<StepForward size={15}/>:<RotateCcw size={15}/>}{t(run?'nextStep':'restartAgent')}</button>}
      </div>
    })}</section>
    <div className="event-bar">
      <div className="eyebrow">{thinking?<><LoaderCircle size={16} className="spin"/>{t('inProgress')}</>:t('lastStep')}</div>
      {actors.some(a=>a.status==='running')&&<button className="text-link" onClick={()=>act({type:'auto',value:!auto})} disabled={busy}>
        {auto?<Pause size={15}/>:<Play size={15}/>}{t(auto?'stopLoop':'resumeLoop')}</button>}
    </div>
    {!events.length&&<p className="muted">{t('noSteps')}</p>}
    <ol className="activity-history">{events.map((e,i)=>{
      const a=actors.find(a=>a.id===e.by)
      return <li key={events.length-i}><div><b>{a?.name}</b><span>{e.nodeId&&a?nodeName(a.workflow,e.nodeId,t):t(typeTitle[e.action])}</span>
        {e.nextNodeId&&a&&<><ArrowRight size={13}/><span>{nodeName(a.workflow,e.nextNodeId,t)}</span></>}
        <span className="event-cost"><Zap size={13}/>{e.staminaBefore} <ArrowRight size={13}/>{e.staminaAfter}</span>
      </div>
        {e.question&&<p className="muted">{e.question}</p>}<p>{e.text}</p><small>{t(sourceTitle[e.source])}</small>
      </li>
    })}</ol>
    <div className="button-row"><Primary onClick={onClose}>{t('backField')}</Primary></div>
  </Dialog>
}

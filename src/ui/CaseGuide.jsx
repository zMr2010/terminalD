import {ArrowRight,CirclePlay,ChevronRight,Compass,Eye,X} from 'lucide-react'
import {useDesk} from './desk.jsx'
import {nextLead,sameCards} from '../game/guide.js'
import {RULES} from '../game/rules.js'
import {sceneSpots} from '../game/spots.js'
import {IconButton} from './common.jsx'

// A hint is a shortcut to an ordinary player action. Selecting an example
// never sends it, awards evidence, closes a scene or files a report.
export function CaseGuide({visit,report,mode='board',onPick}) {
  const {game,t,lang,go,settings,preference,act,busy,selected,setSelected,setOpenNote,
    setOverlay,pointField}=useDesk()
  const cue=nextLead(game)
  if(!cue)return null
  const {step,key,scene,spot,trace,ids}=cue
  const office=mode==='office'
  const field=mode==='field'
  const live=game.live?.sceneId
  const hasPair=ids&&sameCards(ids,selected)
  const disabled=settings.guide===false&&mode!=='reply'
  const title=spot&&sceneSpots(game.caseId,scene,lang).find(s=>s.id===spot)?.title
  const action=cue.report?(field?'board':'fileReport'):ids?(field||office?'openBoard':hasPair?'tryQuestion':'useSelection'):
    live&&scene!==live?'returnFirst':!live&&game.energy<RULES.entry?'restNow':
    !live?'nextSpot':trace?'enableObserve':'guideSpot'
  async function follow(){
    if(disabled){preference('guide',true);return}
    if(cue.report){
      if(field)go('board')
      else if(office)go('report')
      else report()
    }else if(ids){
      setSelected(ids)
      setOpenNote(false)
      if(!field&&!office)onPick(ids,hasPair?t('ask_'+key):'')
      else go('board')
    }else if(live&&scene!==live)setOverlay('leave')
    else if(!live&&game.energy<RULES.entry)await act({type:'rest'})
    else if(field)visit(spot,trace)
    else {
      if(!live&&!await act({type:'enter',sceneId:scene}))return
      pointField({id:spot,trace})
      go('field')
    }
  }
  if(disabled&&!office)return <button className={'reopen-hint hint-'+mode} data-testid="resume-guide"
    title={t('resumeGuide')} aria-label={t('resumeGuide')} onClick={()=>preference('guide',true)}>
    <Compass size={16}/><span>{t('resumeGuide')}</span>
  </button>
  const first=office&&game.caseId==='silver'&&!game.cases.silver.visits
  return <section className={'case-hint hint-'+mode+(disabled?' hints-off':'')} data-step={key}>
    <div className="cue-title"><Compass size={17}/><span>{t('guideStep',{n:step})}</span></div>
    <p>{t('cue_'+key)}</p>
    <div className="cue-buttons">
      <button data-testid={mode==='reply'?'follow-reply':'follow-guide'} disabled={busy} onClick={follow}>
        {trace?<Eye size={15}/>:null}{t(disabled?'resumeGuide':first?'startGuide':action,{scene:scene?t(scene):'',spot:title})}<ChevronRight size={14}/>
      </button>
      {mode!=='reply'&&!disabled&&(first?<button className="no-guide" data-testid="hide-guide" onClick={()=>preference('guide',false)}>{t('skipGuide')}</button>:
        <IconButton icon={X} data-testid="hide-guide" label={t('guideExit')} onClick={()=>preference('guide',false)}/>)}
      {office&&<button className="cue-guide" data-testid="watch-demo" onClick={()=>setOverlay('demo')}><CirclePlay size={15}/>{t('demoLabel')}</button>}
    </div>
  </section>
}

export function GuideSwitch(){
  const {settings,preference,t,setOverlay}=useDesk()
  const disabled=settings.guide===false
  return <button className="outline guide-switch" onClick={()=>{
    preference('guide',disabled);setOverlay(null)
  }}><Compass size={18}/>{t(disabled?'resumeGuide':'guideExit')}<ArrowRight size={15}/></button>
}

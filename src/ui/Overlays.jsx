import {useRef,useState} from 'react'
import {BookOpen, CirclePlay, Coins, LogOut, Settings2} from 'lucide-react'
import {useDesk} from './desk.jsx'
import {Dialog,Feedback,Language,Primary,Segments,Toggle} from './common.jsx'
import {AuthDialog} from './Title.jsx'
import {GuideSwitch} from './CaseGuide.jsx'
import chapters from '../game/chapters.json'

function Settings() {
  const {t,user,data,page,go,settings:s,preference:change,setOverlay}=useDesk()
  return <Dialog title={t('preferences')} icon={Settings2} className="settings-dialog">
    <div className="setting"><span>{t('language')}</span><Language/></div>
    <div className="setting"><span>{t('music')}</span><Toggle value={s.sound} onChange={v=>change('sound',v)} label={t('music')}/></div>
    {s.sound&&<label className="setting"><span>{t('volume')}</span>
      <input type="range" min={0} max={100} value={s.volume} onChange={e=>change('volume',+e.target.value)}/></label>}
    <div className="setting"><span>{t('motion')}</span><Toggle value={s.reduced} onChange={v=>change('reduced',v)} label={t('motion')}/></div>
    <div className="setting"><span>{t('graphics')}</span><Segments label={t('graphics')} options={[['webgl',t('webgl')],['painting',t('painting')]]}
      value={s.graphics} onChange={v=>change('graphics',v)}/></div>
    {s.graphics==='webgl'&&<div className="setting"><span>{t('camera')}</span><Segments label={t('camera')}
      options={[[true,t('firstPerson')],[false,t('thirdPerson')]]} value={s.firstPerson} onChange={v=>change('firstPerson',v)}/></div>}
    <div className="setting"><span>{t('model')}</span>
      {data?.model?<Segments options={[['model',t('modelName')],['rules',t('rules')]]} value={s.ai} label={t('model')} onChange={v=>change('ai',v)}/>:<b>{t('rules')}</b>}
    </div>
    <p className="muted">{t(data?.model?(s.ai==='model'?'modelHelp':'rulesHelp'):'missingModel')}</p>
    {user&&<div className="settings-user"><b>{user.guest?t('guestAccount'):user.name}</b>
      {user.guest&&<button className="text-link" onClick={()=>setOverlay('claim')}>{t('claim')}</button>}
      <button className="text-link" onClick={()=>setOverlay('logout')}>{t('logout')}</button></div>}
    <div className="button-row">
      {page!=='title'&&<button className="outline" onClick={()=>go('title')}>{t('returnTitle')}</button>}
      <button className="outline" onClick={()=>setOverlay('guide')}>{t('help')}</button>
    </div>
  </Dialog>
}
function Guide(){
  const {t,setOverlay}=useDesk()
  return <Dialog title={t('help')} icon={BookOpen} className="guide-dialog" extra={<Language/>}>
    {['Basics','Controls','Team','Board'].map((k,i)=><section key={k}>
      <h3><span>0{i+1}</span>{t('help'+k)}</h3>
      <p>{t(['guideStart','guideField','guideAgents','guideBoard'][i])}</p>
    </section>)}<p className="guide-cost">{t('guideCost')}</p>
    <div className="guide-controls"><GuideSwitch/>
      <button className="outline" data-testid="guide-demo" onClick={()=>setOverlay('guide-demo')}><CirclePlay size={18}/>{t('demoLabel')}</button>
    </div>
  </Dialog>
}
function Playthrough(){
  const {t,lang,overlay,setOverlay}=useDesk()
  const film=useRef(null)
  const jump=at=>{
    film.current.currentTime=at
    void film.current.play().catch(()=>{})
  }
  return <Dialog title={t('demoLabel')} icon={CirclePlay} className="playthrough-dialog" onClose={()=>setOverlay(overlay==='guide-demo'?'guide':null)}>
    <p>{t('demoWarning')}</p>
    <video ref={film} data-testid="case-demo" controls autoPlay playsInline preload="metadata" poster="/demo/silver-case.jpg" aria-label={t('demoLabel')} src="/demo/silver-case.mp4">
      <track default={lang==='en'} kind="subtitles" label="English" srcLang="en" src="/demo/silver-case.en.vtt"/>
    </video>
    <div className="demo-chapters">
      {chapters.map(([at,key])=><button key={key} type="button" data-testid={'chapter-'+key} onClick={()=>jump(at)}>
        <span>{Math.floor(at/60)}:{String(at%60).padStart(2,'0')}</span>{t(key)}
      </button>)}
    </div>
  </Dialog>
}
function Ledger(){
  const {game,t}=useDesk()
  return <Dialog title={t('wallet')+' · '+game.wallet} icon={Coins}>
    <ol className="ledger-list">{game.ledger.map(({amount,kind,id},i)=>
      <li key={i}><span>{t('ledger_'+kind)}{kind==='recruit'?' · '+game.agents.find(a=>a.id===id)?.name:['job','recital','pin'].includes(kind)?' #'+id:''}</span>
        <strong className={amount>0?'gain':''}>{amount>0?'+':''}{amount}</strong></li>)}</ol>
  </Dialog>
}
function Exit() {
  const {t,overlay,busy,user,auth,act,errorText,go,setOverlay}=useDesk()
  const [error,setError]=useState('')
  const logout=overlay==='logout'
  async function accept(){
    if(!logout) {
      if(await act({type:'leave'},{onError:setError}))go('hub')
      return
    }
    try{await auth('logout')}catch(err){setError(errorText(err))}
  }
  return <Dialog title={t(logout?'logout':'leave')} icon={LogOut}>
    <p>{t(logout?(user.guest?'guestExit':'signOutAsk'):'leaveAsk')}</p>
    <Feedback text={error}/>
    <div className="button-row">
      {logout&&user.guest?<button className="outline" onClick={()=>setOverlay('claim')}>{t('claim')}</button>:
        <button className="outline" onClick={()=>setOverlay(null)}>{t('cancel')}</button>}
      <Primary onClick={accept} disabled={busy}>{t(logout?'logout':'leave')}</Primary>
    </div>
  </Dialog>
}

export function Overlays() {
  const {overlay}=useDesk()
  if(['register','login','claim'].includes(overlay))return <AuthDialog mode={overlay} key={overlay}/>
  if(overlay==='settings')return <Settings/>
  if(overlay==='guide')return <Guide/>
  if(overlay==='demo'||overlay==='guide-demo')return <Playthrough/>
  if(overlay==='ledger')return <Ledger/>
  if(overlay==='logout'||overlay==='leave')return <Exit/>
  return null
}

import {lazy,Suspense,useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {BookOpen,Check,ChevronRight,Compass,DoorOpen,Eye,Focus,Keyboard,ListFilter,LoaderCircle,MapPin,MessageCircleQuestion,Search,Send,SquareStack,X} from 'lucide-react'
import {sceneSpots} from '../game/spots.js'
import {commandFor} from '../game/commands.js'
import {caseName} from '../game/stage.js'
import {canTrace} from '../game/rules.js'
import {CaseGuide} from './CaseGuide.jsx'
import {Witness} from './Witness.jsx'
import {hasGraphics} from '../lib/graphics.js'
import {stepSound} from '../lib/audio.js'
import {useDesk} from './desk.jsx'
import {Dialog,Feedback,IconButton,Tools} from './common.jsx'
import {Evidence,StationDial} from './Evidence.jsx'
import {Activity,TeamHud} from './Activity.jsx'
import {Dictate} from './Dictate.jsx'
const World=lazy(()=>import('../world/World.jsx'))

const markerPoints={
  ticket:[17,51],clock:[50,41],case:[79,83],letter:[20,75],poster:[83,49],
  gear:[46,44],log:[72,83],window:[14,38],wire:[22,70],coat:[81,48],
}
// The phone plates are composed separately. Place markers by the visible
// object in each plate. Leave the clock face uncovered for timing evidence.
const portraitPoints={
  ticket:[22,46],clock:[50,36.3],case:[74,67],letter:[27,64],poster:[80,46],
  gear:[43,36],log:[74,68],window:[16,40],wire:[21,61],coat:[83,45],
}
function Painting({scene,spots,found,observe,onInspect,paused}) {
  const {game,t}=useDesk()
  return <section style={{'--painting':'url(/art/'+scene+'.webp)','--upright':'url(/art/'+scene+'-portrait.webp)'}} className={'illustration '+(observe?'observing':'')}>
    <div className="picture-room">
      <picture>
        <source media="(max-aspect-ratio: 5/6)" srcSet={'/art/'+scene+'-portrait.webp'}/>
        <img className="scene-plate" src={'/art/'+scene+'.webp'} alt={t(scene)} draggable="false"/>
      </picture>
      {scene==='hall'&&game.caseId==='letter'&&<StationDial/>}
      {spots.map(s=>{
        const [x,y]=markerPoints[s.id], [px,py]=portraitPoints[s.id]
        return <button key={s.id} className="picture-spot" data-id={s.id} aria-label={s.title} disabled={paused}
          data-filed={found.includes(s.id)} style={{'--x':x+'%','--y':y+'%','--px':px+'%','--py':py+'%'}} onClick={()=>onInspect(s.id)}>
          <i>{found.includes(s.id)?<Check size={16}/>:<span/>}</i><b>{s.title}</b>
        </button>
      })}
    </div>
  </section>
}
function Locations({spots,goTo,painting,onClose,command,run}){
  const {game,record,t}=useDesk()
  const [text,edit]=useState('')
  const [error,fail]=useState('')
  async function submit(e) {
    e.preventDefault()
    const action=commandFor(text,spots)
    if(!action)return fail(t('unknownCommand'))
    await run(action)
  }
  return <Dialog title={t(command?'commandTitle':'checkSpots')} icon={command?Keyboard:MapPin} onClose={onClose} className="target-dialog">
    <p className="muted">{t(painting?'paintingHint':'spotHint')}</p>
    <div className="spot-list">{spots.map(s=>{
      const filed=record.found[s.id]
      const revisit=game.caseId==='silver'&&s.id==='case'&&canTrace(record)
      return <button data-testid={'spot-'+s.id} key={s.id} onClick={()=>goTo(s.id)} className={revisit?'ready-again':''}>
        {revisit?<Eye size={18}/>:filed?<Check size={18}/>:<MapPin size={18}/>}<strong>{s.title}</strong><span>{t(revisit?'passiveAgain':filed?'aboard':painting?'inspect':'walkTo')}</span><ChevronRight size={16}/>
      </button>
    })}</div>
    <form onSubmit={submit} className="command-form">
      <p className="muted">{t('commandHint')}</p>
      <div><input aria-label={t('enterCommand')} data-focus={command?'true':undefined} autoComplete="off" maxLength={120} name="command"
        placeholder={t('commandBox')} value={text} onChange={e=>{edit(e.target.value);fail('')}}/>
        <Dictate max={120} onUse={msg=>{edit(msg);fail('')}}/>
        <IconButton icon={Send} type="submit" label={t('sendCommand')} data-testid="send-command" disabled={!text.trim()}/></div>
      <Feedback text={error}/>
    </form>
  </Dialog>
}

export function Field({hidden}){
  const {t,lang,game,record,settings,preference,act,go,overlay,setOverlay,alert,busy,thinking,pauseAgent,
    fieldFocus,pointField,setOpenNote,setSelected,setBoardView}=useDesk()
  const {actors,sceneId,auto}=game.live
  const [failure,failed]=useState(false)
  const [loaded,loaded3d]=useState(false)
  const [slow,loadingSlowly]=useState(false)
  const [near,touch]=useState(null)
  const [focus,setFocus]=useState(false)
  const [hold,setHold]=useState(false)
  const [exam,setExam]=useState(null)
  const [walk,target]=useState(null)
  const [panel,open]=useState(null)
  const [asking,startInterview]=useState(null)
  const [invisible,setInvisible]=useState(document.hidden)
  const [guided,guide]=useState(()=>record.visits===1)
  const seq=useRef(0)
  const spots=useMemo(()=>sceneSpots(game.caseId,sceneId,lang),[game.caseId,sceneId,lang])
  const found=Object.keys(record.found)
  const unavailable=settings.graphics==='webgl'&&!hasGraphics()
  const painting=failure||unavailable||settings.graphics==='painting'
  const ready=loaded||painting
  const paused=Boolean(hidden||overlay||exam||panel||invisible||asking)
  const observe=focus||hold
  const running=actors.some(a=>a.status==='running')
  const name=id=>spots.find(s=>s.id===id)?.title
  const toggle=()=>{setFocus(!observe);setHold(false)}
  const failed3d=useCallback(()=>{
    failed(true)
    alert(t('fieldFallback'),'error')
  },[alert,t])
  useEffect(()=>{
    if(unavailable){
      preference('graphics','painting')
      alert(t('fieldFallback'),'error')
    }
  },[unavailable,preference,alert,t])
  const ready3d=useCallback(()=>loaded3d(true),[])
  useEffect(()=>{
    if(settings.graphics==='painting'){failed(false);loaded3d(false);touch(null);target(null)}
  },[settings.graphics])
  useEffect(()=>{
    if(ready)return
    const timer=setTimeout(()=>loadingSlowly(true),6500)
    return ()=>clearTimeout(timer)
  },[ready])
  useEffect(()=>{
    const clear=()=>setHold(false)
    const release=e=>{if(e.button===2)clear()}
    const visibility=()=>{setInvisible(document.hidden);clear()}
    const down=e=>{
      if(paused||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return
      if(e.code==='Space'&&!e.target.closest?.('button')){e.preventDefault();setHold(true)}
      else if(e.code==='KeyB')go('board')
      else if(e.code==='KeyF')toggle()
      else if(e.code==='KeyQ')open('log')
      else if(e.code==='Enter'&&!e.target.closest?.('button'))open('command')
    }
    const up=e=>{if(e.code==='Space')clear()}
    window.addEventListener('keydown',down)
    window.addEventListener('keyup',up)
    window.addEventListener('pointerup',release)
    window.addEventListener('pointercancel',clear)
    window.addEventListener('blur',clear)
    document.addEventListener('visibilitychange',visibility)
    return ()=>{
      window.removeEventListener('keydown',down)
      window.removeEventListener('keyup',up)
      window.removeEventListener('pointerup',release)
      window.removeEventListener('pointercancel',clear)
      window.removeEventListener('blur',clear)
      document.removeEventListener('visibilitychange',visibility)
    }
  })
  useEffect(()=>{
    if(paused){pauseAgent();setHold(false)}
  },[paused,pauseAgent])
  useEffect(()=>{
    if(paused||!auto||!running||!ready||busy||thinking)return
    const timer=setTimeout(()=>{if(!document.hidden)void act({type:'tick'})},actors.length>=3?1950:2700)
    return ()=>clearTimeout(timer)
  },[paused,auto,running,ready,busy,thinking,game,settings.ai,lang])
  useEffect(()=>{
    if(!guided || !ready || paused)return
    const timer=setTimeout(()=>guide(false),11100)
    return ()=>clearTimeout(timer)
  },[guided,ready,paused])

  const inspect=(id,focused=observe)=>{guide(false);setExam({id,focused});open(null)}
  const goTo=(id,enhance=false)=>{
    open(null);guide(false)
    if(enhance)setFocus(true)
    if(painting)inspect(id,enhance||observe)
    else target({id,seq:++seq.current})
  }
  useEffect(()=>{
    if(!fieldFocus||!ready||paused)return
    pointField(null)
    if(spots.some(s=>s.id===fieldFocus.id))goTo(fieldFocus.id,fieldFocus.trace)
  },[fieldFocus,ready,paused])
  const pinned=id=>{
    startInterview(null)
    setSelected([id]);setOpenNote(false);setBoardView(null)
    go('board');alert(t('witnessFiled'))
  }
  async function command(action){
    open(null)
    switch(action.action){
      case 'board':go('board');break
      case 'leave':setOverlay('leave');break
      case 'log':case 'spots':open(action.action);break
      case 'pause':case 'resume':if(running)await act({type:'auto',value:action.action==='resume'});else alert(t('error_finished'));break
      case 'step':if(running)await act({type:'tick',manual:true});else alert(t('error_finished'));break
      case 'observe':case 'normal':setFocus(action.action==='observe');setHold(false);break
      case 'inspect':goTo(action.id,action.focus);break
    }
  }
  return <main data-screen="field" data-ready={ready} data-observing={observe} data-view={painting?'painting':'webgl'} hidden={hidden}
    className={'field '+(painting?'art-mode':'real-mode')} onContextMenu={e=>e.preventDefault()}
    onPointerDownCapture={e=>{if(!paused&&e.button===2){setHold(true);e.preventDefault()}}}>
    {painting?<Painting spots={spots} scene={sceneId} found={found} observe={observe} onInspect={inspect} paused={paused}/>:
      <Suspense fallback={null}><World sceneId={sceneId} caseId={game.caseId} lang={lang} appearance={actors[0].appearance}
        spots={spots} found={found} companions={settings.firstPerson?actors:actors.slice(1)} firstPerson={settings.firstPerson}
        observing={observe||!!exam?.focused} reduced={settings.reduced} paused={paused} examining={!!exam} onNear={touch}
        onInspect={id=>inspect(id)} onReady={ready3d} onError={failed3d} goTo={walk} onStep={stepSound}/></Suspense>}
    {!ready&&<div className="loading-room">
      <div className="loading-content"><LoaderCircle className="spin" size={27}/><h2>{t('sceneLoading',{scene:t(sceneId)})}</h2>
        {slow&&<><p>{t('fieldSlow')}</p><button className="outline" onClick={()=>preference('graphics','painting')}>{t('painting')}</button></>}
      </div></div>}
    <section className="field-hud">
      <div className="location-group">
        <button data-testid="leave" className="leave-scene" onClick={()=>setOverlay('leave')} aria-label={t('leave')} title={t('leave')}>
          <DoorOpen size={22}/><span>{t('leave')}</span></button>
        <div className="field-name"><h1 tabIndex={-1}>{t(sceneId)}</h1><span>{caseName(game,t,lang)} · {t('clueCount',{n:found.length})}</span></div>
      </div>
      <div className="field-top-tools">
        <IconButton label={t('openGuide')} icon={BookOpen} className="hud-help" onClick={()=>setOverlay('guide')}/>
        <Tools/>
      </div>
      {ready&&<>
        <TeamHud onOpen={()=>open('log')}/>
        {!hidden&&<CaseGuide mode="field" visit={goTo}/>}
        {guided&&<button className="play-hint" onClick={()=>guide(false)}>
          <Compass size={19}/><span className="pointer-help">{t(painting?'imageHint':'controlHint')}</span>
          <span className="touch-help">{t(painting?'imageHint':'touchHint')}</span><X size={16}/>
        </button>}
        <div className="field-tasks">
          <button className="field-pill" data-testid="spots" onClick={()=>open('spots')} title={t('checkSpots')}>
            <ListFilter size={19}/><span>{t('checkSpots')}</span><b>{spots.filter(s=>found.includes(s.id)).length} / {spots.length}</b>
          </button>
          <button className="field-pill" data-testid="command" onClick={()=>open('command')} aria-label={t('enterCommand')} title={t('enterCommand')}>
            <Keyboard size={18}/><span>{t('enterCommand')}</span><kbd>↵</kbd>
          </button>
          <button className="field-pill field-interview" data-testid="field-witness" onClick={()=>startInterview({})} aria-label={t('openWitness')} title={t('openWitness')}>
            <MessageCircleQuestion size={19}/><span>{t('openWitness')}</span>
          </button>
        </div>
        <div className="field-aim">
          {near&&!painting?<button className="inspect-near" onClick={()=>inspect(near)}><Search size={17}/><span>{name(near)}</span><kbd>E</kbd></button>:
            observe?<span className="focus-caption"><Focus size={19}/>{t('observeOn')}</span>:null}
        </div>
        <div className="field-actions">
          <button data-testid="observe" aria-label={t(observe?'leaveFocus':'observe')} className="observation" aria-pressed={observe} onClick={toggle} title={t('hold')+' · '+t('mouseRight')+' / '+t('keyboardSpace')}>
            <Eye size={22}/><span>{t(observe?'observeOn':'observe')}</span><kbd>F</kbd>
          </button>
          <button className="field-board" data-testid="field-board" onClick={()=>go('board')} aria-label={t('openBoard')} title={t('openBoard')}>
            <SquareStack size={21}/><span>{t('board')}</span><b>{found.length}</b><kbd>B</kbd></button>
        </div>
      </>}
    </section>
    {exam&&<Evidence id={exam.id} spot={spots.find(s=>s.id===exam.id)} focused={exam.focused} onClose={()=>setExam(null)}
      ask={id=>{setExam(null);startInterview({id})}}
      observe={()=>{setFocus(true);setExam({...exam,focused:true})}}/>}
    {asking&&<Witness initialId={asking.id} onClose={()=>startInterview(null)} onPinned={pinned}/>}
    {panel==='log'&&<Activity onClose={()=>open(null)}/>}
    {(panel==='spots'||panel==='command')&&<Locations spots={spots} goTo={goTo} painting={painting} command={panel==='command'} run={command} onClose={()=>open(null)}/>}
  </main>
}

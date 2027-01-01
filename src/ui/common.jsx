import {useEffect,useId,useRef,useState} from 'react'
import {ArrowLeft,ChevronRight,CircleAlert,Coins,Focus,Maximize2,Minimize2,Settings2,Volume2,VolumeX,X,Zap} from 'lucide-react'
import {useDesk} from './desk.jsx'
import {RULES} from '../game/rules.js'

export function Insignia({className=''}) {
  return <svg className={'insignia '+className} viewBox="0 0 96 96" fill="none" aria-hidden="true" stroke="currentColor">
    <circle cx="48" cy="47" r="34" strokeWidth="1.2"/><circle cx="48" cy="47" r="30" strokeWidth=".7"/>
    <path d="M48 4l3 9-3 4-3-4zM48 80l3 4-3 7-3-7zM4 47l10-3 4 3-4 3zM92 47l-10 3-4 3 4 3z" fill="currentColor"/>
    <path d="M10 41Q15 13 42 9M54 9Q81 13 86 41M10 53Q14 77 40 85M86 53Q81 77 56 85"/>
    <g strokeWidth="1.5">{Array.from({length:24},(_,i)=><path key={i} d={'M48 17v'+(i%3?2:5)} transform={'rotate('+i*15+' 48 47)'}/>)}</g>
    <path d="M31 38h34v22H31zM31 38l17 13 17-13M31 60l12-12m22 12L53 48" strokeWidth="2"/>
    <path d="M48 27l2 5-2 3-2-3zM48 62l2 4-2 4-2-4z" fill="currentColor"/>
    <circle cx="48" cy="50" r="4" fill="currentColor"/>
  </svg>
}
export function Flourish({className=''}) {
  return <svg className={'flourish '+className} viewBox="0 0 246 18" fill="none" aria-hidden="true" stroke="currentColor">
    <path d="M0 9h107l6-4 5 4-5 4-6-4m139 0H139l-6-4-5 4 5 4 6-4M123 1l6 8-6 8-6-8z"/>
    <path d="M123 5l3 4-3 4-3-4zM103 9l-7-2v4zM143 9l7-2v4z" fill="currentColor"/>
  </svg>
}
export function Primary({children,icon:Icon,arrow=true,className='',...props}) {
  return <button className={'primary '+className} {...props}>
    {Icon?<Icon size={19} strokeWidth={1.6}/>:<span className="lozenge"/>}<span>{children}</span>
    {arrow && <ChevronRight size={18} strokeWidth={1.6}/>}
  </button>
}
export function IconButton({label,icon:Icon,children,className='',...props}) {
  return <button type="button" aria-label={label} title={label} className={'icon-btn '+className} {...props}>
    {Icon?<Icon size={20} strokeWidth={1.65}/>:children}</button>
}
export function Language({className=''}) {
  const {lang,i18n,t}=useDesk()
  return <button type="button" className={'lang '+className} title={t('languageButton')} aria-label={t('languageButton')}
    onClick={()=>i18n.changeLanguage(lang==='zh'?'en':'zh')}>
    <span className={lang==='zh'?'active':''}>中</span><i/><span className={lang==='en'?'active':''}>EN</span>
  </button>
}
export function Tools({title=false}) {
  const {t,preference,settings,setOverlay,alert}=useDesk()
  const [full,setFull]=useState(!!document.fullscreenElement)
  useEffect(()=>{
    const update=()=>setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange',update)
    return ()=>document.removeEventListener('fullscreenchange',update)
  },[])
  const fullscreen=async()=>{
    try{ if(full)await document.exitFullscreen();else await document.documentElement.requestFullscreen() }
    catch{alert(t('fullScreenFail'),'error')}
  }
  return <div className={'tools '+(title?'title-tools':'')}>
    <Language/>
    {title&&<IconButton label={t(settings.sound?'soundOff':'soundOn')} icon={settings.sound?Volume2:VolumeX} onClick={()=>preference('sound',!settings.sound)}/>}
    {title && document.fullscreenEnabled && <IconButton className="wide-only" label={t(full?'windowed':'fullscreen')} icon={full?Minimize2:Maximize2} onClick={fullscreen}/>}
    <IconButton label={t('settings')} icon={Settings2} onClick={()=>setOverlay('settings')}/>
  </div>
}
export function Avatar({person,size=42,className='',...props}) {
  return <img alt="" draggable="false" className={'avatar '+className} width={size} height={size} src={'/art/'+person.appearance+'.webp'} {...props}/>
}
export function Money({children}) {
  const {t}=useDesk()
  return <span className="money" title={t('wallet')}><Coins size={18} strokeWidth={1.6}/>{children}<span className="sr-only">{t('wallet')}</span></span>
}
export function Resources({fundsOnly=false}) {
  const {game,t,setOverlay}=useDesk()
  return <div className="resources">
    {!fundsOnly&&<span className="energy" title={t('energy')}><Zap size={17} fill="currentColor"/>{game.energy}<small>/{RULES.energy}</small><span className="sr-only">{t('energy')}</span></span>}
    <button className="balance" onClick={()=>setOverlay('ledger')} aria-label={t('balance')+' '+game.wallet}><Money>{game.wallet}</Money></button>
  </div>
}
export function Header({title,number,resource=true,onBack,actions,hideBack=false}) {
  const {t,back}=useDesk()
  return <header className="screen-header">
    {!hideBack && <IconButton className="back" icon={ArrowLeft} onClick={onBack??back} label={t('back')}/>}
    <div className="header-title">{number&&<span>{number}</span>}<h1 tabIndex={-1}>{title}</h1></div>
    <span className="flex-fill"/>{actions}{resource&&<Resources fundsOnly={resource==='funds'}/>}<Tools/>
  </header>
}
export function Dialog({title,subtitle,children,onClose,className='',icon:Icon,extra}) {
  const {t,setOverlay}=useDesk()
  const titleId=useId()
  const dialog=useRef(null)
  useEffect(()=>{
    const node=dialog.current
    const previous=document.activeElement
    node.showModal()
    const field=node.querySelector('[data-focus]')
    field?.focus()
    return ()=>{node.close();if(previous?.isConnected)previous.focus({preventScroll:true})}
  },[])
  const close=onClose||(()=>setOverlay(null))
  return <dialog ref={dialog} aria-labelledby={titleId} onCancel={e=>{e.preventDefault();close()}}
    onPointerDown={e=>{if(e.target===dialog.current) {
      const box=e.currentTarget.getBoundingClientRect()
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)close()
    }}} className={'dialog '+className}>
    <div className="dialog-cap">{Icon?<Icon size={23}/>:<span className="mini-gem"/>}
      <div>{subtitle&&<div className="eyebrow">{subtitle}</div>}<h2 id={titleId}>{title}</h2></div>
      <span className="flex-fill"/>{extra}<IconButton label={t('close')} onClick={close} icon={X}/>
    </div>
    <div className="dialog-body">{children}</div>
  </dialog>
}
export function Toast() {
  const {notice,setNotice}=useDesk()
  if(!notice)return null
  const Icon=notice.kind==='error'?CircleAlert:Focus
  return <button className={'toast '+notice.kind} role={notice.kind==='error'?'alert':'status'} onClick={()=>setNotice(null)}>
    <Icon size={19}/><span>{notice.text}</span><X size={14}/></button>
}
export function Feedback({text}) {
  return text?<p role="alert" className="form-error"><CircleAlert size={17}/>{text}</p>:null
}
export function Toggle({value,onChange,label}) {
  return <button className="switch" type="button" aria-label={label} role="switch" aria-checked={value} onClick={()=>onChange(!value)}><i/></button>
}
export function Segments({options,value,onChange,label}) {
  return <div role="group" aria-label={label} className="segments">{options.map(([k,t])=>
    <button type="button" key={k} aria-pressed={value===k} onClick={()=>onChange(k)}>{t}</button>)}</div>
}

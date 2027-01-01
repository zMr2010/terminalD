import {lazy,Suspense,useLayoutEffect,useState} from 'react'
import {Box,Check,Compass,Cog,Dice5,Feather,HeartHandshake,Minus,Plus,RotateCcw,ScanEye} from 'lucide-react'
import {APPEARANCES,RULES,SKILLS,padded,pointsFor,recruitPrice,sumStats,validStats} from '../game/rules.js'
import {saveEditor} from '../lib/deskDrafts.js'
import {useDesk} from './desk.jsx'
import {Avatar,Dialog,Feedback,Header,IconButton,Money,Primary} from './common.jsx'

const Preview=lazy(()=>import('../actors/Preview.jsx'))
export const skillIcons={perception:ScanEye,logic:Compass,empathy:HeartHandshake,craft:Cog}
export function Skill({name,size=18}){
  const Icon=skillIcons[name]??Feather
  return <Icon size={size} strokeWidth={1.55}/>
}
export function StatLine({stats}){
  const {t}=useDesk()
  return <div className="stat-line">{SKILLS.map(k=><span key={k} title={t(k)}><Skill name={k}/>{t(k)} <b>{stats[k]}</b></span>)}</div>
}
export function ModelDialog({person,close}) {
  const {t,lang}=useDesk()
  const [failed,setFailed]=useState(false)
  return <Dialog icon={Box} title={person.name || t('viewModel')} onClose={close} className="actor-dialog">
    <Suspense fallback={<div className="model-message">{t('loading')}</div>}>
      {failed?<div className="model-message">{t('noPreview')}</div>:
        <Preview lang={lang} appearance={person.appearance} onError={()=>setFailed(true)}/>}
    </Suspense>
  </Dialog>
}

const moreNames=[['蕾雅','Lea'],['费利克斯','Felix'],['席尔','Sil'],['莱恩','Ryan'],['米勒','Miller'],['雨果','Hugo'],['海伦','Helen'],['艾达','Ada']]
const normalized=s=>s.trim().normalize('NFKC').toLowerCase()

export function Profile() {
  const {t,lang,game,data,origin,go,busy,draft,setDraft}=useDesk()
  const count=game.agents.length
  const everyone=game.agents
  const inUse=value=>everyone.some(person=>normalized(person.name)===normalized(value))
  const [appearance,pick]=useState(()=>draft?.appearance??(APPEARANCES.find(id=>!everyone.some(a=>a.appearance===id))??APPEARANCES[count%4]))
  const [custom,rename]=useState(draft?.name??null)
  const [stats,allocate]=useState(draft?.stats??pointsFor('fresh'))
  const [error,setError]=useState('')
  const [preview,show]=useState(false)
  const defaultName=t('name_'+appearance)
  const name=custom??(inUse(defaultName)?defaultName+' '+padded(count+1):defaultName)
  const person={name,appearance,stats}
  useLayoutEffect(()=>{
    saveEditor(data,{page:'hire',origin,draft:{name:custom,stats,appearance,workflow:draft?.workflow}})
  },[data,origin,custom,appearance,stats,draft?.workflow])
  const left=RULES.points-sumStats(stats)
  const price=recruitPrice(count)
  function shuffle(){
    const list=moreNames.map(pair=>pair[lang==='zh'?0:1]).concat(APPEARANCES.map(id=>t('name_'+id)))
      .filter(v=>!inUse(v) && v!==name)
    rename(list.length?list[Math.floor(Math.random()*list.length)]:defaultName+' '+padded(count+1))
    setError('')
  }
  function update(skill,n){
    if(n>=RULES.min && n<=RULES.cap && n-stats[skill]<=left)allocate({...stats,[skill]:n})
  }
  function confirm(e){
    e.preventDefault()
    setError('')
    if(!name.trim())return setError(t('error_badName'))
    if(inUse(name))return setError(t('error_duplicateName'))
    if(!validStats(stats))return setError(t('error_badStats'))
    setDraft({...draft,...person,name:name.trim()})
    go('workflow')
  }
  const build=['balanced',...SKILLS].find(k=>SKILLS.every(v=>stats[v]===pointsFor(k)[v]))
  return <main data-screen="hire" className="sheet profile-screen">
    <Header title={t('createAgent')} resource="funds" number="01  /  02"/>
    <div className="profile-body">
      <section className="portrait-block">
        <img key={appearance} className="large-portrait" src={'/art/'+appearance+'.webp'} alt={t('appearance_'+appearance)}/>
        <div className="portrait-frame"/>
        <button type="button" className="view-model" onClick={()=>show(true)} data-testid="view-model"><Box size={17}/>{t('viewModel')}</button>
        <div className="portrait-info">
          <div className="eyebrow"><i/>{t('roleAgent',{n:count+1})}<i/></div>
          <h2 dir="auto">{name||'—'}</h2>
          <div className="look-choices" role="group" aria-label={t('chooseLook')}>{APPEARANCES.map(id=>
            <button type="button" key={id} aria-label={t('appearance_'+id)} aria-pressed={appearance===id}
              onClick={()=>{pick(id);setError('')}}><Avatar person={{appearance:id}} size={62}/></button>)}</div>
        </div>
      </section>
      <form className="profile-form" onSubmit={confirm}>
        <section className="profile-form-inner">
          <div className="profile-intro"><div><div className="eyebrow"><i className="mini-gem"/>{t('fileAgent')}</div>
            <h2>{t('attributes')}</h2></div>
            <div className={'allocation '+(!left?'full':'')} role="status">
              <span>{t(left?'unassigned':'completePoints')}</span><b>{left||<><Check size={21}/>{RULES.points}</>}</b></div>
          </div>
          <div className="identity"><label htmlFor="person-name">{t('nameField')}</label>
            <input id="person-name" name="name" autoComplete="off" required maxLength={RULES.nameLength} placeholder={t('nameHint')}
              value={name} onChange={e=>{rename(e.target.value);setError('')}}/>
            <IconButton icon={Dice5} label={t('shuffleName')} onClick={shuffle}/></div>
          <div className="preset-box"><div>
              <span>{t('presets')}</span><span>{t('totalPoints',{n:RULES.points,min:RULES.min,cap:RULES.cap})}</span>
            </div>
            <div className="preset-buttons">{['balanced',...SKILLS].map(k=>
              <button type="button" key={k} data-testid={'build-'+k} aria-pressed={build===k} onClick={()=>allocate(pointsFor(k))}>{t(k)}</button>)}
              <IconButton icon={RotateCcw} label={t('reset')} onClick={()=>allocate(pointsFor('fresh'))}/>
            </div>
          </div>
          <div className="skill-rows">{SKILLS.map(k=><div className="stat-row" key={k}>
            <div className="skill-intro"><Skill name={k} size={26}/><div><h3>{t(k)}</h3><p>{t('trait_'+k)}</p></div></div>
            <div className="skill-edit"><IconButton icon={Minus} label={t('skillLess',{skill:t(k)})} disabled={stats[k]===RULES.min} onClick={()=>update(k,stats[k]-1)}/>
              <div className="pips" role="group" aria-label={t(k)}>{Array.from({length:RULES.cap},(_,idx)=>
                <button key={idx} type="button" className={idx<stats[k]?'lit':''} aria-pressed={stats[k]===idx+1}
                  aria-label={t('skillSet',{skill:t(k),n:idx+1})} disabled={idx+1>stats[k]+left}
                  onClick={()=>update(k,idx+1)}><i/></button>)}</div>
              <b>{stats[k]}</b>
              <IconButton icon={Plus} label={t('skillMore',{skill:t(k)})} disabled={stats[k]===RULES.cap || left===0} onClick={()=>update(k,stats[k]+1)}/>
            </div>
          </div>)}</div>
          <p className="build-hint">{t(count?'agentNote':'firstAgentNote')}</p>
          <Feedback text={error}/>
          <div className="profile-submit">
            <div><small>{t('costLabel')}</small>
              <Money>{price}</Money>
            </div>
            <Primary data-testid="profile-next" type="submit" disabled={busy||!!left||!name.trim()||price>game.wallet}>
              {left?t('spending',{n:left}):t(busy?'saving':'nextFlow')}</Primary>
          </div>
        </section>
      </form>
    </div>
    {preview&&<ModelDialog person={person} close={()=>show(false)}/>}
  </main>
}

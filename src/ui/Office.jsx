import {useState} from 'react'
import {ArrowRight,BookOpen,BookOpenCheck,Box,Check,ChevronRight,Coffee,Compass,DoorOpen,FileCheck2,FilePenLine,FolderOpen,GitBranch,Hourglass,LockKeyhole,MapPin,MessageSquareText,Plus,Search,SquareStack,TrainFront,UserPlus,UsersRound,Zap} from 'lucide-react'
import {useDesk} from './desk.jsx'
import {Avatar,Header,IconButton,Insignia,Money,Primary,Resources,Tools} from './common.jsx'
import {ModelDialog,StatLine} from './Profile.jsx'
import {CASE_IDS,RULES,availableScenes,caseNumber,localized,padded,recruitPrice,specialty,towerOpen,unlocked} from '../game/rules.js'
import {caseName,crewOf,guidance,readyToFile} from '../game/stage.js'
import {CaseGuide} from './CaseGuide.jsx'

export function useCaseChange() {
  const {act,go,game,setSelected,setOpenNote}=useDesk()
  return async function choose(id,action){
    let next=game
    if(id!==game.caseId)next=await act({type:'select',id})
    if(!next)return
    if(action==='reopen'||action==='nextJob'){
      next=await act({type:action})
      if(next){setSelected([]);setOpenNote(null)}
    }
    if(next)go(action==='report'?'report':'hub')
  }
}

export function NextCase({className=''}) {
  const {t,game,busy}=useDesk()
  const choose=useCaseChange()
  const id=game.caseId
  const next=CASE_IDS[CASE_IDS.indexOf(id)+1]
  return <Primary className={className} data-testid="next-case" icon={FolderOpen} disabled={busy}
    onClick={()=>choose(next||'job',next?null:'nextJob')}>{t(next?'nextCase':'nextJob')}</Primary>
}

function Destinations(){
  const {t,act,game,record,go,busy,alert}=useDesk()
  const change=useCaseChange()
  if(record.ending) return <div className="destinations">
    <NextCase className="ivory"/>
    {game.caseId!=='job'&&<button className="destination" data-testid="reopen" disabled={busy} onClick={()=>change(game.caseId,'reopen')}>
      <Search size={18}/>{t('reopen')}<ChevronRight size={17}/></button>}
  </div>
  if(game.energy<RULES.entry)return <div className="destinations">
    <button className="destination ivory" data-testid="rest" disabled={busy}
      onClick={async()=>{if(await act({type:'rest'}))alert(t('restFull'))}}><Coffee size={18}/>{t('restNow')}<ChevronRight size={18}/></button>
  </div>
  const tower=towerOpen(record)
  const first=game.caseId==='letter'&&tower?'tower':'hall'
  const scenes=availableScenes(game.caseId)
  if(first==='tower')scenes.reverse()
  return <div className="destinations">{scenes.map(id=>{
    const locked=id==='tower'&&!tower
    const Icon=locked?LockKeyhole:id==='hall'?TrainFront:Hourglass
    return <button key={id} className={'destination '+(id===first?'ivory':'')} title={t(locked?'lockedTower':'visit',{scene:t(id)})}
      disabled={busy||locked} data-testid={'enter-'+id} onClick={async()=>{if(await act({type:'enter',sceneId:id}))go('field')}}>
      <Icon size={20}/><span>{t(scenes.length===1?'visit':id,{scene:t(id)})}</span>{!locked&&<span className="entry-cost"><Zap size={14}/> −{RULES.entry}</span>}<ChevronRight size={17}/>
    </button>
  })}</div>
}
export function Office() {
  const {game,record,t,lang,go,act,busy,setOverlay,alert}=useDesk()
  const count=Object.keys(record.found).length
  const id=game.caseId,closed=!!record.ending
  const team=crewOf(game)
  const nav=[['cases','caseBook',BookOpen],['crew','crew',UsersRound],['board','board',SquareStack],['report',closed?'seeReport':'fileReport',closed?FileCheck2:FilePenLine]]
  return <main data-screen="hub" className="office">
    <div className="office-bg"/>
    <header className="office-header">
      <button className="office-brand" onClick={()=>go('title')} title={t('returnTitle')}>
        <Insignia/><span><b>{t('brand')}</b><small>Terminal Detective</small></span>
      </button><span className="flex-fill"/>
      <div className="office-funds"><Resources/>
        <IconButton label={t(game.energy===RULES.energy?'fullEnergy':'rest')} icon={Coffee} data-testid="rest-header"
          disabled={game.energy>=RULES.energy||busy} onClick={async()=>{if(await act({type:'rest'}))alert(t('restFull'))}}/>
      </div>
      <Tools/>
    </header>
    <div className="office-scroll">
      <section className="assignment">
        <div className="case-overview">
        <div className="folio-label"><i/>{t('caseLabel',{n:padded(caseNumber(game))})}<em/>{t('kind_'+id)}</div>
        <h1 tabIndex={-1}>{caseName(game,t,lang)}</h1>
        <p className="assignment-brief">{t('brief_'+id)}</p>
        <div className="case-tally">
          <span><Search size={17}/>{t('clueCount',{n:count})}</span>
          <span><MessageSquareText size={16}/>{t('noteCount',{n:record.notes.length})}</span>
          {!record.seen.length&&<span><Money>+{RULES[id]}</Money></span>}
          {closed&&<span><Check size={16}/>{t('solved')}</span>}
        </div>
        {closed?<div className="objective"><div><Compass size={17}/>{t('guideHint')}</div><p>{t(guidance(game))}</p></div>:
          <CaseGuide mode="office"/>}
        </div>
        <div className="case-departure">
        <button className="field-team" onClick={()=>go('crew')} title={t('adjustTeam')}>
          <span>{t('departure')}</span><div>{team.map(person=><Avatar key={person.id} person={person} size={43} title={person.name}/>)}
            {Array.from({length:RULES.maxTeam-team.length},(_,i)=><span key={i}><Plus size={17}/></span>)}</div>
          <span>{team.length} / {RULES.maxTeam}</span><ChevronRight size={15}/>
        </button>
        <Destinations/>
        </div>
      </section>
    </div>
    <footer className="office-footer">
      <nav>{nav.map(([key,label,Icon])=><button data-testid={key} key={key} onClick={()=>go(key)}>
        <span><Icon strokeWidth={1.45} size={23}/>{key==='report'&&readyToFile(game)&&<i/>}</span>
        {t(label)}{key==='board'&&count>0&&<b>{count}</b>}</button>)}</nav>
      <button className="office-guide" onClick={()=>setOverlay('guide')}><BookOpenCheck size={18}/>{t('help')}</button>
    </footer>
  </main>
}
export function Casebook(){
  const {game,t,lang,busy}=useDesk()
  const choose=useCaseChange()
  return <main data-screen="cases" className="sheet casebook">
    <Header title={t('caseBook')} number="I"/>
    <div className="cases-scroll">
      <div className="folders">
        {CASE_IDS.map((id,i)=>{
          const r=game.cases[id]
          const active=id===game.caseId
          const closed=!!r.ending
          const locked=!unlocked(game,id)
          const Icon=locked?LockKeyhole:closed?FileCheck2:active?MapPin:DoorOpen
          const n=id==='job'&&game.jobNo?game.jobNo+2:i+1
          return <article key={id} data-case={id} className={'folder '+(locked?'locked':'')+(active?' selected':'')}>
            <div className="folder-art"><img src={'/art/'+['hall','tower','brooch'][i]+'.webp'} alt=""/>
              <div><span>{padded(n)}</span><strong><Icon size={15}/>{t(locked?'locked':closed?'solved':active?'present':r.visits?'ongoing':'unopened')}</strong></div>
            </div>
            <div className="folder-body">
              <div className="eyebrow">{t('kind_'+id)}</div>
              <h2>{caseName(game,t,lang,id)}</h2>
              <p>{t('brief_'+id)}</p>
              <div className="flex-fill"/>
              <div className="folder-fee">
                {r.seen.length&&id!=='job'?<span>{id==='silver'?t('endingCount',{n:r.seen.length}):localized(r.endings.rescued?.title,lang)}</span>:
                  <span>{t(id==='job'?'yield':'rewards')}</span>}
                {r.seen.length&&id!=='job'?<Check size={17}/>:<Money>{RULES[id]}{id==='job'?' +':''}</Money>}
              </div>
              {locked?<div className="folder-locked">{t('lock_'+id)}</div>:
                <Primary data-testid={'select-'+id} disabled={busy} onClick={()=>choose(id,closed?'report':null)}>
                  {t(closed?'seeReport':active||r.visits?'resumeCase':'openCase')}</Primary>}
            </div>
          </article>
        })}
      </div>
    </div>
  </main>
}

export function Crew(){
  const {game,t,act,busy,editGraph,hire,alert}=useDesk()
  const [view,preview]=useState(null)
  const price=recruitPrice(game.agents.length)
  const canHire=game.wallet>=price
  const toggle=id=>{
    if(game.team.includes(id)){
      if(game.team.length===1)return alert(t('needOne'),'error')
      return act({type:'team',ids:game.team.filter(v=>v!==id)})
    }
    if(game.team.length===RULES.maxTeam)return alert(t('tooMany'),'error')
    return act({type:'team',ids:[...game.team,id]})
  }
  return <main data-screen="crew" className="sheet crew">
    <Header title={t('crew')} number="II" resource="funds"/>
    <div className="crew-scroll">
      <div className="roster">
        <div className="roster-head">
          <div><div className="eyebrow">{t('totalAgents',{n:game.agents.length})}</div>
            <h2>{t('teamSize',{n:game.team.length})}</h2><p className="muted">{t('teamTip')}</p>
          </div>
          <div className="recruitment">
            <Primary disabled={!canHire||busy} arrow={false} icon={UserPlus} data-testid="hire" onClick={()=>hire()}>{t('hireMore')} <Money>{price}</Money></Primary>
            {!canHire&&<span>{t('needCoins',{n:price-game.wallet})}</span>}
          </div>
        </div>
        <ul className="agent-cards">
          {game.agents.map(person=>{
            const active=game.team.includes(person.id)
            return <li key={person.id} data-agent={person.id} className={active?'deployed':''}>
              <button className="roster-image" aria-label={t('viewModel')+' · '+person.name} onClick={()=>preview(person)}>
                <img src={'/art/'+person.appearance+'.webp'} alt=""/><Box size={18}/>
              </button>
              <div className="roster-bio">
                <div className="agent-label"><h3 dir="auto">{person.name}</h3><span>{t(specialty(person.stats))}</span></div>
                <StatLine stats={person.stats}/>
                <button className="text-link" onClick={()=>editGraph(person.id)}><GitBranch size={16}/>{t('planAgain')}<ArrowRight size={14}/></button>
              </div>
              <button className="deploy" disabled={busy} data-testid={'deploy-'+person.id} aria-pressed={active} onClick={()=>toggle(person.id)}
                title={t(active?'undeploy':'deploy')}>
                {active?<Check size={19}/>:<Plus size={18}/>}{t(active?'deployed':'deploy')}</button>
            </li>
          })}
        </ul>
        <p className="muted fee-foot">{t('feeHint')}</p>
      </div>
    </div>
    {view&&<ModelDialog person={view} close={()=>preview(null)}/>}
  </main>
}

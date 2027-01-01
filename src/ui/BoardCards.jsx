import {useState} from 'react'
import {Archive,ArchiveRestore,ArrowLeft,ArrowUpRight,Check,FilePenLine,GitMerge,Lightbulb,List,Locate,MessageSquareQuote,PenLine,Pin,Search} from 'lucide-react'
import {useDesk} from './desk.jsx'
import {ClueArt,filedBy} from './Evidence.jsx'
import {Dialog,Feedback,IconButton,Primary} from './common.jsx'
import {Dictate} from './Dictate.jsx'
import {useDrag} from './Canvas.jsx'
import {cardSize,clampCard,current,localized,padded} from '../game/rules.js'
import {cardLabel,cardFor,sourceIds} from '../game/thoughts.js'
import {MAX_MESSAGE} from '../agent/workflow.js'

const {width,height}=cardSize
const symbols={deduction:GitMerge,hypothesis:PenLine,testimony:MessageSquareQuote}

function IdeaFace({item,selected}){
  const {t,lang}=useDesk()
  const Icon=symbols[item.kind]
  const title=localized(item.title,lang)
  return <>
    <div className="idea-type"><Icon size={19}/>{t('board_'+item.kind)}
      <span className="card-check">{selected&&<Check size={19} strokeWidth={2.5}/>}</span>
    </div>
    {item.kind!=='hypothesis'&&<h3 dir="auto">{title}</h3>}
    <p dir="auto">{localized(item.text,lang)}</p>
    <span className="idea-foot">{item.name|| (item.kind==='hypothesis'?t('unverified'):t('ideaSupport',{n:item.ids.length}))}</span>
  </>
}

export function Card({clue,index,p,zoom,move,commit,top,details,selected,toggle,highlight}) {
  const {game,t,lang}=useDesk()
  const name=localized(clue.title,lang)
  const bind=useDrag({point:p,zoom,clamp:clampCard,move,commit})
  function key(e) {
    const keys={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
    if(Object.hasOwn(keys,e.key)){
      e.preventDefault()
      const [dx,dy]=keys[e.key],step=e.shiftKey?60:12
      commit(clampCard(p.x+dx*step,p.y+dy*step))
    }else if(e.key==='Enter'){
      e.preventDefault()
      details()
    }
  }
  const kind=clue.kind||'evidence'
  return <article className={'clue-card '+(selected?'pinned ':'')+(clue.kind?'idea-card ':'')+(highlight?'fresh-card':'')}
    data-item data-card={clue.id} data-kind={kind} style={{width,height,left:p.x,top:p.y,zIndex:top?4:selected?3:1}} {...bind}>
    <button className="card-body" aria-pressed={selected} aria-label={(clue.kind?t('board_'+kind)+' · ':'')+name} title={name+' · '+t('boardKeys')}
      onClick={toggle} onDoubleClick={details} onKeyDown={key}>
      <i className="thumbtack"/>
      {clue.kind?<IdeaFace item={clue} selected={selected}/>:<>
        <div className="card-picture"><ClueArt id={clue.id}/><span className="card-index">{padded(index+1)}</span>
          <span className="card-check">{selected&&<Check size={19} strokeWidth={2.5}/>}</span>
        </div>
        <div className="card-caption"><h3>{name}</h3>
          <span>{t(clue.sceneId)} · {filedBy(game,clue.by,t)}</span></div>
      </>}
    </button>
    <IconButton icon={Search} data-guard label={t('showDetails',{clue:name})} onClick={details}/>
  </article>
}

// Follow only incoming or outgoing connections from the focused cards.
// A shared receipt does not turn two unrelated guesses into a single theory.
export function Threads({positions,thoughts,focus}){
  const paths=[]
  for(const idea of thoughts||[]){
    const target=positions[idea.id]
    if(!target)continue
    for(const id of idea.inputs){
      const source=positions[id]
      if(!source)continue
      const lit=focus.includes(idea.id)||focus.includes(id)
      const ax=source.x+width/2,bx=target.x+width/2,ay=source.y+6,by=target.y+6
      const slack=Math.min(70,Math.abs(ax-bx)*.08+20)
      const d='M'+ax+' '+ay+' Q'+(ax+bx)/2+' '+((ay+by)/2+slack)+' '+bx+' '+by
      paths.push(<g key={id+'-'+idea.id} opacity={!focus.length||lit?1:.23}>
        <path d={d} stroke="#040a0e99" strokeWidth={6} fill="none"/>
        <path d={d} stroke={lit?'#ffcb76':idea.kind==='testimony'?'#9ad8cd':'#dc7863'} strokeWidth={lit?4:3}
          fill="none" strokeDasharray={idea.kind==='hypothesis'?'9 6':null}/>
      </g>)
    }
  }
  return <svg className="board-wires" aria-hidden="true">{paths}</svg>
}

export function Refs({ids,open}){
  const {record,lang}=useDesk()
  return <div className="cite-links">{ids.map(id=><button key={id} type="button" onClick={()=>open(id)}>
    {cardLabel(record,id,lang)}<ArrowUpRight size={12}/></button>)}</div>
}

export function Index({ids,toggle,details,pin,onClose}) {
  const {t,record,lang,selected,setSelected,setOpenNote,busy}=useDesk()
  const archived=record.thoughts.filter(item=>item.archived).reverse()
  const pick=next=>{setSelected(next);setOpenNote(false)}
  return <Dialog title={t('allClues')} icon={List} onClose={onClose} className="index-dialog">
    <div className="index-toolbar"><strong>{t('selectedCount',{n:selected.length})}</strong>
      <button className="text-link" onClick={()=>pick(ids)}>{t('selectAll')}</button>
      <button className="text-link" onClick={()=>pick([])}>{t('clearAll')}</button></div>
    <ul className="clue-index">{[...ids,...archived.map(item=>item.id)].map(id=>{
      const item=cardFor(record,id),name=cardLabel(record,id,lang),Icon=symbols[item.kind]
      return <li key={id} data-kind={item.kind||'evidence'}><button aria-pressed={selected.includes(id)}
        onClick={()=>item.archived?details(id):toggle(id)}>
        {Icon?<span className="list-symbol"><Icon size={19}/></span>:<ClueArt id={id}/>}
        <strong>{item.kind&&<small>{t(item.archived?'boardArchived':'board_'+item.kind)}</small>}{name}</strong>
        {!item.archived&&<span className="index-check">{selected.includes(id)&&<Check size={15}/>}</span>}
      </button>
      {Icon&&<IconButton label={t(item.archived?'boardUnarchive':'boardArchive')} icon={item.archived?ArchiveRestore:Archive}
        disabled={busy} onClick={()=>pin(item)}/>}
      <IconButton icon={Search} label={t('showDetails',{clue:name})} onClick={()=>details(id)}/></li>
    })}</ul>
    <div className="button-row"><Primary onClick={onClose}>{t('done')}</Primary></div>
  </Dialog>
}

export function ThoughtDetail({card,open,onClose,back,pin,adopt,locate}){
  const {lang,t,busy,record}=useDesk()
  const {kind,title,text,question,name,inputs,ids}=card
  const nested=inputs.some(id=>!Object.hasOwn(record.found,id))
  return <Dialog title={kind==='hypothesis'?t('board_hypothesis'):localized(title,lang)}
    subtitle={kind==='hypothesis'?t('unverified'):t('board_'+kind)+(name?' · '+name:'')}
    icon={symbols[kind]} className="idea-dialog" onClose={onClose}>
    {question&&<p className="original-question" dir="auto">{question}</p>}
    <p dir="auto">{localized(text,lang)}</p>
    {inputs.length>0&&<section><b>{t('linkedInputs')}</b><Refs ids={inputs} open={open}/></section>}
    {nested&&ids.length>0&&<section><b>{t('seeOriginals')}</b><Refs ids={ids} open={open}/></section>}
    {!ids.length&&<p className="muted">{t('hypoNoSource')}</p>}
    <div className="button-row">
      {back&&<button className="text-link" onClick={back}><ArrowLeft size={15}/>{t('back')}</button>}
      <button className="text-link" disabled={busy} onClick={()=>pin(card)}>{t(card.archived?'boardUnarchive':'boardArchive')}</button>
      {!card.archived&&<button className="text-link" onClick={()=>locate(card.id)}><Locate size={16}/>{t('pointOnBoard')}</button>}
      {!record.ending&&<Primary disabled={busy} icon={Lightbulb} onClick={()=>adopt(card.id)}>{t(kind==='deduction'?'useOpinion':'chooseThought')}</Primary>}
    </div>
  </Dialog>
}

export function Hypothesis({onClose,onPinned}) {
  const {t,act,busy,record,selected,question,setQuestion}=useDesk()
  const [value,write]=useState(question)
  const [error,fail]=useState('')
  async function submit(e){
    e.preventDefault()
    if(!value.trim()||busy)return
    const next=await act({type:'hypothesis',ids:selected,text:value.trim()},{onError:fail})
    if(next){
      if(value.trim()===question.trim())setQuestion('')
      onPinned(current(next).lastHypothesisId)
    }
  }
  return <Dialog title={t('board_hypothesis')} icon={FilePenLine} onClose={onClose}>
    <form onSubmit={submit} className="write-opinion">
      <p className="muted">{t('hypoHelp')}</p>
      <div className="message-entry"><textarea name="hypothesis" rows={4} data-focus maxLength={MAX_MESSAGE}
        aria-label={t('board_hypothesis')} placeholder={t('hypoPlaceholder')} value={value}
        onChange={e=>write(e.target.value)}/><Dictate max={MAX_MESSAGE} onUse={write} disabled={busy}/></div>
      <small>{t('ideaSupport',{n:sourceIds(record,selected).length})} · {value.length} / {MAX_MESSAGE}</small>
      <Feedback text={error}/>
      <div className="button-row">
        <button type="button" className="outline" onClick={onClose}>{t('cancel')}</button>
        <Primary icon={Pin} type="submit" data-testid="save-hypothesis" disabled={busy||!value.trim()}>{t('pinMine')}</Primary>
      </div>
    </form>
  </Dialog>
}

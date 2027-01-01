import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,CheckCheck,ChevronRight,CornerDownLeft,GitMerge,History,Lightbulb,LoaderCircle,Maximize2,MessageCircleQuestion,MessagesSquare,Minimize2,PenLine,Send,X} from 'lucide-react'
import {current,localized,padded} from '../game/rules.js'
import {cardFor,cardLabel,sourceIds,thoughtFor} from '../game/thoughts.js'
import {exampleFor,nextLead,usableSelection} from '../game/guide.js'
import {adviceIntent,relevantWitness} from '../game/advice.js'
import {crewOf} from '../game/stage.js'
import {MAX_MESSAGE} from '../agent/workflow.js'
import {sourceTitle} from './agentLabels.js'
import {useDesk} from './desk.jsx'
import {Avatar,Dialog,Feedback,IconButton,Primary} from './common.jsx'
import {Dictate} from './Dictate.jsx'
import {Refs} from './BoardCards.jsx'
import {CaseGuide} from './CaseGuide.jsx'

export function HistoryDialog({open,onClose}){
  const {t,record}=useDesk()
  return <Dialog title={t('discussHistory')} icon={History} onClose={onClose} className="discussion-history">
    <p className="muted">{t(record.notes.length?'historyHint':'noNotes')}</p>
    {record.notes.map(n=><button key={n.id} onClick={()=>open(n.id)}>
      <b>{padded(n.id)}</b><div>{n.message&&<strong>{n.message}</strong>}<p>{n.conclusion||n.replies[0]?.text}</p></div><ChevronRight size={17}/></button>)}
  </Dialog>
}

function Possibilities({items,ask,details}){
  const {t,lang,record}=useDesk()
  if(!items?.length)return null
  return <section className="readings" data-testid="readings">
    <h3><Lightbulb size={17}/>{t('possibleReadings')} <small>{padded(items.length)}</small></h3>
    {items.map((item,i)=><article key={i}>
      <h4>{localized(item.title,lang)}</h4>
      <p><b>{t('basisFor')}</b>{localized(item.reason,lang)}</p>
      <p><b>{t('problemWith')}</b>{localized(item.doubt,lang)}</p>
      <Refs ids={item.ids} open={details}/>
      {!record.ending&&item.witnessId&&<button className="question-lead" data-testid={'cross-check-'+i} onClick={()=>ask(item.witnessId,localized(item.question,lang))}>
        <MessageCircleQuestion size={16}/><span>{localized(item.question,lang)}</span><ArrowUpRight size={14}/></button>}
    </article>)}
  </section>
}

function Conversation({note,details,recall,adopt,ask}){
  const {t,game,record,lang,busy,settings}=useDesk()
  const person=id=>game.agents.find(a=>a.id===id)
  const thought=thoughtFor(record,note.thoughtId)
  const cue=nextLead(game)
  const hasOptions=Boolean(note.candidates?.length)
  const nextInquiry=cue?.report||game.caseId==='silver'&&(cue?.trace||cue?.ids)
  const onward=cue&&settings.guide!==false?null:nextInquiry?t('cue_'+cue.key):note.nextStep
  const jump=e=>e.currentTarget.closest('.conversation').querySelector('.readings')?.scrollIntoView({block:'start'})
  return <div className="conversation" data-testid="conversation">
    {(note.message||hasOptions)&&<div className="question-row">
      {note.message&&<p className="asked" dir="auto" title={note.message}>{note.message}</p>}
      {hasOptions&&<button data-testid="jump-readings" onClick={jump}>{t('possibleReadings')} {note.candidates.length} ↓</button>}
    </div>}
    {note.replies.map((reply,i)=>{
      const agent=person(reply.id)
      return <section className="reply" key={reply.id}>
        {agent&&<Avatar person={agent} size={36}/>}
        <div><div className="reply-name"><b dir="auto">{reply.name}</b><span>{t(reply.skill)}</span></div>
          <p dir="auto" data-testid={'answer-'+i}>{reply.text}</p><Refs ids={reply.citations} open={details}/></div>
      </section>
    })}
    {note.conclusion&&<section className="deduction">
      <div><h3 data-testid="conclusion">{thought?<button className="inspect-deduction" type="button" onClick={()=>details(thought.id)}>{cardLabel(record,thought.id,lang)}<ArrowUpRight size={14}/></button>:t('deduction')}</h3>
        <span>{t(thought&&!thought.archived?'onTable':note.linkIds.length?'recorded':'unverified')}</span></div>
      {!thought&&<><p dir="auto">{note.conclusion}</p><Refs ids={note.citations} open={details}/></>}
      {thought&&!record.ending&&<button type="button" className="use-conclusion" disabled={busy} data-testid="use-conclusion"
        onClick={()=>adopt(thought.id)}><GitMerge size={16}/>{t('useOpinion')}<ChevronRight size={16}/></button>}
    </section>}
    {!note.conclusion&&<span className="sr-only" data-testid="conclusion">{note.replies[0]?.text}</span>}
    {onward&&!record.ending&&<p className="next-inquiry"><b>{t('next')}</b>{onward}</p>}
    <Possibilities items={note.candidates} details={details} ask={ask}/>
    <div className="conversation-meta">
      <span>{t('noteNumber',{n:padded(note.id)})} · {t(sourceTitle[note.source])}</span>
      <button onClick={recall}><CornerDownLeft size={14}/>{t('previousInput')}</button></div>
    {note.notice&&<div className="conclusion-source">{note.notice}</div>}
  </div>
}

function Review({details,suggest}){
  const {t,lang,game,record,selected,question}=useDesk()
  const refs=sourceIds(record,selected)
  const same=selected.length>1&&refs.length>0&&refs.length<selected.reduce((n,id)=>n+sourceIds(record,[id]).length,0)
  const hypothesis=selected.some(id=>thoughtFor(record,id)?.kind==='hypothesis')
  const sample=t(hypothesis?'checkIdea':'ask_'+exampleFor(game,selected))
  return <div className="debate-help">
    {!selected.length?<><MessagesSquare size={29}/><h3>{t('tryFirst')}</h3><p>{t('howToReuse')}</p></>:<>
      <h3>{t('guideQuestion')}</h3>
      {!question.trim()&&refs.length>0&&<button className="question-example" data-testid="ask-example" onClick={()=>suggest(sample)}>
        <strong>{t('tryQuestion')}<ArrowUpRight size={14}/></strong>{sample}
      </button>}
      {same&&<p>{t('noExtra')}</p>}
      {selected.map(id=>{
        const card=cardFor(record,id)
        return card&&<button onClick={()=>details(id)} key={id}><b>{cardLabel(record,id,lang)}</b>
          <span dir="auto">{localized(card.text,lang)}</span></button>
      })}
    </>}
  </div>
}

function Advice({request,ask,onPick,back,report}){
  const {t,lang,game,selected}=useDesk()
  const contact=request.kind==='contact'?relevantWitness(game,selected,lang):null
  return <div className="desk-advice" data-testid="desk-advice">
    <p className="asked" dir="auto">{request.question}</p>
    <strong>{t('adviceLabel')}</strong>
    {contact?<><p>{t('adviceContact',contact)}</p>
      <button className="question-lead" data-testid="contact-lead" onClick={()=>{back();ask(contact.id,contact.question)}}>
        <MessageCircleQuestion size={16}/><span>{contact.question}</span><ArrowUpRight size={14}/></button></>:
      request.kind==='step'?<CaseGuide mode="reply" report={report} onPick={onPick}/>:
      <p>{t(request.kind==='observe'?'adviceObserve':'adviceCards')}</p>}
    <button type="button" className="text-link" onClick={back}><CornerDownLeft size={15}/>{t('adviceBack')}</button>
  </div>
}

export function Discussion({note,details,openHistory,seeNote,choose,ask,adopt,toggle,createIdea,control,report}){
  const {t,game,selected,setSelected,record,lang,act,busy,data,settings,question,setQuestion}=useDesk()
  const [error,fail]=useState('')
  const [working,pending]=useState(false)
  const [reading,expand]=useState(false)
  const scroll=useRef(null),input=useRef(null)
  const [advice,advise]=useState(null)
  const intent=adviceIntent(question)
  const valid=!!intent||usableSelection(record,selected,question)
  const facts=sourceIds(record,selected)
  const plain=selected.length===1&&facts.length===1
  const example=t('ask_'+exampleFor(game,selected))
  const hasIdea=selected.some(id=>thoughtFor(record,id)?.kind==='hypothesis')
  const showInput=value=>{
    if(value&&!question.trim())setQuestion(value)
    requestAnimationFrame(()=>input.current?.focus({preventScroll:true}))
  }
  control.current={showInput,expand}
  useEffect(()=>{
    if(scroll.current)scroll.current.scrollTop=0
  },[note?.id,working,selected,advice])
  useEffect(()=>{fail('');advise(null)},[selected,note?.id])
  async function send(e){
    e.preventDefault()
    if(!valid||busy||working)return
    if(intent){
      fail('');advise({kind:intent,question:question.trim()});setQuestion('');expand(true)
      return
    }
    advise(null)
    pending(true);fail('')
    const r=await act({type:'discuss',ids:selected,message:question.trim()},{onError:fail})
    pending(false)
    if(r){seeNote(current(r).notes[0].id);setQuestion('');expand(true)}
  }
  useEffect(()=>{
    if(!reading)return
    const close=e=>{if(e.key==='Escape'&&window.matchMedia('(max-width:960px)').matches&&!document.querySelector('dialog[open]')&&!e.target.closest('input,textarea,select')){
      e.preventDefault();expand(false)
    }}
    window.addEventListener('keydown',close,true)
    return ()=>window.removeEventListener('keydown',close,true)
  },[reading])
  const clear=()=>{setSelected([]);seeNote(false);expand(false)}
  const help=!selected.length?'emptyPrompt':!facts.length?'hypoNoSource':plain?'askOne':'askOptional'
  return <aside className={'debate'+(reading?' expanded':'')}>
    <div className="debate-heading"><MessagesSquare size={20}/><h2>{t('discussTitle')}</h2>
      <div className="reply-team">{crewOf(game).map(p=><Avatar key={p.id} person={p} size={32} title={p.name}/>)}</div>
      {!note&&!!record.notes.length&&<button className="last-reply text-link" onClick={()=>{seeNote(record.notes[0].id);expand(true)}}>{t('latestAnswer')}</button>}
      <button data-testid="history" className="open-history" title={t('discussHistory')} aria-label={t('discussHistory')}
        onClick={()=>{expand(!!record.notes.length);openHistory()}}><History size={18}/>{record.notes.length}</button>
      <IconButton className="expand-discussion" label={t(reading?'hide':'show')} data-testid="expand-discussion"
        icon={reading?Minimize2:Maximize2} onClick={()=>expand(!reading)}/>
    </div>
    <div className="debate-reader" ref={scroll} aria-live="polite" aria-busy={working}>
      {working?<div className="debate-help"><LoaderCircle size={30} className="spin"/><h3>{t('waitingForReply')}</h3>
        {data.model&&settings.ai==='model'&&<p>{t('modelFirst')}</p>}</div>:
        advice?<Advice request={advice} ask={ask} back={()=>advise(null)} report={report}
          onPick={(ids,sample)=>{advise(null);setSelected(ids);seeNote(false);expand(false);showInput(sample)}}/>:
        note?<Conversation note={note} details={details} ask={ask} adopt={adopt}
          recall={()=>{
            const inputs=note.inputs??note.ids
            setSelected(inputs.some(id=>thoughtFor(record,id)?.archived)?note.ids:inputs)
            seeNote(false);expand(false)
          }}/>:
          <Review details={details} suggest={showInput}/>}
    </div>
    {!record.ending?<form className="debate-composer" onSubmit={send}>
      <div className="composer-head">
        <button className="choose-evidence" type="button" onClick={choose}><CheckCheck size={16}/>{t('selectedCount',{n:selected.length})}</button>
        <button className="text-link" data-testid="clear-selection" type="button" onClick={clear} disabled={!selected.length||working}>{t('clearAll')}</button>
      </div>
      {selected.length>0?<div className="picked-clues">{selected.map(id=>
        <button type="button" key={id} data-kind={thoughtFor(record,id)?.kind} disabled={working} onClick={()=>toggle(id)}>
          {cardLabel(record,id,lang)}<X size={13}/></button>)}</div>:null}
      {(!valid||!selected.length)&&<p className="muted composer-help">{t(help)}</p>}
      <div className="message-entry">
        <textarea ref={input} aria-label={t('yourQuestion')} value={question} name="question" rows={2} maxLength={MAX_MESSAGE}
          onKeyDown={e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'&&!e.nativeEvent.isComposing)send(e)}}
          placeholder={t(note?'placeholderQuestion':hasIdea?'checkIdea':selected.length?'tryQuestion':'placeholderQuestion')+(note||hasIdea||!selected.length?'':' · '+example)}
          disabled={working} onChange={e=>setQuestion(e.target.value)}/>
        <Dictate max={MAX_MESSAGE} disabled={working} onUse={setQuestion}/>
      </div>
      <Feedback text={error}/>
      <div className="debate-bottom">
        <button type="button" className="text-link" data-testid="ask-witness" disabled={working} onClick={()=>ask(facts[0])}><MessageCircleQuestion size={16}/>{t('openWitness')}</button>
        <button type="button" className="text-link" data-testid="add-hypothesis" disabled={working} onClick={createIdea}><PenLine size={15}/>{t('takeOpinion')}</button>
        <Primary type="submit" icon={working?LoaderCircle:Send} arrow={false} data-testid="discuss"
          disabled={busy||!valid||working}>{t(working?'reading':intent?'askAdvice':note&&question.trim()?'repeatQuestion':plain?'oneDirect':note?'postAgain':'startDebate')}</Primary>
      </div>
    </form>:<div className="closed-board"><p>{t('boardClosed')}</p></div>}
  </aside>
}

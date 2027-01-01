import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {BookOpen,ChevronRight,CornerDownLeft,FilePenLine,LayoutGrid,List,SquareStack,Undo2} from 'lucide-react'
import {useDesk} from './desk.jsx'
import {Dialog,Feedback,Header,IconButton,Primary} from './common.jsx'
import {bounds,useCanvas,Zoom} from './Canvas.jsx'
import {autoLayout,cardSize,place} from '../game/rules.js'
import {caseName} from '../game/stage.js'
import {boardLocations,cardFor,onBoard,thoughtFor} from '../game/thoughts.js'
import {Evidence} from './Evidence.jsx'
import {Discussion,HistoryDialog} from './Discussion.jsx'
import {Card,Hypothesis,Index,ThoughtDetail,Threads} from './BoardCards.jsx'
import {CaseGuide} from './CaseGuide.jsx'
import {Witness} from './Witness.jsx'

const {width,height}=cardSize

export function Board() {
  const {t,game,record,go,lang,act,back,selected,setSelected,openNote,setOpenNote,boardView,setBoardView,busy,setOverlay,alert,setNotice}=useDesk()
  const ids=onBoard(record)
  const signature=ids.join('/')
  const [viewing,look]=useState([])
  const [modal,open]=useState(null)
  const [witness,interview]=useState(null)
  const [latest,updateLocally]=useState({})
  const [held,hold]=useState(null)
  const [top,raise]=useState(null)
  const [past,saveUndo]=useState([])
  const [error,fail]=useState('')
  const [portrait,setPortrait]=useState(()=>matchMedia('(orientation:portrait)').matches)
  const control=useRef(null)
  useEffect(()=>{
    const mq=matchMedia('(orientation:portrait)')
    const change=e=>setPortrait(e.matches)
    mq.addEventListener('change',change)
    return ()=>mq.removeEventListener('change',change)
  },[])
  const locations=boardLocations(record)
  const touched=ids.some((id,i)=>{
    const point=locations[id],auto=place(i)
    return point.x!==auto.x||point.y!==auto.y
  })
  const saved=touched?locations:autoLayout(ids,portrait)
  const positions={...saved,...latest,...(held?{[held.id]:held.point}:{})}
  const view=useCanvas({area:bounds(Object.values(positions),width,height),space:30,maxZoom:1.22,
    initial:boardView?.signature===signature?boardView.view:null,
    save:v=>setBoardView({signature,view:v})})
  const fitRef=useRef(null)
  fitRef.current=view.fit
  const last=useRef(signature)
  useLayoutEffect(()=>{
    if(last.current!==signature){
      last.current=signature
      saveUndo([])
      fitRef.current()
    }
  },[signature])
  const pending=useRef(0)
  const note=openNote===false?null:record.notes.find(n=>n.id===openNote)??record.notes[0]
  const details=id=>look(stack=>[...stack,id])
  const prev=()=>look(stack=>stack.slice(0,-1))
  const inspecting=viewing.at(-1)
  const opinion=thoughtFor(record,inspecting)
  const count=Object.keys(record.found).length
  const archived=record.thoughts.filter(item=>item.archived).length
  function select(list){
    setNotice(null)
    setSelected(list)
    setOpenNote(false)
    control.current?.expand(false)
  }
  function toggle(id){
    select(selected.includes(id)?selected.filter(x=>x!==id):[...selected,id])
  }
  async function layout(changes,mode='move'){
    const before={...saved,...latest}
    const next={...before,...changes}
    if(mode!=='undo')saveUndo(old=>[...old,before].slice(-20))
    updateLocally(next)
    hold(null)
    const task=++pending.current
    const r=await act({type:'layout',positions:next})
    if(pending.current===task){
      updateLocally({})
      if(!r)saveUndo([])
    }
  }
  function arrange(){
    void layout(autoLayout(ids,portrait),'reset')
    raise(null)
    setBoardView(null)
    requestAnimationFrame(()=>fitRef.current?.())
  }
  function locate(id){
    const point=positions[id]
    if(!point)return
    look([]);open(null);raise(id)
    view.showPoint(point.x+width/2,point.y+height/2)
  }
  function mark(id,message){
    look([]);open(null);interview(null)
    select([id]);raise(id)
    requestAnimationFrame(()=>fitRef.current?.())
    if(message)alert(t(message))
  }
  async function pin(card){
    const next=await act({type:'pin',id:card.id,visible:card.archived})
    if(!next)return
    look([])
    if(card.archived)mark(card.id)
    else {
      setSelected(s=>s.filter(id=>id!==card.id))
      alert(t('archivedCount'))
    }
  }
  async function adopt(id){
    const thought=thoughtFor(record,id)
    if(thought?.archived)return pin(thought)
    mark(id)
  }
  function ask(id,question){
    look([]);open(null);interview({id,question})
  }
  const toReport=()=>game.live?open('leave'):go('report')
  const label=game.live?'boardReturn':'goHome'
  return <main className="sheet board" data-screen="board">
    <Header title={t('board')} number="III" resource={false} onBack={back} actions={<>
      <IconButton icon={BookOpen} label={t('help')} className="board-book" data-testid="board-manual" onClick={()=>setOverlay('guide')}/>
      <button className="board-done" data-testid="report" disabled={busy} onClick={toReport}>
        <FilePenLine size={16}/>{t(record.ending?'seeReport':game.live?'boardLeave':'fileReport')}</button></>}/>
    <div className="board-content">
      <section className="pinboard">
        <div className="board-equipment"><div><h2>{caseName(game,t,lang)}</h2>
          <small>{t('progressMark',{found:count,ideas:ids.length-count})}</small></div>
          <div className="board-tools">
            <IconButton label={t('undoMove')} icon={Undo2} disabled={!past.length||busy} onClick={()=>{
              const previous=past.at(-1);saveUndo(past.slice(0,-1));void layout(previous,'undo')
            }}/>
            <IconButton label={t('organize')} icon={LayoutGrid} data-testid="arrange" disabled={!ids.length||busy} onClick={arrange}/>
            <button data-testid="index" onClick={()=>open('index')} disabled={!ids.length&&!record.thoughts.length}>
              <List size={17}/>{t('allClues')}{archived>0&&<span className="archive-count" title={t('archivedCount')}>+{archived}</span>}</button>
          </div>
        </div>
        <CaseGuide report={toReport} onPick={(list,sample)=>{select(list);view.fit();control.current?.showInput(sample)}}/>
        <div className="board-space no-select" {...view.bind}>
          <div style={view.transform} className="board-origin" data-density={view.view.zoom<.48?'tiny':view.view.zoom<.67?'compact':'full'}>
            <Threads thoughts={record.thoughts} focus={note?.thoughtId?[note.thoughtId]:selected} positions={positions}/>
            {ids.map((id,i)=><Card key={id} clue={cardFor(record,id)} index={i} top={held?held.id===id:top===id}
              selected={selected.includes(id)} p={positions[id]} zoom={view.view.zoom} highlight={note?.thoughtId===id}
              move={point=>hold(point?{id,point}:null)} commit={point=>{raise(id);void layout({[id]:point})}}
              details={()=>details(id)} toggle={()=>toggle(id)}/>)}
          </div>
          {!ids.length&&<div className="empty-board" data-tools><SquareStack size={36} strokeWidth={1.3}/>
            <h2>{t('boardEmpty')}</h2><p>{t('boardStart')}</p>
            <button className="outline" onClick={back}>{t(label)}<ChevronRight size={17}/></button></div>}
        </div>
        <div className="board-info">
          <button onClick={back} data-testid="board-back" className="board-back"><CornerDownLeft size={15}/>{t(label)}</button>
          <span className="board-instruction">{t('boardHow')}</span><span className="board-touch">{t('boardTouch')}</span>
          <Zoom canvas={view}/>
        </div>
      </section>
      <Discussion note={note} details={details} control={control} openHistory={()=>open('history')} seeNote={setOpenNote} report={toReport}
        choose={()=>open('index')} toggle={toggle} ask={ask} adopt={adopt} createIdea={()=>open('hypothesis')}/>
    </div>
    {modal==='index'&&<Index ids={ids} toggle={toggle} pin={pin} details={details} onClose={()=>open(null)}/>}
    {modal==='history'&&<HistoryDialog open={id=>{setOpenNote(id);open(null)}} onClose={()=>open(null)}/>}
    {modal==='hypothesis'&&<Hypothesis onClose={()=>open(null)} onPinned={id=>mark(id,'hypoFiled')}/>}
    {modal==='leave'&&<Dialog title={t('boardLeave')} onClose={()=>open(null)}>
      <p>{t('leaveAsk')}</p><Feedback text={error}/>
      <div className="button-row"><button className="outline" onClick={()=>open(null)}>{t('cancel')}</button>
        <Primary data-testid="confirm-leave-report" disabled={busy} onClick={async()=>{if(await act({type:'leave'},{onError:fail}))go('report')}}>{t('boardLeave')}</Primary>
      </div>
    </Dialog>}
    {opinion?<ThoughtDetail key={inspecting} card={opinion} onClose={()=>look([])} open={details} back={viewing.length>1?prev:null}
      adopt={adopt} pin={pin} locate={locate}/>:inspecting&&<Evidence id={inspecting} ask={ask} onClose={prev}/>}
    {witness&&<Witness initialId={witness.id} initialQuestion={witness.question} onClose={()=>interview(null)}
      onPinned={id=>mark(id,'witnessFiled')}/>}
  </main>
}

import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowDownToLine,ArrowRight,CheckCircle2,ChevronDown,Diamond,Flag,GitBranch,GitFork,Hand,HelpCircle,LayoutGrid,Play,Plus,Redo2,SearchCheck,SkipForward,Square,Trash2,Undo2,X,Zap} from 'lucide-react'
import {Dictate} from './Dictate.jsx'
import {saveEditor} from '../lib/deskDrafts.js'
import {useDesk} from './desk.jsx'
import {Avatar,Dialog,Feedback,Header,IconButton,Primary} from './common.jsx'
import {Zoom,bounds,useCanvas,useDrag} from './Canvas.jsx'
import {branchTitle,nodeName,presetTitle,typeTitle} from './agentLabels.js'
import {RULES,padded,recruitPrice,recommendedPreset,specialty} from '../game/rules.js'
import {sceneSpots} from '../game/spots.js'
import {arrange,clampNode,insertNode,nodeExits,nodeH,nodeW,removeNode} from '../game/flowLayout.js'
import {createWorkflow,getQuestionHints,localizeWorkflow,MAX_NODES,MAX_QUESTION,resetAgent,validateWorkflow} from '../agent/workflow.js'

const typeIcons={question:HelpCircle,collect:SearchCheck,skip:SkipForward,stop:Square}
const types=Object.keys(typeIcons)
const xOffsets={yes:nodeW*.25,no:nodeW*.75,next:nodeW/2}
const edgeColors={yes:'#a3ddbe',no:'#e0aa8f',next:'#a3bfd2'}
function pathFor(a,port,b,index) {
  const x=a.x+xOffsets[port],y=a.y+nodeH
  const tx=b.x+nodeW/2,ty=b.y-6
  if(y+16<ty){
    const mid=(y+ty)/2
    return 'M'+x+' '+y+' C'+x+' '+(mid+12)+' '+tx+' '+(mid-12)+' '+tx+' '+ty
  }
  const d=a.x===b.x?(port==='yes'?-1:1):a.x<b.x?-1:1
  const end=b.x+nodeW/2+d*(nodeW/2+5)
  const ey=b.y+nodeH*.45
  const side=a.x+nodeW/2+d*(nodeW/2+32+(index%3)*6)
  const low=y+22+(index%2)*7
  const tip=side+d*4
  return 'M'+x+' '+y+' V'+(low-10)+' Q'+x+' '+low+' '+(x+d*10)+' '+low+
    ' H'+(side-d*10)+' Q'+side+' '+low+' '+side+' '+(low-10)+
    ' V'+(ey+13)+' Q'+side+' '+ey+' '+(tip-d*17)+' '+ey+' H'+end
}
function Wires({nodes}) {
  return <svg className="flow-wires" aria-hidden="true"><defs>{Object.keys(edgeColors).map(key=>
    <marker id={'arrow-'+key} key={key} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
      <path d="M0 0L7 3.5 0 7 1.8 3.5z" fill={edgeColors[key]}/></marker>)}</defs>
    {nodes.map((node,i)=>nodeExits(node).map(port=>{
      const to=nodes.find(n=>n.id===node[port])
      return to&&<path key={node.id+'-'+port} stroke={edgeColors[port]} strokeWidth="1.8" fill="none" strokeLinejoin="round"
        d={pathFor(node,port,to,i)} markerEnd={'url(#arrow-'+port+')'}/>
    }))}
  </svg>
}

function FlowNode({node:n,index,selected,choose,start,port,setPort,zoom,move,commit}) {
  const {t}=useDesk()
  const Icon=typeIcons[n.type]
  const bind=useDrag({zoom,point:n,move,clamp:clampNode,commit,disabled:!!port})
  const label=t(typeTitle[n.type])
  return <div data-item data-node={n.id} className={'flow-node '+n.type+(selected?' chosen':'')+(port?' linking':'')}
    style={{width:nodeW,height:nodeH,left:n.x,top:n.y}} {...bind}>
    <button type="button" className="flow-hit" onClick={()=>choose(n.id)} aria-pressed={selected}
      onKeyDown={e=>{
        const keys={ArrowUp:[0,-12],ArrowDown:[0,12],ArrowLeft:[-12,0],ArrowRight:[12,0]}
        if(keys[e.key]){e.preventDefault();const [dx,dy]=keys[e.key];commit(clampNode(n.x+dx,n.y+dy))}
      }}>
      <span className="node-head"><span>{padded(index+1)}</span><Icon size={18}/>{label}
        {start?<span className="flow-start"><Flag size={12}/>{t('wfStart')}</span>:<Hand size={14}/>}</span>
      {n.type==='question'?<span className="node-text">{n.question||t('wfText')}</span>:
        <span className="node-action"><Icon size={22}/>{label}</span>}
    </button>
    <div className="ports" data-guard>{nodeExits(n).map(k=><button key={k} className={'port '+k}
      data-port={k} aria-pressed={port?.from===n.id&&port?.key===k} title={t('wfLink',{branch:t(branchTitle[k])})}
      onClick={()=>setPort(port?.from===n.id&&port.key===k?null:{from:n.id,key:k})}>
      <span>{t(branchTitle[k])}</span><i/></button>)}</div>
  </div>
}
function Trial({graph,person,onClose}) {
  const {t,lang}=useDesk()
  const [events,log]=useState([])
  useEffect(()=>{
    let active=true
    async function run(){
      const {stepAgent}=await import('../agent/step.js')
      const spots=sceneSpots('silver','hall',lang)
      let agent=resetAgent({...person,stamina:RULES.stamina,workflow:graph})
      const found=[],rows=[]
      for(let i=0;i<RULES.stamina;i++){
        const result=await stepAgent({agent,spots,found},{lang})
        if(!active)return
        rows.push(result.event)
        if(result.collectedId)found.push(result.collectedId)
        if(result.status!=='running')break
        agent=result.agent
      }
      log(rows)
    }
    void run()
    return ()=>{active=false}
  },[lang])
  return <Dialog title={t('wfTrial')} onClose={onClose} icon={Play} className="trial-dialog">
    <p className="muted">{t('wfTestHint')}</p>
    {!events.length&&<p>{t('loading')}</p>}
    <ol>{events.map((e,i)=><li key={i}>
      <div><b>{nodeName(graph,e.nodeId,t)}</b><span><Zap size={14}/>{e.staminaBefore} <ArrowRight size={13}/> {e.staminaAfter}</span></div>
      {e.question&&<p>{e.question}</p>}<p>{e.text}</p>
    </li>)}</ol>
  </Dialog>
}

export function Workflow() {
  const {t,game,data,lang,go,back,draft,setDraft,origin,editId,act,alert,busy}=useDesk()
  const existing=game.agents.find(a=>a.id===editId)
  const person=existing||draft
  const recommended=recommendedPreset(person.stats)
  const [history,replace]=useState(()=>({past:[],value:draft?.workflow||person.workflow||createWorkflow(recommended,lang),future:[]}))
  const authored=Boolean(history.past.length||draft?.workflow)
  useLayoutEffect(()=>{
    const base=existing?{}:person
    saveEditor(data,{page:'workflow',origin,editId,draft:{...base,workflow:authored?history.value:undefined}})
  },[data,origin,editId,existing,person,authored,history.value])
  const graph=localizeWorkflow(history.value,lang)
  const [selection,select]=useState(graph.start)
  const [moving,move]=useState(null)
  const [port,setPort]=useState(null)
  const [modal,open]=useState(null)
  const [inserting,setInsert]=useState(null)
  const [error,fail]=useState('')
  const group=useRef(null)
  const side=useRef(null)
  const fitAfter=useRef(false)
  const check=validateWorkflow(graph,lang)
  const node=graph.nodes.find(n=>n.id===selection)||graph.nodes[0]
  const exits=nodeExits(node)
  const diagram=graph.nodes.map(n=>n.id===moving?.id?{...n,...moving.point}:n)
  const canvas=useCanvas({area:bounds(graph.nodes,nodeW,nodeH),space:43,maxZoom:1.18})
  const price=recruitPrice(game.agents.length)
  const skill=t(specialty(person.stats))
  useLayoutEffect(()=>{
    if(fitAfter.current){canvas.fit();fitAfter.current=false}
  })
  function change(next,{fit=false,typing=null}={}){
    const coalesce=typing && group.current===typing
    group.current=typing
    fitAfter.current=fit
    fail('');setPort(null)
    replace(h=>({past:coalesce?h.past:[...h.past,h.value].slice(-50),value:next,future:[]}))
  }
  function undo(redo=false){
    group.current=null;setPort(null)
    const {past,value,future}=history
    if(redo?future.length:past.length){
      fitAfter.current=true
      replace(redo?{past:[...past,value],value:future[0],future:future.slice(1)}:
        {past:past.slice(0,-1),value:past.at(-1),future:[value,...future]})
    }
  }
  function patch(id,props,options){
    change({...graph,nodes:graph.nodes.map(n=>n.id===id?{...n,...props}:n)},options)
  }
  function choose(id){
    if(port){patch(port.from,{[port.key]:id});select(port.from)}
    else {select(id);group.current=null}
    if(side.current)side.current.scrollTop=0
  }
  function leave(){
    if(!existing){
      // Keep authored graphs across the stat editor. An untouched suggestion
      // is derived from the new skills when the next page opens again.
      if(history.past.length)setDraft({...draft,workflow:graph})
      back()
    }
    else if(authored)open('discard')
    else back()
  }
  useEffect(()=>{
    const down=e=>{
      if(document.querySelector('dialog[open]')||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return
      if(e.key==='Escape'){
        e.preventDefault()
        if(port)setPort(null)
        else leave()
      }else if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo(e.shiftKey)}
    }
    window.addEventListener('keydown',down,true)
    return ()=>window.removeEventListener('keydown',down,true)
  })
  function add(type){
    const added=insertNode(graph,node.id,inserting,type,getQuestionHints(lang)[7])
    change(added.graph,{fit:true})
    select(added.id);open(null)
    if(side.current)side.current.scrollTop=0
  }
  function convert(type){
    const {id,x,y}=node
    const common={id,x,y,type},next=node.next||node.yes||graph.start
    if(type==='question')Object.assign(common,{yes:next,no:node.no||graph.nodes.find(n=>n.type==='skip')?.id||graph.start,question:getQuestionHints(lang)[0]})
    else if(type!=='stop')common.next=next
    change({...graph,nodes:graph.nodes.map(n=>n.id===node.id?common:n)})
  }
  async function save(){
    if(!check.ok || busy)return
    const action=existing?{type:'workflow',id:existing.id,workflow:graph}:
      {type:'recruit',stats:person.stats,name:person.name,appearance:person.appearance,workflow:graph}
    const next=await act(action,{onError:fail})
    if(next) {
      setDraft(null)
      go(origin)
      alert(existing?t('saved'):t(next.team.includes(next.agents.at(-1).id)?'hiredReady':'hired',{name:person.name}))
    }
  }
  const full=graph.nodes.length>=MAX_NODES
  const toggleInsert=key=>{setInsert(key);open('add')}
  const message=error||check.errors[0]||check.warnings[0]
  return <main data-screen="workflow" className="sheet flow-page">
    <Header title={t('workflow')} resource={existing?false:'funds'} onBack={leave} number={existing?'':'02  /  02'}/>
    <div className="flow-base">
      <section className="flow-left">
        <div className="flow-tools">
          <button className="template-button" onClick={()=>open('templates')}><GitFork size={18}/>{t('wfTemplate')}<ChevronDown size={16}/></button>
          <span className="flex-fill"/><IconButton label={t('wfUndo')} icon={Undo2} onClick={()=>undo()} disabled={!history.past.length}/>
          <IconButton label={t('wfRedo')} icon={Redo2} onClick={()=>undo(true)} disabled={!history.future.length}/>
          <IconButton icon={LayoutGrid} label={t('wfLayout')} onClick={()=>change(arrange(graph),{fit:true})}/>
          <button className="add-node" onClick={()=>toggleInsert(exits[0]??null)} disabled={full}><Plus size={18}/>{t('wfAdd')}</button>
        </div>
        <div className="flow-paper no-select" {...canvas.bind}>
          <div className="flow-origin" style={canvas.transform}>
            <Wires nodes={diagram}/>
            {diagram.map((n,i)=><FlowNode key={n.id} node={n} index={i} start={graph.start===n.id} choose={choose}
              port={port} setPort={setPort} selected={node.id===n.id} zoom={canvas.view.zoom}
              move={point=>move(point?{id:n.id,point}:null)} commit={p=>{patch(n.id,p);move(null)}}/>)}
          </div>
          {port&&<button className="link-pop" onClick={()=>setPort(null)}><GitBranch size={16}/>{t('wfLink',{branch:t(branchTitle[port.key])})}<X size={16}/></button>}
        </div>
        <div className="flow-lower"><span>{t('wfLegend')}</span><Zoom canvas={canvas}/></div>
      </section>
      <aside className="flow-inspector">
        <div className="flow-settings" ref={side}>
          <div className="flow-owner"><Avatar person={person} size={50}/><div><h2>{person.name}</h2>
            <div><Zap size={14}/>{t('wfCost',{n:RULES.stamina})}</div></div></div>
          {!existing&&<>
            <p className="flow-pitch">{t('wfDefault',{skill,preset:t(presetTitle[recommended])})}</p>
            <button className="flow-suggest" onClick={()=>open('templates')}>
              <GitFork size={16}/>{t('wfRecommended')} · {skill} <ArrowRight size={14}/>{t(presetTitle[recommended])}<ChevronDown size={14}/>
            </button>
          </>}
          <div className="edit-caption">
            <span className="eyebrow"><Diamond size={14}/>{padded(graph.nodes.indexOf(node)+1)} / {padded(graph.nodes.length)}</span>
            <select value={node.type} aria-label={t('wfType')} onChange={e=>convert(e.target.value)}>
              {types.map(type=><option value={type} key={type}>{t(typeTitle[type])}</option>)}
            </select>
            <span className="flex-fill"/>
            <button className="make-start" aria-pressed={graph.start===node.id} onClick={()=>change({...graph,start:node.id})} disabled={graph.start===node.id}>
              <Flag size={14}/>{t(graph.start===node.id?'wfStart':'wfMakeStart')}</button>
            <IconButton icon={Trash2} label={t('wfDelete')} disabled={graph.nodes.length<2} onClick={()=>{
              const next=removeNode(graph,node.id);change(next,{fit:true});select(next.start)
            }}/>
          </div>
          <p className={'wf-desc '+node.type} id="node-help">{t(typeTitle[node.type]+'Help')}</p>
          {node.type==='question'&&<>
            <textarea name="question" rows="3" aria-describedby="node-help" value={node.question} aria-label={t('wfText')} placeholder={t('wfText')}
              onBlur={()=>{group.current=null}} maxLength={MAX_QUESTION}
              onChange={e=>patch(node.id,{question:e.target.value},{typing:node.id})}/>
            <div className="question-foot"><button className="text-link" onClick={()=>open('examples')}>{t('wfExamples')}<ChevronDown size={14}/></button><span className="flex-fill"/><small>{node.question.length} / {MAX_QUESTION}</small>
              <Dictate max={MAX_QUESTION} onUse={question=>patch(node.id,{question})}/></div>
          </>}
          {exits.map(key=><div key={key} className={'connection '+key}>
            <label htmlFor={'port-'+key}>{t(branchTitle[key])}<ArrowRight size={16}/></label>
            <select id={'port-'+key} data-testid={'port-'+key} value={node[key]||''} onChange={e=>patch(node.id,{[key]:e.target.value})}>
              <option value="">{t('wfEmpty')}</option>
              {graph.nodes.map(option=><option key={option.id} value={option.id}>{nodeName(graph,option.id,t)}</option>)}
            </select>
            <IconButton icon={Plus} label={t('wfInsert',{branch:t(branchTitle[key])})} onClick={()=>toggleInsert(key)} disabled={full}/>
          </div>)}
        </div>
        <div className="flow-actions">
          {message?<Feedback text={message}/>:<p><CheckCircle2 size={16}/>{t('wfValid')}<span>{t('wfNodes',{n:graph.nodes.length,max:MAX_NODES})}</span></p>}
          <div><button className="outline" disabled={!check.ok} onClick={()=>open('trial')} data-testid="trial"><Play size={16}/>{t('wfTrial')}</button>
            <Primary data-testid="save-flow" arrow={false} icon={CheckCircle2} onClick={save} disabled={busy||!check.ok}>
              {t(busy?'saving':existing?'saveFlow':'hireFor',{price})}</Primary></div>
        </div>
      </aside>
    </div>
    {modal==='templates'&&<Dialog icon={GitFork} title={t('wfTemplate')} onClose={()=>open(null)}>
      <p className="muted">{t('wfIntro')}</p>
      <div className="flow-list">{[recommended,...Object.keys(presetTitle).filter(id=>id!==recommended)].map(id=>
        <button key={id} onClick={()=>{change(createWorkflow(id,lang),{fit:true});select('a');open(null)}}>
          <strong>{t(presetTitle[id])}{id===recommended&&<small>{t('wfRecommended')}</small>}</strong>
          <span>{createWorkflow(id,lang).nodes[0].question}</span>
        </button>)}</div>
    </Dialog>}
    {modal==='examples'&&<Dialog title={t('wfExamples')} icon={HelpCircle} onClose={()=>open(null)}>
      <div className="flow-list examples">{getQuestionHints(lang).map(q=>
        <button key={q} onClick={()=>{patch(node.id,{question:q});open(null)}}>{q}</button>)}</div>
    </Dialog>}
    {modal==='add'&&<Dialog icon={ArrowDownToLine} title={t('wfAdd')} onClose={()=>open(null)}>
      {!!exits.length&&<label className="insert-branch">{t('wfOutput')}<select value={inserting} onChange={e=>setInsert(e.target.value)}>
        {exits.map(key=><option value={key} key={key}>{nodeName(graph,node.id,t)} · {t(branchTitle[key])}</option>)}</select></label>}
      <div className="flow-list">{types.map(type=><button key={type} onClick={()=>add(type)}><strong>{t(typeTitle[type])}</strong><span>{t(typeTitle[type]+'Help')}</span></button>)}</div>
    </Dialog>}
    {modal==='trial'&&<Trial graph={graph} person={person} onClose={()=>open(null)}/>}
    {modal==='discard'&&<Dialog title={t('wfDiscard')} onClose={()=>open(null)}>
      <p>{t('wfDiscardHint')}</p><div className="button-row"><button className="outline" onClick={()=>open(null)}>{t('cancel')}</button>
        <Primary onClick={back}>{t('wfLeave')}</Primary></div>
    </Dialog>}
  </main>
}

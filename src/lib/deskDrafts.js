import { APPEARANCES, RULES, SKILLS, current, sumStats, validStats } from '../game/rules.js'
import { isId, validScore } from '../agent/shared.js'
import { MAX_MESSAGE, MAX_NODES, MAX_QUESTION } from '../agent/workflow.js'
import {cardFor} from '../game/thoughts.js'
import { clampNode } from '../game/flowLayout.js'

// These values are conveniences for a tab reload, never an authority on a
// person's skills, affordability, evidence or the currently running workflow.
const paperKey='td.inquiry.v1'
const editorKey='td.editor.v1'
function read(key){
  try { return JSON.parse(sessionStorage.getItem(key)) }
  catch { return null }
}
function save(key,values){
  try {
    if(values)sessionStorage.setItem(key,JSON.stringify(values))
    else sessionStorage.removeItem(key)
  } catch { /* Private browsing may disallow session storage. */ }
}
export function dropEditor(){ save(editorKey,null) }
export function clearDrafts(){ dropEditor();save(paperKey,null) }

const scope=({user,game})=>[user.id,game.caseId,game.caseId==='job'?game.jobNo:0].join('/')
export function savePaper(data,{question,statement,selected}) {
  if(!data?.user||current(data.game).ending||!(question||statement||selected.length)){
    save(paperKey,null)
    return
  }
  save(paperKey,{scope:scope(data),question,statement,selected})
}
export function readPaper(data){
  const entry=read(paperKey)
  if(!data?.user||entry?.scope!==scope(data)||current(data.game).ending)return null
  const record=current(data.game)
  const ids=Array.isArray(entry.selected)?entry.selected:[]
  const clean=(value,max)=>typeof value==='string'?value.slice(0,max):''
  return {
    question:clean(entry.question,MAX_MESSAGE),
    statement:clean(entry.statement,RULES.statementLength),
    selected:[...new Set(ids.filter(id=>typeof id==='string'&&cardFor(record,id)&&!cardFor(record,id).archived))],
  }
}

// Editors can contain a question without text or an intentionally disconnected
// exit. Restore those *draft* states for correction, but stay strict on shape.
// They pass through full graph validation again on both save boundaries.
function graphDraft(graph) {
  if(!Array.isArray(graph?.nodes)||!graph.nodes.length||graph.nodes.length>MAX_NODES)return false
  const ids=new Set(graph.nodes.map(n=>n?.id))
  if(ids.size!==graph.nodes.length||!ids.has(graph.start))return false
  const edge=id=>id===''||ids.has(id)
  return graph.nodes.every(n=>{
    if(!isId(n?.id))return false
    const {x,y}=clampNode(n.x,n.y)
    if(n.x!==x||n.y!==y)return false
    if(n.type==='question')return typeof n.question==='string'&&n.question.length<=MAX_QUESTION&&edge(n.yes)&&edge(n.no)
    if(n.type==='stop')return true
    return (n.type==='collect'||n.type==='skip')&&edge(n.next)
  })
}
export function saveEditor({user,version},{page,origin,editId=null,draft}){
  save(editorKey,{owner:user.id,version,page,origin,editId,draft})
}
export function readEditor(data){
  const e=read(editorKey)
  if(!data?.user||e?.owner!==data.user.id||e.version!==data.version||data.game.live)return null
  const {page,origin,editId,draft}=e
  if(!['hire','workflow'].includes(page)||!['hub','crew'].includes(origin))return null
  if(!draft||draft.workflow!==undefined&&!graphDraft(draft.workflow))return null
  if(editId!==null){
    if(page!=='workflow'||!data.game.agents.some(a=>a.id===editId))return null
    return {page,origin,editId,draft:{workflow:draft.workflow}}
  }
  const {name,appearance,stats,workflow}=draft
  if(!APPEARANCES.includes(appearance)||!SKILLS.every(k=>validScore(stats?.[k]))||sumStats(stats)>RULES.points)return null
  if(name!==null&&(typeof name!=='string'||name.length>RULES.nameLength))return null
  if(page==='workflow'&&(!validStats(stats)||!name?.trim()))return null
  return {page,origin,editId:null,draft:{name,appearance,stats,workflow}}
}

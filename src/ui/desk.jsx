import { createContext,useCallback,useContext,useEffect,useRef,useState } from 'react'
import {useTranslation} from 'react-i18next'
import {readPreference,persist} from '../locale/i18n.js'
import {request} from '../lib/api.js'
import {clearDrafts,dropEditor,readEditor,readPaper,savePaper} from '../lib/deskDrafts.js'
import {audioSettings,foundSound} from '../lib/audio.js'
import {current} from '../game/rules.js'
import {onBoard} from '../game/thoughts.js'
import {sameCards} from '../game/guide.js'

const Desk=createContext(null)
export const useDesk = () => useContext(Desk)
const defaultSettings={firstPerson:true,sound:true,volume:34,graphics:'webgl',ai:'model',reduced:false}
function routeFor(session) {
  if(!session?.user)return 'title'
  if(!session.game.agents.length)return 'hire'
  if(session.game.live)return 'field'
  return 'hub'
}
function remember(user,page) {
  try {
    if(user)sessionStorage.setItem('mist.route',JSON.stringify([user.id,page]))
    else sessionStorage.removeItem('mist.route')
  } catch { /* browser storage is optional */ }
}
function restore(data,editor) {
  if(!data.user)return 'title'
  let saved
  try {saved=JSON.parse(sessionStorage.getItem('mist.route'))} catch {return 'title'}
  if(!Array.isArray(saved) || saved[0]!==data.user.id)return 'title'
  const route=routeFor(data)
  if(editor && editor.page===saved[1])return editor.page
  if(saved[1]==='title')return 'title'
  if(['hub','field'].includes(route) && saved[1]==='board')return 'board'
  if(route==='hub' && ['crew','report','cases'].includes(saved[1]))return saved[1]
  return route
}
export function DeskProvider({children}) {
  const {t,i18n}=useTranslation()
  const lang=i18n.language
  const [data,setData]=useState(null)
  const [page,setPage]=useState('title')
  const [overlay,setOverlay]=useState(null)
  const [busy,setBusy]=useState(false)
  const [thinking,setThinking]=useState(false)
  const [notice,setNotice]=useState(null)
  const [offline,setOffline]=useState(false)
  const [settings,updateSettings]=useState(()=>({...defaultSettings,...readPreference('settings',{})}))
  const [editId,setEditId]=useState(null)
  const [draft,setDraft]=useState(null)
  const [origin,setOrigin]=useState('hub')
  const [question,setQuestion]=useState('')
  const [reportDraft,setReportDraft]=useState('')
  const [selected,setSelected]=useState([])
  const [openNote,setOpenNote]=useState(null)
  const [boardView,setBoardView]=useState(null)
  const [fieldFocus,pointField]=useState(null)
  const snapshot=useRef(null)
  const lock=useRef(false)
  const queue=useRef(Promise.resolve())
  const working=useRef(0)
  const auto=useRef(null)
  const timer=useRef(null)
  const game=data?.game
  const record=game?current(game):null
  const alert=useCallback((text,kind='info')=>{
    clearTimeout(timer.current)
    setNotice({text,kind})
    timer.current=setTimeout(()=>setNotice(null),kind==='error'?5300:3050)
  },[])
  const errorText=useCallback(e=>e.detail || t('error_'+(e.error??'network'),{defaultValue:t('error_invalid')}),[t])
  const preference=useCallback((key,value)=>{
    updateSettings(prev=>{
      const next={...prev,[key]:value}
      persist('settings',next)
      return next
    })
  },[])
  useEffect(()=>{
    document.documentElement.dataset.motion=settings.reduced?'reduce':'full'
    audioSettings(settings.sound,settings.volume,game?.live?.sceneId)
  },[settings,game?.live?.sceneId])

  useEffect(()=>{
    if(data)savePaper(data,{question,statement:reportDraft,selected})
  },[data,question,reportDraft,selected])

  const go=useCallback(dest=>{
    if(!['hire','workflow'].includes(dest))dropEditor()
    setPage(dest)
    remember(snapshot.current?.user,dest)
    setOverlay(null)
    setNotice(null)
    requestAnimationFrame(()=>document.querySelector('[data-screen]:not([hidden]) h1[tabindex="-1"]')?.focus({preventScroll:true}))
  },[])
  const adopt=useCallback(next=>{
    const previous=snapshot.current
    if(!next.user || previous&&next.user?.id!==previous.user?.id)clearDrafts()
    if(next.user?.id!==previous?.user?.id || next.game?.caseId!==previous?.game?.caseId ||
      next.game?.jobNo!==previous?.game?.jobNo) {
      setQuestion('');setReportDraft('');setSelected([]);setOpenNote(null);setBoardView(null);setDraft(null);setEditId(null);setOrigin('hub');pointField(null)
    }else if(next.game){
      const shown=onBoard(current(next.game))
      setSelected(old=>old.every(id=>shown.includes(id))?old:old.filter(id=>shown.includes(id)))
    }
    snapshot.current=next
    setData(next)
    setOffline(false)
  },[])
  const connect=useCallback(async(initial=true)=>{
    try {
      const session=await request('session')
      adopt(session)
      if(initial){
        const paper=readPaper(session)
        if(paper){
          setQuestion(paper.question);setReportDraft(paper.statement);setSelected(paper.selected)
          const last=current(session.game).notes[0]
          if(last&&!sameCards(paper.selected,last.inputs??last.ids))setOpenNote(false)
        }
        const editor=readEditor(session)
        const dest=restore(session,editor)
        if(editor&&dest===editor.page){
          setDraft(editor.draft);setOrigin(editor.origin);setEditId(editor.editId)
        }
        go(dest)
      }
      return session
    } catch {
      setOffline(true)
      return null
    }
  },[adopt,go])
  useEffect(()=>{void connect()},[connect])
  const auth=async(path,values={})=>{
    if(lock.current)return
    lock.current=true
    setBusy(true)
    try {
      await queue.current
      const next=await request(path,{...values,owner:snapshot.current?.user?.id})
      adopt(next)
      go(path==='claim'?page:routeFor(next))
      return next
    } catch(e) {
      if(e.error==='conflict' || e.error==='expired')await connect()
      throw e
    } finally {lock.current=false;setBusy(false)}
  }
  const pauseAgent=useCallback(()=>auto.current?.abort(),[])
  function act(action, {silent=false,onError}={}) {
    const ticking=action.type==='tick'
    const owner=snapshot.current?.user?.id
    if(ticking && (working.current || lock.current))return Promise.resolve(null)
    if(!ticking && working.current && auto.current)auto.current.abort()
    if(!ticking && lock.current)return Promise.resolve(null)
    working.current++
    if(ticking)setThinking(true)
    else setBusy(true)
    const run=async()=>{
      const before=snapshot.current
      if(before?.user?.id!==owner)return null
      const controller=new AbortController()
      const timeout=setTimeout(()=>controller.abort('timeout'),34000)
      if(ticking&&!action.manual)auto.current=controller
      const envelope={action,requestId:crypto.randomUUID(),version:before.version,lang,owner,mode:settings.ai}
      try {
        let next
        try {next=await request('act',envelope,controller.signal)}
        catch(e) {
          if(e.error || controller.signal.aborted)throw e
          next=await request('act',envelope,controller.signal)
        }
        if(snapshot.current?.user?.id!==owner)return null
        if(Object.keys(current(next.game).found).length>Object.keys(current(before.game).found).length &&
          next.game.caseId===before.game.caseId)foundSound()
        adopt(next)
        return next.game
      } catch(e) {
        if(controller.signal.aborted && controller.signal.reason!=='timeout')return null
        if(e.error==='conflict' || e.error==='expired') {
          const fresh=await connect(false)
          if(fresh && (fresh.user?.id!==owner || !!fresh.game?.live!==!!before.game.live ||
            fresh.game?.caseId!==before.game.caseId || fresh.game?.jobNo!==before.game.jobNo ||
            fresh.game?.agents.length!==before.game.agents.length))go(routeFor(fresh))
        }
        const message=errorText(e)
        if(onError)onError(message)
        if(!silent && !onError)alert(message,'error')
        return null
      } finally {
        if(ticking)auto.current=null
        clearTimeout(timeout)
      }
    }
    const result=queue.current.then(run)
    queue.current=result.catch(()=>null)
    return result.finally(()=>{
      working.current--
      if(ticking)setThinking(false)
      if(!working.current)setBusy(false)
    })
  }
  function hire(from='crew') {
    setDraft(null);setOrigin(from);setEditId(null);go('hire')
  }
  function editGraph(id,from='crew') {setEditId(id);setDraft(null);setOrigin(from);go('workflow')}
  function back() {
    if(overlay){setOverlay(null);return}
    if(page==='board')go(game.live?'field':'hub')
    else if(page==='hire')go(game.agents.length?origin:'title')
    else if(page==='workflow')go(editId?origin:'hire')
    else if(page==='hub')go('title')
    else if(page==='field')setOverlay('leave')
    else if(page!=='title')go('hub')
  }
  useEffect(()=>{
    function key(e){
      if(e.defaultPrevented||e.key!=='Escape'||overlay||document.querySelector('dialog[open]'))return
      if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)){
        document.activeElement.blur();return
      }
      back()
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  return <Desk.Provider value={{t,lang,i18n,data,game,record,user:data?.user,go,page,overlay,setOverlay,offline,
    busy,thinking,act,pauseAgent,alert,notice,setNotice,settings,preference,auth,errorText,back,connect,
    fieldFocus,pointField,draft,setDraft,editId,editGraph,hire,origin,question,setQuestion,reportDraft,setReportDraft,selected,setSelected,openNote,setOpenNote,boardView,setBoardView}}>
    {children}
  </Desk.Provider>
}

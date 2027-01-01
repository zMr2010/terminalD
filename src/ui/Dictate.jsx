import {useEffect,useRef,useState} from 'react'
import {LoaderCircle,Mic,Square} from 'lucide-react'
import {useDesk} from './desk.jsx'
import {Dialog,Feedback,IconButton,Primary} from './common.jsx'
import {hasMic,recorder,transcribe} from '../lib/voice.js'
import {setListening} from '../lib/audio.js'

export function Dictate({onUse,max=240,disabled=false,className=''}) {
  const {t}=useDesk()
  const [open,show]=useState(false)
  return <>
    <IconButton className={'mic '+className} icon={Mic} data-testid="dictate" label={t('dictate')} disabled={disabled} onClick={()=>show(true)}/>
    {open&&<MicDialog onClose={()=>show(false)} onUse={onUse} max={max}/>}
  </>
}
function MicDialog({onClose,onUse,max}){
  const {lang,user,t,data}=useDesk()
  const [step,setStep]=useState('ready')
  const [error,fail]=useState('')
  const [seconds,count]=useState(0)
  const [result,edit]=useState('')
  const rec=useRef(null)
  const cancelled=useRef(false)
  const controller=useRef(null)
  const blocked=!data.speech?'error_speechUnavailable':!hasMic()?'noMic':null
  useEffect(()=>{
    cancelled.current=false
    const hidden=()=>{if(document.hidden)onClose()}
    document.addEventListener('visibilitychange',hidden)
    return ()=>{
      cancelled.current=true
      document.removeEventListener('visibilitychange',hidden)
      rec.current?.close()
      controller.current?.abort()
      setListening(false)
    }
  },[])
  useEffect(()=>{
    if(step!=='recording')return
    const timer=setInterval(()=>count(old=>Math.min(old+1,20)),1000)
    return ()=>clearInterval(timer)
  },[step])
  function issue(code) {
    setListening(false)
    if(cancelled.current)return
    setStep('ready');fail(code)
  }
  async function process(blob) {
    setListening(false)
    if(cancelled.current)return
    if(blob.size<3200)return issue('noAudio')
    setStep('dictating')
    controller.current=new AbortController()
    const timer=setTimeout(()=>controller.current.abort(),36000)
    try{
      const text=await transcribe(blob,lang,user.id,controller.current.signal)
      if(cancelled.current)return
      if(!text?.trim())return issue('noAudio')
      edit(text.trim());setStep('review')
    }catch(e){
      issue(e.name==='AbortError'?'error_speechTimeout':e.error?'error_'+e.error:'error_speechFailed')
    }finally{clearTimeout(timer)}
  }
  function begin(){
    fail('');count(0);setStep('microphone')
    setListening(true)
    rec.current=recorder({
      onReady:()=>setStep('recording'),onEnd:process,
      onError:e=>issue(e.name==='NotAllowedError'?'micAccess':e.message==='noAudio'?'noAudio':'noMic'),
    })
  }
  const loading=step==='dictating'||step==='microphone'
  return <Dialog icon={Mic} title={t(step==='review'?'speechResult':'dictate')} onClose={onClose} className="mic-dialog">
    <p className="muted">{t(blocked||'voiceHelp')}</p>
    {loading&&<p role="status"><LoaderCircle className="spin" size={20}/>{t(step)}</p>}
    {step==='recording'&&<p className="mic-progress" role="status"><Mic size={19}/>{t('recording',{n:seconds})}<progress value={seconds} max={20}/></p>}
    {step==='review'&&<textarea aria-label={t('speechResult')} rows={3} value={result} onChange={e=>edit(e.target.value)}/>}
    <Feedback text={error?t(error):result.length>max?t('limitedText',{n:max}):''}/>
    <div className="button-row">
      <button type="button" className="outline" onClick={onClose}>{t(blocked?'close':'cancel')}</button>
      {!blocked&&step==='ready'&&<Primary type="button" data-testid="start-mic" icon={Mic} onClick={begin}>{t('micConfirm')}</Primary>}
      {step==='recording'&&<Primary type="button" data-testid="stop-mic" icon={Square} onClick={()=>rec.current?.finish()}>{t('micStop')}</Primary>}
      {step==='review'&&<Primary type="button" data-testid="accept-mic" onClick={()=>{onUse(result.trim());onClose()}}
        disabled={!result.trim()||result.length>max}>{t('addText')}</Primary>}
    </div>
  </Dialog>
}

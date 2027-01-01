export function hasMic(){
  return !!(navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode && window.AudioContext)
}

export function recorder({onReady,onEnd,onError}){
  let active=true
  let stream,node,context,input,timer
  const chunks=[]
  const close=()=>{
    active=false
    clearTimeout(timer)
    if(node){node.port.onmessage=null;node.port.close();node.disconnect()}
    input?.disconnect()
    stream?.getTracks().forEach(track=>track.stop())
    if(context&&context.state!=='closed')context.close().catch(()=>{})
    chunks.length=0
  }
  const fail=e=>{
    if(!active)return
    close()
    onError(e)
  }
  function finish(){
    if(!active || !node)return
    node.port.postMessage('finish')
    clearTimeout(timer)
    timer=setTimeout(()=>fail(new Error('noAudio')),1500)
  }
  async function begin(){
    try{
      if(!hasMic())throw new Error('noMic')
      context=new AudioContext()
      const resume=context.resume()
      stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false})
      if(!active){stream.getTracks().forEach(track=>track.stop());return}
      await resume
      await context.audioWorklet.addModule('/voice-input.js')
      if(!active)return
      node=new AudioWorkletNode(context,'voice-input',{channelCount:1,channelCountMode:'explicit',outputChannelCount:[1]})
      node.onprocessorerror=fail
      node.port.onmessage=({data})=>{
        if(!active)return
        if(data.bytes.byteLength)chunks.push(data.bytes)
        if(data.done){
          const blob=new Blob(chunks,{type:'application/octet-stream'})
          close()
          onEnd(blob)
        }
      }
      stream.getAudioTracks().forEach(track=>track.addEventListener('ended',finish))
      input=context.createMediaStreamSource(stream)
      input.connect(node).connect(context.destination)
      timer=setTimeout(finish,20100)
      onReady()
    }catch(e){fail(e)}
  }
  void begin()
  return {close,finish}
}

export async function transcribe(blob,lang,owner,signal) {
  const res=await fetch('/api/dictate',{method:'POST',body:blob,credentials:'same-origin',cache:'no-store',signal,
    headers:{'Content-Type':'application/octet-stream','X-Desk-Id':owner,'X-Speech-Lang':lang}})
  const data=await res.json()
  if(!res.ok)throw Object.assign(new Error(data.error),data)
  return data.text
}

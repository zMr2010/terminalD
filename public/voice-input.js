// Microphone input is never copied to the output. The main thread receives
// at most 20 seconds of mono PCM and explicitly ends this worklet on close.
class VoiceInput extends AudioWorkletProcessor {
  constructor(){
    super()
    this.ratio=sampleRate/16000
    this.position=0
    this.count=0
    this.raw=0
    this.sum=0
    this.frames=0
    this.pcm=new ArrayBuffer(3200)
    this.view=new DataView(this.pcm)
    this.stopped=false
    this.port.onmessage=e=>{if(e.data==='finish')this.flush(true)}
  }
  flush(done) {
    if(this.stopped)return
    const bytes=this.pcm.slice(0,this.position*2)
    this.port.postMessage({bytes,done},[bytes])
    this.position=0
    this.stopped=done
  }
  process(inputs) {
    if(this.stopped)return false
    const input=inputs[0]?.[0]
    if(!input)return true
    for(let i=0;i<input.length;i++){
      this.sum+=input[i]
      this.frames++
      this.raw++
      if(this.raw<Math.round((this.count+1)*this.ratio))continue
      const v=Math.max(-1,Math.min(1,this.sum/this.frames))
      this.view.setInt16(this.position*2,Math.round(v*(v<0?32768:32767)),true)
      this.position++
      this.count++
      this.sum=0
      this.frames=0
      if(this.position===1600)this.flush(this.count>=320000)
      if(this.stopped)return false
    }
    return true
  }
}
registerProcessor('voice-input',VoiceInput)

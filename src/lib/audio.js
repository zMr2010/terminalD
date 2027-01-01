import {createTheaterAudio} from '../game/theaterAudio.js'
const fx=createTheaterAudio()
let playing=false
let enabled=false
let unlocked=false
let listening=false
let music
function update(){
  const active=enabled && !listening && !document.hidden && unlocked
  fx.setEnabled(enabled&&!listening)
  fx.setActive(!document.hidden)
  if(!active) {
    music?.pause()
    playing=false
    return
  }
  if(!playing){
    fx.unlock()
    playing=true
    music.play().catch(()=>{playing=false})
  }
}
export function audioSettings(sound,volume,scene) {
  if(!music){
    music=new Audio('/audio/elm.mp3')
    music.loop=true
    music.preload='none'
    document.addEventListener('visibilitychange',update)
    const wake=()=>{unlocked=true;update()}
    document.addEventListener('pointerdown',wake)
    document.addEventListener('keydown',wake)
    document.addEventListener('click',e=>{if(e.target.closest('button:not([disabled])'))fx.cue('confirm')})
  }
  enabled=sound
  music.volume=volume/100
  fx.setScene(scene==='tower'?'office':scene?'lobby':'office')
  update()
}
export function stepSound({phase,distance,sprinting}) {
  fx.step({gaitPhase:phase},{walking:true,distance,sprinting})
}
export function foundSound(){ fx.cue('discovery') }
export function setListening(value){listening=value;update()}

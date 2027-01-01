import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {Maximize,Minus,Plus} from 'lucide-react'
import {IconButton} from './common.jsx'
import {useDesk} from './desk.jsx'

export function limit(value,min,max){return Math.max(min,Math.min(max,value))}
export function bounds(points,w,h) {
  if(!points.length)return {x:0,y:0,width:w,height:h}
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
  const x=Math.min(...xs),y=Math.min(...ys)
  return {x,y,width:Math.max(...xs)-x+w,height:Math.max(...ys)-y+h}
}
function framed(rect,area,space,maxZoom=1) {
  const inset=Math.min(space,rect.height*.14,rect.width*.11)
  const zoom=limit(Math.min((rect.width-inset*2)/area.width,(rect.height-inset*2)/area.height),.11,maxZoom)
  return {x:rect.width/2-(area.x+area.width/2)*zoom,y:rect.height/2-(area.y+area.height/2)*zoom,zoom}
}
function around(old,zoom,from,to=from){
  const scale=zoom/old.zoom
  return {x:to.x-(from.x-old.x)*scale,y:to.y-(from.y-old.y)*scale,zoom}
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const center=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})

// A single transform is shared by paper, paths, input hit boxes and the minimap.
// The saved coordinates never depend on CSS pixels, device scale or current zoom.
export function useCanvas({area,space=46,maxZoom=1,initial=null,save}) {
  const root=useRef(null)
  const viewRef=useRef(initial)
  const [view,setView]=useState(initial??{x:0,y:0,zoom:1})
  const points=useRef(new Map())
  const update=useCallback(value=>{
    viewRef.current=value
    setView(value)
    save?.(value)
  },[save])
  const fit=()=>{
    if(root.current)update(framed(root.current.getBoundingClientRect(),area,space,maxZoom))
  }
  const zoomBy=useCallback((factor,point)=>{
    const v=viewRef.current
    const rect=root.current?.getBoundingClientRect()
    if(!v||!rect)return
    update(around(v,limit(v.zoom*factor,.11,2),point??{x:rect.width/2,y:rect.height/2}))
  },[update])
  const showPoint=(x,y,zoom=Math.max(.85,view.zoom))=>{
    const rect=root.current?.getBoundingClientRect()
    if(rect)update({x:rect.width/2-x*zoom,y:rect.height/2-y*zoom,zoom})
  }
  const fitNow=useRef(fit)
  fitNow.current=fit
  useLayoutEffect(()=>{
    const el=root.current
    if(!el)return
    let size=el.getBoundingClientRect()
    if(!initial)fitNow.current()
    const observer=new ResizeObserver(()=>{
      const rect=el.getBoundingClientRect()
      if(rect.width>0&&rect.height>0&&(Math.abs(size.width-rect.width)>2||Math.abs(size.height-rect.height)>2)){
        size=rect
        fitNow.current()
      }
    })
    observer.observe(el)
    return ()=>observer.disconnect()
  },[])
  useEffect(()=>{
    const el=root.current
    if(!el)return
    const wheel=e=>{
      if(e.target.closest('[data-tools]'))return
      e.preventDefault()
      const rect=el.getBoundingClientRect()
      zoomBy(Math.exp(-limit(e.deltaY,-150,150)*.0026),{x:e.clientX-rect.x,y:e.clientY-rect.y})
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
  },[zoomBy])
  const point=e=>{
    const rect=root.current.getBoundingClientRect()
    return {x:e.clientX-rect.x,y:e.clientY-rect.y}
  }
  const stop=e=>points.current.delete(e.pointerId)
  const bind={
    ref:root,
    onPointerDown(e){
      if(e.button!==0||e.target.closest('button,[data-item],[data-tools]'))return
      e.currentTarget.setPointerCapture(e.pointerId)
      points.current.set(e.pointerId,point(e))
    },
    onPointerMove(e){
      const active=points.current
      if(!active.has(e.pointerId))return
      const before=[...active.values()]
      active.set(e.pointerId,point(e))
      const after=[...active.values()]
      const v=viewRef.current
      if(before.length===1)update(around(v,v.zoom,before[0],after[0]))
      if(before.length===2){
        const z=limit(v.zoom*dist(...after)/Math.max(1,dist(...before)),.11,2)
        update(around(v,z,center(...before),center(...after)))
      }
    },
    onPointerUp:stop,onPointerCancel:stop,onLostPointerCapture:stop,
  }
  const transform={transform:'translate('+view.x+'px,'+view.y+'px) scale('+view.zoom+')',transformOrigin:'0 0'}
  return {bind,transform,view,fit,zoomBy,showPoint}
}
export function Zoom({canvas,children}) {
  const {t}=useDesk()
  return <div data-tools className="zoom-tools">{children}
    <IconButton label={t('zoomOut')} icon={Minus} onClick={()=>canvas.zoomBy(.8)}/>
    <span>{Math.round(canvas.view.zoom*100)}%</span>
    <IconButton label={t('zoomIn')} icon={Plus} onClick={()=>canvas.zoomBy(1.25)}/>
    <IconButton label={t('fit')} icon={Maximize} onClick={canvas.fit}/>
  </div>
}

// A pointer release after motion commits the drag. Native clicks are left
// intact for a tap, screen reader or keyboard activation.
export function useDrag({zoom,point,clamp,move,commit,disabled=false}) {
  const drag=useRef(null)
  const moved=useRef(false)
  function finish(e,cancel=false) {
    const d=drag.current
    if(!d || d.id!==e.pointerId)return
    drag.current=null
    if(moved.current){
      if(cancel)move(null)
      else commit(d.current)
    }
  }
  return {
    onPointerDown(e) {
      moved.current=false
      if(disabled||!e.isPrimary||e.button!==0||e.target.closest('[data-guard]'))return
      drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,point}
      e.target.closest('button')?.setPointerCapture(e.pointerId)
    },
    onPointerMove(e) {
      const d=drag.current
      if(!d||d.id!==e.pointerId)return
      const dx=e.clientX-d.x,dy=e.clientY-d.y
      if(!moved.current&&Math.hypot(dx,dy)<5)return
      moved.current=true
      d.current=clamp(d.point.x+dx/zoom,d.point.y+dy/zoom)
      move(d.current)
    },
    onPointerUp:e=>finish(e),onPointerCancel:e=>finish(e,true),onLostPointerCapture:e=>finish(e,true),
    onClickCapture:e=>{
      if(moved.current&&e.detail!==0){e.stopPropagation();e.preventDefault()}
      moved.current=false
    },
  }
}

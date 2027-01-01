import {hasGraphics} from '../lib/graphics.js'
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Euler, Quaternion, Vector3 } from 'three'
import { Hand, MoveHorizontal, Pause, Play, RotateCcw, RotateCw, ScanFace, UserRound } from 'lucide-react'
import Detective from './Detective.jsx'
import { isolateGlove } from './focus.js'
import './preview.css'

const copy = {
  zh: {
    lens: '取景', views: ['全身', '面部', '手套'], movement: '动作', poses: ['待机', '步行', '跑步', '观察', '取证'],
    drag: '拖动旋转', keys: '可拖动或按方向键旋转，Home 键复位', model: '角色模型',
    left: '向左旋转', right: '向右旋转', reset: '复位', pause: '暂停动作', play: '播放动作', loading: '载入角色…',
  },
  en: {
    lens: 'View', views: ['Full', 'Face', 'Glove'], movement: 'Motion', poses: ['Idle', 'Walk', 'Run', 'Observe', 'Inspect'],
    drag: 'Drag to rotate', keys: 'Drag or use arrow keys to rotate. Press Home to reset.', model: 'Character model',
    left: 'Rotate left', right: 'Rotate right', reset: 'Reset', pause: 'Pause motion', play: 'Play motion', loading: 'Loading model…',
  },
}

const actions = [{}, { speed: .5 }, { speed: 1 }, { observing: true }, { examining: true }]
const shots = [
  { icon: UserRound, yaw: -.27, pitch: .1, height: 1.91, width: 1.27 },
  { icon: ScanFace, yaw: .52, pitch: -.056, height: .522, width: .41 },
  { icon: Hand, yaw: -1.19, pitch: -.08, height: .266, width: .212 },
]
const cameraConfig = { near: .01, far: 10, position: [0, .875, 3] }
const renderer = { antialias: true, alpha: true }
const resolution = [1, 2]
class Boundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error) { this.props.onError?.(error) }
  render() { return this.state.failed ? null : this.props.children }
}

function Portrait({ appearance, view, orbit, motion, onReady, redraw }) {
  const actor = useRef(), key = useRef(), fill = useRef(), edge = useRef()
  const rig = useRef()
  const { camera, size, invalidate } = useThree()
  const target = useMemo(() => new Vector3(), [])
  const center = useMemo(() => new Vector3(), [])
  const angle = useMemo(() => new Euler(0, 0, 0, 'YXZ'), [])
  const direction = useMemo(() => new Quaternion(), [])
  const wrist = useMemo(() => new Quaternion(), [])

  useLayoutEffect(() => {
    const hand = actor.current.getObjectByName('Hand_R')
    rig.current = {
      head: actor.current.getObjectByName('Head'),
      hand, neutral: hand.getWorldQuaternion(new Quaternion()).invert(),
    }
    redraw.current = invalidate
    onReady(true)
    return () => { redraw.current = null }
  }, [appearance, onReady, redraw, invalidate])
  useLayoutEffect(() => {
    if (view === 2) return isolateGlove(actor.current)
  }, [appearance, view])
  useLayoutEffect(() => {
    const shot = shots[view]
    camera.zoom = Math.min(size.height / shot.height, size.width / shot.width)
    camera.updateProjectionMatrix()
    // In demand mode an input event may schedule a draw before React has
    // committed the new lens. Redraw after both camera and geometry changed.
    invalidate()
  }, [size, camera, view, appearance, invalidate])

  useFrame(() => {
    const { yaw, pitch } = orbit.current
    direction.setFromEuler(angle.set(-pitch, yaw, 0))
    if (view === 2) {
      // Undo wrist swing so the gloved hand stays centred even in a sprint.
      const { hand, neutral } = rig.current
      hand.getWorldQuaternion(wrist).multiply(neutral)
      target.set(0, -.07, .004).applyQuaternion(wrist).add(hand.getWorldPosition(center))
      direction.premultiply(wrist)
    } else if (view === 1) {
      rig.current.head.getWorldPosition(target)
      target.y += .041
    } else target.set(0, .865, 0)
    camera.quaternion.copy(direction)
    camera.position.set(0, 0, 3).applyQuaternion(direction).add(target)
    key.current.position.set(-3, 4, 4).applyQuaternion(direction)
    fill.current.position.set(3, 1, 4).applyQuaternion(direction)
    edge.current.position.set(2, 3, -3).applyQuaternion(direction)
  })
  return <>
    <group ref={actor}><Detective appearance={appearance} motion={motion}/></group>
    <hemisphereLight args={['#fffcf3', '#c5bcc2', 1.35]}/>
    <directionalLight ref={key} color="#ffefdc" intensity={2.18}/>
    <directionalLight ref={fill} color="#c1e4ff" intensity={.7}/>
    <directionalLight ref={edge} color="#fff0d5" intensity={2.06}/>
  </>
}

function Viewer({ appearance, lang, onError }) {
  const text = copy[lang] || copy.zh
  const [view, setView] = useState(0)
  const [action, setAction] = useState(0)
  const [ready, setReady] = useState(false)
  const [paused, setPaused] = useState(() => document.documentElement.dataset.motion === 'reduce' ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false)
  const motion = useMemo(() => ({ current: { ...actions[action], paused } }), [action, paused])
  const orbit = useRef({ yaw: shots[0].yaw, pitch: shots[0].pitch })
  const drag = useRef()
  const [drawing, setDrawing] = useState(false)
  const redraw = useRef()
  const pane = useRef()
  useEffect(() => {
    const node = pane.current
    const lost = () => onError?.(new Error('Preview context lost'))
    node.addEventListener('webglcontextlost', lost, true)
    return () => node.removeEventListener('webglcontextlost', lost, true)
  }, [onError])

  function rotate(dx = 0, dy = 0) {
    const limit = view === 2 ? .62 : .46
    const state = orbit.current
    state.yaw += dx
    state.pitch = Math.max(-limit, Math.min(limit, state.pitch + dy))
    redraw.current?.()
  }
  function reset(i = view) {
    const { yaw, pitch } = shots[i]
    orbit.current = { yaw, pitch }
    setView(i)
    redraw.current?.()
  }
  function start(e) {
    if (!e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
    setDrawing(true)
  }
  function move(e) {
    const last = drag.current
    if (last?.id !== e.pointerId) return
    const gain = Math.PI * 1.65 / Math.max(300, e.currentTarget.clientWidth)
    rotate((last.x - e.clientX) * gain, (e.clientY - last.y) * gain * .48)
    last.x = e.clientX
    last.y = e.clientY
  }
  function end(e) {
    if (drag.current?.id !== e.pointerId) return
    drag.current = null
    setDrawing(false)
  }
  function keyboard(e) {
    if (e.key === 'ArrowLeft') rotate(.32)
    else if (e.key === 'ArrowRight') rotate(-.32)
    else if (e.key === 'ArrowUp') rotate(0, -.12)
    else if (e.key === 'ArrowDown') rotate(0, .12)
    else if (e.key === 'Home') reset()
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  return <div className="actor-preview">
    <div className="actor-views" role="group" aria-label={text.lens}>
      {text.views.map((label, i) => {
        const Icon = shots[i].icon
        return <button type="button" key={i} aria-pressed={i === view} onClick={() => reset(i)}>
          <Icon size={16} aria-hidden="true"/>{label}
        </button>
      })}
    </div>
    <div className="actor-pane" ref={pane} tabIndex={0} role="group" aria-label={text.model + ' · ' + text.keys}
      data-dragging={drawing} data-view={view} onKeyDown={keyboard} onPointerDown={start}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <div className="actor-dial" aria-hidden="true"/>
      <Canvas orthographic flat camera={cameraConfig} gl={renderer} dpr={resolution} frameloop={paused ? 'demand' : 'always'}>
        <Suspense fallback={null}>
          <Portrait appearance={appearance} orbit={orbit} view={view} motion={motion} onReady={setReady} redraw={redraw}/>
        </Suspense>
      </Canvas>
      {!ready && <span className="actor-loading" role="status">{text.loading}</span>}
    </div>
    <div className="actor-orbit">
      <button type="button" title={text.left} aria-label={text.left} onClick={() => rotate(.5)}><RotateCcw size={16}/></button>
      <span><MoveHorizontal aria-hidden="true" size={16}/>{text.drag}</span>
      <button type="button" title={text.right} aria-label={text.right} onClick={() => rotate(-.5)}><RotateCw size={16}/></button>
      <button className="actor-reset" type="button" onClick={() => reset()}>{text.reset}</button>
    </div>
    <div className="actor-poses" role="group" aria-label={text.movement}>
      <button className="actor-play" type="button" title={paused ? text.play : text.pause}
        aria-label={paused ? text.play : text.pause} onClick={() => setPaused(value => !value)}>
        {paused ? <Play size={15} fill="currentColor"/> : <Pause size={15} fill="currentColor"/>}
      </button>
      {text.poses.map((label, i) =>
        <button type="button" key={i} aria-pressed={i === action} onClick={() => { setAction(i); setPaused(false) }}>
          {label}
        </button>)}
    </div>
  </div>
}

export default function Preview(props) {
  const [enabled] = useState(hasGraphics)
  useEffect(() => {
    if (!enabled) props.onError?.(new Error('WebGL 2 unavailable'))
  }, [enabled, props.onError])
  if (!enabled) return null
  return <Boundary key={props.appearance} onError={props.onError}><Viewer {...props}/></Boundary>
}

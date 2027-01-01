import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, useLoader } from '@react-three/fiber'
import { AdditiveBlending, Color, Vector3, TextureLoader } from 'three'
import Detective from '../actors/Detective.jsx'
import { ROOMS } from './navigation.js'
import { arrangeMarkers } from './markers.js'
import { createDirector, bindControls, goToSpot, companion, tick } from './director.js'
import { buildStation } from './station.js'
import { silverGlints } from './objects.js'
import { fullDetail, qualityFor } from './quality.js'
import { polishedFloor } from './light.js'
import { dice, disposeModel, softCircle } from './masonry.js'
import './world.css'

const plain = '#b9cdd5',
  observed = '#748ab8'
const shadowBounds = { left: -16, right: 16, top: 16, bottom: -16, near: 0.2, far: 64 }
const cameraConfig = { fov: 52, near: 0.055, far: 110, position: [0, 2.1, 9.4] }
const glConfig = { antialias: true, alpha: false, powerPreference: 'high-performance' }
const noItems = []
const labelWidth = (text) => Array.from(text).reduce((width, c) => width + (c.charCodeAt(0) > 255 ? 14 : 8), 22)
const words = {
  zh: { scene: '现场漫游', done: '已取证', go: '前往', view: '查看' },
  en: { scene: 'Explore scene', done: 'Filed', go: 'Visit', view: 'Inspect' },
}

class RenderBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    this.props.onError?.(error)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function Environment({ sceneId, caseId, quality }) {
  const city = useLoader(
    TextureLoader,
    import.meta.env.BASE_URL + 'art/' + (sceneId === 'tower' ? 'city-night' : 'city') + '.webp'
  )
  const model = useMemo(() => buildStation(sceneId, caseId, city, !quality.shadow), [sceneId, caseId, city, quality])
  useEffect(() => () => disposeModel(model), [model])
  const gl = useThree((state) => state.gl)
  const polish = useMemo(
    () => (quality.reflection ? polishedFloor(gl, ROOMS[sceneId], sceneId === 'tower') : null),
    [gl, sceneId, quality]
  )
  useEffect(
    () => () => {
      // R3F leaves primitives to their owner. Passing dispose={null} on this
      // object would replace Reflector.dispose and leak its render target.
      if (!polish) return
      polish.geometry.dispose()
      polish.dispose()
    },
    [polish]
  )
  return (
    <>
      <primitive object={model} />
      {polish && <primitive object={polish} />}
    </>
  )
}

function Dust({ director }) {
  const ref = useRef()
  const particles = useMemo(() => {
    const random = dice(23)
    return Float32Array.from({ length: 420 * 3 }, (_, i) => (i % 3 === 1 ? random() * 8 : random() * 15 - 7.5))
  }, [])
  useFrame(() => {
    const time = director.clock
    ref.current.position.set(0.14 * Math.cos(time * 0.24), 0.18 * Math.sin(time * 0.19), 0.22 * Math.sin(time * 0.09))
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" itemSize={3} count={particles.length / 3} array={particles} />
      </bufferGeometry>
      <pointsMaterial
        color="#ffdf9d"
        size={0.012}
        transparent
        opacity={0.56}
        blending={AdditiveBlending}
        depthWrite={false}
      />
    </points>
  )
}

function Foil({ director, reduced }) {
  const material = useRef()
  const glow = useMemo(softCircle, [])
  useEffect(() => () => glow.dispose(), [glow])
  useFrame(() => {
    material.current.opacity = reduced ? 0.77 : 0.71 + 0.19 * Math.cos(director.clock * 3.1)
  })
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" itemSize={3} count={silverGlints.length / 3} array={silverGlints} />
      </bufferGeometry>
      <pointsMaterial
        ref={material}
        map={glow}
        size={0.38}
        color="#9cdfff"
        transparent
        blending={AdditiveBlending}
        depthWrite={false}
      />
    </points>
  )
}

function Figure({ actor, appearance, guest, director, lowDetail }) {
  const ref = useRef()
  const shade = useMemo(softCircle, [])
  useEffect(() => () => shade.dispose(), [shade])
  useFrame(({ camera }) => {
    const [x, z] = actor.pos
    const root = ref.current
    root.position.set(x, 0, z)
    root.rotation.y = actor.yaw
    const gap = Math.hypot(x - camera.position.x, z - camera.position.z)
    const center =
      (x - camera.position.x) * camera.matrixWorld.elements[0] + (z - camera.position.z) * camera.matrixWorld.elements[2]
    // A follower can cut across the viewing frustum when the lens turns.
    // Cull them for that short crossing, never the clue or the detective.
    if (guest && director.firstPerson) {
      root.visible = gap > 0.77 && !(gap < 2.52 && Math.abs(center) < 0.49 && director.orbit.aim !== null)
    } else {
      root.visible = guest
        ? gap > 1.36 &&
          Math.hypot(x - director.player.pos[0], z - director.player.pos[1]) > 0.4 &&
          !(gap < director.orbit.radius - 0.43 && Math.abs(center) < 0.76)
        : gap > 0.55
    }
  }, -1)
  return (
    <group ref={ref}>
      <Detective appearance={appearance} motion={actor.motion} lowDetail={lowDetail} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <planeGeometry args={[1.48, 0.92]} />
        <meshBasicMaterial map={shade} color="#17161a" transparent opacity={0.83} depthWrite={false} />
      </mesh>
    </group>
  )
}

// Read layout on a HUD change, never once per frame. The stand-alone scene
// used in tests and the in-game field share the same marker layout routine.
function useHudBounds(viewport, director) {
  useLayoutEffect(() => {
    const world = viewport.current
    const hud = world.parentElement?.querySelector(':scope > .field-hud')
    if (!hud) return
    function measure() {
      const root = world.getBoundingClientRect()
      director.hud = Array.from(hud.children, (el) => el.getBoundingClientRect())
        .filter((rect) => rect.width > 0 && rect.height > 0)
        .map((rect) => ({
          left: rect.left - root.left,
          right: rect.right - root.left,
          top: rect.top - root.top,
          bottom: rect.bottom - root.top,
        }))
    }
    const resize = new ResizeObserver(measure)
    function observe() {
      resize.disconnect()
      resize.observe(hud)
      for (const el of hud.children) resize.observe(el)
      measure()
    }
    const children = new MutationObserver(observe)
    children.observe(hud, { childList: true })
    observe()
    return () => {
      resize.disconnect()
      children.disconnect()
      director.hud = []
    }
  }, [viewport, director])
}

function Handlers({ director: d, live, markers, quality }) {
  const { gl, camera } = useThree()
  const tower = d.room === ROOMS.tower
  const pin = useRef(),
    visible = useRef(false)
  const projector = useMemo(() => new Vector3(), [])
  const cool = useMemo(() => new Color(observed), [])
  const warm = useMemo(() => new Color(tower ? '#365073' : plain), [tower])
  useEffect(() => bindControls(d, live, camera, gl.domElement), [d, live, camera, gl])
  useFrame(({ scene, size, invalidate }, delta) => {
    const props = live.current
    tick(d, props, camera, delta)
    if (visible.current && !d.ready) {
      d.ready = true
      props.onReady?.()
    }
    if (!visible.current) invalidate()
    visible.current = true
    const { pin: target } = d
    pin.current.visible = !!target
    if (target) {
      pin.current.position.set(target[0], 0.022, target[1])
      pin.current.scale.setScalar(props.reduced ? 1 : 1 + 0.06 * Math.sin(d.clock * 6))
    }
    scene.fog.color.lerp(props.observing ? cool : warm, Math.min(1, delta * 6))
    const projected = d.hits.map(({ spot, anchor }) => {
      const v = projector.copy(anchor).project(camera)
      const label = Number(markers.current.get(spot.id)?.dataset.labelWidth)
      return { id: spot.id, x: (1 + v.x) * size.width * 0.5, y: (1 - v.y) * size.height * 0.5, z: v.z, label }
    })
    const placed = arrangeMarkers(projected, size.width, size.height, props.observing, d.near, d.hud)
    for (const [id, element] of markers.current) {
      const marker = placed.find((p) => p.id === id)
      if (element.hidden === !!marker) element.hidden = !marker
      if (!marker) continue
      const { x, y, side, edge, compact } = marker
      const xy = Math.round(x) + 'px,' + Math.round(y) + 'px'
      if (element.dataset.xy !== xy) {
        element.dataset.xy = xy
        element.style.transform = 'translate3d(' + xy + ',0) translate(-50%,-50%)'
      }
      const near = id === d.near
      if (element.dataset.near !== String(near)) element.dataset.near = String(near)
      if (element.dataset.side !== side) element.dataset.side = side
      if (element.dataset.edge !== edge) element.dataset.edge = edge
      if (element.dataset.compact !== String(compact)) element.dataset.compact = String(compact)
    }
  }, -2)
  return (
    <>
      <color attach="background" args={[plain]} />
      <fogExp2 attach="fog" args={[tower ? '#365073' : plain, tower ? 0.038 : 0.032]} />
      <hemisphereLight
        color={tower ? '#adc9ff' : '#d3e7ff'}
        groundColor={tower ? '#b8917d' : '#a39487'}
        intensity={tower ? 1.39 : 1.75}
      />
      <directionalLight
        position={tower ? [-28, 10, -7] : [15, 20, -11]}
        intensity={tower ? 3.1 : 2.37}
        color={tower ? '#8bb6ff' : '#fff2cf'}
        castShadow={!!quality.shadow}
        shadow-mapSize={[quality.shadow, quality.shadow]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.024}
      >
        <orthographicCamera attach="shadow-camera" {...shadowBounds} />
      </directionalLight>
      <directionalLight position={[-5, 6, 5]} intensity={tower ? 0.64 : 0.77} color="#c2ebff" />
      {tower && <pointLight position={[1, 3.29, -3.03]} color="#ffb65e" intensity={11} distance={8} decay={1.8} />}
      <mesh ref={pin} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.217, 0.245, 40]} />
        <meshBasicMaterial color="#ffdd8f" transparent opacity={0.84} depthWrite={false} />
      </mesh>
    </>
  )
}

function Stage(props) {
  const {
    sceneId,
    caseId,
    appearance,
    lang,
    found = noItems,
    companions = noItems,
    spots = noItems,
    observing,
    paused,
    examining,
  } = props
  const copy = words[lang] || words.zh
  const [detected, setQuality] = useState(null)
  const [systemReduced, setSystemReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const reduced = systemReduced || props.reduced
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const changed = () => setSystemReduced(preference.matches)
    preference.addEventListener('change', changed)
    return () => preference.removeEventListener('change', changed)
  }, [])
  const quality = detected || fullDetail
  const lowDetail = !quality.shadow
  const live = useRef(props),
    markers = useRef(new Map())
  const [d] = useState(() =>
    createDirector(ROOMS[sceneId], props.firstPerson, window.matchMedia('(orientation: portrait)').matches)
  )
  const viewport = useRef(null)
  useHudBounds(viewport, d)
  useLayoutEffect(() => {
    live.current = { ...props, reduced }
  })
  return (
    <div
      ref={viewport}
      className="elm-world"
      data-observing={!!observing}
      data-paused={!!paused}
      data-lite={!quality.shadow}
      role="group"
      aria-label={copy.scene}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Canvas
        dpr={quality.dpr}
        camera={cameraConfig}
        gl={glConfig}
        shadows={!!quality.shadow}
        flat
        onCreated={({ gl }) => setQuality(qualityFor(gl, window.matchMedia('(pointer: coarse)').matches))}
        frameloop={paused && !examining ? 'demand' : 'always'}
      >
        {detected && (
          <Suspense fallback={null}>
            <Handlers director={d} live={live} markers={markers} quality={quality} />
            {!props.firstPerson && <Figure actor={d.player} appearance={appearance} lowDetail={lowDetail} />}
            {companions.map((c, i) => (
              <Figure
                key={c.id}
                actor={companion(d, c.id, i)}
                appearance={c.appearance}
                director={d}
                lowDetail={lowDetail}
                guest
              />
            ))}
            <Environment sceneId={sceneId} caseId={caseId} quality={quality} />
            {sceneId === 'hall' && caseId === 'silver' && observing && <Foil director={d} reduced={reduced} />}
            {!reduced && <Dust director={d} />}
          </Suspense>
        )}
      </Canvas>
      <div className="elm-lens" aria-hidden="true" />
      {spots.map(({ id, title }) => {
        const filed = found.includes(id)
        const text = title + (filed ? ' · ' + copy.done : '')
        return (
          <button
            type="button"
            key={id}
            className="elm-pin"
            disabled={!!(paused || examining)}
            ref={(el) => {
              if (el) markers.current.set(id, el)
              else markers.current.delete(id)
            }}
            aria-label={`${filed ? copy.view : copy.go} ${text}`}
            data-id={id}
            data-filed={filed}
            data-label-width={labelWidth(text)}
            onClick={() => goToSpot(d, live.current, id)}
          >
            <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" aria-hidden="true">
              <path d="m20 3 17 17-17 17L3 20Z" strokeWidth="1" />
              <path className="elm-arrow" d="M1 13 -6 20 1 27" strokeWidth="2.5" />
              <path d="m20 7 13 13-13 13L7 20Z" strokeWidth="1.35" fill="#102534ca" />
              {filed ? (
                <path d="m14 20 4 4 8-9" strokeWidth="2" />
              ) : (
                <path d="m20 12 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="currentColor" stroke="none" />
              )}
            </svg>
            <span>{text}</span>
          </button>
        )
      })}
    </div>
  )
}

export default function World(props) {
  return (
    <RenderBoundary key={props.sceneId + '-' + props.caseId} onError={props.onError}>
      <Stage {...props} />
    </RenderBoundary>
  )
}

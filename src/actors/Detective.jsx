import { useEffect, useMemo } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { DoubleSide, MeshLambertMaterial } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { makePose } from './pose.js'
import { travellerMaterial } from './finish.js'

const APPEARANCES = ['iris', 'noel', 'ember', 'ash']

// The field owns translation, yaw and the floor shadow. Bone and material state
// stays per instance, even when several detectives share the same cached GLB.
export default function Detective({ appearance = 'iris', motion, lowDetail = false }) {
  const name = APPEARANCES.includes(appearance) ? appearance : 'iris'
  const file = name + (lowDetail ? '-field.glb' : '.glb')
  const { scene } = useLoader(GLTFLoader, import.meta.env.BASE_URL + 'actors/' + file)
  const actor = useMemo(() => {
    const object = clone(scene)
    let skeleton
    object.traverse(child => {
      if (!child.isSkinnedMesh) return
      // The six draw groups have the same ordered bones and inverse bind
      // transforms. Upload just one per-instance bone palette per frame.
      skeleton ??= child.skeleton
      child.skeleton = skeleton
      child.material = lowDetail
        ? new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
        : travellerMaterial(child.material)
      child.castShadow = true
      child.frustumCulled = false
    })
    return { object, pose: makePose(object), skeleton }
  }, [scene, lowDetail])

  useEffect(() => () => {
    actor.skeleton.dispose()
    actor.object.traverse(child => {
      if (!child.isSkinnedMesh) return
      child.material.dispose()
    })
  }, [actor])

  useFrame((_, delta) => {
    const state = motion?.current
    if (!state?.paused) actor.pose.advance(delta, state)
  })
  return <primitive object={actor.object} dispose={null} />
}

// Read the shipped Three.js assets, including their actual skin weights.
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export const variants = ['iris', 'noel', 'ember', 'ash'].flatMap(role => [role, role + '-field'])

export async function load(role) {
  if (!variants.includes(role)) throw new Error('Unknown actor ' + role)
  const file = await readFile(new URL('../../public/actors/' + role + '.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '')
  const meshes = []
  scene.traverse(node => { if (node.isSkinnedMesh) meshes.push(node) })
  return { scene, meshes, leather: meshes.find(mesh => ['Leather', 'Travel'].includes(mesh.material.name)) }
}

export function gloveShell(mesh, side) {
  const { position, skinIndex } = mesh.geometry.attributes
  const faces = mesh.geometry.index.array
  const graph = Array.from({ length: position.count }, () => new Set())
  for (let i = 0; i < faces.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = faces[i + j], b = faces[i + (j + 1) % 3]
      graph[a].add(b)
      graph[b].add(a)
    }
  }
  const dominant = i => mesh.skeleton.bones[skinIndex.getX(i)].name
  const start = graph.findIndex((_, i) => dominant(i) === 'Middle3_' + side)
  if (start < 0) throw new Error('Missing middle fingertip')
  const vertices = new Set([start])
  for (const i of vertices) {
    for (const neighbour of graph[i]) vertices.add(neighbour)
  }
  return { graph, vertices }
}

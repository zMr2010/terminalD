// The detail view uses the same animated arm and glove worn in the field.
// Restrict the indices on this instance and leave the loader's cached GLB intact.
export function isolateGlove(actor) {
  const restored = []
  actor.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return
    const geometry = mesh.geometry
    const { skinIndex } = geometry.attributes
    const arm = mesh.skeleton.bones.map(bone => {
      for (let current = bone; current?.isBone; current = current.parent) {
        if (current.name === 'Fore_R') return true
      }
      return false
    })
    const faces = []
    const index = geometry.index.array
    for (let i = 0; i < index.length; i += 3) {
      if (arm[skinIndex.getX(index[i])] && arm[skinIndex.getX(index[i + 1])] && arm[skinIndex.getX(index[i + 2])]) {
        faces.push(index[i], index[i + 1], index[i + 2])
      }
    }
    restored.push({ mesh, geometry, visible: mesh.visible })
    if (!faces.length) mesh.visible = false
    else mesh.geometry = geometry.clone().setIndex(faces)
  })
  return () => {
    for (const { mesh, geometry, visible } of restored) {
      if (mesh.geometry !== geometry) mesh.geometry.dispose()
      mesh.geometry = geometry
      mesh.visible = visible
    }
  }
}

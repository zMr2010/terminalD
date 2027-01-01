export const nodeW=216
export const nodeH=114
export const nodeExits=node=>node.type==='question'?['yes','no']:node.type==='stop'?[]:['next']
export const clampNode=(x,y)=>({x:Math.round(Math.min(1760,Math.max(0,x))),y:Math.round(Math.min(1180,Math.max(0,y)))})
export function arrange(graph) {
  const groups=[],ids=new Set([graph.start])
  let layer=[graph.start]
  while(layer.length){
    groups.push(layer)
    const next=[]
    for(const id of layer) {
      const node=graph.nodes.find(n=>n.id===id)
      for(const port of nodeExits(node)){
        if(!ids.has(node[port]) && graph.nodes.some(n=>n.id===node[port])){
          next.push(node[port]);ids.add(node[port])
        }
      }
    }
    layer=next
  }
  const loose=graph.nodes.filter(n=>!ids.has(n.id)).map(n=>n.id)
  if(loose.length)groups.push(loose)
  const rows=groups.flatMap(group=>group.length>6?[group.slice(0,6),group.slice(6)]:[group])
  const positions={}
  const width=Math.max(2,...rows.map(row=>row.length))
  // Flow across to a second bank for long chains.
  if(rows.length>7) {
    rows.flat().forEach((id,i)=>{const y=Math.floor(i/3)
      positions[id]={x:56+(y%2===0?i%3:2-i%3)*290,y:40+y*209}})
  }else{
    rows.forEach((row,i)=>row.forEach((id,j)=>{positions[id]={x:65+(j+(width-row.length)/2)*(width===2?360:300),y:45+i*189}}))
  }
  return {...graph,nodes:graph.nodes.map(n=>({...n,...positions[n.id]}))}
}
export function insertNode(graph,id,port,type,text) {
  const from=graph.nodes.find(n=>n.id===id)
  const original=from[port]||graph.start
  let i=0
  while(graph.nodes.some(n=>n.id===String.fromCharCode(97+i)))i++
  const node={id:String.fromCharCode(97+i),type}
  if(type==='question')Object.assign(node,{question:text,yes:original,no:graph.nodes.find(n=>n.type==='skip')?.id||graph.start})
  else if(type!=='stop')node.next=original
  const nodes=graph.nodes.map(n=>n.id===id&&port?{...n,[port]:node.id}:n)
  return {id:node.id,graph:arrange({...graph,nodes:[...nodes,node]})}
}
export function removeNode(graph,id){
  if(graph.nodes.length<=1)return graph
  const nodes=graph.nodes.filter(n=>n.id!==id).map(n=>{
    const updated={...n}
    for(const key of nodeExits(n))if(n[key]===id)updated[key]=''
    return updated
  })
  return {nodes,start:graph.start===id?nodes[0].id:graph.start}
}

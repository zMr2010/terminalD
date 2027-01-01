export const typeTitle={question:'wfQuestion',collect:'wfCollect',skip:'wfSkip',stop:'wfStop',idle:'stopped'}
export const branchTitle={yes:'wfYes',no:'wfNo',next:'wfNext'}
export const presetTitle={all:'wfAll',time:'wfTime',trace:'wfTrace',people:'wfPeople',mechanism:'wfMechanism'}
export const sourceTitle={rules:'rules',model:'modelName',fallback:'fallback'}
export const nodeName=(graph,id,t)=>{
  const n=graph.nodes.findIndex(node=>node.id===id)
  return n<0?t('wfEmpty'):(n+1)+' · '+t(typeTitle[graph.nodes[n].type])
}

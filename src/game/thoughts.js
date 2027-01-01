import {localized} from './rules.js'

// An input may be an object or a previously recorded thought. The latter is
// never itself physical evidence. Only the server-recorded source IDs count.
export const thoughtFor=(record,id)=>record.thoughts?.find(item=>item.id===id)
export const cardFor=(record,id)=>Object.hasOwn(record.found,id)?record.found[id]:thoughtFor(record,id)
export function sourceIds(record,inputs) {
  const found=new Set()
  for(const id of inputs) {
    if(Object.hasOwn(record.found,id))found.add(id)
    else for(const ref of thoughtFor(record,id)?.ids??[]){
      if(Object.hasOwn(record.found,ref))found.add(ref)
    }
  }
  return [...found]
}
export const onBoard=record=>[
  ...Object.keys(record.found),...(record.thoughts||[]).filter(item=>!item.archived).map(item=>item.id),
]
export function boardLocations(record){
  return {...record.positions,...Object.fromEntries((record.thoughts||[]).filter(item=>!item.archived).map(t=>[t.id,t.position]))}
}
export const shortTitle=(text,max=22)=>text.length<=max?text:text.slice(0,max-1).trimEnd()+'…'
export function cardLabel(record,id,lang){
  const card=cardFor(record,id)
  return card?localized(card.title,lang):''
}
export function premiseOf(card,lang){
  return {id:card.id,kind:card.kind,ids:card.ids,title:localized(card.title,lang),text:localized(card.text,lang)}
}

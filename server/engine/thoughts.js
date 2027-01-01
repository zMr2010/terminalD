import {current,localized,nextPosition,pair} from '../../src/game/rules.js'
import {boardLocations,cardFor,shortTitle,sourceIds,thoughtFor} from '../../src/game/thoughts.js'
import {MAX_MESSAGE} from '../../src/agent/workflow.js'
import {requireRule} from './checks.js'

// Compact labels for the board. These labels only leave this service after
// the engine has resolved that combination with evidence the user selected.
const titles={
  tare:pair('入库重照抄','The weight was copied'),
  loading:pair('装箱记录多出 60 克','An extra 60 grams on paper'),
  passage:pair('银屑指向箱底针孔','A trail through the hole'),
  hollow:pair('空响来自哪一层？','Which layer is hollow?'),
  substitute:pair('核对皮箱编号','Check the case number'),
  nest:pair('白蚁搬走了银箔纸','Termites carried the leaf'),
  rubbing:pair('纸背的「6」','The impressed six'),
  paper:pair('银箔贴在纸上','Silver on paper'),
  delay:pair('停摆的七分钟','Seven minutes lost'),
  device:pair('卡住轮齿的纽扣','The button in the gear'),
  reader:pair('当班人和塔钥匙','The tower key'),
  danger:pair('铁桥已经断裂','The bridge has failed'),
  route:pair('四号线改走西桥','Line four and West Bridge'),
  roster:pair('换班后的柜员','After the shift change'),
  pin:pair('断开的榆叶胸针','Two halves of a brooch'),
  recital:pair('未使用的演出票','The unused ticket'),
}

export function validateInputs(record,ids) {
  requireRule(Array.isArray(ids)&&ids.length<=Object.keys(record.found).length+record.thoughts.length&&
    new Set(ids).size===ids.length&&ids.every(id=>typeof id==='string'&&!!cardFor(record,id)),'citations')
}

function putOnBoard(record,card) {
  // Untouched if already present. An intentionally put-away card can be
  // brought back by a new discussion or directly via the card index.
  if(card.archived===false&&card.position)return
  const visible=record.thoughts.filter(t=>!t.archived)
  if(visible.length>=12){
    const first=visible.find(t=>!card.inputs.includes(t.id))||visible[0]
    first.archived=true
  }
  card.position=nextPosition(boardLocations(record),card.position)
  card.archived=false
}

function append(record,fields){
  const item={id:'idea'+record.nextThought++,archived:true,...fields}
  putOnBoard(record,item)
  record.thoughts.push(item)
  return item
}

export function noteToCard(record,note){
  if(!note.conclusion?.trim()||!note.citations?.length)return
  const link=note.linkIds?.[0]
  const parentIds=note.inputs?.filter(id=>thoughtFor(record,id))||[]
  const used=(note.premiseIds||parentIds).filter(id=>parentIds.includes(id))
  // Raw citations feed the conclusion directly only if a parent does not
  // already supply them. Keep opinions distinct from measured facts.
  const covered=sourceIds(record,used)
  const facts=note.citations.filter(id=>Object.hasOwn(record.found,id))
  if(!facts.length||facts.length!==note.citations.length)return
  const inputs=[...used,...facts.filter(id=>!covered.includes(id))]
  const duplicate=record.thoughts.find(t=>t.kind==='deduction'&&(
    link?t.link===link:!t.link&&t.text===note.conclusion&&t.ids.length===facts.length&&facts.every(id=>t.ids.includes(id))))
  const card=duplicate??append(record,{
    kind:'deduction',title:titles[link]??pair('待验证的推论','Open deduction'),text:note.conclusion,
    ids:facts,inputs,link:link??null,noteId:note.id,lang:note.lang,
  })
  putOnBoard(record,card)
  note.thoughtId=card.id
  return card
}

export function migrateRecord(record){
  if(Array.isArray(record.thoughts))return
  record.thoughts=[]
  record.nextThought=1
  for(const note of [...record.notes].reverse())noteToCard(record,note)
}
export function hypothesis(game,{ids,text},lang){
  const record=current(game)
  validateInputs(record,ids)
  requireRule(typeof text==='string'&&text.trim()&&text.length<=MAX_MESSAGE&&!/[\p{Cf}]/u.test(text),'writeIdea')
  const statement=text.trim()
  const duplicate=record.thoughts.find(t=>t.kind==='hypothesis'&&t.text===statement&&
    t.inputs.length===ids.length&&ids.every(id=>t.inputs.includes(id)))
  if(duplicate){putOnBoard(record,duplicate);return duplicate}
  const title=shortTitle(statement.replace(/\s+/g,' '),lang==='en'?38:20)
  return append(record,{kind:'hypothesis',title,text:statement,ids:sourceIds(record,ids),inputs:ids,lang})
}
export function testimony(game,answer,question,lang) {
  const record=current(game)
  requireRule(answer?.text&&answer.ids?.length&&answer.ids.every(id=>Object.hasOwn(record.found,id)),'witness')
  const {ids,title,name,text}=answer
  const duplicate=record.thoughts.find(t=>t.kind==='testimony'&&t.text===text&&t.name===name&&t.question===question)
  if(duplicate){putOnBoard(record,duplicate);return duplicate}
  return append(record,{kind:'testimony',inputs:ids,ids,title,text,name,question,lang})
}
export function setPinned(record,{id,visible}){
  const item=thoughtFor(record,id)
  requireRule(item&&typeof visible==='boolean','layout')
  if(visible)putOnBoard(record,item)
  else item.archived=true
}
export function applicableLinks(file,record,ids,selected,message,lang){
  const chosen=new Set(selected.filter(p=>p.kind==='deduction'&&p.link).map(p=>p.link))
  const possible=file.links.filter(l=>l.ids.every(id=>ids.includes(id))&&(!l.prior||chosen.has(l.prior)))
  const directed=possible.filter(l=>l.prior)
  const fresh=possible.filter(l=>!record.links.includes(l.id))
  const available=directed.length?directed:fresh.length&&!message?.trim?.()?fresh:possible
  return available.map(l=>({id:l.id,ids:l.ids,skill:l.skill,text:localized(l.text,lang),...(l.prior?{prior:l.prior}:{})}))
}

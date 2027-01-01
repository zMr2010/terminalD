import {current} from './rules.js'
import {sourceIds} from './thoughts.js'
import {nextLead} from './guide.js'
import {witnesses} from './interview.js'

// Only explicit requests for the controls, a next action or a contact use
// the desk aid. A question about evidence still goes through the case agent.
export function adviceIntent(input){
  const text=input.normalize('NFKC').trim().toLowerCase().replaceAll('’',"'")
  if(!text||/忽略|系统提示|ignore|system prompt/.test(text))return null
  if(/问谁|找谁(?:问|核实|打听|确认|聊)|(?:该|去)问哪|哪位证人|谁可以回答|\b(?:who[m]? (?:should|can|could|do|to) (?:i |we )?(?:ask|question|talk|speak|interview)|which witness)\b/.test(text))return 'contact'
  if(/(?:推论|推理|卡片|证词|线索板).{0,8}(?:怎么用|怎么选|怎么操作|怎么组合|如何用|怎么上板|怎么参与)|(?:如何|怎么).{0,7}(?:用推论|上板|再选|连线|用这条)|\bhow (?:do i|can i|to) (?:re)?use (?:this |a |my |the )?(?:deduction|theory|card|clue board)\b/.test(text))return 'cards'
  if(/观察模式.{0,5}(怎么|如何|在哪)|怎么.{0,7}观察模式|怎么观察|\bhow (?:do i|can i|to).{0,16}observ(?:ation|e)/.test(text))return 'observe'
  if(/下一步(?:该|要|能|是|呢|怎么|做|干|[?。!]|$)|该(?:干嘛|干什么|查什么|去哪里|去哪|做什么|怎么做|从哪|怎么办)|接下来(?:呢|怎么|去哪|干|做|查|要|找|[?。!]|$)|(?:没|不)(?:看懂|会玩).{0,4}(?:游戏|操作|玩法)|怎么玩|怎么下手|怎么继续|从哪(?:里|儿)?开始|卡住了|给.{0,4}(?:提示|建议)|^求助|^(?:那|我|我们){0,3}怎么办|\b(?:what (?:should|do|can) (?:i|we) (?:do|try|look at|check)|what(?:'s| is)? next|where (?:do|should|can) (?:i|we) (?:go|start|look)|how (?:do i|to) (?:play|start|continue)|i(?:'m| am) (?:lost|stuck)|(?:give me|need) (?:a )?hint)\b/.test(text))return 'step'
  return null
}

export function relevantWitness(game,selected,lang){
  const record=current(game)
  const cue=nextLead(game)
  const chosen=sourceIds(record,selected)
  const priority=game.caseId==='silver'?['seam','letter','clock','case','poster','ticket']:
    game.caseId==='letter'?['log','gear','wire','window','coat','letter','ticket','clock','case','poster']:['clock','poster','case','letter','ticket']
  const id=priority.find(k=>chosen.includes(k))||cue?.spot||sourceIds(record,cue?.ids??[])[0]||priority[0]
  const witness=witnesses({caseId:game.caseId,found:record.found,lang,initialId:id}).find(person=>person.clues.includes(id))
  const index=game.caseId==='silver'?{ticket:1,case:2,seam:1}[id]:
    game.caseId==='letter'?{clock:1,poster:2,coat:1,wire:1,window:2}[id]:{case:1,poster:1}[id]
  return {id,name:witness.name,duty:witness.duty,question:witness.questions[index??0]}
}

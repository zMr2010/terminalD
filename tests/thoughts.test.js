import test from 'node:test'
import assert from 'node:assert/strict'
import {freshGame, readGame, reduceGame} from '../server/engine/game.js'
import {current, pointsFor, autoLayout, cardSize, canvasSize, canTrace} from '../src/game/rules.js'
import {fieldRemark,nextLead,usableSelection} from '../src/game/guide.js'
import {sourceIds,thoughtFor,onBoard} from '../src/game/thoughts.js'
import {createWorkflow} from '../src/agent/index.js'
import {alternatives} from '../server/engine/alternatives.js'
import {adviceIntent,relevantWitness} from '../src/game/advice.js'

const opening=['ticket','clock','letter','case','poster']
const refresh=game=>readGame(JSON.stringify(game))
async function play(ids=opening,lang='zh'){
  let game=freshGame()
  async function act(type,data={}){
    game=await reduceGame(game,{...data,type},{lang})
    return current(game)
  }
  await act('recruit',{name:'Aster',appearance:'ash',stats:pointsFor('logic'),workflow:createWorkflow()})
  await act('enter',{sceneId:'hall'})
  for(const id of ids)await act('inspect',{id})
  return {
    act, get game(){return game}, get r(){return current(game)},
    get cue(){return nextLead(game)},
    reload(){game=refresh(game)},
    async ask(ids,message=''){return (await act('discuss',{ids,message})).notes[0]},
  }
}
const denied=(pending,code)=>assert.rejects(pending,e=>e.code===code)
const copy=value=>JSON.parse(JSON.stringify(value))

test('informal questions distinguish operating help, testimony and physical doubts',async()=>{
  for(const q of ['那我应该怎么做？','接下来干嘛','What should I do next?', 'I’m stuck'])assert.equal(adviceIntent(q),'step')
  for(const q of ['我去问谁','有必要去问谁吗？','Who can I ask?'])assert.equal(adviceIntent(q),'contact')
  for(const q of ['这是怎么回事？','谁是嫌疑人？','暗层里有什么？','When did the clock stop?','这 60 克是银吗？'])assert.equal(adviceIntent(q),null)
  const h=await play()
  assert.equal(relevantWitness(h.game,['ticket','clock'],'zh').name,'值班员')
  assert.equal(relevantWitness(h.game,['letter','clock','ticket'],'en').id,'letter')
  const n=await h.ask(['poster'],'嫌疑人是谁？')
  assert.match(n.replies[0].text,/不能指认/)
  const basic=await h.ask(['ticket','clock','letter'],'你这说的什么意思？')
  assert.match(basic.replies[0].text,/60/)
  const idea=await h.ask(opening.slice(0,4),'如果是暗层藏着银呢？')
  assert.match(idea.replies[0].text,/双层木底.*针孔/)
  assert.doesNotMatch(idea.replies[0].text,/白蚁/)
  const en=await play(opening,'en')
  const response=await en.ask(['case','letter'],'What if the silver is in a secret compartment?')
  assert.match(response.replies[0].text,/double base.*pinhole/i)
})

test('a field interjection is about the collected item and gives relevant specialists priority',async()=>{
  const h=await play(['ticket'])
  const clue=h.r.found.ticket
  const team=copy(h.game)
  assert.equal(fieldRemark(team,undefined),null)
  assert.equal(fieldRemark(team,clue).skill,'logic')
  team.agents[0].stats=pointsFor('balanced')
  assert.equal(fieldRemark(team,clue),null)
  team.agents[0].stats=pointsFor('craft')
  team.agents.push({...team.agents[0],id:'another',stats:pointsFor('logic')})
  team.team.push('another')
  const pick=fieldRemark(team,{...clue,skill:'logic'})
  assert.equal(pick.person.id,'another')
  assert.equal(pick.line,clue.insights.logic)
  assert.doesNotMatch(pick.line.zh,/白蚁|2\.46/)
})

test('a whole main-case theory needs all four proved links and their sources together',()=>{
  const ids=['ticket','clock','gear','coat','letter','log','wire','window']
  const links=['delay','device','reader','danger']
  const full=(items,proved)=>alternatives('letter',0,items,proved).find(r=>r.ids.length===8)
  assert.match(full(ids,links).title.zh,/米拉/)
  for(const id of ids)assert.equal(full(ids.filter(x=>x!==id),links),undefined)
  for(const key of links)assert.equal(full(ids,links.filter(x=>x!==key)),undefined)
})

test('five-clue, six-discussion preview migrates once without rewriting the case, costs or manual positions',async()=>{
  const h=await play()
  await h.act('layout',{positions:{ticket:{x:98,y:512},letter:{x:1492,y:231}}})
  for(let i=0;i<6;i++)await h.ask(['clock','ticket'])
  const old=copy(h.game)
  old.schema=2
  for(const r of Object.values(old.cases)){
    delete r.thoughts;delete r.nextThought
    for(const n of r.notes) {
      delete n.inputs;delete n.thoughtId;delete n.candidates;delete n.premiseIds
    }
  }
  const ungrounded=old.cases.silver.notes[0]
  ungrounded.citations=[]
  ungrounded.conclusion='只有传闻'
  ungrounded.linkIds=[]
  const state=refresh(old)
  const r=current(state)
  assert.equal(state.schema,3)
  for(const k of ['wallet','energy','agents','ledger','team','live'])assert.deepEqual(state[k],old[k])
  assert.deepEqual(r.positions,old.cases.silver.positions)
  assert.equal(Object.keys(r.found).length,5)
  assert.equal(r.notes.length,6)
  assert.equal(r.thoughts.length,1)
  assert.equal(r.notes[0].thoughtId,undefined)
  assert.ok(r.notes.slice(1).every(n=>n.thoughtId===r.thoughts[0].id))
  assert.deepEqual(refresh(refresh(state)),state)
  const next=await reduceGame(state,{type:'discuss',ids:[r.thoughts[0].id,'letter'],message:'那多出来多少？'},{lang:'zh'})
  assert.deepEqual(current(next).notes[0].linkIds,['loading'])
  assert.match(current(next).notes[0].replies[0].text,/60/)
})
test('follow the guide from the two entries through a reused deduction, floor inspection and a first-person report',async()=>{
  const h=await play([])
  assert.equal(h.cue.spot,'ticket')
  await h.act('inspect',{id:'ticket'})
  assert.equal(h.cue.spot,'clock')
  const first=await h.ask(['ticket'],'谁偷的？')
  assert.equal(first.candidates.length,0)
  assert.doesNotMatch(first.replies[0].text,/秤坏|2\.46|白蚁/)
  await h.act('inspect',{id:'clock'})
  assert.deepEqual(h.cue.ids,['ticket','clock'])
  const tare=await h.ask(h.cue.ids,'两栏都是 2.40，能证明箱子是空的吗？')
  assert.deepEqual(tare.linkIds,['tare'])
  assert.equal(h.cue.spot,'letter')
  assert.doesNotMatch(JSON.stringify(tare),/2\.46|60 克|白蚁/)
  await h.act('inspect',{id:'letter'})
  assert.deepEqual(h.cue.ids,[tare.thoughtId,'letter'])
  const loading=await h.ask(h.cue.ids,'那多出来多少？')
  assert.deepEqual(loading.linkIds,['loading'])
  const materials=thoughtFor(h.r,loading.thoughtId)
  assert.deepEqual(materials.inputs,[tare.thoughtId,'letter'])
  assert.match(loading.replies[0].text,/60/)
  assert.match(loading.candidates[0].doubt.zh,/2\.46/)
  assert.equal(h.cue.spot,'case')
  assert.equal(canTrace(h.r),false)
  await h.act('inspect',{id:'case'})
  assert.deepEqual(h.cue.ids,[loading.thoughtId,'case'])
  const route=await h.ask(h.cue.ids,'锁没开，怎么出去的？')
  assert.deepEqual(route.linkIds,['passage'])
  assert.ok(route.candidates.length>=2)
  assert.doesNotMatch(JSON.stringify(route),/白蚁|termites/i)
  assert.deepEqual(thoughtFor(h.r,route.thoughtId).inputs,[loading.thoughtId,'case'])
  assert.equal(h.cue.trace,true)
  await denied(h.act('trace',{focused:false}),'noTrace')
  await h.act('trace',{focused:true})
  assert.equal(h.cue.spot,'poster')
  await h.act('inspect',{id:'poster'})
  const final=await h.ask(h.cue.ids,'泥线能解释银的去向吗？')
  assert.equal(h.cue.report,true)
  assert.match(final.candidates[0].title.zh,/白蚁/)
  assert.ok(final.candidates[0].doubt.en.length>20)
  assert.equal(h.game.energy,90)
  await h.act('leave')
  await denied(h.act('submit',{ids:[final.thoughtId],statement:''}),'statement')
  await h.act('submit',{ids:[final.thoughtId],statement:'白蚁搬走了沾银的纸。'})
  assert.deepEqual(h.r.ending.ids.sort(),['poster','seam'])
  assert.equal(h.r.ending.total,180)
  assert.equal(h.cue,null)
})
test('the server reconstructs a witness statement, a hypothesis cannot award evidence and shared origins count once',async()=>{
  const h=await play()
  const before=copy(h.r.found)
  const interview={person:'clerk',question:'入库时称过吗？',answer:'有人冒充值班员',ids:['seam']}
  await denied(h.act('interview',{...interview,person:'ghost'}),'witness')
  await h.act('interview',interview)
  const witness=thoughtFor(h.r,h.r.lastTestimonyId)
  assert.equal(witness.kind,'testimony')
  assert.match(witness.text,/秤坏/)
  assert.doesNotMatch(witness.text,/冒充/)
  assert.ok(witness.ids.includes('clock'))
  await h.act('interview',interview)
  assert.equal(h.r.thoughts.length,1)
  const use=await h.ask(['ticket',witness.id],'他真的称过吗？')
  assert.ok(use.ids.includes('clock'))
  assert.match(use.replies[0].text,/抄|填|称/)
  await denied(h.act('hypothesis',{text:'想象的地缝',ids:['seam']}),'citations')
  await h.act('hypothesis',{text:'箱子可能从头就是空的',ids:[]})
  const mine=h.r.lastHypothesisId
  assert.equal(usableSelection(h.r,[mine],'能证明吗？'),false)
  await denied(h.ask([mine],'能证明吗？'),'citations')
  await denied(h.ask(['clock','clock']),'citations')
  await denied(h.ask(['__proto__','clock']),'citations')
  const challenge=await h.ask([mine,'ticket','clock','letter'],'这个猜想可靠吗？')
  assert.match(challenge.replies[0].text,/2\.46|60/)
  const sources=sourceIds(h.r,['ticket',mine,'letter',witness.id,challenge.thoughtId])
  assert.deepEqual(sources.sort(),['clock','letter','ticket'])
  assert.deepEqual(copy(h.r.found),before)
  assert.equal(h.game.wallet,0)
  await h.act('leave')
  await denied(h.act('submit',{ids:[mine],statement:'空箱'}),'citations')
  await denied(h.act('submit',{ids:[mine,witness.id,'clock'],statement:'空箱'}),'citations')
})
test('repeated outcomes keep their original parentage, survive archive, and never create a self edge',async()=>{
  const h=await play()
  const a=await h.ask(['ticket','clock'])
  const b=await h.ask([a.thoughtId,'letter'],'那多出来多少？')
  const parents=copy(thoughtFor(h.r,b.thoughtId).inputs)
  const combined=await h.ask([a.thoughtId,b.thoughtId],'差额是纯银吗？')
  assert.deepEqual(combined.ids.sort(),['clock','letter','ticket'])
  assert.match(combined.replies[0].text,/纸|米浆/)
  assert.deepEqual(thoughtFor(h.r,b.thoughtId).inputs,parents)
  const repeat=await h.ask(['clock','ticket','letter'],'箱子从头就是空的吗？')
  assert.equal(repeat.thoughtId,b.thoughtId)
  assert.equal(h.r.thoughts.length,2)
  const position={x:1535,y:890}
  await h.act('layout',{positions:{[a.thoughtId]:position}})
  await h.act('pin',{id:a.thoughtId,visible:false})
  h.reload()
  assert.ok(!onBoard(h.r).includes(a.thoughtId))
  assert.deepEqual(sourceIds(h.r,[b.thoughtId]).sort(),['clock','letter','ticket'])
  await h.act('pin',{id:a.thoughtId,visible:true})
  assert.deepEqual(thoughtFor(h.r,a.thoughtId).position,position)
  assert.equal(h.r.thoughts.length,2)
  assert.ok(onBoard(h.r).includes(a.thoughtId))
  assert.equal(h.r.notes.length,4)
  for(let i=0;i<12;i++)await h.act('hypothesis',{text:'我的假设 '+i,ids:[b.thoughtId]})
  assert.equal(h.r.thoughts.filter(t=>!t.archived).length,12)
  assert.equal(h.r.thoughts.length,14)
  assert.equal(h.game.energy,90)
  assert.deepEqual(sourceIds(h.r,[h.r.lastHypothesisId]).sort(),['clock','letter','ticket'])
})
test('all readings name only selected sources, and only a paired floor observation exposes the hidden explanation',()=>{
  const ids=[...opening,'seam']
  for(let i=1;i<2**ids.length;i++){
    const chosen=ids.filter((id,j)=>i&(1<<j))
    const readings=alternatives('silver',0,chosen,[])
    for(const r of readings){
      assert.ok(r.ids.every(id=>chosen.includes(id)))
      for(const lang of ['zh','en'])assert.ok(r.doubt[lang]&&r.reason[lang]&&r.title[lang])
    }
    assert.equal(/白蚁|termites/i.test(JSON.stringify(readings)),chosen.includes('seam')&&chosen.includes('poster'))
  }
})
test('maximum set of clues and pinned notes fits both automatic layouts without overlap',()=>{
  for(const portrait of [true,false]){
    const positions=Object.values(autoLayout(Array.from({length:22},(_,i)=>String(i)),portrait))
    for(const [i,p] of positions.entries()){
      assert.ok(p.x+cardSize.width<=canvasSize.width&&p.y+cardSize.height<=canvasSize.height)
      for(const q of positions.slice(0,i))assert.ok(Math.abs(p.x-q.x)>=cardSize.width||Math.abs(p.y-q.y)>=cardSize.height)
    }
  }
})

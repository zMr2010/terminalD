// UI-level coverage of the original three selected exhibits, plus reuse,
// statements and the guide. It shares playthrough's throwaway browser/DB.
import assert from 'node:assert/strict'
import chapters from '../src/game/chapters.json' with {type:'json'}

const focus=['ticket','clock','letter']
const original='入库栏也是 2.40 公斤，箱子从头是空的吗？'
const english='Both entries say 2.40 kg. Was the case empty?'
const question=h=>h.p.locator('.debate textarea[name=question]')
const fold=async h=>{
  if(await h.p.locator('.debate.expanded .expand-discussion').isVisible())await h.c('expand-discussion')
}
async function send(h,message){
  if(message!==undefined)await question(h).fill(message)
  const draft=await question(h).inputValue()
  const state=await h.held('discuss',()=>h.c('discuss'))
  const note=state.cases.silver.notes[0]
  assert.equal(note.message,draft)
  await h.test('answer-0').waitFor()
  assert.equal(await h.test('answer-0').innerText(),note.replies[0].text)
  return note
}
async function watch(h,en){
  const {p,c,close,test}=h
  await c('watch-demo')
  await p.waitForFunction(()=>document.querySelector('video')?.readyState>=2)
  const duration=await test('case-demo').evaluate(v=>v.duration)
  assert.ok(duration>120&&duration<270)
  const goTo=async key=>{
    const [time]=chapters.find(entry=>entry[1]===key)
    await c('chapter-'+key)
    await p.waitForFunction(start=>{
      const video=document.querySelector('video')
      return video&&!video.seeking&&video.currentTime>=start&&video.currentTime<start+2
    },time)
  }
  await goTo('demoCompare')
  if(en){
    await p.waitForFunction(()=>document.querySelector('video')?.textTracks[0]?.activeCues?.length>0)
    assert.equal(await test('case-demo').evaluate(v=>v.textTracks[0].cues.length),38)
  }
  await goTo('demoReuse')
  await h.snap('film')
  await close()
  assert.equal((await h.game()).energy,120)
}
async function startGuide(h){
  const {p,c,test,held,snap}=h
  await snap('start-guide')
  assert.match(await test('follow-guide').innerText(),/30/)
  await c('hide-guide')
  await c('follow-guide')
  assert.equal((await h.game()).energy,120)
  const start=await held('enter',()=>c('follow-guide'))
  assert.equal(start.energy,90)
  await p.locator('.evidence-dialog').waitFor()
  await held('inspect',()=>c('collect'))
  await test('field-remark').waitFor()
  await snap('skill-remark')
  await c('back-field')
  await held('auto',()=>c('auto'))
  await c('follow-guide')
  await held('inspect',()=>c('collect'))
  await c('back-field')
  await c('follow-guide')
  await h.screen('board')
  assert.equal(await p.locator('.clue-card.pinned').count(),2)
  await c('follow-guide')
  assert.match(await question(h).inputValue(),/2\.40/)
  const first=await send(h)
  assert.deepEqual(first.linkIds,['tare'])
  assert.equal(first.candidates.length,1)
  await fold(h)
  await c('board-back')
  await h.collect('letter','case','poster')
  await c('field-board')
  return first
}
async function testimonyAndTheory(h,en){
  const {p,held,c,test,snap,click,card}=h
  await h.pick()
  const beforeHelp=await h.game()
  await question(h).fill(en?'What should I do next?':'那我应该怎么做？')
  await c('discuss')
  await test('desk-advice').waitFor()
  await snap('next-action')
  await c('follow-reply')
  await fold(h)
  assert.ok(await p.locator('.clue-card.pinned').count()>=2)
  await question(h).fill(en?'Who should I ask?':'有必要去问谁吗？')
  await c('discuss')
  await c('contact-lead')
  assert.match(await test('witness-question').inputValue(),/2\.46/)
  assert.equal(await test('witness-answer').count(),0)
  await h.close()
  const afterHelp=await h.game()
  assert.deepEqual(afterHelp.cases.silver,beforeHelp.cases.silver)
  assert.equal(afterHelp.energy,beforeHelp.energy)
  await fold(h)
  await c('ask-witness')
  await c('witness-person-clerk')
  const q=en?'Did you weigh the case at intake?':'入库时你们真的称过箱子吗？'
  await test('witness-question').fill(q)
  await c('witness-send')
  assert.match(await test('witness-answer').innerText(),en?/scale|weigh/i:/称|秤/)
  await snap('clerk')
  const r=(await held('interview',()=>c('witness-pin'))).cases.silver
  const id=r.lastTestimonyId
  assert.equal(r.thoughts.find(t=>t.id===id).question,q)
  await h.pick('ticket',id)
  const answer=await send(h,en?'Are these independent weights?':'证词和货单能证明是独立称了两次吗？')
  assert.ok(answer.ids.includes('clock'))
  await fold(h)
  await c('clear-selection')
  await c('add-hypothesis')
  const text=en?'I think the case was empty all along.':'我的猜想是从来没有装银。'
  await p.locator('textarea[name=hypothesis]').fill(text)
  const mine=(await held('hypothesis',()=>c('save-hypothesis'))).cases.silver.lastHypothesisId
  await card(mine).waitFor()
  assert.ok(await test('discuss').isDisabled())
  await click(card('ticket'))
  await click(card('clock'))
  await click(card('letter'))
  const challenged=await send(h,en?'Does the evidence support my theory?':'现有证据能证明我的猜想吗？')
  assert.equal(challenged.inputs[0],mine)
  assert.match(challenged.replies[0].text,/60/)
  assert.doesNotMatch(JSON.stringify(challenged),/白蚁|termites/i)
  await fold(h)
  await h.pick(mine)
  await held('layout',()=>h.drag(card(mine),-16,-18))
  assert.equal(await p.locator('.clue-card.pinned').count(),1)
  const before=await h.game()
  await p.reload()
  await h.screen('board')
  await card(mine).waitFor()
  const after=await h.game()
  assert.deepEqual(after.cases.silver.thoughts,before.cases.silver.thoughts)
  assert.equal(after.energy,before.energy)
  assert.equal(await card(mine).getAttribute('aria-pressed'),'true')
  assert.equal(await test('conversation').count(),0)
  await click(p.locator('[data-card='+mine+'] .icon-btn'))
  await held('pin',()=>click(p.locator('.idea-dialog .button-row .text-link').first()))
  await card(mine).waitFor({state:'detached'})
  await c('index')
  await held('pin',()=>click(p.locator('.clue-index [data-kind=hypothesis] .icon-btn').first()))
  await card(mine).waitFor()
  await p.locator('.index-dialog').waitFor({state:'hidden'})
  await snap('theory-restored')
}
async function triple(h,en,model=false){
  const {p,test,c,click,card,snap}=h
  await h.pick('clock','letter','ticket')
  const load=await send(h,en?english:original)
  assert.deepEqual(load.linkIds,['loading'])
  assert.match(load.replies[0].text,/60/)
  assert.match(load.replies[0].text,/2\.46/)
  assert.match(load.replies[0].text,/2\.40/)
  assert.ok(!/白蚁|termites/i.test(JSON.stringify(load)))
  if(model)assert.equal(load.source,'model',load.notice)
  await snap(model?'model-trio':'trio')
  if(!en){
    const footer=await p.locator('.debate-composer').boundingBox()
    const button=await test('use-conclusion').boundingBox()
    assert.ok(button.y+button.height<=footer.y,'Use deduction must be fully in view at 1039px')
  }
  await c('jump-readings')
  assert.match(await test('readings').innerText(),en?/Weak point/:/漏洞/)
  await snap(model?'model-objection':'objection')
  await c('cross-check-0')
  assert.match(await test('witness-question').inputValue(),/2\.46/)
  assert.equal(await test('witness-answer').count(),0)
  await c('witness-send')
  assert.match(await test('witness-answer').innerText(),/2\.46/)
  await h.close()
  const purity=await send(h,en?'So was it 60 grams of pure silver?':'所以就是 60 克纯银？')
  assert.match(purity.replies[0].text,en?/paper|paste/:/纸|米浆/)
  assert.equal(purity.thoughtId,load.thoughtId)
  await c('use-conclusion')
  assert.equal(await p.locator('.clue-card.pinned').count(),1)
  assert.equal(await card(load.thoughtId).getAttribute('aria-pressed'),'true')
  await click(card('case'))
  const route=await send(h,en?'How could it get out if the seal was intact?':'锁没开，怎么出去的？')
  assert.deepEqual(route.inputs,[load.thoughtId,'case'])
  assert.deepEqual(route.linkIds,['passage'])
  assert.equal(new Set(route.ids).size,4)
  assert.match(route.replies[0].text,en?/hole|flecks|scraps/i:/针孔|小孔/)
  assert.doesNotMatch(JSON.stringify(route),/白蚁|termites/i)
  await click(p.locator('.inspect-deduction'))
  assert.equal(await p.locator('.idea-dialog section').count(),2)
  await snap(model?'model-chain':'sources')
  await h.close()
  await fold(h)
  return {load,purity,route}
}
async function revisit(h,en){
  const {p,c,held,game}=h
  const cost=(await game()).energy
  await c('follow-guide')
  await c('trace')
  await c('back-field')
  assert.equal((await game()).energy,cost)
  await c('follow-guide')
  await h.screen('board')
  assert.equal(await p.locator('.clue-card.pinned').count(),2)
  const end=await send(h,en?'Where did those fibres go?':'泥线能解释银箔的去向吗？')
  assert.deepEqual(end.linkIds,['nest'])
  assert.ok(end.candidates.length)
  await c('use-conclusion')
  await c('report')
  await held('leave',()=>c('confirm-leave-report'))
  await h.screen('report')
  assert.equal(await p.locator('textarea[name=statement]').inputValue(),'')
  assert.equal(await p.locator('.citation[aria-pressed=true]').count(),2)
  const win=await h.file(en?'Termites carried off the silvered paper.':'白蚁搬走了沾银的纸。',180,'nest',false)
  assert.deepEqual(win.cases.silver.ending.ids.sort(),['poster','seam'])
}
export async function perspectives(play,line){
  const h=await play({width:1440,height:1040})
  const {p,c,game,screen,snap}=h
  await h.title();await h.login();await h.profile('logic');await h.saveAgent(120)
  await h.setting(0,1);await h.enter('hall',true)
  await h.collect(...focus,'case','poster')
  await c('field-board')
  await h.discuss(['ticket','clock'],'tare')
  await h.file('起初没有装银',180,'empty',false)
  await c('reopen');await screen('hub')
  await h.recruit(180,'perception')
  assert.equal((await game()).team.length,2)
  await c('board')
  const notes=await h.discuss(focus,'loading',original)
  assert.deepEqual(notes.replies.map(person=>person.skill),['logic','perception'])
  assert.match(notes.replies[0].text,/60/)
  assert.match(notes.replies[1].text,/压痕|纸背/)
  assert.match(notes.replies[1].text,/不能|不等于|别把|不能当|只有|别当|不是|没/)
  assert.doesNotMatch(JSON.stringify(notes),/白蚁/)
  await snap('voices')
  await c('use-conclusion')
  await h.click(h.card('case'))
  const follow=await send(h,'如果银藏在暗层里呢？')
  assert.match(follow.replies[0].text,/双层木底/)
  assert.match(follow.replies[0].text,/针孔/)
  assert.ok(follow.candidates.length>=2)
  await snap('voices-follow')
  await c('jump-readings');await snap('voices-options')
  line('✓ Reopen a first ending, recruit a second assistant with the reward, compare two specialties and question the lining.')
  await p.close()
}
export async function reasoning(play,line){
  for(const en of [false,true]){
    const h=await play(en?{width:390,height:844,touch:true,lang:'en'}:{width:1039,height:725})
    await h.title();await h.login();await h.profile('logic');await h.saveAgent(120)
    await watch(h,en)
    await startGuide(h)
    await testimonyAndTheory(h,en)
    await triple(h,en)
    await revisit(h,en)
    line('✓ '+(en?'EN touch':'ZH desktop')+' guided entry, film, witness, theory, objections, mixed deduction, source archive and report.')
    await h.p.close()
  }
  await perspectives(play,line)
}
export async function modelInquiry(play,line){
  const h=await play({width:1039,height:725})
  await h.title();await h.login();await h.profile('logic');await h.saveAgent(120)
  await h.enter()
  await h.collect(...focus,'case','poster')
  await h.c('field-board')
  const {load,purity,route}=await triple(h,false,true)
  line('✓ Qwen three-clue inquiry '+[load,purity,route].map(n=>n.source).join(' / ')+'. Evidence grounded at each turn.')
  await h.p.close()
}

// End-to-end checks operate a throwaway build through the same public controls
// as a player. Only the session read is used to verify authoritative outcomes.
import assert from 'node:assert/strict'
import {access,mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {reasoning,modelInquiry,perspectives} from './reasoning.mjs'

const out='test-results/terminal'
await mkdir(out,{recursive:true})
await access('dist/index.html').catch(()=>{throw Error('Run npm run build before test:browser')})
const liveModel=process.argv.includes('--model')
const checkDevices=process.argv.includes('--devices')
const checkRecovery=process.argv.includes('--recovery')
const checkReasoning=process.argv.includes('--reasoning')
const checkVoices=process.argv.includes('--voices')
process.env.MIST_DB=':memory:'
if(!liveModel)process.env.MIST_AI='off'
process.env.MIST_SPEECH='off'
const app=await preview({preview:{host:'127.0.0.1',port:0,strictPort:false,open:false},logLevel:'error'})
const origin='http://127.0.0.1:'+app.httpServer.address().port
let browser,active
const errors=[],screens=[],journal=[]
const line=value=>{journal.push(value);console.log(value)}
const testLang=lang=>lang==='en'?'en':'zh-CN'
const clickMs=liveModel?38000:13000

async function play({width=1440,height=900,lang='zh',touch=false}={}){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:touch,
    isMobile:touch,reducedMotion:'reduce',locale:lang==='en'?'en-US':'zh-CN'})
  const p=active=await context.newPage()
  p.setDefaultTimeout(clickMs)
  p.on('pageerror',e=>errors.push('pageerror '+e.message))
  p.on('console',m=>{
    if(m.type()==='error'&&!/Failed to load resource: the server responded with a status of 400/.test(m.text())&&!(checkRecovery&&m.text().includes('status of 409')))errors.push(m.text().slice(0,240))
  })
  p.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure().errorText))errors.push('request '+r.url())})
  const screen=name=>p.locator('main[data-screen='+name+']:visible').waitFor()
  const test=id=>p.getByTestId(id)
  const click=async loc=>touch?loc.tap():loc.click()
  const c=id=>click(test(id))
  const button=text=>p.getByRole('button',{name:text,exact:true})
  const dialog=()=>p.locator('dialog[open]').last()
  const back=()=>click(p.locator('main:visible .screen-header .back'))
  const close=()=>click(dialog().locator('.dialog-cap > .icon-btn').last())
  const game=async()=> (await (await p.request.get(origin+'/api/session')).json()).game
  const screenNow=()=>p.locator('main[data-screen]:visible').first().getAttribute('data-screen')
  const held=async (name,action)=>{
    const req=p.waitForResponse(r=>{
      const request=r.request()
      return r.url()===origin+'/api/act'&&request.method()==='POST'&&request.postDataJSON()?.action?.type===name
    })
    await action()
    const result=await req
    const body=await result.json()
    assert.equal(result.status(),200,name+' '+body.error)
    return body.game
  }
  async function snap(label){
    await p.evaluate(async()=>{
      await document.fonts.ready
      await Promise.all([...document.images].map(im=>im.decode().catch(()=>null)))
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    })
    const images=await p.evaluate(()=>[...document.images].filter(im=>!im.naturalWidth).map(im=>im.src))
    assert.deepEqual(images,[],'Missing images on '+label)
    const main=await screenNow()
    const {width,height}=p.viewportSize()
    const id=lang+'-'+width+'-'+label
    const critical=await p.evaluate(()=>[...document.querySelectorAll('main:where(:not([hidden])) :is(button,textarea,h1,h2,select)')].filter(el=>{
      if(el.closest('.flow-origin,.board-origin,.elm-world,.picture-room,.actor-preview')||!el.clientWidth||el.querySelector('.sr-only'))return false
      const style=getComputedStyle(el)
      return el.scrollWidth>el.clientWidth+5&&style.overflowX==='visible'
    }).map(el=>el.tagName+': '+el.textContent.slice(0,35)))
    assert.equal(critical.length,0,id+' horizontal overflow '+JSON.stringify(critical))
    await p.screenshot({path:out+'/'+id+'.png'})
    screens.push({id,main,width,height,lang})
  }
  async function drag(loc,dx,dy){
    await loc.scrollIntoViewIfNeeded()
    await loc.click({trial:true})
    const rect=await loc.boundingBox()
    const x=Math.round(rect.x+rect.width*.48),y=Math.round(rect.y+rect.height*.4)
    if(touch){
      const session=await p.context().newCDPSession(p)
      const send=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]})
      await send('touchStart',x,y)
      for(let i=1;i<=7;i++)await send('touchMove',x+dx*i/7,y+dy*i/7)
      await send('touchEnd')
      await session.detach()
    }else{
      await p.mouse.move(x,y);await p.mouse.down()
      await p.mouse.move(x+dx,y+dy,{steps:8});await p.mouse.up()
    }
  }
  async function title(){
    await p.goto(origin+'/?lang='+lang)
    await test('guest').waitFor()
    assert.equal(await p.title(),'Terminal Detective')
    assert.equal((await p.locator('h1').textContent()).replace(/\s+/g,' ').trim(),'Terminal Detective')
    assert.equal(await p.locator('html').getAttribute('lang'),testLang(lang))
    if(!touch){
      await click(p.locator('.title-tools .lang'))
      assert.equal(await p.title(),'Terminal Detective')
      assert.equal(await p.locator('html').getAttribute('lang'),testLang(lang==='zh'?'en':'zh'))
      await click(p.locator('.title-tools .lang'))
    }
    await snap('title')
  }
  async function login(mode='guest') {
    await c(mode)
    if(mode!=='guest'){
      await p.locator('input[name=username]').fill('tester_'+lang+width)
      await p.locator('input[name=password]').fill('test-personal-342')
      await click(dialog().locator('button[type=submit]'))
    }
    await screen(mode==='login'?'hub':'hire')
    const state=await game()
    assert.ok(!Object.hasOwn(state,'player'))
    if(mode!=='login'){
      assert.equal(state.wallet,120)
      assert.equal(state.agents.length,0)
    }
  }
  async function profile(build='balanced',first=false) {
    await screen('hire')
    assert.ok(await test('profile-next').isDisabled())
    if(first){
      const row=p.locator('.stat-row').first()
      await click(row.locator('.pips button').last())
      assert.equal(await row.locator('.skill-edit b').innerText(),'6')
      assert.equal(await row.locator('.skill-edit .icon-btn').last().isDisabled(),true)
      assert.equal(await test('profile-next').isDisabled(),true)
    }
    await c('build-'+build)
    if(first)await snap('agent')
    await c('profile-next')
    await screen('workflow')
    if(first)await snap('workflow')
  }
  async function saveAgent(cost,editing=false) {
    const state=await game()
    const next=await held(editing?'workflow':'recruit',()=>c('save-flow'))
    assert.equal(next.wallet,state.wallet-cost)
    assert.equal(next.agents.length,state.agents.length+(editing?0:1))
    await screen(state.agents.length?'crew':'hub')
    return next
  }
  async function recruit(cost,build='balanced'){
    await screen('hub')
    await c('crew')
    await c('hire')
    await profile(build)
    const state=await saveAgent(cost)
    await back()
    return state
  }
  async function setting(index,item){
    await click(p.locator('main:visible .tools > .icon-btn').last())
    await click(dialog().locator('.segments').nth(index).locator('button').nth(item))
    await close()
  }
  async function enter(scene='hall',painting=false,pause=true){
    const state=await game()
    const started=await held('enter',()=>c('enter-'+scene))
    assert.equal(started.energy,state.energy-30)
    assert.ok(started.live.actors.every(a=>a.stamina===6))
    await p.locator('[data-screen=field][data-ready=true]').waitFor()
    assert.equal(await p.locator('[data-screen=field]').getAttribute('data-view'),painting?'painting':'webgl')
    if(pause)await held('auto',()=>c('auto'))
    if(pause)await test('step').waitFor()
  }
  async function leave(){
    await c('leave')
    await held('leave',()=>click(dialog().locator('button.primary')))
    await screen('hub')
  }
  async function inspect(id,command=null){
    if(command){
      await c('command')
      await p.locator('input[name=command]').fill(command)
      await c('send-command')
    }else{
      await c('spots')
      await c('spot-'+id)
    }
    await p.locator('.evidence-dialog').waitFor()
    assert.ok((await dialog().locator('img').first().getAttribute('src')).endsWith('/'+id+'.webp'))
  }
  async function collect(...ids){
    for(const id of ids){
      await inspect(id)
      await c('collect')
      await c('back-field')
    }
  }
  const card=id=>p.locator('[data-card='+id+'] .card-body')
  async function pick(...ids){
    await screen('board')
    if(await p.locator('.debate.expanded .expand-discussion').isVisible())await c('expand-discussion')
    const clear=p.locator('.composer-head > .text-link')
    if(await clear.isEnabled())await click(clear)
    for(const id of ids) await click(card(id))
    assert.equal(await p.locator('.clue-card.pinned').count(),ids.length)
  }
  async function discuss(ids,link,message=''){
    await pick(...ids)
    await p.locator('.debate textarea').fill(message)
    const state=await held('discuss',()=>c('discuss'))
    const note=state.cases[state.caseId].notes[0]
    assert.deepEqual(note.inputs??note.ids,ids)
    if(link)assert.ok(note.linkIds.includes(link),JSON.stringify(note))
    assert.equal(note.message,message)
    assert.equal(note.replies.length,state.team.length)
    await test('conclusion').waitFor()
    if(touch&&await p.locator('.debate.expanded .expand-discussion').isVisible())await c('expand-discussion')
    return note
  }
  async function file(statement,reward,ending,all=true) {
    if(await screenNow()==='board'||await screenNow()==='hub'){
      if(await p.locator('.debate.expanded .expand-discussion').isVisible())await c('expand-discussion')
      await c('report')
      if((await game()).live)await c('confirm-leave-report')
    }
    await screen('report')
    const list=p.locator('.citation')
    if(all&&await list.count()>await p.locator('.citation[aria-pressed=true]').count())await c('cite-all')
    await p.locator('textarea[name=statement]').fill(statement)
    assert.equal(await test('submit-report').isEnabled(),true,await test('interpretation').innerText())
    if(ending==='lining'||ending==='rescued')await snap('report-'+ending)
    const state=await held('submit',()=>c('submit-report'))
    const r=state.cases[state.caseId]
    assert.equal(r.ending.total,reward)
    assert.equal(r.ending.id,ending)
    assert.equal(r.ending.statement,statement)
    await screen('ending')
    await snap('ending-'+ending+(state.caseId==='job'?state.jobNo:''))
    return state
  }
  return {p,screen,test,click,c,button,close,back,game,held,snap,drag,title,login,profile,saveAgent,recruit,setting,enter,leave,inspect,collect,card,pick,discuss,file}
}

async function desktop(){
  const h=await play({})
  const {p,c,test,click,game,snap,screen,held,drag,close,back,card}=h
  await h.title()
  await h.login('start')
  await c('view-model')
  await p.locator('.actor-pane canvas').waitFor()
  await p.locator('.actor-loading').waitFor({state:'hidden'})
  await click(p.locator('.actor-views button').nth(2))
  await p.waitForTimeout(320)
  await snap('glove')
  await close()
  await h.profile('balanced',true)
  const input=p.locator('textarea[name=question]')
  await input.fill('')
  assert.ok(await test('save-flow').isDisabled())
  await input.fill('有可收集的线索吗？')
  await test('port-yes').selectOption('')
  assert.ok(await test('save-flow').isDisabled())
  await test('port-yes').selectOption('b')
  await click(p.locator('[data-node=a] [data-port=no]'))
  await click(p.locator('[data-node=b] .flow-hit'))
  assert.equal(await test('port-no').inputValue(),'b')
  await test('port-no').selectOption('c')
  await click(p.locator('.add-node'))
  await click(p.locator('dialog .flow-list button').first())
  assert.equal(await p.locator('.flow-node').count(),4)
  await click(h.button('撤销'))
  await p.locator('[data-node=a] .flow-hit').waitFor()
  await drag(p.locator('[data-node=a] .flow-hit'),29,-18)
  await c('trial')
  await p.locator('.trial-dialog li').first().waitFor()
  assert.equal(await p.locator('.trial-dialog li').count(),6)
  await close()
  assert.equal((await game()).wallet,120)
  const created=await h.saveAgent(120)
  assert.ok(created.agents[0].workflow.nodes[0].x>245,'graph drag lost '+JSON.stringify(created.agents[0].workflow))
  await p.locator('.toast').click()
  await snap('office')
  await c('cases'); await screen('cases')
  assert.equal(await p.locator('.folder.locked').count(),2)
  await snap('cases')
  await back()
  line('✓ Registration goes straight to a capped assistant build. Hand, graph, links, trial and one charge checked.')
  await h.enter()
  await p.waitForTimeout(330)
  await snap('field')
  await p.mouse.move(740,340)
  await p.mouse.down({button:'right'})
  await p.waitForSelector('[data-observing=true].field')
  await snap('observe')
  await p.mouse.up({button:'right'})
  await p.waitForSelector('[data-observing=false].field')
  await p.keyboard.down('w')
  await p.waitForTimeout(150)
  await p.keyboard.up('w')
  for(let i=0;i<6;i++){
    const next=await held('tick',()=>c('step'))
    assert.equal(next.live.actors[0].stamina,5-i)
    assert.equal(next.energy,90)
  }
  await test('step').waitFor({state:'hidden'})
  await c('log');await snap('log');await close()
  let state=await game()
  assert.equal(state.live.actors[0].status,'exhausted')
  assert.equal(Object.keys(state.cases.silver.found).length,3)
  await p.reload()
  await p.locator('[data-screen=field][data-ready=true]').waitFor()
  state=await game()
  assert.equal(state.energy,90);assert.equal(state.live.actors[0].stamina,0)
  await h.inspect('letter','调查写字台的信')
  if(await test('collect').isVisible())await c('collect')
  await c('back-field')
  await h.collect('poster')
  await c('field-board')
  await h.pick('letter')
  const moved=await held('layout',()=>drag(card('case'),37,-32))
  assert.equal(await p.locator('.clue-card.pinned').count(),1,'Dragging must not toggle selection')
  assert.ok(moved.cases.silver.positions.case.y<116)
  await click(card('case'))
  assert.equal(await p.locator('.clue-card.pinned').count(),2)
  await snap('board')
  await p.reload()
  await screen('board')
  assert.deepEqual((await game()).cases.silver.positions.case,moved.cases.silver.positions.case)
  const note=await h.discuss(['case','letter'],'paper','纸和银有什么联系？')
  assert.equal(note.source,'rules')
  await snap('discussion')
  await c('history');await click(p.locator('.discussion-history .dialog-body button').first())
  await back()
  await screen('field')
  assert.equal((await game()).energy,90)
  await c('observe')
  await h.inspect('case')
  await c('trace')
  await snap('trace')
  await c('back-field')
  await h.leave()
  await c('board')
  await h.discuss(['seam','poster'],'nest')
  await h.file('白蚁叼走了沾银的纸。',180,'nest',false)
  for(const [explanation,key] of [['起初没有装银','empty'],['皮箱有夹层。','lining'],['被调包了。','swap']]){
    await c('reopen'); await screen('hub')
    await h.file(explanation,0,key)
  }
  state=await game()
  assert.equal(state.wallet,180)
  assert.equal(state.cases.silver.seen.length,4)
  line('✓ 3D navigation, observation, exhaustion, board drag vs selection, persistence, hidden trail and four endings.')
  await c('ending-home')
  await h.recruit(180,'logic')
  await c('cases'); await c('select-letter')
  await screen('hub')
  assert.equal(await test('enter-tower').isDisabled(),true)
  await h.enter()
  await h.collect('ticket','clock','letter')
  await c('field-board')
  await h.discuss(['clock','ticket'],'delay')
  await back(); await h.leave()
  await h.enter('tower')
  await snap('tower')
  await h.collect('gear','coat','log','window','wire')
  await h.leave()
  await c('board')
  await h.discuss(['letter','log'],'reader')
  await h.discuss(['coat','gear'],'device')
  await h.discuss(['window','wire'],'danger')
  await snap('tower-board')
  await c('report')
  await c('cite-all')
  const field=p.locator('textarea[name=statement]')
  await field.fill('米拉或者奥伦用纽扣阻止列车过桥。')
  assert.equal(await test('submit-report').isDisabled(),true)
  await field.fill('韦尔用纽扣阻止列车过桥。')
  await c('submit-report')
  await p.locator('.report-reminder [role=alert]').waitFor()
  assert.equal((await game()).wallet,0)
  await h.file('米拉用纽扣卡住了钟，为了阻止列车过桥。',240,'rescued')
  await c('ending-home')
  await h.recruit(240,'empathy')
  await c('cases');await c('select-job')
  await screen('hub')
  await h.setting(0,1)
  for(const [i,answer] of ['诺曼','诺曼','莉娅'].entries()){
    if(i)await c('next-case')
    await screen('hub')
    if(i===1)await held('rest',()=>c('rest'))
    await h.enter('hall',true)
    if(i>0)assert.equal(await p.locator('.field-last').count(),0,'Old commission log visible')
    await held('tick',()=>c('step'))
    await h.collect('case','poster','clock','ticket','letter')
    await c('field-board')
    await h.discuss(['case','poster','clock'],'roster')
    if(i>0)await h.discuss(['case','ticket'],'pin')
    if(i>1)await h.discuss(['letter','poster'],'recital')
    await h.file(answer,80+i*20,'returned')
  }
  await c('ending-home')
  state=await h.recruit(240,'craft')
  assert.equal(state.wallet,60)
  assert.equal(state.team.length,3)
  assert.equal(state.agents.length,4)
  await c('crew')
  await c('deploy-a4')
  assert.deepEqual((await game()).team,['a1','a2','a3'])
  await held('team',()=>c('deploy-a2'));await held('team',()=>c('deploy-a4'))
  await snap('crew')
  assert.deepEqual((await game()).team,['a1','a3','a4'])
  await click(p.locator('[data-agent=a4] .text-link'))
  await input.fill('仅在难度不超过 4 时取证吗？')
  await h.saveAgent(0,true)
  await back()
  await click(p.locator('.office-brand'))
  await screen('title')
  await click(h.button('退出登录'))
  await click(p.locator('dialog .primary'))
  await test('guest').waitFor()
  await h.login('login')
  assert.equal((await game()).agents.length,4)
  line('✓ Strict two-room story, correction of rejected report, earnings 180/240/80/100/120, four hires, three places and sign-in.')
  await p.close()
}

async function mobile(){
  const h=await play({width:390,height:844,touch:true,lang:'en'})
  const {p,c,screen,click,held,back,game,snap}=h
  await h.title()
  await h.login()
  await h.profile('perception',true)
  assert.match(await p.locator('textarea[name=question]').inputValue(),/traces/)
  await back()
  await screen('hire')
  await c('build-logic')
  await c('profile-next')
  const question=p.locator('textarea[name=question]')
  assert.match(await question.inputValue(),/time record/,'untouched recommendation must follow the new stats')
  const custom='Is there a visible tear in the paper?'
  await question.fill(custom)
  await back()
  await c('build-perception')
  await c('profile-next')
  assert.equal(await question.inputValue(),custom,'author edits must survive a profile change')
  await h.saveAgent(120)
  await click(p.locator('.toast'))
  await snap('office')
  await h.setting(0,1)
  await h.enter('hall',true)
  await snap('field')
  await h.inspect('ticket','Inspect the ticket office')
  await c('collect');await c('back-field')
  await h.collect('clock','letter','case','poster')
  await c('field-board')
  await h.pick('clock')
  await held('layout',()=>h.drag(h.card('ticket'),14,-21))
  assert.equal(await p.locator('.clue-card.pinned').count(),1)
  await snap('board')
  await h.discuss(['ticket','clock'],'tare','Was the weight recorded correctly?')
  await c('expand-discussion');await snap('discussion')
  await c('expand-discussion')
  await h.file('It was empty from the start.',180,'empty',false)
  await c('reopen');await screen('hub')
  await h.enter('hall',true,false)
  await c('field-board')
  await p.waitForTimeout(3050)
  assert.equal((await game()).live.actors[0].stamina,6,'Open board must pause agent loop')
  await back();await h.leave()
  await click(p.locator('.office-brand'))
  await click(p.locator('.title-links button').first())
  await p.locator('[name=username]').fill('English_file')
  await p.locator('[name=password]').fill('English_demo_test')
  await click(p.locator('.auth-form .primary'))
  await p.locator('dialog').waitFor({state:'hidden'})
  assert.equal((await game()).wallet,180)
  await p.close()
  line('✓ English touch flow, gesture without selection, spoken-style commands, report, pause on board and guest upgrade.')
}
async function recovery(){
  const h=await play({width:1180,height:810,lang:'zh'})
  const {p,c,screen,test,game,held,click,back,snap}=h
  await h.title()
  await h.login()
  const name=p.locator('input[name=name]')
  await name.fill('罗兰')
  await c('build-logic')
  await p.reload()
  await screen('hire')
  assert.equal(await name.inputValue(),'罗兰','name draft lost')
  assert.equal(await test('build-logic').getAttribute('aria-pressed'),'true')
  await c('profile-next')
  const q=p.locator('textarea[name=question]')
  await q.fill('有签名吗？')
  await test('port-yes').selectOption('')
  await p.reload()
  await screen('workflow')
  assert.equal(await q.inputValue(),'有签名吗？')
  assert.equal(await test('port-yes').inputValue(),'')
  assert.ok(await test('save-flow').isDisabled())
  await test('port-yes').selectOption('b')

  // The service commits on the first try, but the browser receives an
  // interrupted reply. Only a retry with the SAME request ID is safe.
  const responses=[]
  const loseOnce=async route=>{
    const body=route.request().postDataJSON()
    if(body.action.type!=='recruit')return route.continue()
    const response=await route.fetch()
    responses.push({request:body.requestId,status:response.status()})
    if(responses.length===1)return route.fulfill({status:200,contentType:'text/plain',body:'incomplete'})
    await route.fulfill({response})
  }
  await p.route('**/api/act',loseOnce)
  await c('save-flow')
  await screen('hub')
  await p.unroute('**/api/act',loseOnce)
  assert.equal(responses.length,2)
  assert.deepEqual(responses[0],responses[1])
  assert.equal((await game()).wallet,0)
  assert.equal((await game()).ledger.filter(x=>x.kind==='recruit').length,1)
  line('✓ Assistant stat and invalid graph drafts restored. An interrupted successful hire repeated the request with one debit.')
  await h.setting(0,1)
  await h.enter('hall',true)
  await h.collect('ticket','clock')
  await c('field-board')
  await h.pick('ticket','clock')
  const message='两次过磅会不会根本没有称量？'
  await q.fill(message)
  await p.reload()
  await screen('board')
  assert.equal(await q.inputValue(),message)
  assert.equal(await p.locator('.clue-card.pinned').count(),2)
  assert.equal((await game()).energy,90)
  const lost=route=>route.fulfill({status:200,contentType:'text/plain',body:'offline'})
  await p.route('**/api/act',lost)
  await c('discuss')
  await p.locator('.form-error').waitFor()
  assert.equal(await q.inputValue(),message)
  assert.equal((await game()).cases.silver.notes.length,0)
  await p.unroute('**/api/act',lost)
  const state=await held('discuss',()=>c('discuss'))
  assert.equal(state.cases.silver.notes[0].message,message)
  assert.equal(state.cases.silver.notes.length,1)
  await c('report')
  await c('confirm-leave-report')
  await screen('report')
  const input=p.locator('textarea[name=statement]')
  const opinion='我认为银箔从未装进皮箱。'
  await input.fill(opinion)
  await p.reload();await screen('report')
  assert.equal(await input.inputValue(),opinion)
  assert.equal(await p.locator('.citation[aria-pressed=true]').count(),2)
  await click(p.locator('.screen-header .lang'))
  assert.equal(await input.inputValue(),opinion)
  await snap('draft')
  line('✓ Unsent question, citations and report survive reload and UI language change. Failed discussion preserves text.')
  const other=await p.context().newPage()
  other.on('pageerror',e=>errors.push(e.message))
  await other.goto(origin)
  await other.getByTestId('start').click()
  await other.getByTestId('rest-header').click()
  await other.waitForFunction(()=>document.querySelector('[data-testid=rest-header]')?.disabled)
  const request=p.waitForResponse(r=>r.url()===origin+'/api/act')
  await c('submit-report')
  assert.equal((await request).status(),409)
  await p.locator('.form-error').waitFor()
  assert.equal(await input.inputValue(),opinion)
  assert.equal((await game()).wallet,0)
  const ok=await held('submit',()=>c('submit-report'))
  assert.equal(ok.wallet,180)
  assert.equal(ok.energy,120)
  assert.equal(ok.cases.silver.ending.statement,opinion)
  await screen('ending')
  await p.reload();await screen('ending')
  await c('reopen');await screen('hub')
  await c('report');await screen('report')
  assert.equal(await input.inputValue(),'')
  await input.fill('草稿仅本页可见')
  await back();await screen('hub')
  await click(p.locator('.office-brand'));await screen('title')
  await click(p.locator('.title-links button').last())
  await click(p.locator('dialog .primary'))
  await test('guest').waitFor()
  assert.ok(!(await p.evaluate(()=>JSON.stringify(sessionStorage))).includes('草稿仅本页可见'))
  await other.close()
  await p.close()
  line('✓ A second tab changed the save. The stale report waited for review, kept its draft and paid once on resubmission. Sign out cleared drafts.')
}

async function devices(){
  const h=await play({width:320,height:568,touch:true,lang:'en'})
  const {p,c,held,click,screen,snap,back}=h
  async function size(width,height){
    await p.setViewportSize({width,height})
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  }
  async function checkScene(name,ids){
    const image=p.locator('.scene-plate')
    await image.evaluate(el=>el.decode())
    const portrait=await p.evaluate(()=>matchMedia('(max-aspect-ratio:5/6)').matches)
    assert.ok((await image.evaluate(el=>el.currentSrc)).endsWith('/art/'+name+(portrait?'-portrait':'')+'.webp'))
    const overlaps=await p.evaluate(()=>{
      const labels=[...document.querySelectorAll('.picture-spot b')].filter(el=>parseFloat(getComputedStyle(el).opacity)>.1)
      const rects=[...labels,...document.querySelectorAll('.picture-spot i,.field-actions,.field-tasks,.team-hud,.location-group')].map(n=>n.getBoundingClientRect())
      return labels.flatMap((label,i)=>{
        const r=rects[i]
        return rects.flatMap((s,j)=>j!==i&&s.width&&s.height&&Math.min(s.right,r.right)-Math.max(s.left,r.left)>2&&
          Math.min(s.bottom,r.bottom)-Math.max(s.top,r.top)>2?[[label.textContent,labels[j]?.textContent??'HUD #'+j]]:[])
      })
    })
    assert.deepEqual(overlaps,[],name+' marker overlaps '+JSON.stringify(overlaps))
    const trouble=await p.locator('.picture-spot').evaluateAll(els=>els.flatMap(el=>{
      const b=el.getBoundingClientRect(),r=el.querySelector('b').getBoundingClientRect()
      const top=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
      if(!el.contains(top)||r.x<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)
        return [[el.dataset.id,top?.className,r.toJSON()]]
      return []
    }))
    assert.deepEqual(trouble,[],name+' markers must stay reachable '+JSON.stringify(trouble))
    for(const id of ids) {
      await click(p.locator('.picture-spot[data-id="'+id+'"]'))
      const panel=p.locator('.evidence-dialog')
      await panel.waitFor()
      assert.equal(await panel.locator('img').first().getAttribute('src'),'/art/'+id+'.webp')
      await held('inspect',()=>c('collect'))
      await c('back-field')
    }
  }
  await h.title();await h.login()
  await c('view-model')
  await p.locator('.model-message').filter({hasText:/unavailable/}).waitFor()
  await h.close()
  await h.profile('empathy',true)
  await size(568,320);await snap('workflow-landscape')
  await h.saveAgent(120)
  await click(p.locator('.toast'))
  async function checkOffice(label) {
    await snap(label)
    const failures=await p.evaluate(()=>[...document.querySelectorAll('.office-scroll,.case-overview,.case-departure,.destination,.assignment-brief,.case-tally')].flatMap(el=>{
      const r=el.getBoundingClientRect()
      if (r.x<0||r.right>innerWidth+1||el.scrollWidth>el.clientWidth+2) return [[el.className,Math.round(r.x),Math.round(r.right),el.scrollWidth,el.clientWidth]]
      if(el.matches('.destination')&&!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return [el.className+' obscured']
      return []
    }))
    assert.deepEqual(failures,[],label+' on phone')
  }
  await checkOffice('office-landscape')
  await size(320,568)
  await checkOffice('office')
  assert.equal(await p.evaluate(()=>!!document.createElement('canvas').getContext('webgl2')),false)
  await h.enter('hall',true)
  await p.locator('.toast').click({timeout:1200}).catch(()=>{})
  await snap('fallback')
  await checkScene('hall',['ticket','clock'])
  await size(568,320)
  await c('observe')
  await snap('focus-landscape')
  await checkScene('hall',[])
  await c('field-board')
  await snap('board-landscape')
  await size(320,568)
  await h.discuss(['ticket','clock'],'tare','Is the weight right?')
  await h.file('Never packed',180,'empty',false)
  await c('next-case');await screen('hub')
  await h.enter('hall',true)
  await p.locator('.toast').click({timeout:1200}).catch(()=>{})
  await size(768,1024)
  await snap('main-clock')
  await checkScene('hall',['clock','ticket','letter'])
  await c('field-board')
  await h.discuss(['ticket','clock'],'delay')
  await back();await h.leave()
  await size(390,844)
  await h.enter('tower',true)
  await p.locator('.toast').click({timeout:1200}).catch(()=>{})
  await snap('tower-portrait')
  await checkScene('tower',['gear','wire','log','coat','window'])
  await size(568,320)
  await c('observe')
  await checkScene('tower',[])
  await snap('tower-landscape')
  await h.leave()
  await size(2560,1080)
  await snap('office-ultrawide')
  await c('board')
  await h.discuss(['letter','log'],'reader')
  await h.discuss(['coat','gear'],'device')
  await h.discuss(['wire','window'],'danger')
  await snap('board-ultrawide')
  await size(568,320)
  await h.file('Mira used her button to avoid a crash at the bridge.',240,'rescued')
  await p.close()
  line('✓ WebGL disabled, automatic fallbacks, phone, tablet and ultrawide, illustrated hall and tower, both chapters.')
}

async function model(){
  const h=await play({width:1280,height:800,lang:'en'})
  const {p,c,held,game,snap}=h
  await h.title();await h.login();await h.profile('balanced')
  await p.locator('textarea[name=question]').fill('Is this object related to recording a time?')
  await h.saveAgent(120)
  assert.ok((await (await p.request.get(origin+'/api/session')).json()).model,'Run model:setup first')
  await h.enter()
  const state=await held('tick',()=>c('step'))
  assert.ok(['model','fallback'].includes(state.log[0].source),JSON.stringify(state.log[0]))
  await h.collect('case','letter')
  await c('field-board')
  const note=await h.discuss(['case','letter'],'paper','What material do these have in common?')
  await snap('model')
  assert.equal(note.source,'model',note.notice)
  assert.equal((await game()).live.actors[0].stamina,5)
  line('✓ On-device model via browser. Field '+state.log[0].source+', discussion '+note.source+'.')
  await p.close()
}
try{
  const channel=process.env.TD_BROWSER??'chrome'
  const args=checkDevices?['--disable-webgl']:[]
  try {browser=await chromium.launch({channel,args})}
  catch(e){
    if(process.env.TD_BROWSER)throw e
    browser=await chromium.launch({args})
  }
  if(checkVoices)await perspectives(play,line)
  else if(checkReasoning)await reasoning(play,line)
  else if(checkRecovery)await recovery()
  else if(checkDevices)await devices()
  else if(liveModel){await model();await modelInquiry(play,line)}
  else{
    if(!process.argv.includes('--mobile'))await desktop()
    if(!process.argv.includes('--desktop'))await mobile()
  }
  assert.deepEqual(errors,[])
  line('✓ '+screens.length+' captures verified with Chromium '+browser.version()+'.')
  const resultName=checkVoices?'voices':checkReasoning?'reasoning':checkRecovery?'recovery':checkDevices?'devices':liveModel?'model':
    process.argv.includes('--mobile')?'mobile':process.argv.includes('--desktop')?'desktop':'results'
  await writeFile(out+'/'+resultName+'.json',JSON.stringify({journal,screens},null,2))
} catch(e){
  if(active&&!active.isClosed()){
    await active.screenshot({path:out+'/failed.png'}).catch(()=>{})
    console.error((await active.locator('body').innerText().catch(()=>'' )).slice(0,800))
  }
  if(errors.length)console.error(errors.slice(0,5))
  throw e
}finally{
  await browser?.close()
  await app.close()
}

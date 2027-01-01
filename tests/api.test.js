import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createApi} from '../server/api.js'
import {pointsFor} from '../src/game/rules.js'
import {createWorkflow} from '../src/agent/index.js'

async function station(t){
  const dir=await mkdtemp(join(tmpdir(),'mistline-api-'))
  const model={available:false,close(){}}
  const file=join(dir,'game.db')
  let api=createApi({file,model})
  const server=createServer((req,res)=>api.handler(req,res,()=>res.end()))
  await new Promise(done=>server.listen(0,'127.0.0.1',done))
  const origin='http://127.0.0.1:'+server.address().port
  t.after(async()=>{
    await new Promise(done=>server.close(done))
    api.close()
    await rm(dir,{recursive:true})
  })
  const client=()=>{
    let cookie=''
    async function call(path,input,status=200,from=origin) {
      const r=await fetch(origin+'/api/'+path,{method:input?'POST':'GET',headers:{cookie,origin:from,'content-type':'application/json'},
        body:input?JSON.stringify(input):undefined})
      const next=r.headers.get('set-cookie')
      if(next) {
        assert.match(next,/HttpOnly; SameSite=Strict/)
        cookie=next.split(';')[0]
      }
      const body=await r.json()
      assert.equal(r.status,status,body.error)
      return body
    }
    return call
  }
  return {client,restart(){api.close();api=createApi({file,model})}}
}
const person={type:'player',name:'Ada',appearance:'iris',stats:pointsFor('balanced')}
const args=(body,action)=>({owner:body.user.id,version:body.version,action,requestId:crypto.randomUUID()})
test('isolated registration, persistence across restart, account upgrade and session exit',async t=>{
  const hub=await station(t)
  const first=hub.client(),second=hub.client()
  const login={name:'station1',password:'test-only-pass'}
  assert.equal((await first('session')).user,null)
  assert.equal((await first('guest',{},403,'https://unrelated.test')).error,'origin')
  let v=await first('guest',{})
  assert.ok(v.user.guest)
  assert.equal(v.game.wallet,120)
  assert.ok(!Object.hasOwn(v.game,'player'))
  await first('act',args(v,person),400)
  v=await first('act',args(v,{...person,type:'recruit',workflow:createWorkflow()}))
  v=await first('claim',login)
  assert.ok(!v.user.guest)
  assert.equal(v.game.agents[0].name,'Ada')
  const other=await second('register',{...login,name:'station2'})
  await second('act',args(v,person),409)
  assert.equal(other.game.agents.length,0)
  assert.equal((await second('session')).game.wallet,120)
  hub.restart()
  assert.equal((await first('session')).game.wallet,0)
  await first('logout',{owner:v.user.id})
  await first('act',args(v,person),401)
  await first('login',{...login,password:'not-my-pass'},401)
  await first('register',login,409)
  const resumed=await first('login',{...login,name:'STATION1'})
  assert.equal(resumed.game.wallet,0)
  assert.ok(!JSON.stringify(resumed).includes(login.password))
})
test('CAS and request replay prevent double debits or stale grants',async t=>{
  const app=await station(t)
  const req=app.client()
  const v=await req('guest',{})
  const join=args(v,{...person,type:'recruit',name:'Mel',workflow:createWorkflow()})
  const [left,right]=await Promise.all([req('act',join),req('act',join)])
  assert.equal(left.version,right.version)
  assert.equal(right.game.wallet,0)
  assert.equal(right.game.agents.length,1)
  await req('act',{...join,requestId:crypto.randomUUID()},409)
  const start=args(right,{type:'enter',sceneId:'hall'})
  const first=await req('act',start)
  await req('act',args(first,{type:'tick'}))
  const replay=await req('act',start)
  assert.equal(replay.game.energy,90)
  assert.equal(replay.game.live.actors[0].stamina,5)
  assert.equal(Object.keys(replay.game.cases.silver.found).length,0)
  assert.ok(!JSON.stringify(replay).includes('星群'))
  const race=['clock','poster'].map(id=>args(replay,{type:'inspect',id}))
  await req('act',race[0])
  await req('act',race[1],409)
  const end=await req('session')
  assert.deepEqual(Object.keys(end.game.cases.silver.found),['clock'])
})

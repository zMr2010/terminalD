import {openDatabase,cookie,cookieName} from './database.js'
import {requireRule,RuleError} from './engine/checks.js'
import {readGame,reduceGame} from './engine/game.js'
import {dictation} from './dictation.js'
import {localSpeech} from './speech.js'
import {localModel} from './model.js'

async function bodyOf(req) {
  requireRule(/^application\/json\b/i.test(req.headers['content-type']??''),'invalid',415)
  let size=0
  const chunks=[]
  for await(const chunk of req) {
    size+=chunk.length
    requireRule(size<=32768,'tooLarge',413)
    chunks.push(chunk)
  }
  try {
    const body=JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if(body && typeof body==='object' && !Array.isArray(body)) return body
  } catch { /* Malformed messages are ordinary validation failures. */ }
  throw new RuleError('invalid')
}
function sameOrigin(req) {
  const origin=req.headers.origin
  if(!origin) return !req.headers['sec-fetch-site'] || ['same-origin','none'].includes(req.headers['sec-fetch-site'])
  try { return new URL(origin).host===req.headers.host } catch {return false}
}

export function createApi({file,model=localModel(),speech=localSpeech()}={}) {
  const db=openDatabase(file)
  const pending=new Map()
  let attempts=[],activeLogins=0
  function payload(account) {
    const info={model:model.available,speech:speech.available}
    if (!account) return {...info, user:null}
    return {...info, user:{id:account.id,name:account.name,guest:!!account.guest},version:account.version,
      game:readGame(account.state)}
  }
  async function dispatch(account,token,body,signal) {
    const {requestId,version,action,lang,mode,owner}=body
    requireRule(account.id===owner,'conflict',409)
    requireRule(typeof requestId==='string' && /^[A-Za-z0-9_-]{8,64}$/.test(requestId),'invalid')
    if (JSON.parse(account.recent).includes(requestId)) return account
    requireRule(account.version===version,'conflict',409)
    const key=account.id+':'+requestId
    if(pending.has(key)) return pending.get(key)
    const task=(async()=>{
      const next=await reduceGame(readGame(account.state),action,{
        lang,signal,timeoutMs:26000,
        generate: mode==='model' && model.available ? model.generate : undefined,
      })
      signal.throwIfAborted()
      requireRule(db.lookup(token)?.id===account.id,'expired',401)
      return db.save(account,next,requestId)
    })()
    pending.set(key,task)
    try { return await task } finally { pending.delete(key) }
  }
  async function handler(req,res,next) {
    const url=(req.url||'').split('?')[0]
    if(!url.startsWith('/api/'))return next()
    const send=(status,data)=>{
      if(res.destroyed || res.writableEnded) return
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'})
      res.end(JSON.stringify(data))
    }
    const abort=new AbortController()
    res.once('close',()=>{if(!res.writableEnded) abort.abort()})
    const token=(req.headers.cookie??'').split(';').map(c=>c.trim()).find(c=>c.startsWith(cookieName+'='))?.slice(cookieName.length+1)??''
    try {
      requireRule(sameOrigin(req),'origin',403)
      const account=db.lookup(token)
      if(req.method==='GET' && url==='/api/session') return send(200,payload(account))
      requireRule(req.method==='POST','invalid',405)
      if(url==='/api/dictate')return send(200,await dictation(req,account,speech,abort.signal))
      const body=await bodyOf(req)
      if (['/api/guest','/api/register','/api/login','/api/claim'].includes(url)) {
        attempts=attempts.filter(t=>t>Date.now()-60000)
        requireRule(attempts.length<36 && activeLogins<3,'rate',429)
        attempts.push(Date.now())
        if(url==='/api/claim') requireRule(account?.guest,'expired',401)
        else requireRule(!account,'conflict',409)
        activeLogins++
        try {
          const session=url==='/api/login'?await db.login(body):
            await db.register(body,url==='/api/guest',url==='/api/claim'?account:null)
          if(token)db.logout(token)
          res.setHeader('Set-Cookie',cookie(session.token))
          return send(200,payload(session.account))
        } finally {activeLogins--}
      }
      if(url==='/api/logout') {
        if(account)requireRule(account.id===body.owner,'conflict',409)
        db.logout(token)
        res.setHeader('Set-Cookie',cookie(''))
        return send(200,payload(null))
      }
      requireRule(account,'expired',401)
      requireRule(url==='/api/act','invalid',404)
      return send(200,payload(await dispatch(account,token,body,abort.signal)))
    } catch(error) {
      if (abort.signal.aborted) return
      if (error instanceof RuleError) return send(error.status,{error:error.code,detail:error.detail})
      console.error('Station service:',error?.code || error?.name)
      send(500,{error:'internal'})
    }
  }
  return {handler,close(){model.close();speech.close();db.close()}}
}

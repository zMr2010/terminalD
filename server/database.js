import * as sqlite from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {createHash, randomBytes, randomUUID, scrypt, timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {freshGame} from './engine/game.js'
import {requireRule} from './engine/checks.js'

const derive=promisify(scrypt)
const SESSION_SECONDS=30*86400
const hash = token => createHash('sha256').update(token).digest('hex')
const passwordKey = (password,salt) => derive(password,salt,64,{N:131072,r:8,p:1,maxmem:175*1024*1024})
const keyOf = username => username.normalize('NFKC').toLowerCase()
const fields = 'id, name, guest, version, state, recent'
function credentials({name,password}) {
  requireRule(typeof name==='string' && /^[\p{L}\p{N}_.-]{2,24}$/u.test(name.trim()),'badUser')
  requireRule(typeof password==='string' && password.length>=6 && password.length<=128,'badPassword')
  return {name:name.trim(),password}
}

export const cookieName='mistline_session'
export const cookie = token => cookieName+'='+token+'; Path=/api; HttpOnly; SameSite=Strict; Max-Age='+(token ? SESSION_SECONDS : 0)

export function openDatabase(file=process.env.MIST_DB || join(process.cwd(),'.local/desk.sqlite')) {
  if (file!==':memory:') mkdirSync(dirname(file),{recursive:true,mode:0o700})
  const DB = sqlite.Database || sqlite.DatabaseSync
  const db=new DB(file)
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=2000;
    CREATE TABLE IF NOT EXISTS desks(
      id TEXT PRIMARY KEY, name TEXT NOT NULL, handle TEXT UNIQUE, salt TEXT, digest BLOB,
      guest INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL,
      recent TEXT NOT NULL DEFAULT '[]'
    );
    CREATE TABLE IF NOT EXISTS tickets(
      token TEXT PRIMARY KEY, desk TEXT NOT NULL REFERENCES desks(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL
    );
    DELETE FROM tickets WHERE expires < unixepoch();
    DELETE FROM desks WHERE guest=1 AND id NOT IN (SELECT desk FROM tickets);
  `)
  const read = id => db.prepare('SELECT '+fields+' FROM desks WHERE id=?').get(id)
  function lookup(token) {
    if (!token) return null
    return db.prepare('SELECT '+fields+' FROM desks JOIN tickets ON tickets.desk=desks.id WHERE token=? AND expires>unixepoch()').get(hash(token))
  }
  function signIn(id) {
    const token=randomBytes(32).toString('hex')
    db.prepare('INSERT INTO tickets(token,desk,expires) VALUES(?,?, unixepoch()+?)').run(hash(token),id,SESSION_SECONDS)
    return {account:read(id),token}
  }
  async function register(input={}, guest=false, upgrade) {
    const {name,password}=guest ? {name:''} : credentials(input)
    const salt = guest ? null : randomBytes(24).toString('hex')
    const digest = guest ? null : await passwordKey(password,salt)
    if (!guest) requireRule(!db.prepare('SELECT 1 FROM desks WHERE handle=?').get(keyOf(name)), 'taken',409)
    const id=upgrade?.id??randomUUID()
    if(upgrade) {
      requireRule(upgrade.guest && !guest,'invalid')
      const changed=db.prepare('UPDATE desks SET name=?,handle=?,salt=?,digest=?,guest=0 WHERE id=? AND guest=1')
        .run(name,keyOf(name),salt,digest,id)
      requireRule(changed.changes===1,'expired',401)
    } else {
      db.prepare('INSERT INTO desks(id,name,handle,salt,digest,guest,state) VALUES(?,?,?,?,?,?,?)')
        .run(id,name,guest?null:keyOf(name),salt,digest,guest?1:0,JSON.stringify(freshGame()))
    }
    return signIn(id)
  }
  async function login(input) {
    const {name,password}=credentials(input)
    const row=db.prepare('SELECT id,salt,digest FROM desks WHERE handle=?').get(keyOf(name))
    const candidate=await passwordKey(password,row?.salt??'mistline-nonexistent-account')
    requireRule(row && timingSafeEqual(row.digest,candidate),'wrongLogin',401)
    return signIn(row.id)
  }
  function save(account,state,requestId) {
    const recent=[requestId,...JSON.parse(account.recent)].slice(0,64)
    const changed=db.prepare('UPDATE desks SET state=?,version=version+1,recent=? WHERE id=? AND version=?')
      .run(JSON.stringify(state),JSON.stringify(recent),account.id,account.version)
    if(!changed.changes) {
      const latest=read(account.id)
      requireRule(latest && JSON.parse(latest.recent).includes(requestId),'conflict',409)
      return latest
    }
    return read(account.id)
  }
  return {register,login,save,lookup,close:()=>db.close(),
    logout: token => db.prepare('DELETE FROM tickets WHERE token=?').run(hash(token))}
}

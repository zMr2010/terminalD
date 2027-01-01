import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import test from 'node:test'
import {resources} from '../src/locale/i18n.js'
import {branchTitle,presetTitle,sourceTitle,typeTitle} from '../src/ui/agentLabels.js'
import {APPEARANCES,CASE_IDS,SKILLS,availableScenes} from '../src/game/rules.js'
import {sceneSpots} from '../src/game/spots.js'
import {mainLinks} from '../src/game/stage.js'
import {fileFor} from '../server/cases/index.js'

const languages=['zh','en']
const variables=text=>Array.from(text.matchAll(/\{\{(.*?)\}\}/g),v=>v[1].trim()).sort()
function requireKey(key) {
  for (const lang of languages) assert.ok(resources[lang].translation[key],lang+' '+key)
}
function pair([zh,en],where) {
  assert.ok(zh?.trim() && en?.trim(),where)
  assert.deepEqual(variables(zh),variables(en),where)
  assert.doesNotMatch(en,/\p{Script=Han}/u,where)
}

test('all UI messages are paired with matching variables, no keys lost to merging',async()=>{
  const keys=new Set()
  for(const name of await readdir(new URL('../src/locale',import.meta.url))){
    if(!name.endsWith('.js')||name==='i18n.js')continue
    const {default:messages}=await import('../src/locale/'+name)
    for(const [key,values] of Object.entries(messages)){
      assert.ok(!keys.has(key),name+' overrides '+key)
      keys.add(key)
      assert.equal(values.length,2,key)
      pair(values,key)
      for(const [i,lang] of languages.entries())assert.equal(resources[lang].translation[key],values[i])
    }
  }
  for(const lang of languages) {
    assert.equal(resources[lang].translation.title,'Terminal Detective')
    assert.equal(Object.keys(resources[lang].translation).length,keys.size)
  }
})
test('every literal translation used by the interface is present',async()=>{
  const dir=new URL('../src/ui/',import.meta.url)
  for(const name of await readdir(dir)){
    if(!/\.jsx?$/.test(name))continue
    const source=await readFile(new URL(name,dir),'utf8')
    for(const [,key] of source.matchAll(/\bt\(\s*['"]([a-zA-Z0-9_]+)['"]\s*[,)]/g))requireKey(key)
  }
})
test('procedural keys cover appearance, attributes, graph, cases, ledger and verdicts',()=>{
  const check=(prefix,values)=>values.forEach(k=>requireKey(prefix+k))
  check('appearance_',APPEARANCES)
  check('name_',APPEARANCES)
  check('trait_',SKILLS)
  check('',SKILLS)
  for(const map of [branchTitle,presetTitle,sourceTitle,typeTitle])check('',Object.values(map))
  for(const prefix of ['case_','kind_','reason_','brief_','keywords_'])check(prefix,CASE_IDS)
  check('ledger_',['grant','recruit',...CASE_IDS,'pin','recital'])
  check('bonus_',['pin','recital'])
  check('answer_',['mira','oren','vale','button','wire','fire','bridge','theft','escape',0,1,2,...Object.keys(fileFor({caseId:'silver'}).outcomes)])
  check('lock_',CASE_IDS.slice(1))
  check('key_',[...mainLinks,'roster'])
  check('error_missing_',mainLinks)
  check('hint_',[...mainLinks,'ready','closed','job','jobDone','tower','trace','seam','first','more','discuss','report'])
})
test('each story file supplies the same objects, evidence, skill readings and endings in both languages',()=>{
  const both=(data,path)=>pair([data.zh,data.en],path)
  for(const [caseId,jobNo] of [['silver',0],['letter',0],...Array.from({length:12},(_,i)=>['job',i+1])]){
    const file=fileFor({caseId,jobNo})
    if(file.title)both(file.title,caseId)
    for(const scene of availableScenes(caseId)){
      const [zh,en]=languages.map(lang=>sceneSpots(caseId,scene,lang))
      assert.deepEqual(zh.map(s=>s.id),en.map(s=>s.id))
      for(const [i,spot] of zh.entries()){
        assert.ok(file.clues[spot.id])
        for(const key of ['title','hint'])pair([spot[key],en[i][key]],caseId+' '+spot.id)
      }
    }
    for(const [id,clue] of Object.entries(file.clues)){
      const key=caseId+' '+id
      both(clue.text,key)
      both(clue.title,key)
      for(const skill of SKILLS)both(clue.insights[skill],key+' '+skill)
    }
    for(const link of file.links)both(link.text,link.id)
    for(const [id,ending] of Object.entries(file.outcomes)) {
      both(ending.title,id)
      both(ending.narrative,id)
    }
  }
})
test('rule violations have specific local messages on all game screens',()=>{
  const errors=['origin','noObject','outside','paused','discussion','unknownAgent','unfinished','layout','appearance',
    'badUser','badPassword','wrongLogin','expired','rate','taken','network','conflict','internal','badName',
    'duplicateName','badStats','funds','badGraph','badTeam','closed','tired','collected','noTrace','lockedCase',
    'lockedScene','inField','citations','needDiscussion','needSupport','needProof','wrongPerson','wrongMethod',
    'wrongMotive','fourProofs','needRoster','wrongPorter','finished','statement','invalid',
    'speechUnavailable','speechBusy','speechTimeout','speechFailed','tooLarge']
  for(const key of errors)requireKey('error_'+key)
  assert.equal(resources.zh.translation.wallet,'银珠')
})

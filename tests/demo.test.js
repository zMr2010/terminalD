import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {timedText} from '../scripts/demo-assets.mjs'
import {bilingual} from '../scripts/demo-voices.mjs'
import cues from '../docs/demo/timing.json' with {type:'json'}
import secondRun from '../docs/demo/voices-timing.json' with {type:'json'}
import chapters from '../src/game/chapters.json' with {type:'json'}
import words from '../src/locale/detective.js'

test('The six bilingual chapter controls and the shipped English track follow the recorded game',()=>{
  const synced=timedText(cues)
  assert.deepEqual(synced.chapters,chapters)
  assert.deepEqual(chapters.map(entry=>entry[1]),['demoIntro','demoWitness','demoCompare','demoReuse','demoRevisit','demoEnd'])
  for(const [,key] of chapters){
    assert.equal(words[key].length,2)
    assert.ok(words[key].every(label=>label.trim()))
  }
  assert.equal(synced.vtt,readFileSync(new URL('../public/demo/silver-case.en.vtt',import.meta.url),'utf8'))
})

test('A changed line, a missing translation or a time gap blocks publishing a mismatched walkthrough',()=>{
  const edited=structuredClone(cues)
  edited[2].text+='!'
  assert.throws(()=>timedText(edited),/Subtitle 3/)
  assert.throws(()=>timedText(cues.slice(1)),/bilingual subtitles/)
  const gap=structuredClone(cues)
  gap[1].start+=1500
  assert.throws(()=>timedText(gap),assert.AssertionError)
})

test('The on-device disagreement cut has its own matching subtitles, separate from the spoiler walkthrough',()=>{
  const {vtt,chapters:markers}=timedText(secondRun,bilingual)
  assert.equal(vtt,readFileSync(new URL('../docs/demo/voices.en.vtt',import.meta.url),'utf8'))
  assert.deepEqual(markers,[])
  assert.doesNotMatch(JSON.stringify(bilingual),/白蚁|termites/i)
  assert.ok(secondRun.at(-1).end<cues.at(-1).end)
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {commandFor} from '../src/game/commands.js'
import {sceneSpots} from '../src/game/spots.js'

const spots=sceneSpots('silver','hall','en')
test('all bilingual location titles reach their intended location, including Ticket office',()=>{
  for(const lang of ['zh','en']){
    for(const scene of ['hall','tower']){
      const objects=sceneSpots('letter',scene,lang)
      for(const o of objects){
        assert.deepEqual(commandFor((lang==='en'?'Inspect the ':'去看看')+o.title,objects),{action:'inspect',id:o.id,focus:false})
      }
    }
  }
  assert.deepEqual(commandFor('look under the floorboards',spots),{action:'inspect',id:'case',focus:true})
  for(const phrase of ['停止观察','退出观察模式','exit observation','stop observing']){
    assert.deepEqual(commandFor(phrase,spots),{action:'normal'})
  }
  for(const phrase of ['离开现场','leave now','return to the office','go back to the office']){
    assert.deepEqual(commandFor(phrase,spots),{action:'leave'})
  }
  assert.deepEqual(commandFor('打开线索板',spots),{action:'board'})
  assert.deepEqual(commandFor('hold off',spots),null)
  assert.deepEqual(commandFor('不要离开',spots),null)
  assert.deepEqual(commandFor('请查看皮箱和车票',spots),null)
})

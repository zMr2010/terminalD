import test from 'node:test'
import assert from 'node:assert/strict'
import {RULES, recruitPrice, recommendedPreset, validStats, pointsFor, PRESETS} from '../src/game/rules.js'

test('recruitment uses the whole roster, never the field team size', () => {
  assert.deepEqual([0,1,2,3,4,30].map(recruitPrice), [120,180,240,240,240,240])
  assert.equal(RULES.maxTeam,3)
  assert.equal(RULES.grant + RULES.silver + RULES.letter, 120+180+240)
  assert.equal(3*RULES.job, recruitPrice(3))
  assert.equal(2*(RULES.job + RULES.maxBonuses*RULES.bonus), recruitPrice(30))
})
test('a fixed pool and caps hold for all assistant builds, including every preset', () => {
  for (const key in PRESETS) assert.equal(validStats(pointsFor(key)), key !== 'fresh')
  for (const bad of [null, {}, {perception:7,logic:1,empathy:3,craft:1},
    {perception:2.5,logic:3.5,empathy:3,craft:3}, {...pointsFor('balanced'),cheat:0},
    {...pointsFor('balanced'),perception:4}]) assert.ok(!validStats(bad))
  assert.ok(validStats({perception:6,logic:4,empathy:1,craft:1}))
  assert.deepEqual(Object.keys(PRESETS).slice(0,5).map(k=>recommendedPreset(pointsFor(k))), ['all','trace','time','people','mechanism'])
})

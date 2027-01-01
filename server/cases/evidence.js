import { pair, localized, SKILLS } from '../../src/game/rules.js'
import { sceneSpots } from '../../src/game/spots.js'

// Authors write each clue once. The two languages share IDs, associations
// and checks. The public view omits all the speaker material until acquired.
export function item(title, text, ...readings) {
  const insights = Object.fromEntries(readings.map(([zh,en], i) => [SKILLS[i],pair(zh,en)]))
  return {title:pair(...title),text:pair(...text),insights}
}
export function link(id, ids, skill, zh, en) {
  return {id, ids:ids.split(' '), skill, text:pair(zh,en)}
}
export function evidence(file, caseId, sceneId, id) {
  const spot = id === 'seam'
    ? {skill:'perception',tags:['silver','paper','wood','insect','trace']}
    : sceneSpots(caseId,sceneId,'en').find(s => s.id===id)
  if (!spot || !Object.hasOwn(file.clues,id)) return null
  return {id, sceneId, skill:spot.skill,tags:spot.tags,...file.clues[id]}
}
export function readEvidence(clue, lang) {
  return {
    id:clue.id,skill:clue.skill,tags:clue.tags,
    title:localized(clue.title,lang),text:localized(clue.text,lang),
    insights:Object.fromEntries(Object.entries(clue.insights).map(([k,v])=>[k,localized(v,lang)])),
  }
}

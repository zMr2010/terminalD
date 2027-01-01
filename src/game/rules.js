// Authoritative shared values for both the station UI and the game service.
export const RULES = Object.freeze({
  min: 1, cap: 6, points: 12, maxTeam: 3, entry: 30, energy: 120, stamina: 6,
  grant: 120, silver: 180, letter: 240, job: 80, bonus: 20, maxBonuses: 2,
  fee: Object.freeze([120, 180, 240]), nameLength: 16, statementLength: 360,
})
export const SKILLS = ['perception', 'logic', 'empathy', 'craft']
export const APPEARANCES = ['iris', 'noel', 'ember', 'ash']
export const CASE_IDS = ['silver', 'letter', 'job']
export const ALL_SCENES = {hall: ['ticket', 'clock', 'case', 'letter', 'poster'], tower: ['gear', 'log', 'window', 'wire', 'coat']}
export const PRESETS = {
  balanced: [3, 3, 3, 3], perception: [5, 3, 2, 2], logic: [2, 5, 3, 2],
  empathy: [3, 2, 5, 2], craft: [3, 2, 2, 5], fresh: [1, 1, 1, 1],
}
export function pointsFor(key) {
  return Object.fromEntries(SKILLS.map((k,i) => [k, PRESETS[key][i]]))
}
export const sumStats = stats => SKILLS.reduce((n, k) => n + stats[k], 0)
export function validStats(stats) {
  return !!stats && typeof stats === 'object' && Object.keys(stats).length === 4 &&
    SKILLS.every(k => Number.isInteger(stats[k]) && stats[k] >= RULES.min && stats[k] <= RULES.cap)
    && sumStats(stats) === RULES.points
}
export function specialty(stats) {
  const a = SKILLS.slice().sort((a,b) => stats[b] - stats[a])
  return stats[a[0]] === stats[a[1]] ? 'balanced' : a[0]
}
export const recommendedPreset = stats => ({
  perception: 'trace', logic:'time', empathy:'people', craft:'mechanism', balanced:'all'
})[specialty(stats)]
export const recruitPrice = count => RULES.fee[Math.min(count, RULES.fee.length-1)]
export const isClosed = record => Boolean(record?.ending)
export const current = game => game.cases[game.caseId]
export const caseNumber = game => game.caseId === 'job' ? 2 + game.jobNo : CASE_IDS.indexOf(game.caseId)+1
export const padded = n => String(n).padStart(2,'0')
export function unlocked(game, caseId) {
  return caseId === 'silver' || (caseId === 'letter' && game.cases.silver.seen.length > 0)
    || (caseId === 'job' && game.cases.letter.seen.length > 0)
}
export function towerOpen(record) {
  return record.links.includes('delay')
}
export function localized(field, lang) {
  return typeof field === 'string' ? field : field?.[lang] ?? field?.zh ?? ''
}
export const pair = (zh, en) => ({ zh, en })
export const skillsOf = stats => SKILLS.slice().sort((a,b) => stats[b] - stats[a])
export const canTrace = record => record.links.includes('paper') && !record.found.seam
export function availableScenes(caseId) {
  return caseId === 'letter' ? ['hall', 'tower'] : ['hall']
}
export const canvasSize = Object.freeze({width: 2040, height: 1890})
export const cardSize = Object.freeze({width: 228, height: 200})
export function place(index) {
  return { x: 114 + (index % 4) * 294 + (Math.floor(index/4) % 2) * 40, y: 116 + Math.floor(index/4) * 263 }
}
export function clampCard(x,y) {
  return {x:Math.round(Math.max(0, Math.min(x, canvasSize.width-cardSize.width))),
    y:Math.round(Math.max(0, Math.min(y, canvasSize.height-cardSize.height)))}
}

export function autoLayout(ids,portrait=false) {
  const columns=portrait?(ids.length>21?4:ids.length>6?3:2):ids.length===5||ids.length===6?3:4
  return Object.fromEntries(ids.map((id,i)=>[id,{
    x:114+(i%columns)*(portrait?264:294)+(Math.floor(i/columns)%2)*(portrait?13:40),
    y:116+Math.floor(i/columns)*(portrait?234:263),
  }]))
}

// Manually arranged cards are never shifted to make space. Try the next
// grid slot first, then the closest free slot around the existing cluster.
export function nextPosition(positions,previous) {
  const cards=Object.values(positions)
  const preferred=place(cards.length)
  const free=point=>cards.every(old=>Math.abs(old.x-point.x)>=cardSize.width+16 ||
    Math.abs(old.y-point.y)>=cardSize.height+16)
  if(previous&&free(previous))return previous
  if(free(preferred))return preferred
  const cost=point=>Math.hypot(point.x-preferred.x,point.y-preferred.y)
  const grid=Array.from({length:20},(_,i)=>place(i)).filter(free)
  if(grid.length)return grid.sort((a,b)=>cost(a)-cost(b))[0]
  // Clues and their deductions share a board. The unused far edge is a safe
  // place to search even if the user has grouped cards across every row.
  const extra=[]
  for(let y=20;y<=canvasSize.height-cardSize.height;y+=30){
    for(let x=20;x<=canvasSize.width-cardSize.width;x+=30){
      if(free({x,y}))extra.push({x,y})
    }
  }
  return extra.sort((a,b)=>cost(a)-cost(b))[0]??preferred
}

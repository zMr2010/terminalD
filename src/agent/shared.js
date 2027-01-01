import { RULES, SKILLS, validStats } from '../game/rules.js'

// Only the shared skill fields may influence a character or enter a model request.
export const skills = SKILLS
const labels = {
  perception: ['观察', 'Perception'], logic: ['逻辑', 'Logic'],
  empathy: ['共情', 'Empathy'], craft: ['技艺', 'Craft'],
}

export const say = (lang, zh, en) => lang === 'en' ? en : zh
export const skillName = (skill, lang) => say(lang, ...labels[skill])
export const isId = id => typeof id === 'string' && /^[a-z0-9_-]{1,80}$/i.test(id)
export const nonEmpty = value => typeof value === 'string' && value.trim().length > 0
export const validScore = value => Number.isInteger(value) && value >= RULES.min && value <= RULES.cap
export const visibleStats = stats => Object.fromEntries(skills.map(skill => [skill, stats[skill]]))
export const validScores = stats => !!stats && validStats(visibleStats(stats))

export function visibleTags(tags) {
  return Array.isArray(tags) ? tags.filter(nonEmpty).slice(0, 24).map(tag => tag.slice(0, 48)) : []
}

import { nonEmpty, say } from './shared.js'
import { normalize, topicLabel } from './topics.js'

const quote = (title, lang) => say(lang, `「${title}」`, `“${title}”`)
const sentence = (value, lang) => /[。？！!?.…」”]$/u.test(value.trim()) ? value.trim() : value.trim() + say(lang, '。', '.')
const join = (lang, ...parts) => parts.filter(Boolean).map(text => sentence(text, lang)).join(say(lang, '', ' '))

// An optional model may select one of these angles. All claims and quotations
// are composed locally from the selected evidence, never from its prose.
const intentions = {
  next: /下一步|还[要能应得需]查|要查什么|接下来|缺[少了]?什么|怎么查|漏了|\b(?:what next|next step|look for|where to|missing|next)\b/,
  conflict: /矛盾|冲突|对不上|吻合|相同|一致|说谎|伪造|真假|相悖|可靠|\b(?:conflict|contradict\w*|lie[sd]?|lying|fake|consistent|inconsistent|disagree|match|trust|identical|same|discrepanc\w*)\b/,
  motive: /动机|为什么|理由|为何|意图|目的|受益|\b(?:why|motive|intent\w*|reason|benefits?)\b/,
  person: /谁|何人|凶手|嫌疑|犯人|经手|当事人|身份|\b(?:who|whose|whom|suspect|culprit|responsible|identity)\b/,
  timeline: /时间|时刻|几点|钟点|时差|快了|慢了|迟到|延误|分钟|先后|时序|早晚|\b(?:time|timeline|when|earlier|minute[s]?|later|delay|chronolog\w*|sequence|clocks?)\b/,
  route: /位置|何处|哪[里儿]|路线|去向|地点|路径|方位|通向|通往|\b(?:where|location|place|path|route|direction)\b/,
  method: /手法|方法|怎么|如何|怎样|用(?:的是)?什么|能否做到|机关|\b(?:how|method|possible|means|technique|mechanism|what .{0,45}\bused?)\b/,
  material: /材质|痕迹|材料|银|纸|墨|重量|分量|纤维|木|封蜡|虫|\b(?:material|residue|trace[s]?|silver|paper|ink|weight|wax|wood|insect[s]?)\b/,
}
export const mentionsStoppage = text =>
  /停|卡住|卡死|阻|破坏|堵|\b(?:stop(?:ped|ping)?|jam(?:med|ming)?|stall(?:ed)?|disable[ds]?|block(?:ed)?|obstruct(?:ed)?)\b/.test(text)

export const comparesTimes = text =>
  /时差|时间差|差[了几多]*分钟|快[几多]|慢[几多]|多久|多长时间|几分钟|\b(?:time difference|how many minutes?|how long|minutes? (?:early|late|off))\b/.test(text) ||
  (intentions.timeline.test(text) && /\bapart\b/.test(text))

export const angles = [...Object.keys(intentions), 'general']
export function availableAngles(message) {
  const text = normalize(message)
  // “How far apart are the clocks?” asks for a duration. “How” alone
  // would also offer method and let the model omit the numerical answer.
  if (comparesTimes(text)) return ['timeline']
  // A clock can also be the object someone acted on. A direct question
  // about who, why or how is more specific than the object's name.
  if (mentionsStoppage(text) && !intentions.next.test(text) && !intentions.conflict.test(text)) {
    for (const intent of ['motive', 'person', 'method']) {
      if (intentions[intent].test(text)) return [intent]
    }
  }
  const explicit = Object.keys(intentions).filter(key => intentions[key].test(text))
  return explicit.length ? explicit : angles
}
export function readAngle(message) {
  const choices = availableAngles(message)
  return choices.includes('general') ? 'general' : choices[0]
}

// The first line always answers the question. Later speakers may qualify it
// with a missing fact or a different reading, but never repeat the same line.
export function repliesFor(team, decision, evidence, plan, lang) {
  const replies = []
  const used = new Set([plan.lead, plan.nextStep])
  for (const [index, member] of team.entries()) {
    const { id, name, skill } = member
    const focus = decision.focus[index]
    const ranked = [...evidence].sort((a, b) => Number(b.id === focus) - Number(a.id === focus))
    const first = !replies.length
    const applicable = text => nonEmpty(text) && !used.has(text) && !plan.lead.includes(text)
    const opinion = plan.perspectives?.[skill]
    const detail = !plan.perspectives && ranked.find(item => applicable(item.insights?.[skill]))
    const note = applicable(opinion) ? opinion : detail?.insights?.[skill]
    if (!first && !note) continue
    const lead = first ? plan.lead : ''
    const insight = first && note ? note.replace(/^慢点，/, '').replace(/^Hold on\. /, '') : note
    const text = join(lang, lead, insight)
    const address = !first && replies.length === 1 ? say(lang, replies[0].name + '，', replies[0].name + ', ') : ''
    const sources = plan.perspectiveIds?.[skill]?.filter(key => evidence.some(item => item.id === key))
    const citations = !first && sources?.length ? sources : first || !detail ? ranked.map(item => item.id) : [detail.id]
    const response = address && lang === 'en' && !/^I[’' ]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text
    replies.push({ id, name, skill, text: address + response, citations })
    if (note) used.add(note)
  }
  return replies
}

function singleTime(clue) {
  const readings = [...clue.text.normalize('NFKC').matchAll(/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/g)]
  if (readings.length !== 1) return null
  const [, hour, minute] = readings[0]
  return Number(hour) * 60 + Number(minute)
}

export function timeDifference(first, second) {
  const a = singleTime(first)
  const b = singleTime(second)
  if (a === null || b === null || Math.abs(a - b) > 720) return null
  return Math.abs(a - b)
}

function compare(first, second, lang) {
  const pair = say(lang,
    `${quote(first.title, lang)}与${quote(second.title, lang)}`,
    `${quote(first.title, lang)} and ${quote(second.title, lang)}`)
  const delta = timeDifference(first, second)
  if (delta !== null) {
    if (!delta) return say(lang, `${pair}的时刻相同，但未必记录了同一件事。`, `${pair} show the same time, possibly for different events.`)
    return say(lang,
      `${pair}的读数相差 ${delta} 分钟。两处记录是否同日、用同一时间基准，仍需核实。`,
      `${pair} differ by ${delta} minute${delta === 1 ? '' : 's'}. Check whether they refer to the same day and clock.`)
  }
  const common = first.subject.find(topic => second.subject.includes(topic))
  if (common) {
    const theme = topicLabel(common, lang)
    return say(lang, `${pair}都涉及${theme}，还不能确定两者的因果关系。`, `${pair} both concern ${theme}. A causal link remains unproven.`)
  }
  return say(lang, `${pair}暂时无法直接印证彼此。`, `${pair} do not yet corroborate each other.`)
}

function extract(evidence, predicate) {
  for (const { text } of evidence) {
    const found = text.split(/(?<=[。？！])|(?<=[.!?])\s+/u).find(line => predicate.test(line))
    if (found) return found.replace(/^[」”]\s*/, '')
  }
  return ''
}

// A clock reading never establishes an actor. A signature documents access,
// and a mechanical obstruction can explain the stoppage without proving intent.
export function answerRecords({ evidence, query, link, lang, incomplete, lens }) {
  const { text, angle } = query
  const t = (zh, en) => say(lang, zh, en)
  const [first, second] = evidence
  const single = !second
  const delta = !single && evidence.length === 2 ? timeDifference(first, second) : null
  const clock = extract(evidence, /大钟停在|hands stopped at/i)
  const key = extract(evidence, /领塔钥匙|key out at/i)
  const role = extract(evidence, /线信号员|took line four at/i)
  const recipient = extract(evidence, /夜班信号员|wrote to the night signaller/i)
  const wheel = extract(evidence, /固定在擒纵轮|wedged under the escape wheel/i)
  const warning = evidence.find(clue => /墩断裂|pier \d+ fractured/i.test(clue.text))?.text
  const stopped = mentionsStoppage(text)
  const stationmaster = extract(evidence, /站长.*签了字|stationmaster .*signed the notice/i)
  const wire = evidence.find(clue => /总局时间.*急电|telegram arrived from/i.test(clue.text))?.text
  const records = Boolean(link?.text)
  let conclusion = link?.text ?? (single ? '' : compare(first, second, lang))
  let nextStep = ''
  let lead
  const add = (...parts) => join(lang, ...parts)
  if (incomplete || (clock && single && stopped && ['person', 'method'].includes(angle)) || (recipient && !key && (query.topics.includes('recipient') || angle === 'person'))) {
    const gap = recipient && !key
      ? t('信里只写了职位，还不够确定收信人的姓名。', 'A job title is not enough to identify the recipient.')
      : angle === 'person'
        ? t('只凭时间还不够确定是谁动了手。', 'Timing alone is not enough to identify who acted.')
        : angle === 'method'
          ? t('时间读数还不够解释机器怎么停下的。', 'Clock readings are not enough to explain how it stopped.')
          : t('这些材料还不够核实这一点。', 'There is not enough evidence to verify that point.')
    lead = add(gap, recipient || clock || first.text)
    nextStep = angle === 'person' ? t('查当晚的值班签名，核对谁能进机房。', 'Check the night roster and who had access to the machinery.')
      : t('检查停下的轮组，找能妨碍转动的痕迹。', 'Inspect the stopped mechanism for anything that could obstruct it.')
    return { lead, conclusion: single ? '' : gap, nextStep, perspectives: {} }
  }
  if (stationmaster && (angle === 'person' || /签字|签名|签署|签准|批准|\b(?:authori[sz]ed|approved|signed)\b/.test(text))) {
    lead = add(stationmaster, t('这能证明谁签了改线告示，还不能证明签字人知道桥的状况。', 'That identifies the signer of the diversion notice. It does not establish what the signer knew about the bridge.'))
    nextStep = t('对照桥检员的申请，看改线前提出过什么风险。', 'Compare the inspector’s requests with the diversion notice.')
  } else if (wire && query.topics.includes('signal')) {
    lead = wire
    nextStep = t('核对电报收讫和检票打孔是不是同一时刻。', 'Compare the time of receipt with the ticket punch.')
  } else if (key && (angle === 'person' || query.topics.includes('key') || query.topics.includes('recipient') || !text)) {
    const holder = add(role, key !== role && key)
    const evidenceOfAccess = t('签领记录能证明谁有机会进塔，单凭钥匙还不能认定是谁停的钟。', 'The key establishes access, but does not establish who stopped the clock.')
    lead = (query.topics.includes('recipient') || !text) && recipient && link ? link.text : add(holder, stopped && evidenceOfAccess)
    if (recipient && link && !stopped && query.topics.includes('key')) lead = add(holder, recipient)
    nextStep = t('对照机房里的实物，找能把当班人和停钟动作联系起来的痕迹。', 'Look for physical traces in the tower that connect the person on duty to the stoppage.')
  } else if (wheel) {
    const release = extract(evidence, /卸去纽扣|removing the button/i)
    lead = angle === 'person' && link
      ? add(link.text, t('这能指向制服的主人，还不能证明是谁亲手放的。', 'This points to the owner of the uniform, but does not show who placed the button.'))
      : add(wheel, release)
    nextStep = t('对照借还钥匙的时间，核实谁有机会进塔。', 'Compare the key checkout and return times to establish who had access.')
  } else if (warning && link) {
    const danger = extract(evidence, /墩向河心倾斜|pier \d+ leans/i)
    lead = angle === 'motive' ? add(link.text, danger) : add(danger, warning)
    nextStep = t('把电报的收讫时间与车票上的打孔时间对照。', 'Compare the telegram’s receipt time with the ticket punch.')
  } else if (delta !== null) {
    const difference = t(`两个读数相差 ${delta} 分钟。`, `The readings are ${delta} minute${delta === 1 ? '' : 's'} apart.`)
    const contradiction = delta === 0 ? t('读数相同。', 'The readings agree.')
      : t('读数对不上，未必有人说谎。', 'The readings disagree. That alone does not establish a lie.')
    const motive = t('两处时间不能说明当事人为什么这样做。', 'The timestamps alone cannot establish a motive.')
    const actor = t('两处读数都没有记录是谁动的手。', 'Neither reading identifies who acted.')
    const detail = clock && extract(evidence, /与总局电钟同步|runs on headquarters time/i)
    const both = clock && extract(evidence, /末班车票上有一枚|ticket punched at/i)
    const timed = records ? link.text : compare(first, second, lang)
    const frame = angle === 'conflict' ? contradiction : angle === 'person' ? actor : angle === 'motive' ? motive : ''
    const next = t('先查这两次读数依据的是哪一座钟。', 'Find out which clock supplied each reading.')
    if (angle === 'next') {
      lead = clock && link ? timed : add(next, difference)
      conclusion = clock && link ? timed : add(timed, next)
    } else {
      lead = add(frame, difference, both, both && clock, detail || (records && clock && timed))
      const angleNote = !clock && angle === 'conflict' ? evidence.find(clue => nonEmpty(clue.insights?.[lens]))?.insights[lens] : ''
      conclusion = add(frame, angleNote, records && !/分钟|\bminutes?\b/i.test(timed) && difference, timed)
      nextStep = clock && link ? t('查看机房的轮组，寻找妨碍转动的痕迹。', 'Check the gears in the tower for signs of an obstruction.') : next
    }
  } else if (angle === 'route' || query.topics.includes('route')) {
    const path = extract(evidence, /通向|通往|前往|转向|沿着|朝向|开往|驶向|改走|\b(?:to an? old|leads? to|towards?|along|diverted to)/i)
    lead = path || link?.text || first.text
    if (path && records) conclusion = add(path, link.text)
  } else if (angle === 'next' && records) {
    lead = link.text
  } else if (query.topics.includes('signal')) {
    lead = extract(evidence, /急电|telegram/i) || first.text
  } else if (/几夜|几天|多久|几晚|\b(?:how (?:long|many nights?)|storage)\b/.test(text)) {
    const stay = extract(evidence, /放了.*夜|for \w+ nights/i)
    if (stay) return {
      lead: stay, conclusion: link?.text ?? '', perspectives: {},
      nextStep: t('到长椅旁检查木板，看看长期停放有没有留下痕迹。', 'Check the boards by the bench for marks left during storage.'),
    }
    lead = first.text
  } else if (angle === 'person' && records && !/签名|领.*钥匙|\b(?:signed|key)\b/i.test(link.text)) {
    lead = add(t('这些记录无法指认具体的人。', 'The records do not identify a person.'), link.text)
  } else {
    lead = link?.text || first.text
  }
  if (!link && !role && !wheel && !key && /嫌疑|凶手|谁偷|谁干|盗贼|小偷|\b(?:suspects?|culprit|thief|who stole|who did it)\b/.test(text)) {
    lead = add(t('这份材料不能指认嫌疑人。', 'This record cannot identify a suspect.'), lead)
  }
  if (!nextStep && !link) {
    if (clock) nextStep = t('在候车厅查检票时刻，用独立读数核对大钟。', 'Compare the hall clock with an independent ticket punch.')
    else if (recipient) nextStep = t('找出当晚的值班表，核对收信人的职位。', 'Match the addressee’s role to the night roster.')
    else if (/打孔|票孔|punched at/i.test(first.text)) nextStep = t('看大厅大钟停在哪一分，再与检票记录对照。', 'Compare the time on the hall clock with the ticket punch.')
  }
  if (key && link && recipient) {
    const perspectives = {
      perception: t('签领和归还都用同一支蓝笔，记录可以连起来看。', 'The same blue pen was used for checkout and return. The entries go together.'),
      logic: t('借到钥匙只说明有机会进塔，不能从签名直接推断停钟的手段。', 'A signature establishes access. It does not show how the mechanism was stopped.'),
      empathy: t('借钥匙留下了真名，至少没有刻意掩饰这次行程。', 'Signing for the key hardly suggests an attempt to conceal the visit.'),
      craft: t('要验证这个人亲手动过机械，还得让零件上的痕迹和随身物品对上。', 'To connect a person to the mechanism, match a trace on the parts to something they carried.'),
    }
    if (stopped) perspectives.logic = null
    return { lead, nextStep, conclusion, perspectives }
  }
  return { lead, nextStep, conclusion }
}

// Read measurements from the selected exhibit bodies only. Questions, theories,
// tags, names and story IDs never provide a reading, a digit or a cause.
import { say } from './shared.js'

const empty = /空箱重\s*(\d+\.\d{1,3})\s*公斤|empty and received weights both read\s*(\d+\.\d{1,3})\s*kg/i
const gross = /总重\s*(\d+\.\d{1,3})(?!\d)|gross weight (?:of|is)\s*(\d+\.\d{1,3})\s*kg/i
const mark = /背面.{0,12}?「?(\d)」?字|\b(?:a )?(\d) is impressed into the back/i
const copied = /秤坏.{0,50}空重先填|scale broken.{0,50}empty weight for now/i
const silver = /银箔|silver (?:leaf|foil)/i
const residue = /银屑.{0,8}纸纤维|silver flecks.{0,20}paper fibres/i
const weight = /复秤|复称|代抄|重量差|差额|称了几|称重|重多少|\d+\.\d+|两次过磅|两栏|两列|毛重|空重|总重|过磅|公斤|克重|[几多]少克|几克|[百十\d]\s*克|重量|沉了|重了|轻了|称量|代填|照抄|过称|称过|入库栏|秤|入库重|两[个次数行]+(?:字|数)|\b(?:weights?|weigh\w*|gross|tare|scale|kg|grams?|g)\b/
const load = /从未装|装没装|有没有装|装了没|(?:装|放|入|运|有)[没了过进着上好不的去吗银东货箱]{0,6}(?:银|货|过|东西|进去|箱吗)|空箱|空的|没装|空着|空无一物|\b(?:empty|packed|loaded|shipped|contained|inside|put (?:in|into)|any silver|ever .*silver)\b/
const proof = /纸背|背面|背后|压痕|压印|笔痕|[「"]6[」"]|那个\s*6|\b(?:impress\w*|indent\w*|digit|back of|rubbing)\b/
const compare = /差多少|差几|差了|多(?:出|出来|了)?多少|多重|几克|多少克|相差|净重|重多少|\b(?:difference|gap|apart|how (?:heavy|much|many)|net weight|heavier|lighter)\b/
const mismatch = /相同|一样|不一致|矛盾|冲突|对不上|怎么回事|为何|为什么|\b(?:why|identical|same|both|disagree|inconsistent|discrepancy|contradict\w*)\b/
const dishonesty = /篡改|造假|伪造|说谎|撒谎|故意|假账|作假|\b(?:forged?|forgery|doctor\w*|faked?|falsif\w*|lie[ds]?|lying|deliberate\w*)\b/
const theft = /偷|盗|作案|下落|去[向哪]|调包|掉包|藏在|\b(?:stole|stolen|steal\w*|thief|theft|hid\w*|swap\w*|disappeared|went|move[ds]?)\b/
const pure = /纯银|(?:银箔|银子)(?:本身|重|是不是|有|整整|到底|多少|几|\s|\d){1,12}克|(?:六十|\d+)\s*克(?:全都|就|都|全)?是银|(?:sixty|\d+)\s*(?:grams?|g) of silver|(?:全|都|就)(?:是|算)银|银本身|银箔本身|光是银|银的净重|\b(?:pure silver|all (?:of it )?silver|silver (?:alone|itself)|just (?:the )?silver|weight of (?:the )?silver)\b/
const columns = /两(?:栏|列|次称重|次过磅|个数字|个读数)|\b(?:two (?:entries|weighings|columns|figures)|both entries|columns)\b/
const duration = /几夜|几晚|几天|放了多久|存了多久|多久|多长时间|\b(?:how (?:many nights|long)|duration)\b/
const materials = /米浆|桑皮|粘|贴|用什么|材料|什么纸|木底|双层|托住|\b(?:made|glue\w*|pasted|backing|starch|material|mount\w*|attached)\b/

function value(text, pattern) {
  const hit = text?.match(pattern)
  return hit?.[1] ?? hit?.[2]
}

function grams(reading) {
  const [whole, fractional] = reading.split('.')
  return Number(whole) * 1000 + Number(fractional.padEnd(3, '0'))
}

export function weighings(clues, query, hasPremises) {
  const bill = clues.find(item => empty.test(item.text))
  const sketch = clues.find(item => gross.test(item.text) && silver.test(item.text))
  const slip = clues.find(item => copied.test(item.text))
  const traces = clues.find(item => residue.test(item.text))
  const records = [bill, sketch, slip].filter(Boolean)
  if (!records.length) return null
  const { text } = query
  const topical = weight.test(text) || proof.test(text) || load.test(text) || pure.test(text) || compare.test(text)
  const missing = theft.test(text) || dishonesty.test(text)
  const movement = query.topics.includes('insect') || /搬走|搬运|叼走|运走|拿走|\b(?:carried (?:it|the silver|away)|took (?:it|the silver))\b/.test(text)
  const specific = pure.test(query.asked) || weight.test(query.asked) || compare.test(query.asked) || proof.test(query.asked)
  const deictic = !text || query.angle === 'next' || query.angle === 'conflict' || query.open || query.basedOnCard
  const shift = /证词|证人|值班员|交接条|独立|同一|亲眼|作证|装箱人|听说|抄写|\b(?:testimony|witness|duty clerk|independent|same source|firsthand|intake|clerk|packer|testify)\b/.test(text)
  const concentrated = records.length === clues.length || (hasPremises && traces && records.length === 3)
  const related = topical || (concentrated && (movement || missing || deictic || (query.testimony && shift) || mismatch.test(text)) && !duration.test(text) && !materials.test(text))
  if (!related || (!topical && !missing && !movement && query.topics.some(topic => ['mud', 'insect', 'lining'].includes(topic)))) return null
  const tare = value(bill?.text, empty)
  const total = value(sketch?.text, gross)
  const digit = value(bill?.text, mark)
  const delta = tare && total ? grams(total) - grams(tare) : null
  const repeated = bill && (bill.text.toLowerCase().includes('both read') || value(bill.text, /入库一栏也填了\s*(\d+\.\d+)/) === tare)
  const matches = digit && total?.endsWith(digit)
  return { bill, sketch, slip, traces, tare, total, delta, repeated, digit, matches, specific, movement, ids: records.map(clue => clue.id) }
}

// Prefer a deduction connecting all readings when it has actually been supplied
// by the host. Without it, retain the best available pair and cite each source
// used in the calculation separately.
export function weightLinks(links, scale, text) {
  if (!scale) return null
  // A question about a scale supported by only one record must not award
  // a physical or paperwork connection with an unrelated second exhibit.
  if (scale.ids.length < 2) return scale.specific ? [] : null
  const complete = links.filter(link => link.ids.length === scale.ids.length && scale.ids.every(id => link.ids.includes(id)))
  if (complete.length) return complete
  const pair = proof.test(text) || compare.test(text) ? scale.sketch : scale.slip
  const direct = links.filter(link => pair && link.ids.includes(pair.id) && link.ids.includes(scale.bill?.id))
  return direct.length ? direct : null
}

export function explainWeight(scale, query, lang) {
  const { bill, sketch, slip, traces, tare, total, delta, repeated, digit, matches } = scale
  const text = scale.specific ? query.asked : query.text
  const t = (zh, en) => say(lang, zh, en)
  const join = (...values) => values.filter(Boolean).join(t('', ' '))
  const affirmative = delta > 0 && matches
  const reading = repeated
    ? t(`货单的空重和入库重都是 ${tare} 公斤。`, `The waybill lists ${tare} kg for both the empty and the received weight.`)
    : bill && t(`货单写的空箱重是 ${tare} 公斤。`, `The waybill gives an empty weight of ${tare} kg.`)
  const reason = slip && t(
    `寄存条说当晚秤坏了，值班员照抄空重${repeated ? '，所以两栏都是 ' + tare + ' 公斤' : ''}。`,
    `The slip says the scale was broken. The clerk copied the empty weight${repeated ? ', which explains both ' + tare + ' kg entries' : ''}.`)
  const figures = delta !== null ? t(
    `素描的总重 ${total} 公斤比货单的空箱重 ${tare} 公斤${delta ? (delta > 0 ? '多' : '少') + ' ' + Math.abs(delta) + ' 克' : '没有增加'}。`,
    `The sketch gives ${total} kg gross${delta ? ', ' + Math.abs(delta) + ' grams ' + (delta > 0 ? 'above' : 'below') : ', the same as'} the waybill’s empty weight of ${tare} kg.`)
    : sketch && t(`素描记了总重 ${total} 公斤，银箔贴在纸上。`, `The sketch lists ${total} kg gross and shows silver leaf mounted on paper.`)
  const impression = digit && (total
    ? t(`货单背面的压痕“${digit}”和素描上 ${total} 的末位${matches ? '吻合' : '不符'}。`, `The impressed ${digit} on the back of the waybill ${matches ? 'matches' : 'does not match'} the last digit of the sketch’s ${total}.`)
    : t(`纸背只压出了一个“${digit}”，还原不了完整重量。`, `The impressed ${digit} on the back cannot tell us the full weight.`))
  const verdict = affirmative
    ? t('更可能装过银箔，但入库重量本身证明不了。', 'The silver was probably packed. The intake weight alone cannot prove it.')
    : t('还不能确定箱里装过银箔。', 'We cannot yet tell whether the case held any silver.')
  const limit = !slip && repeated
    ? t('两栏为什么相同，货单没有交代。', 'Nothing on the waybill explains why the entries match.')
    : !bill && sketch
      ? t('缺少空箱实重，算不出装了多少。', 'Without an empty weight we cannot calculate the load.')
      : t('这次没有独立称重，不能据此认定是空箱。', 'No independent weighing confirms that it arrived empty.')
  const net = delta > 0 && t(`这 ${delta} 克包括包装，不能全算成银。`, `The ${delta} grams cover the entire load, not just the silver.`)
  const assembly = sketch && /米浆|rice starch/i.test(sketch.text) &&
    t('银箔是用米浆贴在桑皮纸上的，纸和米浆也算在总重里。', 'The sketch shows silver leaf pasted onto mulberry paper. The paper and rice starch count towards the gross weight too.')
  const packer = sketch && query.witnesses.some(item => item.ids.includes(sketch.id) &&
    /我把银箔|我装了|装了。|I (?:packed it|pasted the silver)/i.test(item.text))
  const source = query.testimony && (packer
    ? t('装箱人说自己装了银箔。他能为装箱作证，不能替车站确认入库重量。', 'The packer says the silver was packed. That is testimony about packing, not a weighing at the station.')
    : t('证词转述了原件上的记录，不能算作又称了一次。', 'The testimony refers back to the record. It does not give us a second weighing.'))
  const shared = query.shared && t('两条推论共用同一份原件，不能重复计数。', 'Both deductions cite the same record. Count that source only once.')
  const noProof = t('不能凭这两栏断定是空箱。', 'Those two entries cannot prove the case arrived empty.')
  const copyOnly = t('没证据说明这两个数是分别称出来的。', 'The two entries do not establish two separate weighings.')
  let nextStep = !bill ? t('到售票台查货单上的空箱重和入库栏。', 'Look at the empty and received weights on the waybill at the ticket office.')
    : !slip ? t('查大钟下的夜班交接条，或问值班员入库时有没有实称。', 'Check the shift slip under the hall clock or ask the clerk if the case was weighed on arrival.')
      : !sketch ? t('到写字台找装箱记录，和货单上的空重对照。', 'Look for the packing record at the writing desk and compare it with the empty weight.')
        : t('查候车厅长椅前的封缄皮箱，看看底角有没有包装材料的残留。', 'Inspect the sealed case by the hall bench for packing residue around its lower corners.')
  const conclusion = affirmative
    ? t(
      `纸背的 ${digit} 和素描的 ${total} 公斤相符，比空箱多 ${delta} 克，支持装过银箔的推断。${slip ? '入库重是代填的。' : ''}`,
      `The impressed ${digit} supports the sketch’s ${total} kg. A ${delta}-gram load is consistent with silver leaf.${slip ? ' The intake figure was copied.' : ''}`)
    : join(reason || reading || figures, slip && !bill ? '' : limit)
  const perspectives = {
    perception: digit
      ? t(`慢点，纸背上只看得清一个 ${digit}，不能把压痕当成完整的秤数。`, `Hold on. Only the ${digit} is legible on the back, hardly a full scale reading.`)
      : sketch && t('素描把箔画在纸上。两者可能一起留下痕迹。', 'The sketch shows the foil on paper. We might find traces of both together.'),
    logic: affirmative ? t('素描也可能记的是计划重量。', 'The sketch could give a planned weight.') : copyOnly,
    craft: assembly || (digit && t('我会把薄纸垫在货单上，用铅笔侧锋拓出笔痕。', 'I’d lay thin paper over the waybill and try a pencil rubbing.')),
    empathy: slip ? t('值班员写的是“先填”。他能说明怎么填表，却没有亲手称过。', 'The clerk wrote “for now.” That explains the entry, not how heavy the case actually was.') : limit,
  }
  if (!bill) perspectives.logic = limit
  if (!bill && !sketch) perspectives.logic = null
  if (bill && !sketch && slip) perspectives.logic = t('货主报了一次空重，抄两遍也只有一个来源。', 'A single declaration copied twice is still just one source.')
  const shortMark = matches && t(`纸背的压痕“${digit}”和末位吻合。`, `The impressed ${digit} matches the final digit.`)
  const evidence = [reason || reading, figures, shortMark || impression]
  const all = [source || shared, ...evidence]
  let lead
  const asksScale = /秤坏|秤是|秤有|磅秤|称坏|秤出|\b(?:scale|scales)\b/.test(text)
  if (asksScale && !slip) {
    lead = join(t('没有当班记录，无法判断秤当时好不好用。', 'Without the shift record we cannot tell whether the scale was working.'), reading || figures, impression)
    nextStep = t('查大钟下的交接条，或问值班员当晚怎样称重。', 'Check the slip under the hall clock or ask the clerk how the case was weighed.')
  } else if (pure.test(text)) {
    lead = join(t('不能确定有那么多纯银。', 'We cannot claim that much pure silver.'), assembly || limit, figures || reading)
    perspectives.logic = null
    perspectives.perception = null
  } else if (scale.movement && !theft.test(text)) {
    lead = join(t('这些记录辨认不出搬运者。', 'These records cannot identify what moved the cargo.'), figures || reading || reason,
      t('还缺一条从箱子通向别处的实物痕迹。', 'We need a physical trail leading away from the case.'))
  } else if (theft.test(text)) {
    lead = join(t('还不知道是谁，连是否发生盗窃都不能确定。', 'We cannot identify a thief or even establish a theft.'), figures || reading || reason,
      t('重量记录没有说明谁取走过东西。', 'The weights tell us nothing about who removed anything.'))
  } else if (dishonesty.test(text)) {
    lead = join(t('没有证据证明有人故意改账。', 'There is no proof of deliberate falsification.'), reason || reading, impression)
  } else if (query.testimony && /矛盾|冲突|对不上|独立|两份|口供|证词|证人|作证|另一次|证明|装箱人|值班员|\b(?:independent|testimony|source|confirm|witness|conflict|contradict|disagree|packer|testify)\b/.test(text)) {
    const agrees = /冲突|矛盾|对不上|\b(?:contradict|conflict|disagree)/.test(text)
    lead = join(agrees && slip && repeated && t('不矛盾。写下数字不等于上秤。', 'There is no contradiction. An entry does not imply a weighing.'), source, reason || reading || figures, !slip && limit)
  } else if (slip && /称(?:过|了|重了吗)|实称|秤过|上秤|\b(?:did .*weigh|actually weigh|ever weigh|really weigh|weighed (?:it|on))/.test(query.asked)) {
    lead = join(t('入库时没有实称。', 'There was no weighing at intake.'), reason, source)
  } else if (query.angle === 'person') {
    lead = join(slip ? t('寄存条只写了值班员照填空重，没有姓名。', 'The slip records a clerk using the owner’s empty weight. It gives no name.')
      : t('这些记录没有说明谁经手了货物。', 'These records do not identify who handled the cargo.'), reading || figures)
  } else if (proof.test(text) && impression && !load.test(text) && !compare.test(text)) {
    lead = join(impression, figures, reason || reading, t('单个数字不能证明原先写的完整数值。', 'A single digit cannot establish the whole original entry.'))
  } else if (repeated && columns.test(text) && (compare.test(text) || /区别|多少/.test(text)) && !load.test(text)) {
    lead = join(t('货单的两栏相差 0 克。', 'The two waybill entries differ by 0 grams.'), reason || reading, figures, impression)
  } else if (compare.test(text) && figures && delta !== null && !load.test(text)) {
    lead = join(figures, reason || reading, impression, shared, net)
  } else {
    const asksEmpty = /空箱|没装|空的|空着|从未|\b(?:empty|never packed)\b/.test(text)
    const first = asksEmpty && repeated ? noProof : load.test(text) || (!query.asked && affirmative) ? verdict : null
    const likely = t('所以更可能装过银箔。', 'The silver was probably packed.')
    lead = join(first, ...all, affirmative && first !== verdict ? likely : !affirmative && !first ? limit : '')
  }
  if (bill && !sketch && !slip && !asksScale && !(columns.test(text) && compare.test(text))) {
    const pale = /墨色更浅|entry is paler/i.test(bill.text) && t('第二笔墨色更浅。', 'The second entry is paler.')
    if (!dishonesty.test(text) && !theft.test(text) && query.angle !== 'person') {
      lead = join(load.test(text) && noProof, reading, pale, impression, copyOnly, source)
    }
    perspectives.perception = t('墨色不同可以提示补写，不能告诉我们补写的原因。', 'The ink suggests a later entry but cannot establish why it was made.')
  }
  const ids = [...scale.ids]
  if (traces && sketch && load.test(text) && !pure.test(text)) {
    ids.push(traces.id)
    lead = join(lead, t('箱底还粘着银屑和纸纤维，和素描里的材料吻合。', 'The flecks of silver and paper fibres on the base also match the materials in the sketch.'))
    if (slip && bill) nextStep = t('把这张推论和箱底的残留放在一起，看看封蜡没破时碎屑怎么出去。', 'Select this deduction with the traces from the case to test how scraps could escape past an intact seal.')
  }
  if (query.hypothesis && !/假设|猜想|hypothesis/i.test(lead)) {
    const response = affirmative && /没装|从未装|空箱|空的|\bempty\b/.test(text)
      ? t('“一直是空箱”的假设解释不了这份额外重量。', 'The empty-case hypothesis does not account for the extra weight.')
      : t('这项假设本身不算证据。', 'The hypothesis itself supplies no evidence.')
    lead = join(lead, response)
  }
  if (query.shared && !lead.includes(shared)) lead = join(lead, shared)
  const cited = (...items) => items.filter(Boolean).map(item => item.id)
  const perspectiveIds = {
    perception: cited(digit ? bill : sketch),
    logic: affirmative ? cited(sketch) : cited(bill, slip, sketch),
    empathy: slip ? cited(slip) : cited(bill, sketch),
    craft: cited(sketch || bill),
  }
  return { lead, conclusion: scale.ids.length === 1 ? '' : conclusion, nextStep, ids, perspectives, perspectiveIds }
}

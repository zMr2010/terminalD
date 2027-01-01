// Specific deductions require all of the supporting observations. Nothing here
// looks up a case file, a solution, a story flag, a name or a hidden exhibit.
import { say } from './shared.js'

const tags = /黄铜签刻着|brass tag reads/i
const roster = /轮值表|desk roster/i
const amendment = /互换柜台|exchange desks/i
const exchange = /换班|调班|替班|转交|收[货件]|实际|当班|给谁|柜台|值班|\b(?:swapped?|actual|porter|duty|recipient|exchang\w*|hand (?:it|this)|desk|shift|give)\b/
const pin = /榆叶|纪念品|胸针|失主|小费|失物|存根|\b(?:brooch|tip|elm|receipt|keepsake|lost property|pin)\b/
const concert = /音乐厅|演出|首场|独奏|祝词|女儿|门票|\b(?:recital|concert|daughter|greeting|ticket)\b/
const seal = /封蜡完好|seal is intact/i
const flecks = /银屑.{0,8}纸纤维|silver flecks.{0,20}paper fibres/i
const hole = /针眼大的洞|pinhole/i
const paper = /银箔.{0,30}米浆.{0,10}纸|silver leaf.{0,60}paper with rice starch/i
const double = /双层木底|double wooden base/i
const map = /细泥线|fine mud lines/i
const observed = /小虫.{0,20}搬运沾银|insects carry silvered fibres/i
const passage = /出去|出得去|怎么.*[走丢]|锁|开过|封蜡|钻出|不见|夹层|暗层|暗格|夹底|双层|底角|箱底|小洞|针孔|针眼|\b(?:seal|lock|hole|pinhole|escape|out|compartment|lining|bottom|hidden|base|corner)\b/
const transfer = /搬|谁|下落|丢了|去向|哪[儿里]|去哪|偷|盗|失踪|\b(?:carry|carried|moved|brought|where|who|stole|missing|theft|thief|lost|go|went)\b/
const packing = /纸和银|银和纸|怎么包装|贴|裱|胶|材料|粘|黏|米浆|托住|包装|\b(?:paste\w*|backing|mount\w*|attached|glue\w*|paper|starch|material)\b/
const emptyClaim = /没装|空箱|空的|有银|装过|\b(?:empty|never (?:packed|loaded)|any silver)\b/
const on = (clue, pattern) => pattern.test(clue.text)
const has = (clues, pattern) => clues.some(clue => on(clue, pattern))

export function physicalLinks(links, selected, query) {
  const text = query.text
  const relevant = predicate => links.filter(link => predicate(link.ids.map(id => selected.get(id))))
  const porters = exchange.test(text) && !pin.test(text) && !concert.test(text)
  if (porters || query.angle === 'person' || !text) {
    const options = relevant(items => has(items, tags) && has(items, roster) && has(items, amendment))
    if (options.length) return options
  }
  if (pin.test(text) || concert.test(text)) {
    const options = relevant(items => items.every(item => (pin.test(text) ? pin : concert).test(item.text.toLowerCase())))
    if (options.length) return options
  }
  if (transfer.test(text) || query.topics.some(key => ['mud', 'insect'].includes(key))) {
    const options = relevant(items => has(items, observed) && has(items, map))
    if (options.length) return options
  }
  if (passage.test(text) || packing.test(text) || emptyClaim.test(text)) {
    const options = relevant(items => has(items, paper) && has(items, flecks))
    if (options.length) return options
  }
  return null
}

function shiftedDesk(evidence, text, t) {
  const tag = evidence.find(item => on(item, tags))?.text
  const schedule = evidence.find(item => on(item, roster))?.text
  const change = evidence.find(item => on(item, amendment))?.text
  if (!tag && !schedule && !change) return null
  const desk = tag?.match(/·\s*(?:Desk )?([A-Z])(?:\s*柜|”)/)?.[1]
  const entries = [...(schedule ?? '').matchAll(/([A-Z])\s*·\s*([\p{L}'-]+)/gu)]
  const assigned = entries.find(row => row[1] === desk)?.[2]
  const swapped = entries.map(row => row[2]).filter(name => change?.includes(name))
  const actual = swapped.includes(assigned) && swapped.length === 2 && swapped.find(name => name !== assigned)
  if (desk && actual) {
    const result = t(`${desk} 柜原排${assigned}，换班后由${actual}当班。`, `Desk ${desk} was assigned to ${assigned}. After the swap, ${actual} was on duty.`)
    const lead = /哪两个|谁和谁|谁换|\b(?:which two|who (?:swapped|exchanged))\b/.test(text)
      ? t(`${assigned}和${actual}换了班。行李签指向 ${desk} 柜，实际由${actual}接手。`, `${assigned} and ${actual} traded desks. The tag points to desk ${desk}, now covered by ${actual}.`)
      : t(`应交给${actual}。行李签刻的是 ${desk} 柜，轮值表原写${assigned}，夜班更正让这两人对调。`, `Give it to ${actual}. The tag says desk ${desk}, originally assigned to ${assigned}. The shift amendment swaps those two porters.`)
    return {
      lead, conclusion: result, nextStep: t('在本单报告里核对柜员姓名和行李签。', 'Check the porter’s name against the tag in this job’s report.'),
      perspectives: {
        logic: t('互换的是当班人，行李签上的柜号没变。', 'The shift changed hands. The desk letter on the tag did not change.'),
        perception: t('更正条上有两个人的签名，可以和原排班表一一核对。', 'Two signatures on the amendment can be checked against the roster.'),
        empathy: t('临时更正已经生效，不能只认原来的轮值表。', 'The change has already taken effect. The original roster alone would mislead us.'),
      },
    }
  }
  if (!exchange.test(text)) return null
  const lead = !desk
    ? t('只有排班记录，没法确定这件行李对应哪个柜台。', 'The shift information does not say which desk handled this item.')
    : assigned ? t(`${desk} 柜原排${assigned}。还没有更正记录，不能确定当晚就是这位当班。`, `${assigned} was scheduled for desk ${desk}. We still need the shift amendment to confirm who worked it.`)
      : t(`行李签指向 ${desk} 柜，缺了原始轮值表，还找不到对应的人。`, `The tag points to desk ${desk}. Without the roster we cannot identify its porter.`)
  const nextStep = !desk ? t('查看行李签上刻的柜号。', 'Read the desk letter on the brass tag.')
    : !assigned ? t('查看大钟下的原始轮值表。', 'Check the original roster under the clock.')
      : t('查月台告示上的夜班更正。', 'Check the shift amendment on the platform notice.')
  return { lead, conclusion: '', nextStep }
}

export function observations(evidence, query, link, lang) {
  const t = (zh, en) => say(lang, zh, en)
  const text = query.text
  const shift = shiftedDesk(evidence, text, t)
  if (shift) return shift
  const trail = has(evidence, map)
  const movement = has(evidence, observed)
  const base = evidence.find(item => on(item, seal) && on(item, flecks) && on(item, hole))
  const mounting = evidence.find(item => on(item, paper))
  const lining = mounting && on(mounting, double)
  const check = t('开启观察模式，再查封缄皮箱下方的地缝。', 'Use Observation and recheck the floor gap under the sealed case.')
  if (movement && trail && link) {
    return {
      lead: t('能解释搬运方向。现场看见小虫沿泥管搬运沾银纸丝，木匠画的泥线和这条路吻合。银箔随纸进了巢，搬走了多少还不能确定。',
        'We can trace the movement. Insects carried silvered fibres down a mud tube matching the carpenter’s route. The leaf travelled with the paper into the nest. We cannot tell how much went that way.'),
      conclusion: link.text,
      nextStep: t('把地板下的纸丝和箱底碎边放在一起，核对切口。', 'Compare the cuts on the fibres under the boards against the scraps at the base of the case.'),
      perspectives: {
        perception: t('泥线只标出路线。让我信服的是看到沾银纸丝正在移动。', 'A mud line gives a route. What convinces me is seeing the silvered fibres in motion.'),
        logic: t('看见一次搬运，仍不能证明整批货都走了这条路。', 'One observed trip cannot account for the entire shipment.'),
        craft: t('被搬的是纸丝。附在上面的薄银才跟着移动。', 'The fibres were being carried. The thin metal went with them.'),
      },
    }
  }
  if (trail && !movement && (query.topics.includes('mud') || query.angle === 'route')) {
    const drawing = evidence.find(item => on(item, map))
    return {
      lead: /通向候车厅的旧行李柜|line to an old baggage locker/i.test(drawing.text) ?
        t('泥线从长椅下通到旧行李柜。修缮单画出了路线，没说明是谁留下的。', 'The mud line runs from the bench to an old baggage locker. The repair drawing gives the route, but not what made it.') : drawing.text,
      conclusion: link?.text ?? '', nextStep: t('沿图上的线，核对长椅和旧行李柜之间的地缝。', 'Follow the line on the drawing and check the floor between the bench and the old locker.'),
    }
  }
  if (base && mounting && (link || passage.test(text) || transfer.test(text) || emptyClaim.test(text))) {
    const path = t('锁上的封蜡完好，银箔仍可能跟着纸屑从箱底针孔出去。洞沿粘着银屑和纸纤维，正好对上素描里的包装。', 'The seal is intact, but scraps of silvered paper could pass through the pinhole in the base. The flecks and fibres on its rim match the wrapping in the sketch.')
    const limit = t('谁搬走的，还看不出来。', 'We cannot tell who or what moved it.')
    let lead = path + t('', ' ') + limit
    if (query.angle === 'next') lead = t('沿皮箱底角往下查。针孔边的纸丝和银屑符合素描中的包装，下一处痕迹可能在地板上。', 'Follow the trail down from the lower corner. The silver and fibres by the hole match the wrapping in the sketch. Look for another trace on the floor.')
    else if (packing.test(text)) lead = t('银箔靠桑皮纸托住，米浆把它们粘在一起。箱底的纸纤维和银屑能印证这种包装。', 'Mulberry paper backed the leaf, with rice starch as the adhesive. The fibres and silver flecks at the base fit that wrapping.')
    else if (transfer.test(text)) lead = limit + t('', ' ') + path
    else if (emptyClaim.test(text)) lead = t('“从没装过”很难解释箱底的银屑。', 'An empty shipment would not explain the silver flecks. ') + path
    else if (lining && /夹层|暗层|暗格|夹底|藏|\b(?:compartment|lining|hidden|hide)\b/.test(text)) lead = t('有可能。素描画了双层木底，薄银箔或许塞得下，但没有证据说明银还在里面。', 'It could fit. The sketch shows a double base, but that does not prove the silver is hidden there. ') + path
    return {
      lead, conclusion: link?.text ?? '', nextStep: check,
      perspectives: {
        craft: lining && t('双层木底倒是能藏东西。可要是全藏在里面，针孔边的纸和银怎么解释？', 'A double base could conceal something. But if it all stayed there, why are paper and metal caught in the hole?'),
        perception: t('痕迹聚在底角，离锁很远。光看封蜡会漏掉那里。', 'The traces cluster at the corner, well away from the lock. Looking only at the seal would miss them.'),
        logic: t('针孔能解释碎屑怎么通过，不能证明它们往哪边走。', 'The hole explains how scraps might pass through, but not which way they travelled.'),
        empathy: t('装箱人能说明用的什么材料，却未必知道寄存后发生了什么。', 'The packer can explain the materials, but may not know what happened during storage.'),
      },
    }
  }
  if (base && !mounting && (emptyClaim.test(text) || passage.test(text) || transfer.test(text))) {
    return {
      lead: t('箱底针孔边有银屑和纸纤维。“一直空着”解释不了这些残留。封蜡完好只说明锁上的蜡没破，谁动过箱底还不知道。', 'Silver flecks and paper fibres line a pinhole in the base. An empty case does not explain those traces. The seal looks intact. We cannot identify anyone who touched the base.'),
      conclusion: link?.text ?? '',
      nextStep: t('对照写字台上的装箱图，查清纸和银是不是原来的包装材料。', 'Compare the paper and metal with the packing sketch at the writing desk.'),
    }
  }
  if (lining && (passage.test(text) || /几层|藏东西|几重|\b(?:layers|conceal|hide|compartment)\b/.test(text))) {
    return {
      lead: t('素描画的是双层木底，夹层有可能藏东西。仅凭图纸，还不知道里面实际有什么。', 'The sketch shows a double wooden base. It could conceal something, but the drawing cannot tell us what is inside.'),
      conclusion: link?.text ?? '', nextStep: t('检查长椅旁的封缄皮箱，看看底角有什么痕迹。', 'Inspect the sealed case by the bench. Check its lower corners for traces.'),
      perspectives: {},
    }
  }
  if (mounting && packing.test(text)) {
    return {
      lead: t('米浆把银箔粘在桑皮纸上。薄箔需要纸托住，所以纸屑也是值得找的痕迹。', 'Rice starch fixes the delicate leaf to mulberry paper. That backing makes paper scraps worth looking for.'),
      conclusion: link?.text ?? '', nextStep: t('对照封缄皮箱底角和素描中的材料。', 'Compare the lower corner of the sealed case with the materials in the sketch.'),
    }
  }
  return null
}

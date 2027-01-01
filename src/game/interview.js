import { MAX_MESSAGE } from '../agent/workflow.js'
import { localized } from './rules.js'

// The cast is deliberately separate from the investigating team. A witness
// may identify a record or explain their work, never run the case solver.
const cast = {
  silver: [
    ['clerk', '值班员', 'Duty clerk', '入库与寄存', 'Intake and storage', ['ticket', 'clock']],
    ['packer', '装箱人', 'Packer', '装箱与用料', 'Packing and materials', ['letter', 'case']],
    ['carpenter', '修缮匠', 'Carpenter', '长椅与地板', 'Bench and floor', ['poster', 'seam']],
  ],
  letter: [
    ['inspector', '检票员', 'Inspector', '检票与班次', 'Tickets and services', ['ticket', 'clock', 'poster']],
    ['mechanic', '钟表匠', 'Clockmaker', '轮组与零件', 'Gears and parts', ['gear', 'coat']],
    ['operator', '报务员', 'Telegrapher', '来信与电报', 'Letters and wires', ['letter', 'wire', 'log', 'window', 'case']],
  ],
  job: [
    ['porter', '行李员', 'Porter', '寄存与行李签', 'Receipts and tags', ['ticket', 'case']],
    ['supervisor', '领班', 'Shift lead', '换班与柜号', 'Shifts and desks', ['clock', 'poster']],
    ['usher', '门房', 'Doorkeeper', '旅客的托付', 'Personal requests', ['letter']],
  ],
}

const pick = (lang) => (zh, en) => (lang === 'en' ? en : zh)
const filed = (found, id) => {
  const record = found && Object.hasOwn(found, id) && found[id]
  return !!record && !record.kind && (!record.id || record.id === id) && !!localized(record.text, 'zh')?.trim?.()
}

function prompts(person, has, say) {
  switch (person) {
    case 'clerk':
      return [
        say('你们入库时称过吗？', 'Did you weigh it on arrival?'),
        say('两栏重量怎么填的？', 'How did you fill in both weights?'),
        say('箱子放了多久？', 'How long was the case here?'),
      ]
    case 'packer':
      return [
        has('letter')
          ? say('2.46 公斤是怎么来的？', 'Where did 2.46 kg come from?')
          : say('你装了什么？', 'What did you pack?'),
        has('letter') ? say('刷米浆做什么用？', 'Why use rice paste?') : say('怎么包装的？', 'How did you wrap it?'),
        say('箱底是什么构造？', 'How is the base built?'),
      ]
    case 'carpenter':
      return [
        say('长椅下面有什么痕迹？', 'What was under the bench?'),
        has('seam')
          ? say('你见过谁搬纸吗？', 'Did you see what carried the paper?')
          : say('怎么查地板？', 'How can I check the boards?'),
      ]
    case 'inspector':
      return [
        say('检票时是几点？', 'When was the ticket punched?'),
        say('站厅大钟管什么？', 'What does the hall clock control?'),
        say('末班车走哪条线？', 'Which line is the last train on?'),
      ]
    case 'mechanic':
      return [say('大钟怎么停了？', 'What stopped the clock?'), say('制服能看出什么？', 'What can you tell from the coat?')]
    case 'operator':
      return [
        say('信是写给谁的？', 'Who was the letter for?'),
        say('电报什么时候到的？', 'When did the telegram arrive?'),
        say('西桥能通车吗？', 'Is West Bridge safe?'),
      ]
    case 'porter':
      return [say('存根上写了什么？', 'What is on the receipt?'), say('行李签上是哪个柜？', 'Which desk is on the tag?')]
    case 'supervisor':
      return [say('轮值表上怎么排的？', 'What does the roster say?'), say('哪两个人换了班？', 'Who swapped shifts?')]
    case 'usher':
      return [say('信上托你做什么？', 'What does the note ask?'), say('告示后面有什么？', 'What is behind the notice?')]
  }
}

export function witnesses({ caseId, found, lang, initialId } = {}) {
  if (typeof caseId !== 'string' || !Object.hasOwn(cast, caseId)) return []
  const say = pick(lang)
  const has = (key) => filed(found, key)
  return cast[caseId].map(([id, zh, en, job, work, clues]) => {
    const questions = prompts(id, has, say)
    if (id === 'operator' && initialId === 'log' && has('log'))
      questions.unshift(say('谁领了塔钥匙？', 'Who took the tower key?'))
    if (id === 'operator' && initialId === 'case' && has('case'))
      questions.unshift(say('桥检员的皮箱里有什么？', 'What was in the inspector’s case?'))
    return { id, name: say(zh, en), duty: say(job, work), clues: [...clues], questions: questions.slice(0, 3) }
  })
}

export function interview(input) {
  const { caseId, found, person, question, lang } = input || {}
  if (
    typeof caseId !== 'string' ||
    !Object.hasOwn(cast, caseId) ||
    typeof question !== 'string' ||
    question.length > MAX_MESSAGE ||
    !/[\p{L}\p{N}]/u.test(question) ||
    /[\p{Cc}\p{Cf}]/u.test(question.replace(/[\n\r\t]/g, ''))
  )
    return null
  const role = cast[caseId].find(([id]) => id === person)
  if (!role) return null
  const say = pick(lang)
  const name = say(role[1], role[2])
  const q = question
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  const has = (id) => filed(found, id)
  const body = (id) => (has(id) ? localized(found[id].text, lang) : '')
  const lead = (zh, en = zh) => ({ name, title: say('待核实', 'To check'), text: say(zh, en), ids: [] })
  function clarify() {
    const example = prompts(person, has, say)[0]
    return lead('我没听明白。你是想问「' + example + '」', 'I’m not sure what you mean. Are you asking “' + example + '”')
  }
  // Advice and referrals carry no extra IDs. Asking twice cannot create
  // corroboration. Only include records explicitly used in this answer.
  function fact(source, title, text) {
    const ids = Array.isArray(source) ? source : [source]
    return ids.every(has) ? { name, title, text, ids } : clarify()
  }
  const general =
    /知道什么|知道些?什[么麼]|看[见到]什么|发生了什么|你负责什么|有什么线索|下一步|what (?:do you know|did you see|happened|next|can you tell)|where next/.test(
      q
    )
  const ctx = { person, q, has, say, body, lead, fact, clarify, general }
  if (
    /偷|盗|作案|谁干的|凶手|贼是|真凶|指认|罪犯|who (?:stole|did it|.*guilty)|steal|stolen|theft|thief|culprit|murderer/.test(
      q
    ) ||
    (caseId === 'silver' && /谁.{0,8}(拿[走的]|带走)|who (?:took|is responsible|was it)/.test(q))
  ) {
    if (caseId === 'silver')
      return lead(
        '我没看见有人偷银，不能指认谁。' +
          (has('case') ? '请让助手核对皮箱底角的痕迹，先弄清银能从哪儿出去。' : '先到候车厅长椅旁，查看皮箱的锁和底角。'),
        'I didn’t see anyone steal silver, so I can’t name a thief. ' +
          (has('case')
            ? 'Ask your assistants to check the lower corner for a way out.'
            : 'Check the lock and lower corner of the valise by the bench.')
      )
    return caseId === 'letter'
      ? lead(
          '我没看见谁动过钟。要查出入，先核对检票时间和大钟，再去钟楼查值班簿。',
          'I didn’t see anyone touch the clock. Compare the ticket time with the hall clock, then check the tower duty ledger.'
        )
      : lead(
          '我没有看到有人偷东西。要找经手人，请拿行李签去问领班当前的排班。',
          'I saw no theft. Show the tag to the shift lead and ask about desk assignments.'
        )
  }
  if (caseId === 'silver') return silver(ctx)
  if (caseId === 'letter') return railway(ctx)
  return luggage(ctx)
}

const weighing =
  /过[磅斤]|(?<![名简戏])[称秤稱]|撑(?:过|了)?(?:这[个只])?(?:皮)?箱|重量|空重|毛重|总重|净重|多重|入[库站]|货单|公斤|[少几十千百\d]\s*克|磅单|两[次栏列]|照抄|代填|2[.,点]4|60\s*g|六十|weigh|scales?|tare|waybill|gram|mass|kilo|on arrival|both entries|cop(?:y|ied)|gross|how heavy/
const gross = /2[.,点]46|二点四六|总重|毛重|gross|2\s*kg\s*460/
const packing = /装|空箱|空的|发货|寄出|货物|银|空着|pack|empty|load|ship|fill|put in|silver/
const material = /纸|米浆|糊|粘|黏|桑皮|浆|箔|薄|包[装裹]|材料|paper|paste|starch|glue|foil|leaf|rice|wrapp?/
const floor =
  /木板|地[面板缝]|泥|蚁|蟻|巢|虫|修缮|长椅|返潮|板下|地底|虫道|floor|bench|board|damp|nest|\bants?\b|termite|insect|bug|mud|carpenter|repair/
const base =
  /夹层|暗层|暗格|夹底|[内里]衬|[箱木双]底|底角|针[孔眼]|小洞|封蜡|锁|空响|调包|掉包|藏|响声|银屑|碎屑|碎片|bottom|base|lining|liner|compartment|seal|hole|hollow|swap|hide|hidden|fleck|flake/
const storage = /多久|几[天夜晚]|多长时间|存放|寄存|停留|放了|十一夜|11夜|放在哪|how long|nights?|days?|stored|storage/
const paperMarks =
  /压痕|笔痕|纸背|背面|改[写过动]|伪造|墨[色水迹]|笔迹|[6六]字|indent|impress|back of|alter|forg|ink\b|digit/
const arrived = /入[库站]|到[站货]|车站|收货|站里|值班员|arrival|intake|station|received/

function silver(ctx) {
  const { person, has, q, lead, clarify, general } = ctx
  if (person === 'clerk') return clerk(ctx)
  if (person === 'packer') return packer(ctx)
  if (
    floor.test(q) ||
    base.test(q) ||
    general ||
    /搬|运走|拿纸|撒了|银去哪|木头|痕迹|谁在|wood|carr(?:y|ied)|tracks|traces/.test(q)
  )
    return carpenter(ctx)
  if (weighing.test(q))
    return lead(
      '我只修木工活，没管过秤。入库的事问值班员，装箱的数字问装箱人。',
      'I work with timber, not scales. Ask the clerk about intake or the packer about the sketch.'
    )
  if (material.test(q) || packing.test(q))
    return lead(
      '我没经手这箱货。' + (has('letter') ? '把素描给装箱人看，问他用的什么材料。' : '写字台上有张图，拿给装箱人认一认。'),
      'I didn’t handle the shipment. ' +
        (has('letter')
          ? 'Ask the packer about the materials in the sketch.'
          : 'Show the packer the sketch on the writing desk.')
    )
  return clarify()
}

function clerk({ q, has, lead, fact, say, clarify, general }) {
  const slip = has('clock'),
    ticket = has('ticket')
  if (storage.test(q) && !weighing.test(q)) {
    if (!slip)
      return lead(
        '我得看交接条才知道放了几夜。它在候车厅大钟下的柜台上。',
        'I need the shift slip to count the nights. Look on the counter under the hall clock.'
      )
    return fact(
      'clock',
      say('寄存了十一夜', 'Eleven nights in storage'),
      say(
        '十一夜。交接条上记的地方是长椅旁，箱子一直没挪过。你可以问修缮匠，那一带的地板有什么痕迹。',
        'Eleven nights. The shift slip puts it by the bench the whole time. Ask the carpenter about marks on the boards there.'
      )
    )
  }
  if (paperMarks.test(q)) {
    if (!ticket)
      return lead(
        '我得看原件才能认字。请去售票台取货单，带背面那一页。',
        'I need the original to read the marks. Bring the waybill from the ticket office, including the back.'
      )
    return fact(
      'ticket',
      say('纸背的压痕', 'The mark on the back'),
      say(
        '背面我只看得清一个 6。第二笔墨色浅，凭这两点认不出原数，更不能指认谁改过。问装箱人，他的图上记了什么数。',
        'I can only make out a 6 on the back. The second entry is paler. That won’t tell me the original number or who wrote it. Ask the packer what they noted.'
      )
    )
  }
  if (gross.test(q) && !arrived.test(q))
    return lead(
      '装箱时的数字我没经手。' +
        (has('letter') ? '请拿素描问装箱人，这个数算的是哪几样东西。' : '请先取写字台上的装箱图，再问装箱人。'),
      'I didn’t enter the packing weight. ' +
        (has('letter')
          ? 'Ask the packer what the figure on the sketch includes.'
          : 'Get the sketch from the writing desk and show it to the packer.')
    )
  if (material.test(q) && !weighing.test(q))
    return lead('我没负责包装。里头用的什么材料，请问装箱人。', 'I didn’t pack the case. Ask the packer about the wrapping.')
  if (floor.test(q) && !weighing.test(q))
    return lead(
      '木板归修缮匠管。请问他长椅下的木头有什么毛病。',
      'The carpenter looks after the boards. Ask about the wood below the bench.'
    )
  const contents = packing.test(q)
  if (
    !weighing.test(q) &&
    !contents &&
    !general &&
    !/多出来|可靠|靠谱|两笔|记录|差多少|数字|怎么填|numbers?|figures?|trust|reliable/.test(q)
  )
    return clarify()
  const preface = contents ? say('我不能证明箱里有没有银。', 'I can’t say whether it held silver. ') : ''
  if (slip)
    return fact(
      'clock',
      say('入库时没过秤', 'No weighing on arrival'),
      preface +
        say(
          '入库那晚没称。秤坏了，我照货主报的空箱重填了入库栏。交接条写的就是这件事。' +
            (ticket ? '你可以拿货单上的两栏跟这条记录核对。' : '到售票台拿货单，看看两栏各填了什么。'),
          'We didn’t weigh it on arrival. The scale broke. I copied the owner’s empty weight into the arrival column, just as the shift slip says. ' +
            (ticket
              ? 'Check the two entries against this slip.'
              : 'Look at both entries on the waybill at the ticket office.')
        )
    )
  if (ticket)
    return fact(
      'ticket',
      say('两栏都是 2.40 公斤', 'Both entries read 2.40 kg'),
      preface +
        say(
          '我还不能确认那晚有没有称。417 号货单上，空箱和入库都写了 2.40 公斤。请把大钟下那晚的交接条拿来，我再核对。',
          'I can’t verify a weighing yet. On waybill 417, empty and received weights both read 2.40 kg. Bring the shift slip from under the hall clock.'
        )
    )
  return lead(
    '没有当晚的记录，我没法核实有没有过秤。请先去候车厅大钟下的柜台取交接条。',
    'I can’t verify a weighing without that night’s record. Bring the shift slip from the counter under the hall clock.'
  )
}

function packer({ q, has, lead, fact, say, clarify, general }) {
  const note = has('letter')
  const weight = weighing.test(q) || gross.test(q)
  const station = arrived.test(q)
  const direct = say(
    '我没在车站验收，入库时有没有称，得问值班员。',
    'I wasn’t at station intake. Ask the duty clerk whether it was weighed there.'
  )
  if (station && !gross.test(q)) return lead(direct)
  if (floor.test(q) && !base.test(q) && !material.test(q))
    return lead(
      '我没修过车站的地板。请问修缮匠在长椅下看到了什么。',
      'I didn’t work on the boards. Ask the carpenter what was under the bench.'
    )
  if (!weight && !packing.test(q) && !base.test(q) && !material.test(q) && !general && !/素描|图上|草图|sketch|draw/.test(q))
    return clarify()
  if (!note) {
    if (has('case') && !weight)
      return fact(
        'case',
        say('箱底的残留物', 'What was on the case'),
        say(
          '你们在底角针孔上找到银屑和白纸丝。我还认不出是哪一批货，去写字台取装箱图，我才能认包装。',
          'You found silver and white fibres at a pinhole in the base. I need the sketch from the writing desk to identify the wrapping.'
        )
      )
    const ask = say(
      '请拿写字台上的装箱图给我认一认，我得先确认是哪一箱。',
      'Bring the sketch from the writing desk so I can identify the shipment.'
    )
    return lead((weight ? direct + say('', ' ') : '') + ask)
  }
  if (weight) {
    const pure = /纯银|全是银|都是银|银重|净重|60|六十|pure|only silver|all silver|net weight/.test(q)
    const intro = pure
      ? say('不能把整箱的重量算成纯银。', 'I can’t give you a weight for silver alone. ')
      : !gross.test(q)
        ? say('我只留下了装箱记录，没有实称的凭据。', 'I only have a packing record, no verified scale reading. ')
        : ''
    return fact(
      'letter',
      say('装箱图上的总重', 'The gross weight on the sketch'),
      intro +
        say(
          '2.46 公斤是我在素描上记的整箱总重，箱子、桑皮纸和米浆都算在内。这页没注明是预计数还是秤的读数。' + direct,
          'I wrote 2.46 kg on the sketch as the gross weight. That includes the case, mulberry paper and rice paste. I didn’t mark whether it was an estimate or a scale reading. ' +
            direct
        )
    )
  }
  const next = has('case')
    ? say(
        '把我的素描和箱底的检查记录一起交给助手核对。',
        'Have your assistants compare my sketch with the inspection of the base.'
      )
    : say(
        '去长椅旁查皮箱底角，看有没有包装留下的痕迹。',
        'Check the lower corner of the valise by the bench for traces of the wrapping.'
      )
  if (base.test(q))
    return fact(
      'letter',
      say('双层木底', 'The double base'),
      say(
        '银箔很薄，双层木底有缝就可能放得下。但我画的是构造，不能证明里面藏着银。' + next,
        'A thin sheet could fit if there’s a gap in the double base. My drawing shows the construction. It can’t establish that silver is hidden there. ' +
          next
      )
    )
  if (material.test(q) && !/装没装|装了没|到底装|有没有装|did you pack/.test(q))
    return fact(
      'letter',
      say('米浆用来贴箔', 'Paste holds the leaf'),
      say(
        '银箔薄得拿不稳。我用米浆把它一张张贴到桑皮纸上。浆一受潮就发软，纸和箔都可能脱落。' + next,
        'The leaf is too thin to handle loose. I fixed each sheet to mulberry paper with rice paste. Damp softens the paste, so the leaf can come away with the paper. ' +
          next
      )
    )
  return fact(
    'letter',
    say('装箱人记下的货品', 'What I prepared'),
    say(
      '我备的是补穹顶用的银箔，一张张贴在桑皮纸上。我画下了装箱的样子，凭这张图还不能证明发走时箱里有银。' + next,
      'I prepared silver leaf for the dome and mounted it on mulberry paper. My sketch shows how I packed it, but it can’t prove what was in the case when it left. ' +
        next
    )
  )
}

function carpenter({ q, has, lead, fact, say }) {
  const moving = /谁|搬|运|虫|蚁|巢|纸|what carried|who|nest|\bants?\b|termite|insect|bug|fibre|fiber/.test(q)
  if (has('seam') && (moving || !has('poster')))
    return fact(
      'seam',
      say('地缝里的动静', 'Movement in the crack'),
      say(
        '搬运那一幕是你们看到的。观察记录写着，浅色小虫沿泥管把沾银的纸丝搬到松木板下。' +
          (has('poster') ? '把路线和我画的泥线对一对。' : '请到月台告示后找我的修缮单，上面画了路线。'),
        'Your team saw the movement. Your notes describe pale insects carrying silvered fibres down a mud tube under pine boards. ' +
          (has('poster')
            ? 'Compare the path with the lines in my drawing.'
            : 'Find my route sketch behind the platform notice.')
      )
    )
  if (!has('poster'))
    return lead(
      '我得看看是哪块板。去候车厅找月台告示，后面夹着我的修缮单。',
      'I need to identify the boards first. Find my repair docket behind the platform notice in the hall.'
    )
  const next = has('seam')
    ? say('拿板下的观察记录和我的图核对路线。', 'Check the route against your observation under the boards.')
    : !has('case')
      ? say('先查长椅旁的皮箱底角。', 'Inspect the lower corner of the valise by the bench.')
      : !has('letter')
        ? say(
            '先到写字台取图，查箱底那点纸丝是什么材料。',
            'Find the sketch at the writing desk to check the fibres on the base.'
          )
        : say(
            '先请助手核对银屑和装箱图，再开观察模式，回皮箱旁查地缝。',
            'Have your assistants compare the flecks and packing sketch. Use Observation to inspect the gap by the valise.'
          )
  const intro = moving ? say('我没看见是谁留下的。', 'I didn’t see what made the marks. ') : ''
  return fact(
    'poster',
    say('长椅下的泥线', 'Mud lines under the bench'),
    intro +
      say(
        '长椅下的木板返潮，敲着空响。我第二次看见细泥线，就顺着地缝画到了旧行李柜。' + next,
        'The boards below the bench were damp and sounded hollow. The second time I saw fine mud lines I traced them to an old locker. ' +
          next
      )
  )
}

const punch = /票孔|打孔|车票|检票|几点|哪个准|准确|时差|ticket|punch|accurate|trust|which clock|what time/
const departure =
  /末班|哪条线|改[走签道线]|站台|月台|班次|告示|发车|开车|列车|时刻表|last train|which line|platform|route|divert|service|depart|schedule/
const dial = /钟|停摆|放行|解锁|主轴|表盘|指针|clock|hands|stopp?ed|shaft|interlock/
const parts = /齿|轮|零件|扣|红蜡|火漆|卡住|擒纵|摆锤|gear|wheel|button|wax|pendulum|mechanism|jammed|stuck/
const coat = /制服|袖|外套|领口|大衣|衣架|coat|uniform|cuff|sleeve/
const key = /钥匙|值班|当班|领还|谁上|谁进|进塔|上塔|签名|轮值|进过|借过|夜班|借走|duty|ledger|roster|shift|key|enter(?:ed)? (?:the )?tower|entered|went (?:in|up)/
const warning = /来信|信封|写信|写给|寄给|收信|信上|纸条|信纸|letter|envelope|wrote|recipient|addressed/
const bridge = /西桥|桥墩|断轨|过桥|窗|通车|桥上|行驶|铁桥|west bridge|bridge|pier|cross|window|rail/
const signal = /电报|发报|急电|停[运发]|纸带|签收|来电|电文|telegraph|telegram|message|wire\b|tape|receipt/

function railway({ person, q, has, lead, fact, say, clarify, general }) {
  // Until the player has compared the public clocks the tower may be locked.
  const tower = (where) => {
    const there = ['wire', 'window', 'log', 'gear', 'coat'].some(has)
    const start = there
      ? ''
      : say(
          '先让助手核对售票台的车票和大厅大钟，拿到进塔依据。',
          'First have your assistants compare the ticket from the ticket office with the hall clock for tower access. '
        )
    return lead(start + where)
  }
  if (person === 'inspector') {
    if (departure.test(q) && !/车票|punch/.test(q)) {
      if (!has('poster'))
        return lead(
          '我不能替站长确认今晚的安排。大厅的月台告示上有最新班次。',
          'Check the platform notice in the hall for tonight’s service. I don’t authorise changes.'
        )
      return fact(
        'poster',
        say('今晚的车次', 'Tonight’s service'),
        say(
          '末班车 22:30 开，今晚改走四号线，经西桥。签告示的是站长威尔。桥上能不能走，请向报务员核实。',
          'The 22:30 service was diverted to line four via West Bridge. Stationmaster Vale signed the notice. Ask the telegrapher about the bridge.'
        )
      )
    }
    if (punch.test(q) || general) {
      if (!has('ticket'))
        return lead(
          '没有票孔，我没法认定检票时间。请到售票台的检票钳下取车票。',
          'I need the punched ticket to confirm the time. Look under the clippers at the ticket office.'
        )
      return fact(
        'ticket',
        say('检票机记下的时刻', 'Time on the punch'),
        say(
          '检票机打的是 22:24，它跟总局电钟同步。大厅还在十七分，是乘客写的。请核对厅里大钟的指针。',
          'My punch marked 22:24. It runs on headquarters time. The passenger wrote that the hall still showed seventeen past. Check the hands on the hall clock.'
        )
      )
    }
    if (dial.test(q)) {
      if (!has('clock'))
        return lead(
          '先查候车厅大钟脚下的铭牌，看看主轴管着什么。',
          'Check the plate at the foot of the hall clock to see what the shaft controls.'
        )
      return fact(
        'clock',
        say('大钟的放行规则', 'The release rule'),
        say(
          '铭牌规定，主轴走到十八分才会开四号线的进路锁。你们看到大钟停在 22:17。要查为什么停，请问钟表匠。',
          'The plate says the shaft releases line four at eighteen past. You recorded the hands at 22:17. Ask the clockmaker what stopped them.'
        )
      )
    }
    if (parts.test(q) || coat.test(q))
      return lead('我管检票。要查轮组的状况，去问钟表匠。', 'I check tickets. Ask the clockmaker about the gears.')
    if (signal.test(q) || bridge.test(q) || warning.test(q) || key.test(q))
      return lead(
        '我的票钳只记时间。线路上的消息请问报务员。',
        'My punch only records time. Ask the telegrapher about messages from the line.'
      )
    return clarify()
  }

  if (person === 'mechanic') {
    if (coat.test(q)) {
      if (!has('coat')) return tower(say('到钟楼机房的衣架上查制服。', 'Inspect the coat on the rack in the tower.'))
      return fact(
        'coat',
        say('两只袖口', 'The cuffs'),
        say(
          '领口绣着米拉。左袖的线断了，右袖扣背面刻着 S4。下摆还有红蜡。去轮组旁找找有没有同样的记号。',
          'The collar reads Mira. The left cuff thread is torn, the right button is marked S4 and the hem bears red wax. Look for matching marks near the gears.'
        )
      )
    }
    if (parts.test(q) || dial.test(q) || general) {
      if (!has('gear'))
        return tower(
          say('要知道钟为什么停，得查钟楼机房的轮组。', 'Inspect the gear train in the tower to see what stopped the clock.')
        )
      return fact(
        'gear',
        say('擒纵轮的阻挡物', 'The obstruction'),
        say(
          '卡住擒纵轮的是刻着 S4 的黄铜扣。红蜡只把扣子固定住，扣子一取掉，摆锤就动了。谁放的我没看见，去查衣架上的制服。',
          'A brass button marked S4 jammed the escape wheel. Wax held it in place. The pendulum moved when the button came out. I didn’t see who put it there. Check the coat on the rack.'
        )
      )
    }
    if (key.test(q) || warning.test(q) || signal.test(q) || bridge.test(q))
      return lead(
        '我只检查机械。来信和当班记录，请交给报务员看。',
        'I check the machinery. Ask the telegrapher about the letter or the duty ledger.'
      )
    if (punch.test(q) || departure.test(q))
      return lead('检票时间和列车班次，请向检票员核实。', 'Ask the ticket inspector about punches and train times.')
    return clarify()
  }

  if (warning.test(q)) {
    if (!has('letter'))
      return lead(
        '请先拿到写字台上的信封。我得认清抬头，才知道该交给谁。',
        'Bring the envelope from the writing desk so I can read the addressee.'
      )
    if (has('log'))
      return fact(
        ['letter', 'log'],
        say('当班的收信人', 'The signaller on duty'),
        say(
          '信上写的是四号线夜班信号员。值班簿上接这个班的人是米拉。我能核实当班人，但没见她亲手收下这封信。',
          'The letter is for the night signaller on line four. The duty ledger names Mira for that shift. I can confirm her assignment. I didn’t see her receive the letter.'
        )
      )
    return fact(
      'letter',
      say('信件的抬头', 'The addressee'),
      say(
        '奥伦写给四号线夜班信号员。信里请对方争取七分钟，说会从桥边发报。上面没有收信人姓名，请查钟楼值班簿。',
        'Oren addressed the night signaller on line four. He asked for seven minutes to send a wire from the bridge. No personal name appears. Check the tower duty ledger.'
      )
    )
  }
  if (key.test(q)) {
    if (!has('log'))
      return tower(
        say('去钟楼机房查值班簿上的交接和钥匙签领。', 'Check the shift and key entries in the tower duty ledger.')
      )
    return fact(
      'log',
      say('夜班与钥匙签领', 'The key register'),
      say(
        '簿上写着，米拉 22:00 接四号线的班，22:16 领塔钥匙，22:25 归还。我只能认签领记录，没看见她进塔做了什么。',
        'The ledger lists Mira on line four from 22:00. She took the tower key at 22:16 and returned it at 22:25. I can confirm the entries. I didn’t see what she did upstairs.'
      )
    )
  }
  if (signal.test(q) || /七分钟|7分钟|seven minutes/.test(q) || general) {
    if (!has('wire'))
      return tower(
        say('要确认收报时间，请看钟楼机房电报机的纸带。', 'Check the tape on the telegraph in the tower for a receipt time.')
      )
    return fact(
      'wire',
      say('急电收讫', 'Receipt of the wire'),
      say(
        '总局时间 22:24 收到。奥伦从西桥发来的急电说二号墩断裂，要求停发所有过桥车次。纸带上有收讫印。请从西窗核实桥况。',
        'I received it at 22:24 headquarters time. Oren reported a fracture at Pier 2 and called for all trains over West Bridge to be held. The tape is stamped. Check the view from the west window.'
      )
    )
  }
  if (/皮箱|石膏|拓片|桥检|case|plaster|cast|inspector/.test(q)) {
    if (!has('case'))
      return lead('要核实桥检员的申请，先查看长椅旁的皮箱。', 'Check the valise by the bench for the inspector’s requests.')
    return fact(
      'case',
      say('桥检员的申请', 'The inspector’s requests'),
      say(
        '按皮箱里的记录，奥伦申请过两次停运，石膏拓片标着西桥二号墩。请查钟楼机房的电报纸带，看后来收到了什么消息。',
        'The case records two requests from Oren to suspend service. The cast is marked West Bridge, Pier 2. Check the telegraph tape in the tower for later messages.'
      )
    )
  }
  if (bridge.test(q)) {
    if (!has('window'))
      return tower(
        say(
          '我在报务台看不到桥面。去钟楼机房西侧长窗，看看桥墩和轨道。',
          'I can’t see the span from the telegraph. Check the piers and rails through the tower’s west window.'
        )
      )
    return fact(
      'window',
      say('从西窗看到的桥面', 'View from the west window'),
      say(
        '不能通车。你们从西窗看到二号墩向河心倾斜，轨道已经悬空。要核实车站有没有收到警告，请查电报机的纸带。',
        'It’s unsafe. Your view from the west window shows Pier 2 leaning into the river with the rails hanging in the air. Check the telegraph tape for a warning.'
      )
    )
  }
  if (parts.test(q) || dial.test(q) || coat.test(q))
    return lead(
      '钟塔的机械我没碰过。请问钟表匠检查轮组的结果。',
      'I didn’t handle the tower mechanism. Ask the clockmaker about the gears.'
    )
  return clarify()
}

// The service rotates the people and desks every commission. The shift lead
// can read back assignments only from the tag, roster and change notice.
function assignment(body) {
  const desk = body('case').match(/· (?:Desk )?([ABC])(?: 柜|”)/)?.[1]
  const roster = Object.fromEntries([...body('clock').matchAll(/([ABC]) · (\p{L}+)/gu)].map(([, key, name]) => [key, name]))
  const change = body('poster').match(/(?:即日起，|Effective now, )(\p{L}+)(?:和| and )(\p{L}+)(?:两人互换| exchange)/u)
  if (!desk || !roster[desk] || !change) return null
  const [, first, second] = change
  const regular = roster[desk]
  if (regular !== first && regular !== second) return null
  return { desk, regular, relief: regular === first ? second : first }
}

function luggage({ person, q, has, body, say, lead, fact, clarify, general }) {
  const desk =
    /柜|领班|当班|经手|值班|排班|对调|交给谁|找谁|换了?班|接替|调班|轮值|名单|desk|shift|trade|swap|duty|roster|who/
  const tag =
    /行李签|箱号|铜签|刻字|箱里|胸针|榆叶|别针|内衬|皮箱|哪[个一]柜|失主|遗落|落了|带回|tag|engrave|case|brooch|keepsake|left|leave/
  const receipt = /存根|收据|寄存|失物|编号|小费|receipt|stub|deposit|tip/
  const notice = /告示|后面|门票|票根|演出|换班|门房|notice|recital|concert|ticket/
  const note = /信|托付|祝词|一起|女儿|寄回|交还|送回|为什么|letter|message|note|request|why|together|return/
  if (person === 'porter') {
    if (receipt.test(q) || general) {
      if (!has('ticket'))
        return lead(
          '请去售票台拿遗失物存根，我得按存根编号查。',
          'Bring the lost-property receipt from the ticket office. I need its number.'
        )
      return fact(
        'ticket',
        say('存根登记', 'Receipt details'),
        say('我按存根念给你听。', 'I’ll read the receipt to you. ') +
          body('ticket') +
          say('请核对长椅旁皮箱上的行李签。', ' Check the tag on the valise by the bench.')
      )
    }
    if (tag.test(q)) {
      if (!has('case'))
        return lead('我需要黄铜行李签。去长椅旁的皮箱搭扣上找。', 'I need the brass tag on the valise clasp by the bench.')
      return fact(
        'case',
        say('黄铜行李签', 'The brass tag'),
        body('case') + say('请向领班核实这个柜的当班人。', ' Ask the shift lead who has that desk.')
      )
    }
    if (desk.test(q))
      return lead(
        '我只管寄存。拿行李签去问领班，今晚哪个人值这个柜。',
        'I handle luggage. Show the tag to the shift lead and ask who has that desk.'
      )
  } else if (person === 'supervisor') {
    if (/轮值|排班|原[定始]|名单|roster|original|scheduled/.test(q) || (general && !has('poster'))) {
      if (!has('clock'))
        return lead('去大厅大钟下取轮值表，我得看原来怎么排的。', 'Get the original duty roster from under the hall clock.')
      return fact(
        'clock',
        say('原先排班', 'Original assignments'),
        body('clock') + say('今天谁接了谁的班，还得对月台告示。', ' Check the platform notice for changes.')
      )
    }
    if (desk.test(q) || notice.test(q) || general) {
      if (!has('poster'))
        return lead(
          '当班人得按最后的更正算。请去大厅月台告示找换班记录。',
          'I need the latest shift change. Look at the platform notice in the hall.'
        )
      if (/接替|谁[当值]|谁负责|交给谁|经手|who (?:took|is on|was on|replaced|covered)/.test(q)) {
        const actual = assignment(body)
        if (actual) {
          const { desk, regular, relief } = actual
          return fact(
            ['case', 'clock', 'poster'],
            say('柜台交接', 'Desk handover'),
            say(
              relief +
                '接了' +
                regular +
                '的班。行李签指向 ' +
                desk +
                ' 柜，原轮值是' +
                regular +
                '，这两人按更正条互换了柜台。',
              relief +
                ' took over from ' +
                regular +
                '. The tag names desk ' +
                desk +
                ', originally assigned to ' +
                regular +
                '. The amendment exchanges their desks.'
            )
          )
        }
      }
      return fact(
        'poster',
        say('临时换班', 'Shift change'),
        body('poster').split(/[。.]/)[0] +
          say(
            '。按行李签找原轮值，再照这条更正对调。',
            '. Find the scheduled name for the tagged desk, then apply this swap.'
          )
      )
    }
  } else {
    if (note.test(q) || general) {
      if (!has('letter'))
        return lead(
          '大厅写字台上有封信，拿来看看旅客托付了什么。',
          'Bring the note from the hall writing desk so I can read the traveller’s request.'
        )
      return fact(
        'letter',
        say('旅客的托付', 'The traveller’s request'),
        body('letter') + say('去月台告示背后找找那张票。', ' Look behind the platform notice for the ticket.')
      )
    }
    if (notice.test(q)) {
      if (!has('poster'))
        return lead(
          '我还没见到告示背面。请去月台告示后看看有没有夹东西。',
          'I haven’t seen the back of the notice. Check behind the platform notice.'
        )
      return fact(
        'poster',
        say('告示背后', 'Behind the notice'),
        say(
          '后面夹着一张音乐厅门票。该交给谁，请再看写字台上的信。',
          'There’s a concert ticket behind it. Check the note at the writing desk to see whose it is.'
        )
      )
    }
  }
  return clarify()
}

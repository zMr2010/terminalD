// Semantic tags bridge an English prompt and a Chinese interface (and vice versa).
// Match only visible text. No case IDs or unrevealed facts enter this dictionary.
const lexicon = {
  silver: ['银箔', 'silver foil', /银箔|银片|银屑|银粉|失银|\bsilver\b/],
  insect: ['虫道', 'insect tunnels', /白蚁|小虫|虫道|蛀洞|蛀痕|蠹虫|蛀虫|虫蛀|虫迹|\b(?:insects?|termites?|woodworm|wormholes?|bookworms?|borer[s]?)\b/],
  weight: ['称重', 'weight', /重量|分量|轻重|过磅|称重|货重|空重|总重|空箱重|公斤|斤两|秤|\b(?:weights?|weigh(?:ings?|s|ed)?|scale|grams?|kg|tare)\b/],
  jam: ['卡阻', 'an obstruction', /卡住|卡死|卡停|擒纵|楔入|轮齿|阻止.*转动|\b(?:jam(?:med|ming)?|obstruction|escape wheel|wedg(?:e|ed|ing))\b/],
  mud: ['泥痕', 'mud', /泥线|泥土|细泥|泥管|泥点|泥印|泥痕|\bmud(?:dy)?\b/],
  waybill: ['货单', 'the waybill', /托运单|货单|提单|交货单|\b(?:waybill|manifest|consignment)\b/],
  lining: ['夹层', 'the lining', /夹层|暗层|暗格|夹底|双层|衬底|空响|空心|\b(?:hollow|lining|double bottom|false bottom|secret compartment|liner)\b/],
  button: ['纽扣', 'buttons', /纽扣|钮扣|扣子|袖扣|铜扣|缺扣|\b(?:buttons?|cuffs?|s4)\b/],
  recipient: ['收信人', 'the recipient', /收信|读信|写给|接信|交给谁|谁把信|信交给|\b(?:recipient|received the letter|addressed|addressee)\b/],
  bridge: ['桥梁', 'a bridge', /西桥|桥墩|铁桥|桥梁|桥边|桥面|桥底|号墩|过桥|\b(?:bridges?|pier[s]?)\b/],
  danger: ['险情', 'a hazard', /危险|风险|损坏|险情|倾斜|断裂|断轨|悬空|禁行|故障|出了什么问题|\b(?:danger(?:ous)?|hazard(?:ous)?|failed|failure|emergency|risk|fractured|broken rails?|wrong with|unsafe)\b/],
  train: ['列车', 'trains', /列车|末班车|车次|火车|\b(?:trains?|railway|railroad)\b/],
  wood: ['木料', 'wood', /木料|木材|木头|木屑|木板|\b(?:wood(?:en)?|timber|sawdust)\b/],
  time: ['时间', 'time', /时间|时刻|几点|钟点|时差|计时|时序|时间戳|时钟|钟表|日期|分钟|点钟|先后|早晚|\d{1,2}[:：]\d{2}|\b(?:times?|timestamps?|timing|clock|chronology|timeline|minutes?|hour|when|dated?|schedule)\b/],
  trace: ['痕迹', 'traces', /痕迹|残留|物证|印迹|刮痕|划痕|划伤|裂纹|磨损|脚印|足迹|指纹|油渍|污渍|擦痕|泥点|灰尘|纤维|指印|\b(?:traces?|physical|residue|scratches|scratch|fingerprints?|footprints?|scuffs?|marks?|stains?|wear|dust|fibres?|fibers?)\b/],
  people: ['人物', 'people', /人物|某个人|某人|人名|身份|人际|人证|人情|当事人|证人|证词|口供|旅客|乘客|同事|谁|署名|签名|姓名|值班员|\b(?:person|people|identity|name[ds]?|signature|who|passengers?|witness(?:es)?|testimony|staff|suspects?)\b/],
  mechanism: ['机械', 'machinery', /机械|零件|工具|金属|装置|机关|机器|传动|螺栓|齿轮|发条|\b(?:mechanis[tm]s?|mechanical|machinery|metal|tools?|parts?|machines?|gears?|device|bolt|clockwork)\b/],
  ink: ['书写', 'writing', /笔迹|手写|墨水|墨迹|字迹|钢笔|\b(?:ink|handwriting|handwritten|writing)\b/],
  signature: ['署名', 'signatures', /签名|署名|签字|落款|\b(?:signed|signature[s]?)\b/],
  name: ['姓名', 'names', /人名|姓名|名字|名姓|\bnames?\b/],
  signal: ['通讯', 'messages', /信号(?!员)|电报|报文|密电|通讯|通信|传讯|消息|\b(?:signals?|telegram[s]?|wire|telegraph|messages?|communication)\b/],
  stamp: ['印章', 'seals', /印章|盖章|封蜡|火漆|戳记|邮戳|印戳|\b(?:stamps?|seals?|wax|postmark)\b/],
  location: ['地点', 'location', /位置|方位|地点|地址|下落|哪里|哪儿|何处|\b(?:place|location|where|address|position)\b/],
  route: ['路线', 'routes', /路径|路线|去向|走向|方向|轨迹|出入|通道|出发|抵达|行程|经过|改线|改走|改道|途经|\b(?:routes?|paths?|movement|journey|travel|arrival|departure|direction|destination|exit|entrance|diverted|diversion|via)\b/],
  motive: ['动机', 'a motive', /动机|意图|原因|为什么|为何|目的|\b(?:motive[s]?|intention|reason|why|purpose|intent)\b/],
  document: ['文书', 'documents', /纸质|文件|书面|文档|文书|纸张|纸条|\b(?:documents?|papers?|written|file[s]?)\b/],
  ticket: ['票据', 'tickets', /票根|车票|票据|票面|票号|售票|\b(?:ticket[s]?|stubs?)\b/],
  luggage: ['行李', 'luggage', /行李|皮箱|箱子|手提箱|\b(?:luggage|baggage|suitcase[s]?|valise)\b/],
  clock: ['钟表', 'clocks', /挂钟|大钟|钟表|钟面|时钟|钟摆|\b(?:clocks?|dial|pendulum|timepiece)\b/],
  coat: ['衣物', 'clothing', /大衣|外套|衣架|衣物|制服|衣服|\b(?:coat[s]?|jacket|clothes|clothing|uniform|overcoat)\b/],
  window: ['窗户', 'windows', /窗户|窗台|外窗|玻璃|窗边|\b(?:windows?|glass|sill)\b/],
  letter: ['信件', 'letters', /信件|信封|书信|信纸|信函|收信|的信(?!号)|\b(?:letters?|envelopes?|mail|correspondence)\b/],
  log: ['日志', 'logs', /记录簿|登记簿|值班簿|值班表|日志|账本|账簿|\b(?:log[s]?|logbook|register|journal|roster|ledger)\b/],
  poster: ['告示', 'notices', /告示|公告|海报|布告|\b(?:posters?|notices?|announcement[s]?)\b/],
  gear: ['齿轮', 'gears', /齿轮|轮齿|\b(?:gears?|cogs?)\b/],
  key: ['钥匙', 'keys', /钥匙|钥孔|\b(?:keys?|keyhole)\b/],
  record: ['记录', 'records', /记录|记载|纪录|\brecords?\b/],
}

export const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase().trim()
export const topicLabel = (key, lang) => lexicon[key][lang === 'en' ? 1 : 0]

export function topicsOf(value) {
  const text = normalize(value)
  return Object.keys(lexicon).filter(key => lexicon[key][2].test(text))
}

export function visibleWords({ title, hint, tags, text }) {
  return normalize([title, hint, text, ...(tags ?? [])].filter(Boolean).join(' '))
}

// A question can mention a street, a number or a proper name outside the tag
// dictionary. Score literal words and Chinese two-character sequences as well.
export function questionIndex(message) {
  const text = normalize(message)
  const words = text.match(/[a-z]{3,}|\d+(?:[.:]\d+)?/g) ?? []
  const stop = /^(?:why|how|what|where|does|would|this|these|the|are|was|were|can|there|and|for|with|from|both|did|that|our|has|have|when|who)$/
  const tokens = new Set(words.filter(word => !stop.test(word)))
  for (const match of text.matchAll(/(?=(\p{Script=Han}{2}))/gu)) tokens.add(match[1])
  return { text, topics: topicsOf(text), tokens: [...tokens] }
}

export function relevance(index, words, topics = topicsOf(words)) {
  const matched = index.topics.filter(key => topics.includes(key))
  const literal = index.tokens.reduce((n, token) => {
    if (!words.includes(token)) return n
    return n + (/^\d/.test(token) ? 14 : 4)
  }, 0)
  return matched.length * 12 + literal
}

// Interpret a draft only. No case solution, award, save or submission belongs here.
// Include phrases with an intrinsic negative ("never packed") in the match so
// an outer negative ("not true that it was never packed") can still veto it.
const silver = [
  ['empty', /空箱(?!重)|空皮箱|空的箱子|箱(?:子|内|里|中)?(?:本来|原本|起初|最初|从?一开始|从来|一直|就|都|是|根本){0,5}(?:空(?:的|着|无一物)?|里?什么(?:也|都)没有)/g],
  ['empty', /(?:没(?:有)?|未曾?|从未|不曾)(?:把(?:银箔|银子|银|货物|货))?(?:装|放|塞)(?:进|入|过|上|了|进去)?(?:银|货|东西|箱)?|(?:原本|本来|从来|一开始|根本)(?:就|都)?没(?:有)?银/g],
  ['empty', /\b(?:empty(?!\s+weight)|(?:never|not|wasn't|was not|didn't|did not) (?:even |ever )?(?:load(?:ed)?|pack(?:ed)?|put|plac(?:e|ed)|shipp?ed|in the (?:box|valise|case) (?:to begin with|at first))|nothing (?:was )?(?:inside|in the|packed|loaded)|no silver (?:was |had been )?(?:ever )?(?:inside|packed|loaded|put in|in the))\b/g],
  ['lining', /夹层|夾層|加层|暗层|暗格|隔层|夹底|假底|双层(?:木|箱)?底|内衬|藏在(?:了)?(?:皮)?箱底|\b(?:lining|liner|(?:hidden|secret|concealed|false) (?:layer|pocket|compartment)|(?:false|double|hidden)[ -](?:bottom|base))\b/g],
  ['swap', /[调掉吊調]包|调换|偷换|替换|换箱|替身皮箱|以假乱真|(?:被|中途|有人)(?:人|偷偷)?换(?:了|成|走|掉|过)|\b(?:swap(?:ped|ping)?|switch(?:ed|ing)?|substitut(?:e|ed|ion)|replac(?:e|ed|ement)|exchang(?:e|ed)|identical (?:case|valise))\b/g],
  ['nest', /白[蚁蟻乙]|白衣(?=.{0,6}(?:搬|带|叼|运))|蚂蚁|蚁巢|蚁窝|虫巢|(?:小?虫(?:子|群)?)(?=.{0,12}(?:搬|带|拿|叼|运|拖|吃|啃|咬|偷))|(?:被|让)(?:小)?虫(?:子|群)?|\b(?:termites?|insects?|ants?|bugs?|nest)\b/g],
]

const who = [
  ['mira', /[米蜜咪][拉菈啦辣]|\b(?:mira|meera|mila|myra)\b/g],
  ['oren', /[奥奧欧][伦倫仑轮论]|\b(?:oren|orr[eiy]n|orin)\b/g],
  ['vale', /[威韦維维薇][尔爾儿]|\b(?:vale|vail|veil)\b/g],
]
const how = [
  ['button', /[纽钮扭鈕紐]扣|铜扣|袖扣|扣子|\b(?:buttons?|cufflinks?)\b/g],
  ['wire', /(?:剪|切|割|扯|弄|拉|掐)(?:断|掉)(?:了)?(?:电报|电源|信号|电|铜|导)?线|电线|电缆|导线|铁丝|断电|\b(?:wires?|wiring|cables?|cut (?:the )?power)\b/g],
  ['fire', /火灾|火災|纵火|放火|点火|失火|着火|起火|烧毁|火警|\b(?:fire|arson|flames?|blaze)\b/g],
]
const why = [
  ['bridge', /(?:西|断|危|铁|大|过|上)?桥(?:梁|墩)?|(?:避免|防止|防范|阻止|预防)(?:列车|火车)?(?:脱轨|撞车|坠桥|事故|车祸|灾难|悲剧)|救(?:下|了)?(?:人|乘客|旅客)|保护(?:乘客|旅客)|\b(?:bridge|(?:prevent|preventing|avoid|avoiding|avert|averting|stop) (?:a |an |the )?(?:train |railway )?(?:crash|collision|disaster|tragedy|accident|derailment|wreck)|(?:save|protect) (?:the )?(?:passengers|lives|travell?ers))\b/g],
  ['theft', /盗窃|偷窃|行窃|偷盗|窃取|偷(?:走|钱|东西|取)|抢劫|\b(?:theft|steal(?:ing)?|stole|rob(?:bed|bery|bing)?|burglary)\b/g],
  ['escape', /逃跑|逃走|逃脱|逃离|逃亡|逃逸|跑路|潜逃|脱身|\b(?:escap(?:e|ed|ing)(?![ -]wheel)|flee(?:ing)?|fled|run away|ran away|get(?:ting)? away|getaway)\b/g],
]
const porters = [
  [0, /[莉丽利里李黎麗][娅亚雅婭亞]|\b(?:leah|lea|lia|leia)\b/g],
  [1, /[诺諾][曼慢漫满]|\bnorman\b/g],
  [2, /[苏蘇][南楠男]|\bsu[ -]?nan\b/g],
]

const denial = /不是|并非|绝非|不可能|排除|不认为|不相信|不在|不为|未曾|没有|没用|没被|没人|没[把拿剪切割]|未[用被曾]|别选|否认|否定|与.{0,8}无关|\b(?:not|never|no|neither|nor|without|except|exclude[ds]?|rul(?:e|ed|ing) out|instead of|rather than|[a-z]+n't)\b/
const dismissed = /^(?:并不|不可能|没(?:有)?|并非|不是|无关|与此无关|被排除|已排除|不当班|不值班|是错|说不通|不成立|无辜|不在|不负责|(?:is |was |were |are |has been |have been )?(?:ruled out|excluded|innocent|unrelated|not responsible|not on duty|not the one)|(?:didn't|did not|wasn't|isn't)\b)/

function background(group, left, right, word) {
  if (group === who) {
    // A sender, signatory, source or addressee is not necessarily the actor.
    if (/^(?:用|将|把|卡|阻|停|剪|引发|纵火|动手|才是|(?:who )?used?\b|jammed\b|stopped\b|cut\b)/.test(right)) return false
    return /(?:根据|按照|来自|写给|接到|收到|告诉|警告|提醒|询问|通知|听说|\b(?:from|according to|warned|informed|told|asked|to))$/.test(left) ||
      /^(?:的(?:信|电报|来信|警告|建议|命令|制服|钥匙|纽扣)|写信|写了|写给|发报|发了|发出|发来|签字|签了|署名|离站|在西桥|警告|提醒|命令|要求|说|'s\b|(?:and [a-z]+ )?(?:wrote|sent|signed|warned|said|left|was at|told|ordered)\b)/.test(right)
  }
  if (group === porters) {
    if (/(?:实际|现在|最终|交给|应该|接替者|替班|on duty|instead|after the swap)(?:当班|值班|收件人|的人|的|是| was| is){0,4}$/.test(left) ||
        /^(?:实际|才是|接替|顶班|代班|开柜|is now|took over)/.test(right)) return false
    return /(?:原定|本来|原本|原先|轮值表|排班表|名单|\b(?:originally|scheduled|roster))/.test(left) ||
      /^(?:原定|本来|原本|原先|(?:[和跟与同].{1,6})?(?:换班|互换|调班|调换|交换)|(?:and [a-z]+ )?(?:was |is )?(?:scheduled|originally|listed|swapped|exchanged|traded|supposed to)\b)/.test(right) ||
      /(?:替|代替|接替|\b(?:replaced|for|with))$/.test(left)
  }
  if (group === how) return /(?:\b(?:sent|send|received|will|i'll|to)(?: a| the)?)$/.test(left) && word === 'wire'
  if (group === why && /(?:盗窃|偷窃|行窃|theft|escape)/.test(word) && /(?:阻止|避免|制止|prevent|avoid|stop)$/.test(left)) return true
  if (group === why) return /(?:在|位于|来自|从|\b(?:at|from|near|by)(?: the)?(?: west)?)$/.test(left)
  return false
}

// A place alone may be shorthand in a terse report. An explicit proposal to
// let traffic through has the opposite meaning, even with a complete dossier.
function sendsTrainAcross(clause) {
  const stops = /阻止|拦住|制止|阻拦|防止|避免|不让|不准|禁止|别让|不许|不能|不会|不该|不再|别(?:再)?[上过]桥|\b(?:stop(?:ped|ping)?|prevent(?:ed|ing)?|keep|kept|block(?:ed|ing)?|avoid|never|off|not|[a-z]+n't)\b/
  if (stops.test(clause)) return false
  return /(?:让|放行|允许|保证|确保|催促|帮助|使|以便|方便|得以|能够|继续|顺利|照常).{0,18}(?:经过|通过|[开行驶穿跨登走]?[过上]|向|到)(?:那座|这座)?(?:西|铁|大|断|危)?桥/.test(clause)
    || /\b(?:let|allow(?:ed|ing)?|permit(?:ted|ting)?|enable[ds]?|help(?:ed)?|ensure[ds]?|could|can|would|will|continue[ds]?|proceed(?:ed)?)\b.{0,40}\b(?:cross(?:ing|ed)?|across|over|onto|on) (?:the |a )?(?:west |broken |damaged )?bridge\b/.test(clause)
}

function interpret(clauses, group) {
  const yes = new Set()
  const no = new Set()
  for (const clause of clauses) {
    if (/(?:吗|呢)$|^(?:是否|会不会|难道|不确定|我不确定|is it |could it |was it |did |i(?:'m| am) not sure )/.test(clause.trim())) continue
    const crossing = group === why && sendsTrainAcross(clause)
    if (crossing) no.add('bridge')
    for (const [value, pattern] of group) {
      for (const match of clause.matchAll(pattern)) {
        const left = clause.slice(Math.max(0, match.index - 52), match.index).trim()
        const right = clause.slice(match.index + match[0].length, match.index + match[0].length + 48).trim()
        if (background(group, left, right, match[0])) continue
        if (crossing && value === 'bridge') continue
        const negative = (denial.test(left) && !right.startsWith('才是')) || dismissed.test(right)
        if (negative) no.add(value)
        else yes.add(value)
      }
    }
  }
  const ambiguous = yes.size > 1 || [...yes].some(value => no.has(value))
  return { answer: ambiguous ? null : [...yes][0] ?? null, ambiguous }
}

export function parseStatement(caseId, text) {
  const normalized = typeof text === 'string'
    ? text.normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'")
      .replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu, '').replace(/\s+/g, ' ')
      // Unpunctuated speech can leave the positive 是 next to a rejected name.
      .replace(/(不是|没有|并非|不为|不当班)([^,.!?。！？;是]{0,20})(?<![不可没才仍该会也定])是/gu, '$1$2;是')
      // A contrast between two methods can keep the same subject.
      .replace(/(没有|没用|did not |didn't |never )(?=[^,.!?。;]{1,30},?\s*(?:而是(?:用|借|靠|把)|but (?:used|jammed|cut|set)\b))/g, ';$1')
    : ''
  const clauses = normalized.split(/[,.!?。！？、;:|/·]|而是|其实是|实际上是|但(?:是)?|\b(?:but|actually|however|instead(?! of))\b/)
  if (caseId === 'silver') return interpret(clauses, silver)
  if (caseId === 'job') return interpret(clauses, porters)
  if (caseId !== 'letter') return { answer: null, ambiguous: false }
  const person = interpret(clauses, who)
  const method = interpret(clauses, how)
  // Negating the crossing can affirm the intended motive. Keep ordinary
  // denials such as "not to stop the train" intact for the general filter.
  const motive = interpret(clauses.map(c => c.replace(
    /\b(?:could not|can not|cannot|couldn't|can't|would not|wouldn't|should not|shouldn't|will not|won't|must not|mustn't|never) (?:be allowed to )?(?:cross|go (?:over|onto|across)) (?=(?:the |a )?(?:west |broken |damaged )?bridge\b)/g,
    'stopped from crossing ',
  )), why)
  return {
    answer: { who: person.answer, how: method.answer, why: motive.answer },
    ambiguous: person.ambiguous || method.ambiguous || motive.ambiguous,
  }
}

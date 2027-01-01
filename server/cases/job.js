import {item,link} from './evidence.js'
import {pair} from '../../src/game/rules.js'

export const PORTERS = [
  pair('莉娅','Leah'), pair('诺曼','Norman'), pair('苏南','Sunan'),
]
const goods = [
  pair('星谱盒','star chart case'),pair('铜制鸟笛','brass bird whistle'),
  pair('瓷绘药瓶','painted vial'),pair('蓝绸相册','silk album'),
]
const marks = ['A','B','C']
const fronts = [0,2,1,0,1,2,2,1,0,2,0,1]

// Each issue has a definite chain: the tag picks a desk, the roster assigns
// that desk, and the swap notice names the two porters who actually traded.
export function job(serial) {
  const n = serial - 1
  const route = fronts[n%fronts.length]
  const turn = Math.floor(n/2)%3
  const names = marks.map((_,i)=>PORTERS[(i+turn)%3])
  const other = (route+1+(n%2))%3
  const token = String(100 + (serial * 73) % 900)
  const cargo = goods[n%goods.length]
  const answer = PORTERS.indexOf(names[other])
  const lineup = lang => names.map((name,i)=>marks[i]+' · '+name[lang]).join('  /  ')
  const swap = n%2 ? [other,route] : [route,other]
  const swapped = lang => swap.map(i=>names[i][lang]).join(lang==='zh'?'和':' and ')
  const title=pair('寻回'+cargo.zh,'The lost '+cargo.en)
  return {
    title, answer,
    clues:{
      ticket:item(['遗失物存根','Lost-property receipt'],
        ['寄存号 '+token+'，'+cargo.zh+'一件。旅客另留小费，拜托把藏在箱里的纪念品也一并带回。','Receipt '+token+', one '+cargo.en+'. The owner offers a tip for a keepsake tucked in the case.'],
        ['存根角上别着半枚榆叶。','Half an elm leaf is pinned to the stub.'],
        ['要先看箱号能否对上。','Check the tag number against the stub.'],
        ['失主更在意那件纪念品。','The owner seems more worried about the keepsake.'],
        ['存根上有两枚孔。','Two holes are punched into the stub.']),
      clock:item(['轮值名单','Duty roster'],
        ['钟下的原始轮值表，按柜号排列。'+lineup('zh')+'。底下注着「临时换班看告示」。','The original desk roster. '+lineup('en')+'. See the board for changes.'],
        ['三行墨色一致。','The three entries are in the same ink.'],
        ['这是排班，实际当班人还得查告示。','These are scheduled shifts. Check the change notice.'],
        ['有人早就知道可能要调班。','They expected a last-minute change.'],
        ['名单钉在钟下，随时能换。','The roster is pinned up for easy replacement.']),
      case:item(['刻字行李签','Engraved luggage tag'],
        ['黄铜签刻着「'+token+' · '+marks[route]+' 柜」。内衬下摸到一枚断开的榆叶胸针，别针还在。','The brass tag reads “'+token+' · Desk '+marks[route]+'”. Half an elm brooch is caught under the lining, pin still attached.'],
        ['胸针恰好少了半片叶子。','Exactly half of the leaf is missing.'],
        ['柜号比箱子颜色更可靠。','A desk letter is more reliable than a suitcase colour.'],
        ['别针弯了，看起来已经戴了好多年。','A bent pin suggests years of wear.'],
        ['断口还很亮，应该刚折断。','The break is still shiny and fresh.']),
      letter:item(['迟到的祝词','A belated greeting'],
        ['「替我谢谢替班那个人。今晚换班，是为了赶上女儿的首场独奏。票放在旧告示后。」','“Please thank the relief porter. The swap was for a daughter’s first recital. The ticket is behind the notice.”'],
        ['纸边画了一把小提琴。','A violin is drawn in the margin.'],
        ['祝词提到了另一张票。','The message mentions a second ticket.'],
        ['不妨顺手把票也交还。','We could return the other ticket as well.'],
        ['信纸上粘有告示的绿漆。','There is green paint from the board on the paper.']),
      poster:item(['夜班更正','Shift amendment'],
        ['即日起，'+swapped('zh')+'两人互换柜台，其他人不动。纸后夹着一张音乐厅门票。','Effective now, '+swapped('en')+' exchange desks. No other changes. A concert ticket is tucked behind the notice.'],
        ['更正条上有两个人的签名。','Two porters signed the change.'],
        ['要把轮值表上两人的位置对调。','Exchange those two positions on the roster.'],
        ['这张音乐厅门票还没撕过。','The concert ticket is unused.'],
        ['纸的背面故意留了一道缝。','A gap behind the notice was left on purpose.']),
    },
    links:[
      link('roster','case clock poster','logic','行李签指向 '+marks[route]+' 柜。按原轮值表找到名字，再和告示上的另一人对调，就是实际收件人。','The tag points to desk '+marks[route]+'. Find its scheduled porter and apply the swap to identify the one on duty.'),
      link('pin','case ticket','craft','两片榆叶的断口吻合，胸针可以完好归还。','The two halves of the brooch fit. We can return it intact.'),
      link('recital','letter poster','empathy','把告示后的演出票夹回祝词，一起寄到音乐厅门房。','Return the recital ticket with the message to the concert hall.'),
    ],
    outcomes:{
      returned:{title:pair('物归原主','In safe hands'),narrative:pair(
        names[other].zh+'打开了 '+marks[route]+' 柜。旅客取回了'+cargo.zh+'，赶上了最后一班车。',names[other].en+' unlocks desk '+marks[route]+'. The owner claims the '+cargo.en+' in time for the last train.')},
    },
  }
}

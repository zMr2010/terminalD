import { ALL_SCENES, localized, pair } from './rules.js'

// This is the public first impression of each object. A workflow never sees
// uncollected evidence, the hidden seam, a solution, or the player's account.
const points = {
  ticket: ['售票台','Ticket office','logic',2,'ticket record time document name'],
  clock: ['站厅大钟','Station clock','perception',2,'clock time mechanism'],
  case: ['封缄皮箱','Sealed valise','craft',3,'luggage trace stamp'],
  letter: ['写字台的信','Letter on the desk','empathy',3,'letter people document ink'],
  poster: ['月台告示','Platform notice','logic',4,'poster record time route'],
  gear: ['钟塔齿轮','Clockwork','craft',4,'gear mechanism trace stamp'],
  log: ['值班簿','Duty ledger','logic',3,'log time record signature'],
  window: ['西侧长窗','West window','perception',2,'window trace location'],
  wire: ['电报机','Telegraph','craft',2,'wire signal mechanism time'],
  coat: ['制服外套','Railway coat','empathy',3,'coat people name trace'],
}
const impressions = {
  silver: {
    ticket: ['夹在窗格上的货单写了两次重量。','Two weights appear on a waybill clipped to the grille.','silver'],
    clock: ['钟下的寄存柜台留有一张夜班交接条。','A night shift slip lies under the clock.','record people'],
    case: ['皮箱带着封蜡，提手下粘着一点银光。','A glint of silver catches beneath the handle. The seal is intact.','silver paper wood'],
    letter: ['寄件人把箱内货品画在了一张信笺上。','The sender sketched the contents on a sheet of paper.','silver paper'],
    poster: ['旧告示底下露出一角木匠的修缮单。','A repair order peeks out from behind an old notice.','wood document'],
  },
  letter: {
    ticket: ['检票钳下压着一张打过孔的车票。','A punched ticket is caught under the clippers.'],
    clock: ['大厅大钟不再走动。','The station clock has stopped.'],
    case: ['收件人留下的皮箱开了一条缝。','The recipient left this valise slightly open.'],
    letter: ['一个没有邮戳的信封，火漆上有叶脉。','An unposted letter bears a leaf-shaped seal.','stamp motive'],
    poster: ['有人在末班车旁改了站台号。','The last train has a new platform number.'],
    gear: ['黄铜轮齿之间有一抹暗红。','A red smudge sits between two brass teeth.'],
    log: ['值班簿有两人签名，页角被折起。','Two people signed this dog-eared page.','people'],
    window: ['透过雾气可以看见城西的铁桥。','The west bridge is visible through the fog.','route'],
    wire: ['电报纸带从卷筒上垂落。','A strip of paper hangs from the telegraph.','record paper'],
    coat: ['衣架上的制服少了一枚扣子。','A button is missing from the coat.'],
  },
  job: {
    ticket: ['窗口压着一份失物登记单。','There is a lost-property receipt at the window.'],
    clock: ['钟下挂着今天的轮值表。','The duty roster hangs beneath the clock.','record people name'],
    case: ['皮箱搭扣旁系着一张褪色行李签。','A faded brass tag hangs from the clasp.','record'],
    letter: ['信封上写着一段私人托付。','There is a handwritten request on the envelope.'],
    poster: ['换班告示还没干透。','The ink is still wet on the latest rota change.','people name ink'],
  }
}
export function sceneSpots(caseId, sceneId, lang) {
  return ALL_SCENES[sceneId].map(id => {
    const [zh,en,skill,difficulty,tags] = points[id]
    const [cnHint,enHint,extra=''] = impressions[caseId][id]
    return {id, title: localized(pair(zh,en),lang), hint: localized(pair(cnHint,enHint),lang),
      skill, difficulty, tags: [...new Set((tags+' '+extra).trim().split(' '))]}
  })
}

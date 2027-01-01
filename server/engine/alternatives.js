import {pair} from '../../src/game/rules.js'
import {job,PORTERS} from '../cases/job.js'

// These are competing readings of this selection, never the verdict. Generate
// them after discussion, so the model has no route to future case information.
// Save both languages but only for observations available in this round.
export function alternatives(caseId,serial,ids,links) {
  const out=[]
  const has=(...keys)=>keys.every(id=>ids.includes(id))
  const add=(refs,title,reason,doubt,question,witnessId=null)=>
    out.push({ids:refs.split(' '),title,reason,doubt,question,witnessId})
  if(caseId==='silver'){
    if(has('ticket','clock'))add('ticket clock'+(has('letter')?' letter':''),
      pair('会不会一开始就没装银？','Was the case empty all along?'),
      pair('货单的入库重和空重都是 2.40 公斤。','The waybill gives 2.40 kg for both the empty and incoming case.'),
      has('letter')?pair('秤坏了，入库栏照抄空重。装箱人却写了 2.46，差额还没解释。','The broken scale meant a copied entry. The packer’s 2.46 kg still needs explaining.'):
        pair('秤坏了，入库栏照抄空重。相同的数字证明不了箱里是空的。','The scale broke. A copied tare cannot prove that the case was empty.'),
      has('letter')?pair('你写的 2.46 是什么重量？','What does your 2.46 kg measure?'):pair('你们入库时真的称过吗？','Did you weigh it on arrival?'),
      has('letter')?'letter':'clock')
    if(has('letter','case'))add(has('seam')?'letter case seam':'letter case',
      pair('银箔藏进了夹层？','Could the lining hide the leaf?'),
      pair('素描画了双层木底，皮箱敲起来也有空响。','The sketch shows a double base. The case sounds hollow.'),
      has('seam')?pair('地板下已有搬运痕迹。夹层解释不了箱外的碎屑。','The trail runs below the floor. A lining cannot account for the scraps outside.'):
        pair('有空隙还不够。针孔外为什么会有银屑和纸纤维？','A gap is only a space. How did paper and silver reach the pinhole?'),
      pair('双层木底能藏银箔吗？','Could silver leaf fit in the double base?'),'case')
    if(has('ticket','case'))add(has('clock')?'ticket case clock':'ticket case',
      pair('途中有人调包？','Could someone have swapped cases?'),
      pair('封蜡完好，货单第二笔又比第一笔淡。换整只皮箱可以绕过锁。','The seal is intact and the second entry is paler. A swap could bypass the lock.'),
      has('clock')?pair('交接条解释了为何重填。没有第二只箱子的证据。','The night slip explains the entry. There is no second case in evidence.'):
        pair('墨色不同只能说明书写有差别。还没有另一只箱子的记录。','Different ink is a weak lead. There is no record of another case.'),
      pair('箱子在车站放了多久？','How long was the case at the station?'),'clock')
    if(has('seam','poster'))add('seam poster',
      pair('白蚁搬走了沾银的纸','Termites carried silvered paper'),
      pair('泥线和修缮图吻合。地缝里看得到小虫正把沾银的纤维搬向巢室。','The mud trail matches the repair map. Insects carry silvered fibres toward the nest.'),
      pair('看到了搬运过程，还无法断定所有银箔都在巢里。','The trail shows how the leaf moved. It cannot tell us how much reached the nest.'),
      pair('地缝里的虫在搬什么？','What were the insects carrying?'),'seam')
  }else if(caseId==='letter'){
    const chain=['ticket','clock','log','letter','gear','coat','wire','window']
    if(has(...chain)&&['delay','reader','device','danger'].every(id=>links.includes(id)))add(chain.join(' '),
      pair('米拉借停钟拦下列车？','Did Mira stop the clock to hold the train?'),
      pair('借钥匙的签名和袖扣把米拉与停钟联系起来。晚发的七分钟让列车避开了断桥。','The key register and cuff button connect Mira to the stoppage. The seven-minute delay kept the train from the damaged bridge.'),
      pair('急电能说明当时有危险。她在想什么，还得结合收信时间和行动来判断。','The wire establishes the danger. Her motive is inferred from timing and actions.'),
      pair('谁能在当晚进塔？','Who could enter the tower that night?'),'log')
    if(has('ticket','clock')&&links.includes('delay'))add('ticket clock',
      pair('有人想让列车晚发？','Was someone buying time?'),
      pair('大钟停在解锁前一分钟。检票机已走到 22:24。','The hands stopped one minute before release. The punch registered 22:24.'),
      pair('时差无法说明故障还是人为停钟。','The time gap alone cannot distinguish a fault from interference.'),
      pair('两个时钟哪个准？','Which clock was right?'),'ticket')
    if(has('letter','log')&&links.includes('reader'))add('letter log',
      pair('米拉有机会上塔','Mira had access to the tower'),
      pair('她是信中指定的当班人，22:16 借了钥匙。','She was the signaller addressed. She signed for the key at 22:16.'),
      pair('借到钥匙不等于亲手停了钟。','Taking the key does not prove she stopped the clock.'),
      pair('信是写给谁的？','Who was the letter for?'),'log')
    if(has('coat','gear')&&links.includes('device'))add('gear coat',
      pair('袖扣被当成了楔子','The cuff button was a wedge'),
      pair('一只袖口断线，轮下有同样刻着 S4 的铜扣，取下后钟就走了。','One cuff is torn. Removing a matching S4 button frees the clock.'),
      pair('制服能指向物主，但无法说明动机。','A uniform identifies the owner, not the motive.'),
      pair('轮齿怎么卡住的？','What stopped the clock?'),'gear')
    if(has('wire','window')&&links.includes('danger'))add('wire window',
      pair('要拦住过桥的车','The train had to be held back'),
      pair('急电要求停运，窗外可见桥墩倾斜、轨道悬空。','The wire orders a halt. The pier is leaning and the rails hang free.'),
      pair('险情解释了为何要拦车，还要把人、手段和时间连起来。','The danger explains a delay. Who caused it, how, and when?'),
      pair('西桥能通车吗？','Is West Bridge safe?'),'wire')
  }else if(caseId==='job'&&serial>0&&has('clock','poster','case')&&links.includes('roster')){
    const name=PORTERS[job(serial).answer]
    add('case clock poster',pair(name.zh+'实际当班',name.en+' took the shift'),
      pair('按行李签查原排班，再对调更正条上的两人。','Match the tag to the roster, then exchange the two names in the amendment.'),
      pair('换班说明谁负责这个柜。若要确认行李归属，仍须核对存根。','The swap identifies the porter. To check ownership, compare the receipt.'),
      pair('谁接替了原来的行李员？','Who took the shift?'),'clock')
  }
  return out
}

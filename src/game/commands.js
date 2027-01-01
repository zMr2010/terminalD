// A small command vocabulary operates the same UI controls as pointer input.
// Names or dictation can never be interpreted as code or arbitrary API actions.
const locationWords={
  ticket:/售票|车票|票台|票据|检票|货单|存根|領票|领票|ticket|punch|receipt|waybill/i,
  clock:/钟面|时钟|大钟|大厅钟|站钟|站廳鐘|轮值|寄存条|寄存台|clock|roster|night shift/i,
  case:/皮箱|箱子|行李|旅行箱|地缝|地板|箱底|封蜡|银屑|valise|suitcase|luggage|bag\b|seal|floor|gap|\bcase\b/i,
  letter:/写字|信封|信笺|信件|书信|素描|装箱人|来信|一封信|查信|的信|祝词|letter|envelope|desk|sketch/i,
  poster:/告示|公告|海报|通知|木匠|修缮|换班|notice|poster|repair|amendment|carpenter/i,
  gear:/钟塔|齿轮|轮组|轮齿|机关|gear|wheel|clockwork|mechanism/i,
  log:/记录|值班|簿|账本|册子|签名|log\b|ledger|signature|register/i,
  window:/窗|西桥|西侧|西邊|旧桥|断轨|window|bridge|tracks/i,
  wire:/电报|线路|纸带|电线|wire|telegraph|telegram/i,
  coat:/制服|外套|衣服|衣架|衣袖|袖口|衣帽|coat|jacket|uniform|cuff/i,
}
export function commandFor(raw,spots){
  const text=raw.normalize('NFKC').toLowerCase().replace(/[，、,！.!。?？]/g,' ').trim()
  if(!text||/^(不要|别|不想|取消操作|do not|don't|stop the command)/.test(text))return null
  if(/(?:关闭|取消|退出|停止|结束)观察|(?:end|leave|stop|exit|disable) (?:the )?(?:observation|observing|focus)/.test(text))return {action:'normal'}
  if(/助手记录|助手行动|行动记录|运行记录|日志|activity|agent log|actions/.test(text))return {action:'log'}
  if(/线索板|线索版|证据板|推理板|讨论|\b(?:board|open (?:the )?evidence|discuss)\b/.test(text))return {action:'board'}
  if(/离开|退出现场|回去|回事务所|回所|回到事务所|\b(?:leave|exit)\b|^(?:office|(?:go |head )?(?:back |return )?to (?:the )?office)$/.test(text))return {action:'leave'}
  if(/暂停|停止|停下|先别动|pause|halt|stop agent/.test(text))return {action:'pause'}
  if(/恢复|继续|启动助手|自动|resume|continue|start agent/.test(text))return {action:'resume'}
  if(/下一步|一步|单步|step/.test(text))return {action:'step'}
  if(/目标|地点|清单|locations|targets/.test(text))return {action:'spots'}
  const targets=spots.filter(s=>text.includes(s.title.toLowerCase())||locationWords[s.id]?.test(text))
  const focus=/观察|仔细|地缝|放大|observe|observation|focus|gap|floorboard|closely/.test(text)
  if(targets.length===1)return {action:'inspect',id:targets[0].id,focus}
  if(focus&&!targets.length)return {action:'observe'}
  return null
}

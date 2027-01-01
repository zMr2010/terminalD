import {useState} from 'react'
import {ArrowLeft,BookOpen,Check,Circle,Coins,FileCheck2,FolderOpen,Search,Send,SquareStack,Stamp} from 'lucide-react'
import {parseStatement} from '../game/statement.js'
import {sourceIds} from '../game/thoughts.js'
import {RULES,caseNumber,localized,padded} from '../game/rules.js'
import {mainLinks,caseName,guidance} from '../game/stage.js'
import {useDesk} from './desk.jsx'
import {Feedback,Header,IconButton,Insignia,Money,Primary} from './common.jsx'
import {ClueArt,Evidence} from './Evidence.jsx'
import {Dictate} from './Dictate.jsx'
import {NextCase,useCaseChange} from './Office.jsx'

function Interpretation({statement,parsed}){
  const {game,t}=useDesk()
  const rows=game.caseId==='letter'?Object.entries(parsed.answer):[[game.caseId==='silver'?'claimMade':'onDuty',parsed.answer]]
  const missing=rows.some(([,answer])=>answer===null)
  return <div className="interpretation" data-testid="interpretation" aria-live="polite">
    <div className="eyebrow">{t('recognized')}</div>
    {statement.trim()?<>
      <div className="interpret-grid">{rows.map(([label,answer])=><div key={label}>
        <span>{t(label)}</span><strong className={answer===null?'unknown':''}>{answer===null?t('missingField'):t('answer_'+answer)}</strong>
      </div>)}</div>
      <small>{t(parsed.ambiguous?'conflictText':missing?'unknownText':'reviewBefore')}</small>
    </>:<p>{t('noGuess')}</p>}
  </div>
}

function WriteReport(){
  const {t,lang,game,record,go,busy,act,selected,setSelected,reportDraft,setReportDraft}=useDesk()
  const [error,fail]=useState('')
  const [view,look]=useState(null)
  const kind=game.caseId
  const ids=Object.keys(record.found)
  const parsed=parseStatement(kind,reportDraft)
  const checks=kind==='letter'?mainLinks:kind==='job'?['roster']:[]
  const complete=!parsed.ambiguous&&parsed.answer!==null&&(kind!=='letter'||Object.values(parsed.answer).every(v=>v!==null))
  const count=kind==='letter'?4:kind==='job'?3:2
  const cited=sourceIds(record,selected)
  const remaining=count-cited.length
  const discussed=record.notes.length>0
  const ready=complete&&discussed&&remaining<=0
  async function submit(e){
    e.preventDefault()
    if(!ready||busy)return
    fail('')
    if(await act({type:'submit',statement:reportDraft.trim(),ids:cited},{onError:fail}))setReportDraft('')
  }
  function edit(text){setReportDraft(text);fail('')}
  return <main data-screen="report" className="sheet report">
    <Header number="IV" title={t('report')} resource="funds" actions={<button className="board-done" onClick={()=>go('board')}><SquareStack size={16}/>{t('board')}</button>}/>
    <div className="report-scroll">
      <form className="report-paper" onSubmit={submit}>
        <section className="report-writing">
          <div className="eyebrow"><span className="mini-gem"/>{t('caseLabel',{n:padded(caseNumber(game))})} · {t('kind_'+kind)}</div>
          <h2>{caseName(game,t,lang)}</h2>
          <p className="report-reason">{t('reason_'+kind)}</p>
          <div className="report-topic"><label htmlFor="statement">{t('reportInstruction')}</label><small>{reportDraft.length} / {RULES.statementLength}</small></div>
          <div className="message-entry">
            <textarea id="statement" name="statement" rows={4} maxLength={RULES.statementLength} placeholder={t('writeField')}
              value={reportDraft} onChange={e=>edit(e.target.value)}/>
            <Dictate onUse={edit} max={RULES.statementLength}/>
          </div>
          <details className="report-hints">
            <summary>{t('seeHints')}</summary>
            <p>{t('keywords_'+kind)}</p>
          </details>
          <Interpretation parsed={parsed} statement={reportDraft}/>
          {!!checks.length&&<div className="report-checks">{checks.map(k=>{
            const done=record.links.includes(k)
            return <span key={k} className={done?'cleared':''}>{done?<Check size={14}/>:<Circle size={12}/>}{t('key_'+k)}</span>
          })}</div>}
        </section>
        <section className="report-cite">
          <div className="report-topic">
            <h3>{t('citeLabel')} <small>{cited.length} / {ids.length}</small></h3>
            <button className="text-link" type="button" data-testid="cite-all" disabled={!ids.length}
              onClick={()=>{fail('');setSelected(cited.length===ids.length?[]:ids)}}>{t(cited.length===ids.length?'clearAll':'selectAll')}</button>
          </div>
          {selected.some(id=>!ids.includes(id))&&<p className="muted">{t('fromOpinions',{n:cited.length})}</p>}
          {!ids.length?<p className="muted empty-cite">{t('reportMissing')}</p>:
            <ul id="citations">{ids.map(id=>{
              const clue=record.found[id],title=localized(clue.title,lang)
              const checked=cited.includes(id)
              return <li key={id}>
                <button type="button" aria-pressed={checked} className="citation" data-testid={'cite-'+id}
                  onClick={()=>{fail('');setSelected(checked?cited.filter(k=>k!==id):[...cited,id])}}>
                  <span>{checked&&<Check size={16}/>}</span>
                  <ClueArt id={id}/><strong>{title}</strong>
                </button>
                <IconButton label={t('showDetails',{clue:title})} icon={Search} onClick={()=>look(id)}/>
              </li>
            })}</ul>}
          <div className="report-reminder">
            {!discussed||checks.some(k=>!record.links.includes(k))?<>
              <p>{t(!discussed?'missingDiscussion':guidance(game))}</p>
              <button type="button" className="text-link" onClick={()=>go('board')}><ArrowLeft size={14}/>{t('toBoard')}</button>
            </>:remaining>0?<p>{t('needEvidence',{n:remaining})}</p>:<p>{t('fromBoard')}</p>}
            <Feedback text={error}/>
          </div>
          <Primary data-testid="submit-report" type="submit" icon={Send} disabled={busy||!ready}>
            {t(busy?'saving':'confirmFile')}</Primary>
        </section>
      </form>
    </div>
    {view&&<Evidence id={view} onClose={()=>look(null)}/>}
  </main>
}

function Ending(){
  const {t,lang,game,record,go,busy}=useDesk()
  const [past,select]=useState(null)
  const ending=record.endings[past]||record.ending
  const canReopen=game.caseId!=='job'
  const change=useCaseChange()
  const interpretation=localized(ending.narrative,lang)
  const title=localized(ending.title,lang)
  const art='/art/ending-'+ending.id+'.webp'
  return <main data-screen="ending" className="sheet ending">
    <Header title={t('report')} number="IV" resource="funds" actions={
      <button className="board-done" onClick={()=>go('cases')}><FolderOpen size={17}/>{t('caseBook')}</button>}/>
    <div className="ending-scroll">
      <article className="outcome" key={ending.id}>
        <div className="outcome-banner">
          <img src={art} alt="" onError={e=>{e.currentTarget.style.display='none'}}/>
          <div className="outcome-caption"><Insignia/><div>{t('caseLabel',{n:padded(caseNumber(game))})}</div>
            <h2>{caseName(game,t,lang)}</h2>
          </div>
        </div>
        <div className="outcome-description">
          <div className="solved-line"><Stamp size={18}/>{t('finishTitle')}
            {game.caseId==='silver'&&<span>{t('endingCount',{n:record.seen.length})}</span>}</div>
          <h2 data-testid="ending-title">{title}</h2>
          <p className="ending-prose">{interpretation}</p>
          {ending.statement&&<details className="report-hints"><summary>{t('savedStatement')}</summary>
            <blockquote dir="auto">{ending.statement}</blockquote>
            <p>{ending.ids.map(id=>localized(record.found[id]?.title,lang)).join(' · ')}</p>
          </details>}
          <div className="earned">
            {ending.extras.map(k=><div key={k}><span>{t('bonus_'+k)}</span><Money>+{RULES.bonus}</Money></div>)}
            {!!ending.extras.length&&<div><span>{t('yield')}</span><Money>+{ending.base}</Money></div>}
            <div className="earn-total" data-testid="total"><span><Coins size={18}/>{t('totalPaid')}</span><b>+{ending.total} {t('wallet')}</b></div>
            {!ending.total&&<small>{t('firstOnly')}</small>}
          </div>
          {game.caseId==='silver'&&<div className="endings-list">
            <div><BookOpen size={15}/>{t('endings')}</div>
            {record.seen.map(id=><button key={id} aria-pressed={id===ending.id} onClick={()=>select(id)}>{localized(record.endings[id].title,lang)}</button>)}
            {Array.from({length:4-record.seen.length},(_,i)=><span key={i} title={t('unknownEnding')}>?</span>)}
          </div>}
          <div className="outcome-nav">
            <button className="outline" onClick={()=>go('hub')} data-testid="ending-home"><FileCheck2 size={17}/>{t('home')}</button>
            {canReopen&&<button className="outline" data-testid="reopen" disabled={busy} onClick={()=>change(game.caseId,'reopen')}>{t('reopen')}</button>}
            <NextCase/>
          </div>
          {canReopen&&<p className="muted">{t('revisitNote')}</p>}
        </div>
      </article>
    </div>
  </main>
}
export function Report(){
  const {record}=useDesk()
  return record.ending?<Ending/>:<WriteReport/>
}

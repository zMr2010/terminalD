import { useEffect, useRef, useState } from 'react'
import {
  Armchair,
  BaggageClaim,
  Check,
  ClipboardList,
  Clock3,
  CornerDownLeft,
  FileText,
  MailOpen,
  MessageCircleQuestion,
  PackageOpen,
  Pin,
  Radio,
  Scale,
  Send,
  Ticket,
} from 'lucide-react'
import { MAX_MESSAGE } from '../agent/workflow.js'
import { interview, witnesses } from '../game/interview.js'
import { current, isClosed, localized } from '../game/rules.js'
import { Dialog, Feedback, Primary } from './common.jsx'
import { useDesk } from './desk.jsx'
import { Dictate } from './Dictate.jsx'
import '../styles/witness.css'

const icons = {
  clerk: Scale,
  packer: PackageOpen,
  carpenter: Armchair,
  inspector: Ticket,
  mechanic: Clock3,
  operator: Radio,
  porter: BaggageClaim,
  supervisor: ClipboardList,
  usher: MailOpen,
}

export function Witness({ initialId, initialQuestion = '', onClose, onPinned }) {
  const { lang, game, record, busy, act } = useDesk()
  const { caseId } = game
  const { found } = record
  const say = (zh, en) => (lang === 'en' ? en : zh)
  const people = witnesses({ caseId, found, lang, initialId })
  const [person, select] = useState(
    () =>
      (people.find((w) => w.clues.includes(initialId)) || people.find((w) => w.clues.some((key) => found[key])) || people[0])
        .id
  )
  const speaker = people.find((w) => w.id === person)
  const [draft, write] = useState(initialQuestion || '')
  const [asked, respond] = useState(null)
  const [error, fail] = useState('')
  const [saving, save] = useState(false)
  const input = useRef(null)
  const transcript = useRef(null)
  const mounted = useRef(false)
  const pending = useRef(false)
  const text = draft.trim()
  const active = asked && asked.person === person && asked.question === text
  // A revision conflict may replace the dossier while this dialog is open.
  // Let the player read the revised statement before choosing to pin it.
  const refreshed = active && interview({ caseId, found, lang, person, question: text })
  const changed = active && (refreshed?.text !== asked.answer.text || refreshed?.ids.join() !== asked.answer.ids.join())
  const answer = active && !changed ? asked.answer : null
  const canPin = answer?.ids.length > 0 && !isClosed(record)
  const placeholder = say('输入想问的话，或选上面的问题修改', 'Type your own question or edit one above')

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    if (!answer || !transcript.current) return
    transcript.current.focus({ preventScroll: true })
    transcript.current.scrollIntoView({ block: 'nearest' })
  }, [answer])

  const change = (value) => {
    fail('')
    write(value)
  }
  function choose(id) {
    if (person === id) return
    fail('')
    // Keep the player's words so the same question can be put to another witness.
    select(id)
  }
  function fill(question) {
    change(question)
    input.current?.focus()
  }
  function send() {
    if (saving || !text || answer) return
    fail('')
    const reply = interview({ caseId, found, lang, person, question: text })
    if (!reply) {
      fail(
        say(
          '请用文字或数字写出问题，最多 ' + MAX_MESSAGE + ' 字。',
          'Use words or numbers in your question, up to ' + MAX_MESSAGE + ' characters.'
        )
      )
      input.current?.focus()
      return
    }
    respond({ question: text, person, answer: reply })
  }
  async function pin() {
    if (!canPin || busy || pending.current) return
    pending.current = true
    save(true)
    fail('')
    const again = say('证词未保存，请重试。', 'The statement was not saved. Try again.')
    let issue = ''
    let id
    try {
      // Only the question and speaker cross the boundary. The server creates
      // the statement against its own case record and returns its stable ID.
      const next = await act(
        { type: 'interview', person, question: asked.question },
        {
          onError: (message) => {
            issue = message
          },
        }
      )
      if (next && next.caseId === caseId) id = current(next).lastTestimonyId
    } catch {
      issue = again
    } finally {
      pending.current = false
    }
    if (!mounted.current) return
    save(false)
    if (!id) fail(issue || again)
    else onPinned(id)
  }
  return (
    <Dialog
      title={say('询问现场证人', 'Interview a witness')}
      icon={MessageCircleQuestion}
      className="witness-dialog"
      onClose={onClose}
    >
      <div className="witness-choices" role="group" aria-label={say('选择证人', 'Choose a witness')}>
        {people.map(({ id, name, duty }) => {
          const Icon = icons[id]
          const selected = person === id
          return (
            <button
              type="button"
              data-testid={'witness-person-' + id}
              key={id}
              disabled={saving}
              aria-pressed={selected}
              onClick={() => choose(id)}
              data-focus={selected ? '' : undefined}
            >
              <Icon size={22} aria-hidden="true" />
              <span>
                <b>{name}</b>
                <small>{duty}</small>
              </span>
              {selected && <Check size={14} className="witness-check" aria-hidden="true" />}
            </button>
          )
        })}
      </div>
      <div className="witness-prompts" role="group" aria-label={say('点选后可修改', 'Select to edit')}>
        {speaker.questions.map((question, i) => (
          <button
            type="button"
            key={question}
            disabled={saving}
            onClick={() => fill(question)}
            data-testid={'witness-sample-' + i}
          >
            <CornerDownLeft size={14} aria-hidden="true" />
            {question}
          </button>
        ))}
      </div>
      <div className="witness-compose">
        <textarea
          ref={input}
          rows={2}
          data-testid="witness-question"
          value={draft}
          aria-label={say('向' + speaker.name + '提问', 'Ask the ' + speaker.name.toLowerCase())}
          disabled={saving}
          maxLength={MAX_MESSAGE}
          placeholder={placeholder}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
        />
        <div className="witness-actions">
          <Dictate disabled={saving} max={MAX_MESSAGE} onUse={fill} />
          <small>
            {draft.length} / {MAX_MESSAGE}
          </small>
          <span className="flex-fill" />
          {answer ? (
            <button type="button" className="outline" disabled={saving} data-testid="witness-again" onClick={() => fill('')}>
              {say('再问一句', 'Ask another')}
            </button>
          ) : (
            <Primary
              icon={Send}
              type="button"
              disabled={saving || !text}
              onClick={send}
              arrow={false}
              data-testid="witness-send"
            >
              {say('发送提问', 'Ask witness')}
            </Primary>
          )}
        </div>
      </div>
      {changed && (
        <p role="status" className="muted">
          {say(
            '记录已更新，请再问一次，核对答复后再放上板。',
            'The record changed. Ask again and review the reply before pinning it.'
          )}
        </p>
      )}
      {answer && (
        <section
          className="witness-response"
          data-testid="witness-answer"
          tabIndex={-1}
          ref={transcript}
          aria-label={say('证人答复', 'Witness reply')}
          aria-live="polite"
        >
          <div className="witness-author">
            <b>{answer.name}</b>
            <span>{answer.title}</span>
          </div>
          <p>{answer.text}</p>
          {answer.ids.map((id) => (
            <div className="witness-source" key={id}>
              <FileText size={16} aria-hidden="true" />
              {say('依据', 'Source')} · {localized(found[id]?.title, lang)}
            </div>
          ))}
          {canPin && (
            <Primary icon={Pin} arrow={false} disabled={busy || saving} onClick={pin} data-testid="witness-pin">
              {saving ? say('正在放上板…', 'Pinning…') : say('把证词放上线索板', 'Pin statement to board')}
            </Primary>
          )}
        </section>
      )}
      <Feedback text={error} />
    </Dialog>
  )
}

import { useEffect, useRef, useState } from 'react'
import type { Card, ChatMsg } from '../../shared/types'
import { dstr, hm } from '../../shared/time'
import { Bird, Icon, type Ctx } from './ui'
import { ReportView } from './Reports'
import { dayLabel, remindText } from './Agenda'

function CardView({ ctx, msg, card, index }: { ctx: Ctx; msg: ChatMsg; card: Card; index: number }) {
  const { st, now } = ctx
  switch (card.type) {
    case 'action':
      return <span className="chip-done"><Icon name="check" size={14} />{card.label}</span>
    case 'event':
      return (
        <div className="inner row">
          <Icon name="calendar" />
          <div className="col" style={{ gap: 0 }}>
            <b>{card.event.title}</b>
            <span className="small muted">{dayLabel(card.event.start, now)} · {hm(card.event.start)}–{hm(card.event.end)} · {remindText(card.event.remindMin)}</span>
          </div>
        </div>
      )
    case 'alarm':
      return (
        <div className="inner row">
          <Icon name="bell" />
          <div className="col" style={{ gap: 0 }}>
            <b>{card.alarm.label}</b>
            <span className="small muted">{dayLabel(card.alarm.at, now)} às {hm(card.alarm.at)}</span>
          </div>
        </div>
      )
    case 'emails':
      return (
        <div className="inner">
          <div className="label" style={{ marginBottom: 4 }}>{card.title} · {card.items.length}</div>
          {card.items.map((m) => (
            <div key={m.uid} className="mail-row">
              <b className="ellipsis">{m.unread && <span aria-label="não lido" style={{ color: 'var(--accent)' }}>● </span>}{m.subject}</b>
              <span className="small muted num">{m.date ? dstr(m.date, { day: 'numeric', month: 'short' }) + ' ' + hm(m.date) : ''}</span>
              <span className="small muted ellipsis" style={{ gridColumn: '1 / -1' }}>{m.from}</span>
            </div>
          ))}
        </div>
      )
    case 'report':
      return <div style={{ width: 'min(560px, 76vw)' }}><ReportView st={st} now={now} tab={card.tab} refTs={card.ref} compact /></div>
    case 'confirm':
      return card.done
        ? <span className="chip-done" style={{ color: 'var(--muted)' }}>{card.label}</span>
        : (
          <div className="inner col">
            <b>{card.label}</b>
            <div className="row">
              <button className="btn" onClick={() => ctx.act('confirmCard', { msgId: msg.id, index, accept: false })}>Manter</button>
              <button className="btn primary" onClick={() => ctx.act('confirmCard', { msgId: msg.id, index, accept: true })}>Confirmar</button>
            </div>
          </div>
        )
  }
}

export function Pio({ ctx }: { ctx: Ctx }) {
  const { st, busy } = ctx
  const [draft, setDraft] = useState('')
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [st.chat.length, busy])

  const name = st.profile.name
  const live = st.activities.filter((a) => !a.archived)
  const chips: string[] = []
  if (st.timer) chips.push(st.timer.segStart ? 'Pausar' : 'Retomar', 'Finalizar')
  else if (live[0]) chips.push('Começar ' + live[0].name)
  chips.push('Me mostra o relatório da semana', 'O que tenho na agenda hoje?', 'Chegou algum email importante hoje?')
  const send = (t: string) => { ctx.ask(t); setDraft('') }

  return (
    <section className="col fade" style={{ gap: 18 }}>
      <header className="row wrap" style={{ gap: 18 }}>
        <div className="card" style={{ padding: 15, background: '#232540', boxShadow: 'none' }}><Bird size={60} /></div>
        <div className="grow" style={{ flexBasis: 240 }}>
          <h1>Pio</h1>
          <p className="muted" style={{ marginTop: 4, maxWidth: 600 }}>Seu companheiro de rotina. Ele cuida dos cronômetros, entrega relatórios, marca compromissos e alarmes e procura nos seus emails.</p>
        </div>
        {st.chat.length > 0 && <button className="btn" onClick={() => ctx.confirm({ title: 'Limpar a conversa?', body: 'As mensagens somem; compromissos, alarmes e registros continuam.', yes: 'Limpar', no: 'Manter', onYes: () => ctx.act('clearChat') })}>Limpar conversa</button>}
      </header>

      {!st.settings.claude.found && (
        <div className="note row wrap between">
          <span>Não encontrei o Claude Code neste computador. O Pio precisa dele para responder.</span>
          <button className="btn" onClick={() => ctx.go('settings')}>Abrir Ajustes</button>
        </div>
      )}

      <div className="card col" style={{ gap: 16 }}>
        <div className="chat" role="log" aria-live="polite" aria-label="Conversa com o Pio">
          {st.chat.length === 0 && (
            <div className="msg"><div>Oi{name ? ', ' + name : ''}! Eu sou o Pio. Posso cuidar dos cronômetros, mostrar seus relatórios, marcar compromissos com lembrete, criar alarmes e procurar nos seus emails — sem pressa e sem cobrança.</div></div>
          )}
          {st.chat.map((m) => (
            <div key={m.id} className={'msg' + (m.who === 'me' ? ' me' : '')}>
              <div>
                {m.text && <span>{m.text}</span>}
                {m.cards.map((c, i) => <CardView key={i} ctx={ctx} msg={m} card={c} index={i} />)}
              </div>
            </div>
          ))}
          {busy && <div className="msg"><div className="muted row" style={{ flexDirection: 'row' }}><span className="dot on" style={{ background: 'var(--accent)' }} />Pio está pensando…</div></div>}
          <div ref={end} />
        </div>
        <div className="chips" role="group" aria-label="Sugestões">
          {chips.map((c) => <button key={c} disabled={busy} onClick={() => send(c)}>{c}</button>)}
        </div>
        <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); if (draft.trim()) send(draft) }}>
          <input className="grow" autoFocus aria-label="Mensagem para o Pio" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Escreva com as suas palavras…" autoComplete="off" />
          <button className="btn primary icon" type="submit" aria-label="Enviar" disabled={busy || !draft.trim()}><Icon name="send" /></button>
        </form>
      </div>
      <p className="small muted" style={{ maxWidth: 680 }}>O Pio só lê seus emails (não envia, não apaga), pede a sua confirmação antes de excluir qualquer coisa e nunca compara você com ninguém.</p>
    </section>
  )
}

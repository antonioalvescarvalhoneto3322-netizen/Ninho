import { useState } from 'react'
import type { RoutineItem } from '../../shared/types'
import { addDays, clock, dayKey, dayStart, dstr, fmt, itemMs, liveSegs } from '../../shared/time'
import { EmojiBubble, Icon, type Ctx } from './ui'

const hhmm = (m: number) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')

export function Routine({ ctx }: { ctx: Ctx }) {
  const [tab, setTab] = useState<'today' | 'plan'>('today')
  return (
    <section className="col fade" style={{ gap: 20 }}>
      <header className="col" style={{ gap: 6 }}>
        <h1>Rotina</h1>
        <p className="muted">Coloque as atividades do dia e dê o start em cada uma quando for fazer. Sem pressa: é um plano, não uma cobrança.</p>
      </header>
      <div className="tabs" role="group" aria-label="Rotina" style={{ alignSelf: 'flex-start' }}>
        <button aria-pressed={tab === 'today'} onClick={() => setTab('today')}>Hoje</button>
        <button aria-pressed={tab === 'plan'} onClick={() => setTab('plan')}>Preparar</button>
      </div>
      {tab === 'today' ? <Today ctx={ctx} toPlan={() => setTab('plan')} /> : <Plan ctx={ctx} />}
    </section>
  )
}

function Today({ ctx, toPlan }: { ctx: Ctx; toPlan: () => void }) {
  const { st, now } = ctx
  const today = dayKey(now)
  const items = st.routine.filter((r) => r.day === today)
  const hasTemplate = st.routine.some((r) => r.day === 'template')
  const live = st.activities.filter((a) => !a.archived)
  const byId = Object.fromEntries(st.activities.map((a) => [a.id, a]))
  const segs = liveSegs(st.sessions, st.timer, now)
  const spent = items.reduce((s, r) => s + itemMs(segs, r.id), 0)
  const doneN = items.filter((r) => r.done).length
  const [actId, setActId] = useState(live[0]?.id ?? '')

  const add = async () => {
    if (!actId) { ctx.say('Crie uma atividade primeiro, na tela Início.'); return }
    await ctx.act('addRoutine', { day: today, actId })
  }

  return (
    <>
      <form className="card row wrap" style={{ padding: 16 }} onSubmit={(e) => { e.preventDefault(); add() }}>
        <label className="field grow" style={{ flexBasis: 220 }}><span className="label">Colocar na rotina de hoje</span>
          <select value={actId} onChange={(e) => setActId(e.target.value)}>{live.map((a) => <option key={a.id} value={a.id}>{a.emoji} {a.name}</option>)}</select>
        </label>
        <button className="btn primary" type="submit" style={{ alignSelf: 'flex-end' }}><Icon name="plus" size={16} />Adicionar</button>
      </form>

      {items.length === 0 ? (
        <div className="card col" style={{ alignItems: 'center', textAlign: 'center', padding: '32px 24px' }}>
          <p style={{ fontSize: 18, fontWeight: 700 }}>Sua rotina de hoje ainda está vazia.</p>
          <p className="muted" style={{ maxWidth: 460 }}>Coloque as atividades do dia acima e dê o start em cada uma quando for fazer.</p>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            {hasTemplate && <button className="btn" onClick={() => ctx.act('copyRoutine', { from: 'template', to: today })}>Usar a rotina padrão</button>}
            <button className="btn link" onClick={toPlan}>Preparar com horários</button>
          </div>
        </div>
      ) : (
        <>
          <div className="card col" style={{ gap: 10 }}>
            <div className="row wrap between">
              <div><div className="label">Tempo na rotina hoje</div><div className="big">{fmt(spent)}</div></div>
              <div style={{ textAlign: 'right' }}><div className="label">Feitas</div><div className="big">{doneN} <span className="muted" style={{ fontSize: 16, fontWeight: 400 }}>de {items.length}</span></div></div>
            </div>
            <span className="track" role="img" aria-label={doneN + ' de ' + items.length + ' atividades feitas'} style={{ height: 8 }}>
              <span style={{ width: (doneN / items.length) * 100 + '%', background: 'var(--accent)' }} />
            </span>
          </div>

          <div className="col">
            {items.map((r) => {
              const a = byId[r.actId]
              if (!a) return null
              const on = st.timer?.itemId === r.id
              const running = on && !!st.timer!.segStart
              const ms = itemMs(segs, r.id)
              const status = r.done ? 'feita' : running ? 'em andamento' : ms > 0 ? 'pausada' : 'a fazer'
              return (
                <div key={r.id} className="card row wrap" style={{ padding: 16, gap: 14, border: '1px solid ' + (on ? a.color : 'transparent'), opacity: r.done ? 0.6 : 1 }}>
                  <b className="num" style={{ width: 48, flex: 'none', color: r.atMin === null ? 'var(--muted)' : undefined }}>{r.atMin === null ? '—' : hhmm(r.atMin)}</b>
                  <EmojiBubble emoji={a.emoji} color={a.color} size={48} />
                  <div className="col grow" style={{ gap: 2, flexBasis: 180 }}>
                    <div className="ellipsis"><b style={{ textDecoration: r.done ? 'line-through' : undefined }}>{a.name}</b>{r.note && <span className="muted"> · {r.note}</span>}</div>
                    <div className="row small" style={{ gap: 6, color: running ? a.color : 'var(--muted)', fontWeight: 700 }}>
                      {running && <span className="dot on" style={{ background: a.color }} />}{status}
                    </div>
                  </div>
                  <span className="pixel-font num" role="timer" aria-label={'Tempo em ' + a.name} style={{ fontSize: 24, color: running ? '#f4f1fd' : 'var(--muted)' }}>{clock(ms)}</span>
                  <div className="row" style={{ gap: 8 }}>
                    {!on && !r.done && <button className="btn primary" onClick={() => ctx.startActivity(a, r.id)}>{ms > 0 ? 'Retomar' : 'Iniciar'}</button>}
                    {on && !running && <button className="btn primary" onClick={() => ctx.act('resumeTimer')}>Retomar</button>}
                    {on && <button className="btn" onClick={ctx.finish}>Encerrar</button>}
                    {r.done && <button className="btn" onClick={() => ctx.act('setRoutineDone', { id: r.id, done: false })}>Desfazer</button>}
                    <button className="btn danger icon" aria-label={'Tirar ' + a.name + ' da rotina'}
                      onClick={() => ctx.confirm({ title: 'Tirar da rotina?', body: a.name + ' sai da rotina de hoje. O tempo já cronometrado continua nos relatórios.', yes: 'Tirar', no: 'Manter', onYes: () => ctx.act('deleteRoutine', r.id) })}>
                      <Icon name="trash" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
          <button className="btn link" style={{ alignSelf: 'flex-start' }} onClick={toPlan}><Icon name="edit" size={16} />Preparar com horários e outros dias</button>
        </>
      )}
    </>
  )
}

function Plan({ ctx }: { ctx: Ctx }) {
  const { st, now } = ctx
  const t0 = dayStart(now)
  const days: [string, string][] = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(t0, i)
    return [dayKey(d), i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : dstr(d, { weekday: 'short', day: 'numeric' }).replace('.', '')] as [string, string]
  })
  const [day, setDay] = useState(days[0][0])
  const live = st.activities.filter((a) => !a.archived)
  const byId = Object.fromEntries(st.activities.map((a) => [a.id, a]))
  const [actId, setActId] = useState(live[0]?.id ?? '')
  const [time, setTime] = useState('')
  const [note, setNote] = useState('')
  const items = st.routine.filter((r) => r.day === day)
  const isTemplate = day === 'template'
  const hasTemplate = st.routine.some((r) => r.day === 'template')
  const prev = isTemplate ? '' : dayKey(addDays(new Date(day + 'T00:00').getTime(), -1))
  const prevHas = st.routine.some((r) => r.day === prev)

  const add = async () => {
    if (!actId) { ctx.say('Crie uma atividade primeiro, na tela Início.'); return }
    const m = /^(\d{2}):(\d{2})$/.exec(time)
    await ctx.act('addRoutine', { day, actId, note, atMin: m ? Number(m[1]) * 60 + Number(m[2]) : null })
    setNote('')
  }

  return (
    <>
      <div className="chips" role="group" aria-label="Dia a preparar">
        {days.map(([k, l]) => <button key={k} aria-pressed={day === k} onClick={() => setDay(k)} style={day === k ? { background: '#2f3350', color: '#f1eefb', borderColor: 'var(--accent)' } : undefined}>{l}</button>)}
        <button aria-pressed={isTemplate} onClick={() => setDay('template')} style={isTemplate ? { background: '#2f3350', color: '#f1eefb', borderColor: 'var(--accent)' } : undefined}>Rotina padrão</button>
      </div>
      {isTemplate && <p className="small muted">A rotina padrão é um modelo: monte uma vez e aplique em qualquer dia com um clique.</p>}

      <form className="card col" onSubmit={(e) => { e.preventDefault(); add() }}>
        <h2>Adicionar à rotina</h2>
        <div className="row wrap">
          <label className="field grow" style={{ flexBasis: 180 }}><span className="label">Atividade</span>
            <select value={actId} onChange={(e) => setActId(e.target.value)}>{live.map((a) => <option key={a.id} value={a.id}>{a.emoji} {a.name}</option>)}</select>
          </label>
          <label className="field grow" style={{ flexBasis: 130 }}><span className="label">Horário (opcional)</span><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        <div className="row wrap">
          <input className="grow" style={{ flexBasis: 220 }} aria-label="Detalhe do item (opcional)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Detalhe (opcional): ex. capítulo 3, treino de pernas" autoComplete="off" />
          <button className="btn primary" type="submit"><Icon name="plus" size={16} />Adicionar</button>
        </div>
      </form>

      <div className="card col" style={{ gap: 6 }}>
        <div className="row wrap between" style={{ marginBottom: 6 }}>
          <h2>{isTemplate ? 'Rotina padrão' : 'Rotina de ' + days.find((d) => d[0] === day)![1].toLowerCase()}</h2>
          <span className="muted small">{items.length ? items.length + (items.length === 1 ? ' atividade' : ' atividades') : ''}</span>
        </div>
        {items.length === 0 && <p className="muted small">Nada planejado ainda. Adicione itens acima{hasTemplate && !isTemplate ? ' ou use a rotina padrão' : ''}.</p>}
        {items.map((r: RoutineItem) => {
          const a = byId[r.actId]
          return a && (
            <div key={r.id} className="list-row" style={{ alignItems: 'center' }}>
              <b className="num" style={{ width: 52, flex: 'none', color: r.atMin === null ? 'var(--muted)' : undefined }}>{r.atMin === null ? '—' : hhmm(r.atMin)}</b>
              <span aria-hidden="true" style={{ fontSize: 22 }}>{a.emoji}</span>
              <span className="grow ellipsis"><b>{a.name}</b>{r.note && <span className="muted"> · {r.note}</span>}</span>
              <button className="btn danger icon" aria-label={'Remover ' + a.name + ' da rotina'} onClick={() => ctx.act('deleteRoutine', r.id)}><Icon name="trash" /></button>
            </div>
          )
        })}
        <div className="row wrap" style={{ marginTop: 10 }}>
          {!isTemplate && hasTemplate && items.length === 0 && <button className="btn" onClick={() => ctx.act('copyRoutine', { from: 'template', to: day })}>Usar a rotina padrão</button>}
          {!isTemplate && prevHas && items.length === 0 && <button className="btn" onClick={() => ctx.act('copyRoutine', { from: prev, to: day })}>Copiar do dia anterior</button>}
          {!isTemplate && items.length > 0 && (
            <button className="btn" onClick={() => {
              const save = () => { ctx.act('copyRoutine', { from: day, to: 'template', replace: true }); ctx.say('Rotina padrão atualizada.') }
              if (hasTemplate) ctx.confirm({ title: 'Substituir a rotina padrão?', body: 'A rotina padrão atual será trocada pelos itens deste dia.', yes: 'Substituir', no: 'Manter', onYes: save })
              else save()
            }}>Salvar como rotina padrão</button>
          )}
        </div>
      </div>
    </>
  )
}

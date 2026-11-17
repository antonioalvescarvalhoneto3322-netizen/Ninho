import { useState } from 'react'
import type { RoutineItem } from '../../shared/types'
import { addDays, clock, dayKey, dayStart, dstr, fmt, itemMs, liveSegs, timerMs } from '../../shared/time'
import { EmojiBubble, Icon, type Ctx } from './ui'

const hhmm = (m: number) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')
const DURS: [number, string][] = [[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hora'], [90, '1h30'], [120, '2 horas'], [180, '3 horas'], [240, '4 horas']]

export function Routine({ ctx }: { ctx: Ctx }) {
  const [tab, setTab] = useState<'today' | 'plan'>('today')
  return (
    <section className="col fade" style={{ gap: 20 }}>
      <header className="col" style={{ gap: 6 }}>
        <h1>Rotina</h1>
        <p className="muted">Prepare o que pretende fazer no dia e dê o start em cada item quando chegar a hora. Sem pressa: é um plano, não uma cobrança.</p>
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
  const planned = items.reduce((s, r) => s + r.planMin * 60000, 0)
  const spent = items.reduce((s, r) => s + itemMs(segs, r.id), 0)
  const doneN = items.filter((r) => r.done).length
  const runningItem = st.timer?.itemId ?? null
  const [open, setOpen] = useState<number | null>(runningItem)
  const [actId, setActId] = useState(live[0]?.id ?? '')
  const [dur, setDur] = useState('60')

  const add = async () => {
    if (!actId) { ctx.say('Crie uma atividade primeiro, na tela Início.'); return }
    await ctx.act('addRoutine', { day: today, actId, planMin: Number(dur) })
    const a = byId[actId]
    if (a) ctx.say(a.emoji + ' ' + a.name + ' entrou na rotina de hoje.')
  }

  return (
    <>
      <form className="card row wrap" style={{ padding: 16 }} onSubmit={(e) => { e.preventDefault(); add() }}>
        <label className="field grow" style={{ flexBasis: 200 }}><span className="label">Colocar na rotina de hoje</span>
          <select value={actId} onChange={(e) => setActId(e.target.value)}>{live.map((a) => <option key={a.id} value={a.id}>{a.emoji} {a.name}</option>)}</select>
        </label>
        <label className="field" style={{ flex: '0 1 150px' }}><span className="label">Tempo planejado</span>
          <select value={dur} onChange={(e) => setDur(e.target.value)}>{DURS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
        <button className="btn primary" type="submit" style={{ alignSelf: 'flex-end' }}><Icon name="plus" size={16} />Adicionar</button>
      </form>

      {items.length === 0 ? (
        <div className="card col" style={{ alignItems: 'center', textAlign: 'center', padding: '32px 24px' }}>
          <p style={{ fontSize: 18, fontWeight: 700 }}>Sua rotina de hoje ainda está vazia.</p>
          <p className="muted" style={{ maxWidth: 460 }}>Coloque as atividades do dia acima. Depois é só clicar em cada uma para dar o start.</p>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            {hasTemplate && <button className="btn" onClick={() => ctx.act('copyRoutine', { from: 'template', to: today })}>Usar a rotina padrão</button>}
            <button className="btn link" onClick={toPlan}>Preparar com horários</button>
          </div>
        </div>
      ) : (
        <>
          <div className="card col" style={{ gap: 10 }}>
            <div className="row wrap between">
              <div><div className="label">Feito do planejado</div><div className="big">{fmt(spent)} <span className="muted" style={{ fontSize: 16, fontWeight: 400 }}>de {fmt(planned)}</span></div></div>
              <div style={{ textAlign: 'right' }}><div className="label">Itens concluídos</div><div className="big">{doneN} <span className="muted" style={{ fontSize: 16, fontWeight: 400 }}>de {items.length}</span></div></div>
            </div>
            <span className="track" role="img" aria-label={'Progresso da rotina: ' + fmt(spent) + ' de ' + fmt(planned)} style={{ height: 8 }}>
              <span style={{ width: Math.min(100, planned ? (spent / planned) * 100 : 0) + '%', background: 'var(--accent)' }} />
            </span>
          </div>

          <p className="small muted">Clique em uma atividade para abrir o cronômetro dela.</p>
          <div className="col">
            {items.map((r) => {
              const a = byId[r.actId]
              if (!a) return null
              const on = runningItem === r.id
              const running = on && !!st.timer!.segStart
              const isOpen = open === r.id
              const ms = itemMs(segs, r.id)
              const plan = r.planMin * 60000
              const status = on ? (running ? 'em andamento' : 'pausado') : r.done ? 'concluído' : ms > 0 ? 'em parte' : 'a fazer'
              return (
                <div key={r.id} className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid ' + (on || isOpen ? a.color : 'transparent'), opacity: r.done && !on && !isOpen ? 0.6 : 1, transition: 'border-color .25s' }}>
                  <button className="row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)}
                    style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left', padding: 16, gap: 14 }}>
                    <b className="num" style={{ width: 48, flex: 'none', color: r.atMin === null ? 'var(--muted)' : undefined }}>{r.atMin === null ? '—' : hhmm(r.atMin)}</b>
                    <EmojiBubble emoji={a.emoji} color={a.color} size={48} />
                    <span className="col grow" style={{ gap: 6 }}>
                      <span className="ellipsis"><b style={{ textDecoration: r.done ? 'line-through' : undefined }}>{a.name}</b>{r.note && <span className="muted"> · {r.note}</span>}</span>
                      <span className="track"><span style={{ width: Math.min(100, (ms / plan) * 100) + '%', background: a.color }} /></span>
                      <span className="small muted num">{fmt(ms)} de {fmt(plan)}</span>
                    </span>
                    <span className="row small" style={{ gap: 6, flex: 'none', color: on ? a.color : 'var(--muted)', fontWeight: 700 }}>
                      {on && <span className={'dot' + (running ? ' on' : '')} style={{ background: a.color }} />}{status}
                    </span>
                    <span aria-hidden="true" style={{ flex: 'none', color: 'var(--muted)', transform: isOpen ? 'rotate(90deg)' : 'none', transition: 'transform .25s' }}><Icon name="next" /></span>
                  </button>

                  {isOpen && (
                    <div className="col fade" style={{ alignItems: 'center', gap: 14, padding: '6px 16px 22px', borderTop: '1px solid var(--raised)' }}>
                      <div className="clock" role="timer" style={{ fontSize: 48, marginTop: 10 }}>{clock(ms)}</div>
                      <div className="small muted">{ms >= plan ? 'Tempo planejado alcançado. Siga se quiser, sem pressa.' : 'Faltam ' + fmt(plan - ms) + ' do planejado.'}</div>
                      <div className="row wrap" style={{ justifyContent: 'center' }}>
                        {!on && <button className="btn primary lg" autoFocus onClick={() => ctx.startActivity(a, r.id)}>{ms > 0 ? 'Continuar' : 'Start'}</button>}
                        {running && <button className="btn soft lg" onClick={() => ctx.act('pauseTimer')}>Pausar</button>}
                        {on && !running && <button className="btn primary lg" onClick={() => ctx.act('resumeTimer')}>Retomar</button>}
                        {on && <button className="btn lg" onClick={() => { const t = timerMs(st.timer, now); ctx.act('finishTimer'); ctx.say('Sessão guardada · ' + fmt(t) + ' em ' + a.name) }}>Finalizar</button>}
                      </div>
                      <div className="row wrap" style={{ justifyContent: 'center' }}>
                        <button className="btn" aria-pressed={r.done}
                          onClick={async () => { if (on && !r.done) await ctx.act('finishTimer'); await ctx.act('setRoutineDone', { id: r.id, done: !r.done }); if (!r.done) { setOpen(null); ctx.say(a.name + ' concluída.') } }}>
                          <Icon name="check" size={16} />{r.done ? 'Desmarcar concluído' : 'Marcar como concluído'}
                        </button>
                        <button className="btn danger" onClick={() => ctx.confirm({ title: 'Tirar da rotina?', body: a.name + ' sai da rotina de hoje. O tempo já cronometrado continua nos relatórios.', yes: 'Tirar', no: 'Manter', onYes: () => ctx.act('deleteRoutine', r.id) })}>
                          <Icon name="trash" size={16} />Tirar da rotina
                        </button>
                      </div>
                    </div>
                  )}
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
  const [dur, setDur] = useState('60')
  const [note, setNote] = useState('')
  const items = st.routine.filter((r) => r.day === day)
  const total = items.reduce((s, r) => s + r.planMin, 0)
  const isTemplate = day === 'template'
  const hasTemplate = st.routine.some((r) => r.day === 'template')
  const prev = isTemplate ? '' : dayKey(addDays(new Date(day + 'T00:00').getTime(), -1))
  const prevHas = st.routine.some((r) => r.day === prev)

  const add = async () => {
    if (!actId) { ctx.say('Crie uma atividade primeiro, na tela Início.'); return }
    const m = /^(\d{2}):(\d{2})$/.exec(time)
    await ctx.act('addRoutine', { day, actId, note, atMin: m ? Number(m[1]) * 60 + Number(m[2]) : null, planMin: Number(dur) })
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
          <label className="field grow" style={{ flexBasis: 130 }}><span className="label">Tempo planejado</span>
            <select value={dur} onChange={(e) => setDur(e.target.value)}>{DURS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
        </div>
        <div className="row wrap">
          <input className="grow" style={{ flexBasis: 220 }} aria-label="Detalhe do item (opcional)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Detalhe (opcional): ex. capítulo 3, treino de pernas" autoComplete="off" />
          <button className="btn primary" type="submit"><Icon name="plus" size={16} />Adicionar</button>
        </div>
      </form>

      <div className="card col" style={{ gap: 6 }}>
        <div className="row wrap between" style={{ marginBottom: 6 }}>
          <h2>{isTemplate ? 'Rotina padrão' : 'Rotina de ' + days.find((d) => d[0] === day)![1].toLowerCase()}</h2>
          <span className="muted small">{items.length ? items.length + (items.length === 1 ? ' item · ' : ' itens · ') + fmt(total * 60000) + ' planejados' : ''}</span>
        </div>
        {items.length === 0 && <p className="muted small">Nada planejado ainda. Adicione itens acima{hasTemplate && !isTemplate ? ' ou use a rotina padrão' : ''}.</p>}
        {items.map((r: RoutineItem) => {
          const a = byId[r.actId]
          return a && (
            <div key={r.id} className="list-row" style={{ alignItems: 'center' }}>
              <b className="num" style={{ width: 52, flex: 'none', color: r.atMin === null ? 'var(--muted)' : undefined }}>{r.atMin === null ? '—' : hhmm(r.atMin)}</b>
              <span aria-hidden="true" style={{ fontSize: 22 }}>{a.emoji}</span>
              <span className="grow ellipsis"><b>{a.name}</b>{r.note && <span className="muted"> · {r.note}</span>}</span>
              <span className="muted small num">{fmt(r.planMin * 60000)}</span>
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

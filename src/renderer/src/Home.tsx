import { useState } from 'react'
import { addDays, dayStart, dstr, fmt, hm, liveSegs, totals, WEEKDAYS } from '../../shared/time'
import { AvatarPix, Bird, EmojiBubble, Icon, type Ctx } from './ui'

export function Home({ ctx }: { ctx: Ctx }) {
  const { st, now } = ctx
  const [draft, setDraft] = useState('')
  const segs = liveSegs(st.sessions, st.timer, now)
  const t0 = dayStart(now), t1 = addDays(t0, 1)
  const today = totals(segs, t0, t1)
  const live = st.activities.filter((a) => !a.archived)
  const byId = Object.fromEntries(st.activities.map((a) => [a.id, a]))

  const hr = new Date(now).getHours()
  const hi = hr >= 5 && hr < 12 ? 'Bom dia' : hr >= 12 && hr < 18 ? 'Boa tarde' : 'Boa noite'
  const sub = hr >= 5 && hr < 12 ? 'um passo de cada vez' : hr >= 12 && hr < 18 ? 'siga no seu ritmo' : 'hora de desacelerar'
  const goalMs = st.profile.goalMin * 60000
  const pct = Math.min(100, (today.total / goalMs) * 100)
  const topId = Object.keys(today.by).filter((id) => byId[id]).sort((a, b) => today.by[b] - today.by[a])[0]
  const top = topId ? byId[topId] : null
  const maxToday = topId ? today.by[topId] : 0

  const nDays = new Set(segs.map((s) => dayStart(s.start))).size
  const week7 = Array.from({ length: 7 }, (_, i) => {
    const f = addDays(t0, i - 6)
    return { l: WEEKDAYS[(new Date(f).getDay() + 6) % 7], has: totals(segs, f, addDays(f, 1)).total > 0 }
  })
  const next = st.events.filter((e) => e.end > now).slice(0, 2)

  return (
    <section className="col fade" style={{ gap: 22 }}>
      <header className="row wrap" style={{ gap: 16 }}>
        <AvatarPix avatar={st.avatar} size={80} label="Seu avatar" />
        <div className="grow">
          <h1>{hi}{st.profile.name ? ', ' + st.profile.name : ''}</h1>
          <p className="muted" style={{ marginTop: 4 }}>{dstr(now, { weekday: 'long', day: 'numeric', month: 'long' })} · {sub}</p>
        </div>
      </header>

      <form className="askbar row" onSubmit={(e) => { e.preventDefault(); ctx.ask(draft); setDraft('') }}>
        <Bird size={30} />
        <input className="grow" aria-label="Peça algo ao Pio, seu companheiro de rotina" value={draft} onChange={(e) => setDraft(e.target.value)}
          placeholder="Peça ao Pio: “marca cabeleireiro hoje às 19h” ou “chegou email do Indeed?”" autoComplete="off" />
        <button className="btn primary icon" type="submit" aria-label="Enviar para o Pio"><Icon name="send" /></button>
      </form>

      <div className="grid3">
        <div className="card row" style={{ gap: 18 }}>
          <div className="ring" role="img" aria-label={'Progresso do dia: ' + Math.round(pct) + '% da intenção'}
            style={{ background: `conic-gradient(var(--accent) ${pct.toFixed(1)}%, var(--raised) 0)` }}>
            <div>{Math.round(pct)}%</div>
          </div>
          <div className="col" style={{ gap: 2, minWidth: 0 }}>
            <div className="label">Tempo de hoje</div>
            <div className="big">{fmt(today.total)}</div>
            <div className="row small muted" style={{ gap: 4 }}>
              <button className="btn link icon" style={{ minHeight: 36, width: 36 }} aria-label="Diminuir intenção do dia" onClick={() => ctx.act('setProfile', { goalMin: st.profile.goalMin - 30 })}>−</button>
              <span>intenção: {fmt(goalMs)}</span>
              <button className="btn link icon" style={{ minHeight: 36, width: 36 }} aria-label="Aumentar intenção do dia" onClick={() => ctx.act('setProfile', { goalMin: st.profile.goalMin + 30 })}>+</button>
            </div>
          </div>
        </div>
        <div className="card row" style={{ gap: 16 }}>
          <EmojiBubble emoji={top ? top.emoji : '🌙'} color={top ? top.color : '#6a6f9a'} size={64} />
          <div className="col" style={{ gap: 2, minWidth: 0 }}>
            <div className="label">Mais tempo hoje</div>
            <div className="ellipsis" style={{ fontSize: 20, fontWeight: 800 }}>{top ? top.name : 'Ainda em branco'}</div>
            <div className="small muted">{top ? fmt(maxToday) : 'O dia é seu — comece quando quiser.'}</div>
          </div>
        </div>
        <div className="card col">
          <div className="label">Sua jornada</div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{nDays === 0 ? 'Sua jornada começa aqui' : nDays === 1 ? '1 dia com registros' : nDays + ' dias com registros'}</div>
          <div className="week7" role="img" aria-label={'Últimos 7 dias: ' + week7.filter((w) => w.has).length + ' com registros'}>
            {week7.map((w, i) => <span key={i}><i style={{ background: w.has ? 'var(--accent)' : 'var(--raised)' }} />{w.l}</span>)}
          </div>
        </div>
      </div>

      {next.length > 0 && (
        <button className="card row wrap between" style={{ border: 0, textAlign: 'left', padding: '14px 20px' }} onClick={() => ctx.go('agenda')}>
          <span className="row"><Icon name="calendar" /><b>Próximos compromissos</b></span>
          <span className="muted">{next.map((e) => e.title + ' · ' + (dayStart(e.start) === t0 ? 'hoje' : dstr(e.start, { weekday: 'short', day: 'numeric' })) + ' ' + hm(e.start)).join('   •   ')}</span>
        </button>
      )}

      <div className="row wrap between">
        <h2 style={{ fontSize: 22 }}>Suas atividades</h2>
        <button className="btn soft" onClick={() => ctx.editActivity(null)}><Icon name="plus" size={16} />Nova atividade</button>
      </div>
      <div className="acts">
        {live.map((a) => {
          const ms = today.by[a.id] || 0
          const on = st.timer?.actId === a.id
          const status = on ? (st.timer!.segStart ? '● em andamento' : 'pausada') : ''
          return (
            <button key={a.id} className="act-card" style={{ borderColor: on ? a.color : 'transparent' }} onClick={() => ctx.go('activity', a.id)}
              aria-label={a.name + ', ' + fmt(ms) + ' hoje' + (on ? ', ' + status.replace('● ', '') : '')}>
              <span className="row between">
                <EmojiBubble emoji={a.emoji} color={a.color} size={60} />
                <span className="small" style={{ fontWeight: 700, color: a.color }}>{status}</span>
              </span>
              <span className="col" style={{ gap: 2, minWidth: 0 }}>
                <span className="ellipsis" style={{ fontSize: 18, fontWeight: 800 }}>{a.name}</span>
                <span className="small muted num">{fmt(ms)} hoje</span>
              </span>
              <span className="track"><span style={{ width: (maxToday ? (ms / maxToday) * 100 : 0) + '%', background: a.color }} /></span>
            </button>
          )
        })}
      </div>
      {live.length === 0 && <p className="card muted" style={{ textAlign: 'center' }}>Nenhuma atividade por aqui ainda. Crie a primeira quando quiser.</p>}
    </section>
  )
}

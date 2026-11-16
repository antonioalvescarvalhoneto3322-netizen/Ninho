import type { Activity } from '../../shared/types'
import { addDays, clock, dayStart, fmt, hm, liveSegs, timerMs, totals, weekStart } from '../../shared/time'
import { EmojiBubble, Icon, type Ctx } from './ui'

export function ActivityView({ ctx, a }: { ctx: Ctx; a: Activity }) {
  const { st, now } = ctx
  const segs = liveSegs(st.sessions, st.timer, now)
  const t0 = dayStart(now), t1 = addDays(t0, 1)
  const on = st.timer?.actId === a.id
  const running = on && !!st.timer!.segStart
  const paused = on && !running
  const other = !on && st.timer ? st.activities.find((x) => x.id === st.timer!.actId) : null
  const recs = segs.filter((s) => s.actId === a.id && s.end > t0 && s.start < t1).slice(-6).reverse()

  const finish = () => {
    const ms = timerMs(st.timer, now)
    ctx.act('finishTimer')
    ctx.say('Sessão guardada · ' + fmt(ms) + ' em ' + a.name)
  }

  return (
    <section className="col fade" style={{ gap: 20 }}>
      <div className="row wrap between">
        <button className="btn link" onClick={() => ctx.go('home')}><Icon name="back" />Voltar ao início</button>
        <button className="btn" onClick={() => ctx.editActivity(a)}><Icon name="edit" size={16} />Editar atividade</button>
      </div>
      <div className="card hero">
        <EmojiBubble emoji={a.emoji} color={a.color} size={104} />
        <h1 style={{ fontSize: 28 }}>{a.name}</h1>
        <div className="row" role="status" style={{ gap: 8, color: a.color, fontWeight: 700 }}>
          <span className={'dot' + (running ? ' on' : '')} style={{ background: a.color }} />
          {running ? 'Em andamento' : paused ? 'Pausado' : 'Pronto quando você estiver'}
        </div>
        <div className="clock" role="timer">{clock(on ? timerMs(st.timer, now) : 0)}</div>
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          {!on && <button className="btn primary lg" style={{ minWidth: 180 }} onClick={() => ctx.startActivity(a)}>Iniciar</button>}
          {running && <button className="btn soft lg" onClick={() => ctx.act('pauseTimer')}>Pausar</button>}
          {paused && <button className="btn primary lg" onClick={() => ctx.act('resumeTimer')}>Retomar</button>}
          {on && <button className="btn lg" onClick={finish}>Finalizar</button>}
        </div>
        <p className="small muted" style={{ maxWidth: 440 }}>
          {on ? 'Pode navegar à vontade ou fechar a janela: o tempo continua guardado.'
            : other ? other.name + ' está com o cronômetro aberto. Só uma atividade conta por vez.'
            : 'Toque em Iniciar para começar a contar o tempo desta atividade.'}
        </p>
      </div>
      <div className="grid3">
        {[['Hoje', totals(segs, t0, t1)], ['Esta semana', totals(segs, weekStart(now), t1)], ['Desde o começo', totals(segs, 0, t1)]].map(([label, t]) => (
          <div key={label as string} className="card" style={{ padding: 18 }}>
            <div className="label">{label as string}</div>
            <div className="big">{fmt((t as ReturnType<typeof totals>).by[a.id] || 0)}</div>
          </div>
        ))}
      </div>
      <div className="card col" style={{ gap: 6, padding: 18 }}>
        <h2 style={{ fontSize: 16, marginBottom: 6 }}>Registros de hoje</h2>
        {recs.map((s, i) => (
          <div key={i} className="list-row num">
            <span className="muted">{hm(Math.max(s.start, t0))} – {hm(s.end)}</span>
            <b>{fmt(Math.min(s.end, t1) - Math.max(s.start, t0))}</b>
          </div>
        ))}
        {recs.length === 0 && <p className="small muted">Nada registrado hoje nesta atividade. Comece quando fizer sentido.</p>}
      </div>
    </section>
  )
}

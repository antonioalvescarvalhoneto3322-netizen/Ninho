import { useState } from 'react'
import type { AppState, Tab } from '../../shared/types'
import { buildReport, dayStart, fmt, liveSegs, shiftRef, type Chart } from '../../shared/time'
import { Bird, Icon, type Ctx } from './ui'

function Bars({ chart, height }: { chart: Chart; height: number }) {
  const max = Math.max(1, ...chart.bars.map((b) => b.total))
  const dense = chart.bars.length > 12
  return (
    <div className="bars" role="img" style={{ gap: dense ? 3 : 10 }}
      aria-label={chart.title + ': ' + chart.bars.filter((b) => b.total).map((b) => (b.label || '') + ' ' + fmt(b.total)).join(', ')}>
      {chart.bars.map((b, i) => (
        <div className="b" key={i} title={b.total ? fmt(b.total) : undefined}>
          {chart.showTop && <div className={'t num' + (b.hl ? ' hl' : '')}>{b.total ? fmt(b.total).replace('min', 'm') : ''}</div>}
          <div className="area" style={{ height }}>
            <div className="stack" style={{ height: (b.total ? Math.max(3, (b.total / max) * 100) : 0) + '%', borderRadius: dense ? '4px 4px 0 0' : undefined }}>
              {b.segs.map((s, j) => <div key={j} style={{ flex: s.ms + ' 0 0px', background: s.color }} />)}
            </div>
          </div>
          <div className={'l' + (b.hl ? ' hl' : '')}>{b.label}</div>
        </div>
      ))}
    </div>
  )
}

/** O relatório em si: usado na tela de Relatórios e nos cartões que o Pio mostra na conversa. */
export function ReportView({ st, now, tab, refTs, compact, onTalk }: { st: AppState; now: number; tab: Tab; refTs: number; compact?: boolean; onTalk?: () => void }) {
  const r = buildReport(liveSegs(st.sessions, st.timer, now), st.activities, tab, refTs, now)
  const top = r.legend[0]
  let acc = 0
  const stops = r.legend.map((l) => { const s = acc; acc += (l.ms / r.total) * 100; return `${l.color} ${s.toFixed(2)}% ${acc.toFixed(2)}%` })
  const pad = compact ? 14 : 20

  return (
    <div className="col" style={{ gap: compact ? 12 : 20 }}>
      {compact && <b>{({ day: 'Relatório do dia', week: 'Relatório da semana', month: 'Relatório do mês' } as const)[tab]} · {r.label}</b>}
      {!compact && r.note && (
        <div className="note row wrap" style={{ gap: 16 }}>
          <Bird size={40} />
          <div className="col" style={{ flex: '1 1 280px', gap: 4 }}>
            <div className="label" style={{ color: 'var(--accent-soft)' }}>Nota do Pio sobre a semana</div>
            <p style={{ color: '#e0ddef' }}>{r.note}</p>
          </div>
          {onTalk && <button className="btn" onClick={onTalk}>Conversar sobre isso</button>}
        </div>
      )}
      <div className="grid3" style={compact ? { gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 } : undefined}>
        <div className={compact ? 'inner' : 'card'} style={{ padding: pad }}>
          <div className="label">Tempo total registrado</div>
          <div className="big">{fmt(r.total)}</div>
          <div className="small muted">{r.prevWord}: {r.prevTotal ? fmt(r.prevTotal) : 'sem registros'}</div>
        </div>
        <div className={compact ? 'inner' : 'card'} style={{ padding: pad }}>
          <div className="label">Atividade mais praticada</div>
          <div className="ellipsis" style={{ fontSize: 22, fontWeight: 800 }}>{top ? top.emoji + ' ' + top.name : '—'}</div>
          <div className="small muted">{top ? fmt(top.ms) + ' · ' + top.pct + '% do período' : ''}</div>
        </div>
        <div className={compact ? 'inner' : 'card'} style={{ padding: pad }}>
          <div className="label">{r.third.label}</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{r.third.value}</div>
          <div className="small muted">{r.third.note}</div>
        </div>
      </div>

      {r.total === 0 ? (
        <div className={compact ? 'inner' : 'card'} style={{ textAlign: 'center', padding: compact ? 16 : '36px 24px' }}>
          <p style={{ fontWeight: 700 }}>Nada registrado neste período — e tudo bem.</p>
          {!compact && <p className="muted" style={{ marginTop: 8 }}>Os gráficos aparecem aqui conforme você usa o cronômetro das suas atividades.</p>}
        </div>
      ) : (
        <>
          <div className="row wrap" style={{ gap: compact ? 10 : 16, alignItems: 'stretch' }}>
            <div className={(compact ? 'inner' : 'card') + ' col'} style={{ flex: '1 1 300px', gap: 16 }}>
              <h2 style={{ fontSize: 17 }}>Distribuição do tempo</h2>
              <div className="row wrap" style={{ gap: 20 }}>
                <div className="donut" role="img" aria-label={'Distribuição: ' + r.legend.map((l) => l.name + ' ' + l.pct + '%').join(', ')}
                  style={{ background: `conic-gradient(${stops.join(', ')})`, ...(compact ? { width: 110, height: 110 } : {}) }}>
                  <div style={compact ? { width: 70, height: 70, background: '#1a1c2a' } : undefined}>
                    <span className="muted" style={{ fontSize: 11 }}>total</span>
                    <b style={{ fontSize: compact ? 13 : 16 }}>{fmt(r.total)}</b>
                  </div>
                </div>
                <div className="col" style={{ flex: '1 1 170px', minWidth: 0 }}>
                  {r.legend.map((l) => (
                    <div key={l.id} className="col" style={{ gap: 5 }}>
                      <div className="row between small" style={{ fontSize: 14 }}>
                        <span className="row" style={{ gap: 8, minWidth: 0 }}>
                          <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 3, background: l.color, flex: 'none' }} />
                          <span aria-hidden="true">{l.emoji}</span><b className="ellipsis">{l.name}</b>
                        </span>
                        <span className="muted num" style={{ whiteSpace: 'nowrap' }}>{fmt(l.ms)} · {l.pct}%</span>
                      </div>
                      <span className="track"><span style={{ width: (l.ms / r.legend[0].ms) * 100 + '%', background: l.color }} /></span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className={(compact ? 'inner' : 'card') + ' col'} style={{ flex: '1.4 1 340px', gap: 6, minWidth: 0 }}>
              <h2 style={{ fontSize: 17 }}>{r.chart1.title}</h2>
              <p className="small muted" style={{ marginBottom: 10 }}>{r.chart1.sub}</p>
              <Bars chart={r.chart1} height={compact ? 110 : 150} />
            </div>
          </div>
          {r.chart2 && (
            <div className={(compact ? 'inner' : 'card') + ' col'} style={{ gap: 6 }}>
              <h2 style={{ fontSize: 17 }}>{r.chart2.title}</h2>
              <p className="small muted" style={{ marginBottom: 10 }}>{r.chart2.sub}</p>
              <Bars chart={r.chart2} height={compact ? 90 : 130} />
            </div>
          )}
        </>
      )}
    </div>
  )
}

export function Reports({ ctx }: { ctx: Ctx }) {
  const { st, now } = ctx
  const [tab, setTab] = useState<Tab>('day')
  const [refTs, setRefTs] = useState(dayStart(now))
  const r = buildReport([], [], tab, refTs, now)
  const pick = (t: Tab) => { setTab(t); setRefTs(dayStart(Date.now())) }

  return (
    <section className="col fade" style={{ gap: 20 }}>
      <header className="col" style={{ gap: 6 }}>
        <h1>Relatórios</h1>
        <p className="muted">Um olhar tranquilo sobre como o seu tempo tem sido vivido.</p>
      </header>
      <div className="row wrap between">
        <div className="tabs" role="group" aria-label="Tipo de relatório">
          {([['day', 'Dia'], ['week', 'Semana'], ['month', 'Mês']] as [Tab, string][]).map(([t, l]) => <button key={t} aria-pressed={tab === t} onClick={() => pick(t)}>{l}</button>)}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn icon" aria-label="Período anterior" onClick={() => setRefTs(shiftRef(tab, refTs, -1))}><Icon name="back" /></button>
          <b aria-live="polite" style={{ minWidth: 150, textAlign: 'center' }}>{r.label}</b>
          <button className="btn icon" aria-label="Próximo período" disabled={r.isCurrent} onClick={() => setRefTs(shiftRef(tab, refTs, 1))}><Icon name="next" /></button>
        </div>
      </div>
      <ReportView st={st} now={now} tab={tab} refTs={refTs} onTalk={() => ctx.ask('Como foi a minha semana?')} />
    </section>
  )
}

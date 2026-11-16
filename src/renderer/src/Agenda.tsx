import { useState } from 'react'
import type { CalEvent } from '../../shared/types'
import { addDays, dayStart, dstr, hm } from '../../shared/time'
import { Icon, type Ctx } from './ui'

const isoDate = (ts: number) => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
const REMIND: [string, string][] = [['0', 'Na hora'], ['10', '10 min antes'], ['15', '15 min antes'], ['30', '30 min antes'], ['60', '1 hora antes'], ['1440', '1 dia antes'], ['', 'Sem lembrete']]
export const remindText = (m: number | null) => (m === null ? 'sem lembrete' : m === 0 ? 'lembrete na hora' : m >= 1440 ? 'lembrete ' + Math.round(m / 1440) + ' dia antes' : m >= 60 ? 'lembrete ' + Math.round(m / 60) + 'h antes' : 'lembrete ' + m + ' min antes')

export function dayLabel(ts: number, now: number): string {
  const diff = Math.round((dayStart(ts) - dayStart(now)) / 86400000)
  const full = dstr(ts, { weekday: 'long', day: 'numeric', month: 'long' })
  return diff === 0 ? 'Hoje · ' + full : diff === 1 ? 'Amanhã · ' + full : diff === -1 ? 'Ontem · ' + full : full
}

export function Agenda({ ctx }: { ctx: Ctx }) {
  const { st, now } = ctx
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(isoDate(now))
  const [time, setTime] = useState('19:00')
  const [dur, setDur] = useState('60')
  const [remind, setRemind] = useState('15')
  const [aLabel, setALabel] = useState('')
  const [aDate, setADate] = useState(isoDate(now))
  const [aTime, setATime] = useState('')
  const [syncing, setSyncing] = useState(false)
  const g = st.settings.google

  const addEvent = async () => {
    const start = new Date(date + 'T' + time).getTime()
    if (!title.trim() || !Number.isFinite(start)) { ctx.say('Dê um título, uma data e um horário ao compromisso.'); return }
    await ctx.act('addEvent', { title, start, end: start + (Number(dur) || 60) * 60000, remindMin: remind === '' ? null : Number(remind) })
    ctx.say('Compromisso marcado: ' + title.trim())
    setTitle('')
  }
  const addAlarm = async () => {
    const at = new Date(aDate + 'T' + aTime).getTime()
    if (!Number.isFinite(at) || at < Date.now()) { ctx.say('Escolha um horário no futuro para o alarme.'); return }
    await ctx.act('addAlarm', { at, label: aLabel })
    ctx.say('Alarme criado para ' + hm(at) + '.')
    setALabel(''); setATime('')
  }

  const upcoming = st.events.filter((e) => e.end >= dayStart(now))
  const groups: { day: number; items: CalEvent[] }[] = []
  for (const e of upcoming) {
    const d = dayStart(e.start)
    const g = groups[groups.length - 1]
    if (g && g.day === d) g.items.push(e)
    else groups.push({ day: d, items: [e] })
  }
  const week = Array.from({ length: 7 }, (_, i) => addDays(dayStart(now), i))

  return (
    <section className="col fade" style={{ gap: 20 }}>
      <header className="col" style={{ gap: 6 }}>
        <h1>Agenda</h1>
        <p className="muted">Compromissos e alarmes. O Ninho avisa na hora combinada — basta deixá-lo aberto ou na bandeja do sistema.</p>
      </header>

      {g.connected ? (
        <div className="row wrap small muted" role="status">
          <span className="dot" style={{ background: g.error ? 'var(--danger)' : '#9cc5a1' }} />
          <span className="grow">{g.error || 'Sincronizada com o Google Agenda' + (g.lastSync ? ' · última vez às ' + hm(g.lastSync) : '')}</span>
          <button className="btn" disabled={syncing} onClick={async () => { setSyncing(true); ctx.say(await window.ninho.google('sync')); setSyncing(false) }}>{syncing ? 'Sincronizando…' : 'Sincronizar agora'}</button>
        </div>
      ) : (
        <div className="row wrap small muted">
          <span className="grow">Esta agenda está só no Ninho. Dá para sincronizar com o Google Agenda.</span>
          <button className="btn" onClick={() => ctx.go('settings')}>Conectar Google</button>
        </div>
      )}

      <div className="week7" role="img" aria-label="Próximos 7 dias" style={{ gap: 10 }}>
        {week.map((d) => {
          const n = upcoming.filter((e) => dayStart(e.start) === d).length
          return (
            <span key={d} className="card" style={{ padding: '10px 4px', borderRadius: 16, fontSize: 12, gap: 2, boxShadow: 'none', outline: d === dayStart(now) ? '1px solid var(--accent)' : undefined }}>
              {dstr(d, { weekday: 'short' }).replace('.', '')}
              <b style={{ fontSize: 18, color: 'var(--text)' }}>{new Date(d).getDate()}</b>
              <i style={{ height: 6, maxWidth: 6 + Math.min(n, 4) * 6, background: n ? 'var(--accent)' : 'transparent' }} />
            </span>
          )
        })}
      </div>

      <div className="row wrap" style={{ gap: 16, alignItems: 'flex-start' }}>
        <div className="col" style={{ flex: '1.5 1 380px', minWidth: 0, gap: 16 }}>
          <form className="card col" onSubmit={(e) => { e.preventDefault(); addEvent() }}>
            <h2>Novo compromisso</h2>
            <input aria-label="Título do compromisso" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Cortar o cabelo" autoComplete="off" />
            <div className="row wrap">
              <label className="field grow" style={{ flexBasis: 150 }}><span className="label">Data</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
              <label className="field grow" style={{ flexBasis: 150 }}><span className="label">Horário</span><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
              <label className="field grow" style={{ flexBasis: 150 }}><span className="label">Duração</span>
                <select value={dur} onChange={(e) => setDur(e.target.value)}>
                  <option value="30">30 min</option><option value="60">1 hora</option><option value="90">1h30</option><option value="120">2 horas</option><option value="180">3 horas</option>
                </select>
              </label>
              <label className="field grow" style={{ flexBasis: 150 }}><span className="label">Lembrete</span>
                <select value={remind} onChange={(e) => setRemind(e.target.value)}>{REMIND.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              </label>
            </div>
            <button className="btn primary" type="submit" style={{ alignSelf: 'flex-end' }}><Icon name="plus" size={16} />Marcar</button>
          </form>

          <div className="card col" style={{ gap: 14 }}>
            <h2>Próximos compromissos</h2>
            {groups.length === 0 && <p className="muted">Agenda livre. Você também pode pedir ao Pio: “marca dentista amanhã às 10h”.</p>}
            {groups.map((g) => (
              <div key={g.day} className="col" style={{ gap: 0 }}>
                <div className="label" style={{ paddingBottom: 6 }}>{dayLabel(g.day, now)}</div>
                {g.items.map((e) => (
                  <div key={e.id} className="list-row" style={{ alignItems: 'center', opacity: e.end < now ? 0.55 : 1 }}>
                    <b className="num" style={{ fontSize: 18, width: 60, flex: 'none' }}>{hm(e.start)}</b>
                    <span className="grow col" style={{ gap: 0 }}>
                      <b className="ellipsis">{e.title}</b>
                      <span className="small muted ellipsis">até {hm(e.end)} · {remindText(e.remindMin)}{e.google ? ' · no Google Agenda' : ''}{e.notes ? ' · ' + e.notes : ''}</span>
                    </span>
                    <button className="btn danger icon" aria-label={'Excluir compromisso ' + e.title}
                      onClick={() => ctx.confirm({ title: 'Excluir compromisso?', body: e.title + ' — ' + dayLabel(e.start, now) + ' às ' + hm(e.start), yes: 'Excluir', no: 'Manter', onYes: () => ctx.act('deleteEvent', e.id) })}>
                      <Icon name="trash" />
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="card col" style={{ flex: '1 1 280px', minWidth: 0 }}>
          <h2 className="row" style={{ gap: 8 }}><Icon name="bell" />Alarmes</h2>
          <form className="col" onSubmit={(e) => { e.preventDefault(); addAlarm() }}>
            <input aria-label="Texto do alarme" value={aLabel} onChange={(e) => setALabel(e.target.value)} placeholder="Ex.: Tomar água" autoComplete="off" />
            <div className="row wrap">
              <input className="grow" style={{ flexBasis: 140 }} aria-label="Data do alarme" type="date" value={aDate} onChange={(e) => setADate(e.target.value)} />
              <input className="grow" style={{ flexBasis: 110 }} aria-label="Horário do alarme" type="time" value={aTime} onChange={(e) => setATime(e.target.value)} required />
            </div>
            <button className="btn soft" type="submit"><Icon name="plus" size={16} />Criar alarme</button>
          </form>
          {st.alarms.length === 0 && <p className="small muted">Nenhum alarme pendente.</p>}
          {st.alarms.map((a) => (
            <div key={a.id} className="list-row" style={{ alignItems: 'center' }}>
              <span className="grow col" style={{ gap: 0 }}>
                <b className="ellipsis">{a.label}</b>
                <span className="small muted">{dayStart(a.at) === dayStart(now) ? 'hoje' : dstr(a.at, { weekday: 'short', day: 'numeric', month: 'short' })} às {hm(a.at)}</span>
              </span>
              <button className="btn danger icon" aria-label={'Excluir alarme ' + a.label} onClick={() => ctx.act('deleteAlarm', a.id)}><Icon name="trash" /></button>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

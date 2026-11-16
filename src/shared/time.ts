import type { Activity, Session, Tab, Timer } from './types'

export const HOUR = 3600000
const p2 = (n: number) => (n < 10 ? '0' : '') + n
export const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

export function dayStart(ts: number): number {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}
export function addDays(ts: number, n: number): number {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime()
}
/** Chave do dia no horário local: AAAA-MM-DD. */
export function dayKey(ts: number): string {
  const d = new Date(ts)
  return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate())
}
export function weekStart(ts: number): number {
  return addDays(ts, -((new Date(ts).getDay() + 6) % 7))
}
export function monthStart(ts: number, offset = 0): number {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth() + offset, 1).getTime()
}

export function fmt(ms: number): string {
  if (ms < 60000) return ms < 1000 ? '0min' : Math.floor(ms / 1000) + 's'
  const m = Math.floor(ms / 60000)
  const h = Math.floor(m / 60)
  return h ? h + 'h' + (m % 60 ? ' ' + (m % 60) + 'min' : '') : m + 'min'
}
export function clock(ms: number): string {
  const s = Math.floor(ms / 1000)
  return p2(Math.floor(s / 3600)) + ':' + p2(Math.floor(s / 60) % 60) + ':' + p2(s % 60)
}
export function hm(ts: number): string {
  const d = new Date(ts)
  return p2(d.getHours()) + ':' + p2(d.getMinutes())
}
export function dstr(ts: number, o: Intl.DateTimeFormatOptions): string {
  return new Date(ts).toLocaleDateString('pt-BR', o)
}

export type Seg = { actId: string; start: number; end: number; itemId?: number | null }

/** Sessões guardadas mais o trecho que está rodando agora. */
export function liveSegs(sessions: Session[], timer: Timer, now: number): Seg[] {
  const out: Seg[] = sessions.slice()
  if (timer && timer.segStart) out.push({ actId: timer.actId, start: timer.segStart, end: now, itemId: timer.itemId ?? null })
  return out
}

/** Soma o tempo dentro de [from, to), recortando trechos que atravessam os limites. */
export function totals(segs: Seg[], from: number, to: number) {
  const by: Record<string, number> = {}
  let total = 0
  let count = 0
  for (const s of segs) {
    const a = Math.max(s.start, from)
    const b = Math.min(s.end, to)
    if (b > a) {
      by[s.actId] = (by[s.actId] || 0) + (b - a)
      total += b - a
      count++
    }
  }
  return { by, total, count }
}

/** Tempo cronometrado em um item da rotina. */
export function itemMs(segs: Seg[], itemId: number): number {
  let ms = 0
  for (const s of segs) if (s.itemId === itemId) ms += s.end - s.start
  return ms
}

export function timerMs(timer: Timer, now: number): number {
  return timer ? timer.acc + (timer.segStart ? now - timer.segStart : 0) : 0
}

export function period(tab: Tab, ref: number, now: number) {
  if (tab === 'day') {
    const from = dayStart(ref)
    const diff = Math.round((dayStart(now) - from) / 86400000)
    const label = diff === 0 ? 'Hoje' : diff === 1 ? 'Ontem' : dstr(from, { weekday: 'short', day: 'numeric', month: 'short' })
    return { from, to: addDays(from, 1), prevFrom: addDays(from, -1), label, prevWord: 'Dia anterior' }
  }
  if (tab === 'week') {
    const from = weekStart(ref)
    const to = addDays(from, 7)
    const label = from === weekStart(now)
      ? 'Esta semana'
      : dstr(from, { day: 'numeric', month: 'short' }) + ' – ' + dstr(addDays(to, -1), { day: 'numeric', month: 'short' })
    return { from, to, prevFrom: addDays(from, -7), label, prevWord: 'Semana anterior' }
  }
  const from = monthStart(ref)
  return { from, to: monthStart(ref, 1), prevFrom: monthStart(ref, -1), label: dstr(from, { month: 'long', year: 'numeric' }), prevWord: 'Mês anterior' }
}

/** Move a referência um período para trás ou para a frente. */
export function shiftRef(tab: Tab, ref: number, dir: number): number {
  if (tab === 'day') return addDays(ref, dir)
  if (tab === 'week') return addDays(weekStart(ref), 7 * dir)
  return monthStart(ref, dir)
}

export type Bar = { label: string; total: number; hl: boolean; segs: { color: string; ms: number }[] }
export type Chart = { title: string; sub: string; bars: Bar[]; showTop: boolean }

function makeBars(segs: Seg[], buckets: { from: number; to: number; label: string }[], acts: Activity[]) {
  const tots = buckets.map((b) => totals(segs, b.from, b.to))
  let max = 0
  let best = -1
  tots.forEach((t, i) => { if (t.total > max) { max = t.total; best = i } })
  const bars: Bar[] = buckets.map((b, i) => ({
    label: b.label,
    total: tots[i].total,
    hl: i === best && max > 0,
    segs: acts.filter((a) => tots[i].by[a.id]).map((a) => ({ color: a.color, ms: tots[i].by[a.id] }))
  }))
  return { bars, best, max, tots }
}

export function buildReport(segs: Seg[], acts: Activity[], tab: Tab, ref: number, now: number) {
  const byId: Record<string, Activity> = {}
  acts.forEach((a) => { byId[a.id] = a })
  const p = period(tab, ref, now)
  const cur = totals(segs, p.from, p.to)
  const prev = totals(segs, p.prevFrom, p.from)
  const ids = Object.keys(cur.by).filter((id) => byId[id]).sort((a, b) => cur.by[b] - cur.by[a])
  const legend = ids.map((id) => ({
    id, name: byId[id].name, emoji: byId[id].emoji, color: byId[id].color,
    ms: cur.by[id], pct: Math.round((cur.by[id] / cur.total) * 100)
  }))
  let chart1: Chart
  let chart2: Chart | null = null
  let third = { label: '', value: '—', note: '' }
  let note = ''

  if (tab === 'day') {
    const bk = Array.from({ length: 24 }, (_, h) => ({ from: p.from + h * HOUR, to: p.from + (h + 1) * HOUR, label: h % 6 === 0 ? h + 'h' : '' }))
    const r = makeBars(segs, bk, acts)
    chart1 = { title: 'Ao longo do dia', sub: r.best >= 0 ? 'O período mais presente foi por volta das ' + r.best + 'h.' : '', bars: r.bars, showTop: false }
    third = { label: 'Momentos registrados', value: cur.count ? String(cur.count) : '—', note: cur.count ? 'trechos de tempo neste dia' : '' }
  } else if (tab === 'week') {
    const bk = WEEKDAYS.map((w, i) => ({ from: addDays(p.from, i), to: addDays(p.from, i + 1), label: w }))
    const r = makeBars(segs, bk, acts)
    const bestName = r.best >= 0 ? dstr(bk[r.best].from, { weekday: 'long' }) : ''
    chart1 = { title: 'Comparação entre os dias', sub: bestName ? 'O dia com mais tempo foi ' + bestName + '.' : '', bars: r.bars, showTop: true }
    third = { label: 'Dia mais presente', value: bestName || '—', note: bestName ? fmt(r.max) : '' }
    if (cur.total > 0 && legend.length) {
      let mo = 0
      let af = 0
      for (let i = 0; i < 7; i++) {
        const d = addDays(p.from, i)
        mo += totals(segs, d + 5 * HOUR, d + 12 * HOUR).total
        af += totals(segs, d + 12 * HOUR, d + 18 * HOUR).total
      }
      const ni = cur.total - mo - af
      const part = mo >= af && mo >= ni ? 'pela manhã' : af >= ni ? 'à tarde' : 'à noite'
      note = 'Você dedicou ' + fmt(cur.total) + ' a ' + legend.length + (legend.length === 1 ? ' atividade' : ' atividades') +
        ' neste período. ' + legend[0].name + ' foi a mais presente (' + legend[0].pct + '%). Seu tempo se concentrou mais ' +
        part + ', e ' + bestName + ' foi o dia com mais registros.'
    }
  } else {
    const wk: { from: number; to: number; label: string }[] = []
    for (let s = weekStart(p.from), i = 1; s < p.to; s = addDays(s, 7), i++) {
      const a = Math.max(s, p.from)
      const b = Math.min(addDays(s, 7), p.to)
      wk.push({ from: a, to: b, label: 'Sem ' + i + ' · ' + new Date(a).getDate() + '–' + new Date(b - 1).getDate() })
    }
    const r = makeBars(segs, wk, acts)
    chart1 = { title: 'Comparação entre semanas', sub: r.best >= 0 ? 'A semana com mais tempo foi a ' + (r.best + 1) + 'ª.' : '', bars: r.bars, showTop: true }
    const dk: { from: number; to: number; label: string }[] = []
    for (let x = p.from; x < p.to; x = addDays(x, 1)) {
      const n = new Date(x).getDate()
      dk.push({ from: x, to: addDays(x, 1), label: n === 1 || n % 5 === 0 ? String(n) : '' })
    }
    const r2 = makeBars(segs, dk, acts)
    const active = r2.tots.filter((t) => t.total > 0).length
    chart2 = { title: 'Evolução da rotina', sub: 'Dia a dia ao longo do mês · ' + active + (active === 1 ? ' dia com registro' : ' dias com registros'), bars: r2.bars, showTop: false }
    third = { label: 'Semana mais presente', value: r.best >= 0 ? r.best + 1 + 'ª semana' : '—', note: r.best >= 0 ? fmt(r.max) : '' }
  }

  return {
    tab, from: p.from, to: p.to, label: p.label,
    isCurrent: now >= p.from && now < p.to,
    total: cur.total, prevTotal: prev.total, prevWord: p.prevWord,
    legend, chart1, chart2, third, note
  }
}
export type Report = ReturnType<typeof buildReport>

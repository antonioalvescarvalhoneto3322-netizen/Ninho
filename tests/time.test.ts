import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addDays, buildReport, clock, dayStart, fmt, liveSegs, period, shiftRef, totals, weekStart } from '../src/shared/time.ts'

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime()
const acts = [
  { id: 'a', name: 'Estudos', emoji: '📚', color: '#111111', archived: false },
  { id: 'b', name: 'Academia', emoji: '🏋️', color: '#222222', archived: false }
]

test('fmt e clock', () => {
  assert.equal(fmt(0), '0min')
  assert.equal(fmt(42000), '42s')
  assert.equal(fmt(25 * 60000), '25min')
  assert.equal(fmt(60 * 60000), '1h')
  assert.equal(fmt(85 * 60000), '1h 25min')
  assert.equal(clock(3725000), '01:02:05')
})

test('uma sessão que atravessa a meia-noite é dividida entre os dois dias', () => {
  const segs = [{ actId: 'a', start: at(2026, 11, 10, 23, 30), end: at(2026, 11, 11, 0, 45) }]
  const d1 = dayStart(at(2026, 11, 10)), d2 = addDays(d1, 1)
  assert.equal(totals(segs, d1, d2).total, 30 * 60000)
  assert.equal(totals(segs, d2, addDays(d2, 1)).total, 45 * 60000)
})

test('o trecho em andamento entra nos totais sem ser gravado', () => {
  const now = at(2026, 11, 11, 10, 20)
  const segs = liveSegs([], { actId: 'b', segStart: at(2026, 11, 11, 10, 0), acc: 0 }, now)
  assert.equal(totals(segs, dayStart(now), addDays(dayStart(now), 1)).by.b, 20 * 60000)
  assert.equal(liveSegs([], { actId: 'b', segStart: null, acc: 5000 }, now).length, 0)
})

test('a semana começa na segunda-feira', () => {
  // 11/11/2026 é quarta-feira
  assert.equal(weekStart(at(2026, 11, 11, 15)), at(2026, 11, 9))
  assert.equal(weekStart(at(2026, 11, 15, 23)), at(2026, 11, 9))
  assert.equal(weekStart(at(2026, 11, 9)), at(2026, 11, 9))
})

test('períodos e navegação entre eles', () => {
  const now = at(2026, 11, 11, 12)
  assert.equal(period('day', now, now).label, 'Hoje')
  assert.equal(period('day', addDays(now, -1), now).label, 'Ontem')
  assert.equal(period('week', now, now).label, 'Esta semana')
  const m = period('month', now, now)
  assert.equal(m.from, at(2026, 11, 1))
  assert.equal(m.to, at(2026, 12, 1))
  assert.equal(shiftRef('month', at(2026, 1, 31), -1), at(2025, 12, 1))
  assert.equal(shiftRef('week', now, -1), at(2026, 11, 2))
})

test('relatório semanal: totais, ordem, dia mais presente e nota', () => {
  const now = at(2026, 11, 13, 12)
  const segs = [
    { actId: 'a', start: at(2026, 11, 9, 9), end: at(2026, 11, 9, 11) },   // seg 2h
    { actId: 'b', start: at(2026, 11, 10, 18), end: at(2026, 11, 10, 19) }, // ter 1h
    { actId: 'a', start: at(2026, 11, 12, 8), end: at(2026, 11, 12, 11) },  // qui 3h
    { actId: 'a', start: at(2026, 11, 3, 8), end: at(2026, 11, 3, 9) }      // semana anterior 1h
  ]
  const r = buildReport(segs, acts, 'week', now, now)
  assert.equal(r.total, 6 * 3600000)
  assert.equal(r.prevTotal, 3600000)
  assert.deepEqual(r.legend.map((l) => [l.name, l.pct]), [['Estudos', 83], ['Academia', 17]])
  assert.equal(r.chart1.bars.length, 7)
  assert.equal(r.chart1.bars.findIndex((b) => b.hl), 3)
  assert.equal(r.third.value, 'quinta-feira')
  assert.match(r.note, /pela manhã/)
  assert.equal(r.isCurrent, true)
})

test('relatório mensal: semanas recortadas no mês e evolução diária', () => {
  const now = at(2026, 11, 20, 12)
  const segs = [{ actId: 'a', start: at(2026, 10, 31, 23), end: at(2026, 11, 1, 1) }]
  const r = buildReport(segs, acts, 'month', now, now)
  assert.equal(r.total, 3600000) // só a parte dentro de novembro
  assert.equal(r.chart2!.bars.length, 30)
  assert.equal(r.chart1.bars[0].label, 'Sem 1 · 1–1') // 1/11/2026 é domingo
  assert.equal(r.chart1.bars.reduce((s, b) => s + b.total, 0), r.total)
})

test('relatório vazio não quebra', () => {
  const now = at(2026, 11, 11, 12)
  const r = buildReport([], acts, 'day', now, now)
  assert.equal(r.total, 0)
  assert.equal(r.legend.length, 0)
  assert.equal(r.chart1.bars.length, 24)
})

import { DatabaseSync } from 'node:sqlite'
import { app, safeStorage } from 'electron'
import { join } from 'node:path'
import type { Activity, Alarm, AppState, Avatar, CalEvent, Card, ChatMsg, Profile, RoutineItem, Session, Timer } from '../shared/types'
import { dayKey } from '../shared/time'
import { DEFAULT_AVATAR, PALETTE } from '../shared/pixel'
import { findClaude } from './claude'

/** Banco SQLite local: fonte única de verdade do app. */
let db: DatabaseSync

type Row = Record<string, any>
const all = (sql: string, ...a: any[]) => db.prepare(sql).all(...a) as Row[]
const run = (sql: string, ...a: any[]) => db.prepare(sql).run(...a)

export function openStore(file = join(app.getPath('userData'), 'ninho.db')) {
  db = new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS activities (id TEXT PRIMARY KEY, name TEXT NOT NULL, emoji TEXT NOT NULL, color TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0, pos INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, act_id TEXT NOT NULL, start INTEGER NOT NULL, end INTEGER NOT NULL, manual INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS sessions_start ON sessions (start);
    CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, start INTEGER NOT NULL, end INTEGER NOT NULL, notes TEXT NOT NULL DEFAULT '', remind_min INTEGER, notified INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS alarms (id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL, at INTEGER NOT NULL, fired INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY AUTOINCREMENT, who TEXT NOT NULL, text TEXT NOT NULL, cards TEXT NOT NULL DEFAULT '[]', ts INTEGER NOT NULL);
  `)
  db.exec("CREATE TABLE IF NOT EXISTS routine (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, act_id TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', at_min INTEGER, plan_min INTEGER NOT NULL DEFAULT 30, done INTEGER NOT NULL DEFAULT 0)")
  if (!all('PRAGMA table_info(sessions)').some((c) => c.name === 'item_id')) db.exec('ALTER TABLE sessions ADD COLUMN item_id INTEGER')
  if (!all('PRAGMA table_info(events)').some((c) => c.name === 'google_id')) db.exec('ALTER TABLE events ADD COLUMN google_id TEXT')
  if (!kv<Profile | null>('profile', null)) {
    setKv('profile', { name: '', onboarded: false, since: Date.now(), goalMin: 240 })
    setKv('avatar', DEFAULT_AVATAR)
    const ex: [string, string][] = [['🏋️', 'Academia'], ['🎓', 'Faculdade'], ['💼', 'Trabalho'], ['📚', 'Estudos'], ['🎮', 'Lazer'], ['💤', 'Descanso']]
    ex.forEach((e, i) => run('INSERT INTO activities (id, name, emoji, color, pos) VALUES (?, ?, ?, ?, ?)', 'a' + i, e[1], e[0], PALETTE[i], i))
  }
}

function kv<T>(k: string, fallback: T): T {
  const r = all('SELECT v FROM kv WHERE k = ?', k)[0]
  return r ? (JSON.parse(r.v) as T) : fallback
}
function setKv(k: string, v: unknown) {
  run('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v', k, JSON.stringify(v))
}

// Segredos (chave da API, senha do email) ficam cifrados pelo cofre do sistema quando disponível.
function setSecret(k: string, value: string) {
  if (!value) { run('DELETE FROM kv WHERE k = ?', k); return }
  const enc = safeStorage.isEncryptionAvailable()
  setKv(k, { enc, data: enc ? safeStorage.encryptString(value).toString('base64') : value })
}
export function secret(k: string): string {
  const s = kv<{ enc: boolean; data: string } | null>(k, null)
  if (!s) return ''
  try { return s.enc ? safeStorage.decryptString(Buffer.from(s.data, 'base64')) : s.data } catch { return '' }
}

export const DEFAULT_MODEL = 'haiku'
export const claudePath = () => kv<string>('claudePath', '')
export type MailConf = { host: string; port: number; user: string }
export const mailConf = () => kv<MailConf>('mail', { host: 'imap.gmail.com', port: 993, user: '' })
// versões antigas guardavam o nome completo de um modelo da API; agora vale o apelido do Claude Code
export const model = () => { const m = kv<string>('model', DEFAULT_MODEL); return /^(sonnet|opus|haiku|fable)$/.test(m) ? m : DEFAULT_MODEL }

const toAct = (r: Row): Activity => ({ id: r.id, name: r.name, emoji: r.emoji, color: r.color, archived: !!r.archived })
const toSession = (r: Row): Session => ({ id: r.id, actId: r.act_id, start: r.start, end: r.end, manual: !!r.manual, itemId: r.item_id ?? null })
const toRoutine = (r: Row): RoutineItem => ({ id: r.id, day: r.day, actId: r.act_id, note: r.note, atMin: r.at_min, planMin: r.plan_min, done: !!r.done })
const toEvent = (r: Row): CalEvent => ({ id: r.id, title: r.title, start: r.start, end: r.end, notes: r.notes, remindMin: r.remind_min, notified: !!r.notified, google: !!r.google_id })
const toAlarm = (r: Row): Alarm => ({ id: r.id, label: r.label, at: r.at, fired: !!r.fired })
const toChat = (r: Row): ChatMsg => ({ id: r.id, who: r.who, text: r.text, cards: JSON.parse(r.cards), ts: r.ts })

export const activities = () => all('SELECT * FROM activities ORDER BY pos, rowid').map(toAct)
export const sessions = () => all('SELECT * FROM sessions ORDER BY start').map(toSession)
export const timer = () => kv<Timer>('timer', null)
export const events = (from = 0, to = Number.MAX_SAFE_INTEGER) => all('SELECT * FROM events WHERE end >= ? AND start < ? ORDER BY start', from, to).map(toEvent)
export const alarms = () => all('SELECT * FROM alarms ORDER BY at').map(toAlarm)
export const chat = (limit = 60) => all('SELECT * FROM (SELECT * FROM chat ORDER BY id DESC LIMIT ?) ORDER BY id', limit).map(toChat)
export const profile = () => kv<Profile>('profile', { name: '', onboarded: false, since: Date.now(), goalMin: 240 })

export function getState(): AppState {
  const m = mailConf()
  return {
    profile: profile(),
    avatar: kv<Avatar>('avatar', DEFAULT_AVATAR),
    activities: activities(),
    sessions: sessions(),
    timer: timer(),
    // rotina de ontem em diante, mais a rotina padrão
    routine: routine().filter((r) => r.day === 'template' || r.day >= dayKey(Date.now() - 86400000)),
    // compromissos de ontem em diante; o histórico antigo continua no banco
    events: events(Date.now() - 86400000),
    alarms: alarms().filter((a) => !a.fired),
    chat: chat(),
    settings: {
      claude: { path: claudePath(), found: findClaude(claudePath()) }, model: model(), mail: { ...m, hasPass: !!secret('mailPass') },
      google: { clientId: kv('gClientId', ''), hasSecret: !!secret('gClientSecret'), connected: !!secret('gRefresh'), ...gcalStatus() },
      usage: usage()
    }
  }
}

// ---------- perfil e avatar ----------
export function setProfile(p: Partial<Profile>) {
  const cur = profile()
  if (typeof p.name === 'string') cur.name = p.name.slice(0, 24)
  if (typeof p.goalMin === 'number') cur.goalMin = Math.max(30, Math.min(960, Math.round(p.goalMin)))
  if (p.onboarded === true && !cur.onboarded) { cur.onboarded = true; cur.since = Date.now() }
  setKv('profile', cur)
}
export function setAvatar(a: Partial<Avatar>) {
  setKv('avatar', { ...kv<Avatar>('avatar', DEFAULT_AVATAR), ...a })
}

// ---------- atividades ----------
export function saveActivity(a: { id?: string; name: string; emoji?: string; color?: string }): Activity {
  const name = a.name.trim().slice(0, 40)
  if (!name) throw new Error('A atividade precisa de um nome.')
  const emoji = (a.emoji || '🌱').trim().slice(0, 16) || '🌱'
  if (a.id) {
    const cur = activities().find((x) => x.id === a.id)
    if (!cur) throw new Error('Atividade não encontrada.')
    run('UPDATE activities SET name = ?, emoji = ?, color = ? WHERE id = ?', name, emoji, a.color || cur.color, a.id)
    return { ...cur, name, emoji, color: a.color || cur.color }
  }
  const n = all('SELECT COUNT(*) AS n FROM activities')[0].n as number
  const id = 'a' + Date.now().toString(36) + n
  const color = a.color || PALETTE[n % PALETTE.length]
  run('INSERT INTO activities (id, name, emoji, color, pos) VALUES (?, ?, ?, ?, ?)', id, name, emoji, color, n)
  return { id, name, emoji, color, archived: false }
}
/** Arquiva: some da tela inicial, mas o histórico continua nos relatórios. */
export function archiveActivity(id: string) {
  const t = timer()
  if (t && t.actId === id) finishTimer()
  run('UPDATE activities SET archived = 1 WHERE id = ?', id)
}

// ---------- cronômetro ----------
export function addSession(actId: string, start: number, end: number, manual = false, itemId: number | null = null) {
  if (end - start < 1000) return
  run('INSERT INTO sessions (act_id, start, end, manual, item_id) VALUES (?, ?, ?, ?, ?)', actId, Math.round(start), Math.round(end), manual ? 1 : 0, itemId)
}
/** Só uma atividade conta por vez. Devolve a atividade em conflito, se houver. */
export function startTimer(actId: string, finishCurrent = false, itemId: number | null = null): { ok: boolean; conflict?: Activity } {
  const acts = activities()
  if (!acts.some((a) => a.id === actId && !a.archived)) throw new Error('Atividade não encontrada.')
  const t = timer()
  if (t && t.actId === actId && (t.itemId ?? null) === itemId) { resumeTimer(); return { ok: true } }
  if (t) {
    const cur = acts.find((a) => a.id === t.actId)
    if (cur && !finishCurrent) return { ok: false, conflict: cur }
    finishTimer()
  }
  setKv('timer', { actId, segStart: Date.now(), acc: 0, itemId })
  return { ok: true }
}
export function pauseTimer(): boolean {
  const t = timer()
  if (!t || !t.segStart) return false
  const now = Date.now()
  addSession(t.actId, t.segStart, now, false, t.itemId ?? null)
  setKv('timer', { ...t, segStart: null, acc: t.acc + (now - t.segStart) })
  return true
}
export function resumeTimer(): boolean {
  const t = timer()
  if (!t || t.segStart) return false
  setKv('timer', { ...t, segStart: Date.now() })
  return true
}
/** Fecha a sessão e devolve o tempo total dela em ms (ou -1 se não havia cronômetro). */
export function finishTimer(): number {
  const t = timer()
  if (!t) return -1
  const now = Date.now()
  let ms = t.acc
  if (t.segStart) { ms += now - t.segStart; addSession(t.actId, t.segStart, now, false, t.itemId ?? null) }
  setKv('timer', null)
  return ms
}

// ---------- rotina do dia ----------
export const routine = (day?: string) => (day ? all('SELECT * FROM routine WHERE day = ?', day) : all('SELECT * FROM routine')).map(toRoutine)
  .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : (a.atMin ?? 9999) - (b.atMin ?? 9999) || a.id - b.id))
const validDay = (d: unknown): d is string => d === 'template' || (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
export function addRoutine(r: { day: string; actId: string; note?: string; atMin?: number | null; planMin?: number }): RoutineItem {
  if (!validDay(r.day)) throw new Error('Dia inválido.')
  if (!activities().some((a) => a.id === r.actId && !a.archived)) throw new Error('Escolha uma atividade.')
  const at = typeof r.atMin === 'number' && r.atMin >= 0 && r.atMin < 1440 ? Math.round(r.atMin) : null
  const plan = Math.max(5, Math.min(720, Math.round(r.planMin ?? 30)))
  const res = run('INSERT INTO routine (day, act_id, note, at_min, plan_min) VALUES (?, ?, ?, ?, ?)', r.day, r.actId, (r.note || '').trim().slice(0, 120), at, plan)
  return toRoutine(all('SELECT * FROM routine WHERE id = ?', Number(res.lastInsertRowid))[0])
}
export const setRoutineDone = (id: number, done: boolean) => { run('UPDATE routine SET done = ? WHERE id = ?', done ? 1 : 0, id) }
export function deleteRoutine(id: number) {
  const t = timer()
  if (t && t.itemId === id) finishTimer()
  run('DELETE FROM routine WHERE id = ?', id)
}
/** Copia os itens de um dia (ou da rotina padrão) para outro. Com `replace`, o destino é esvaziado antes. */
export function copyRoutine(from: string, to: string, replace = false): number {
  if (!validDay(from) || !validDay(to) || from === to) throw new Error('Dia inválido.')
  const items = routine(from)
  if (replace) run('DELETE FROM routine WHERE day = ?', to)
  for (const i of items) run('INSERT INTO routine (day, act_id, note, at_min, plan_min) VALUES (?, ?, ?, ?, ?)', to, i.actId, i.note, i.atMin, i.planMin)
  return items.length
}

// ---------- agenda e alarmes ----------
export function addEvent(e: { title: string; start: number; end?: number; notes?: string; remindMin?: number | null }): CalEvent {
  const title = e.title.trim().slice(0, 120)
  if (!title) throw new Error('O compromisso precisa de um título.')
  if (!Number.isFinite(e.start)) throw new Error('Data ou horário inválido.')
  const end = e.end && e.end > e.start ? e.end : e.start + 3600000
  const remind = e.remindMin === null ? null : Math.max(0, Math.min(10080, e.remindMin ?? 15))
  const r = run('INSERT INTO events (title, start, end, notes, remind_min) VALUES (?, ?, ?, ?, ?)', title, e.start, end, (e.notes || '').slice(0, 500), remind)
  eventsHook()
  return toEvent(all('SELECT * FROM events WHERE id = ?', Number(r.lastInsertRowid))[0])
}
export function deleteEvent(id: number) {
  const row = all('SELECT google_id FROM events WHERE id = ?', id)[0]
  // se o compromisso também existe no Google, a exclusão entra na fila da sincronização
  if (row?.google_id) setKv('gcalDeletes', [...gcalDeletes(), row.google_id])
  run('DELETE FROM events WHERE id = ?', id)
  eventsHook()
}

// ---------- Google Agenda (dados; a conversa com o Google fica em gcal.ts) ----------
let eventsHook: () => void = () => {}
export const setEventsHook = (fn: () => void) => { eventsHook = fn }
export const gcalDeletes = () => kv<string[]>('gcalDeletes', [])
export const setGcalDeletes = (ids: string[]) => setKv('gcalDeletes', ids)
export const gcalStatus = () => kv<{ lastSync: number; error: string }>('gcalStatus', { lastSync: 0, error: '' })
export const setGcalStatus = (s: { lastSync: number; error: string }) => setKv('gcalStatus', s)
export const googleCreds = () => ({ clientId: kv('gClientId', ''), clientSecret: secret('gClientSecret'), refresh: secret('gRefresh') })
export const setGoogleRefresh = (token: string) => setSecret('gRefresh', token)
export const unsyncedEvents = (now: number) => all('SELECT * FROM events WHERE google_id IS NULL AND end > ? ORDER BY start', now).map(toEvent)
export const setGoogleId = (id: number, gid: string) => { run('UPDATE events SET google_id = ? WHERE id = ?', gid, id) }
/** Ao desconectar, os compromissos ficam no Ninho, só deixam de estar ligados ao Google. */
export function unlinkGoogle() {
  run('UPDATE events SET google_id = NULL')
  setKv('gcalDeletes', [])
  setSecret('gRefresh', '')
  setGcalStatus({ lastSync: 0, error: '' })
}
export type RemoteEvent = { id: string; title: string; start: number; end: number; notes: string; remindMin: number | null }
/** Traz para o banco o que está no Google dentro de [from, to): cria, atualiza e remove. */
export function applyRemote(remote: RemoteEvent[], from: number, to: number, now: number) {
  const seen = new Set<string>()
  for (const r of remote) {
    seen.add(r.id)
    const title = r.title.slice(0, 120), notes = r.notes.slice(0, 500)
    const past = r.remindMin !== null && r.start - r.remindMin * 60000 <= now ? 1 : 0
    const cur = all('SELECT * FROM events WHERE google_id = ?', r.id)[0]
    if (cur) {
      if (cur.title === title && cur.start === r.start && cur.end === r.end && cur.notes === notes && cur.remind_min === r.remindMin) continue
      const moved = cur.start !== r.start || cur.remind_min !== r.remindMin
      run('UPDATE events SET title = ?, start = ?, end = ?, notes = ?, remind_min = ?, notified = ? WHERE id = ?', title, r.start, r.end, notes, r.remindMin, moved ? past : cur.notified, cur.id)
      continue
    }
    // um compromisso local igual (mesmo título e horário) é ligado em vez de duplicado
    const twin = all('SELECT id FROM events WHERE google_id IS NULL AND title = ? AND start = ?', title, r.start)[0]
    if (twin) { run('UPDATE events SET google_id = ? WHERE id = ?', r.id, twin.id); continue }
    run('INSERT INTO events (title, start, end, notes, remind_min, notified, google_id) VALUES (?, ?, ?, ?, ?, ?, ?)', title, r.start, r.end, notes, r.remindMin, past, r.id)
  }
  for (const row of all('SELECT id, google_id FROM events WHERE google_id IS NOT NULL AND start >= ? AND start < ?', from, to)) {
    if (!seen.has(row.google_id)) run('DELETE FROM events WHERE id = ?', row.id)
  }
}

// ---------- consumo do Pio ----------
const monthKey = () => new Date().toISOString().slice(0, 7)
export function usage() {
  const u = kv('usage', { month: monthKey(), input: 0, output: 0, requests: 0 })
  return u.month === monthKey() ? u : { month: monthKey(), input: 0, output: 0, requests: 0 }
}
export function addUsage(input: number, output: number) {
  const u = usage()
  setKv('usage', { month: u.month, input: u.input + input, output: u.output + output, requests: u.requests + 1 })
}
export function addAlarm(a: { label?: string; at: number }): Alarm {
  if (!Number.isFinite(a.at)) throw new Error('Horário inválido.')
  const r = run('INSERT INTO alarms (label, at) VALUES (?, ?)', (a.label || 'Alarme').trim().slice(0, 120) || 'Alarme', a.at)
  return toAlarm(all('SELECT * FROM alarms WHERE id = ?', Number(r.lastInsertRowid))[0])
}
export const deleteAlarm = (id: number) => { run('DELETE FROM alarms WHERE id = ?', id) }

/** Lembretes e alarmes que venceram; marca-os como entregues. */
export function dueNotices(now: number): { title: string; body: string }[] {
  const out: { title: string; body: string }[] = []
  for (const e of all('SELECT * FROM events WHERE notified = 0 AND remind_min IS NOT NULL AND start - remind_min * 60000 <= ? AND end > ?', now, now - 3600000).map(toEvent)) {
    const mins = Math.round((e.start - now) / 60000)
    const when = new Date(e.start).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    out.push({ title: e.title, body: mins > 0 ? 'Às ' + when + ' — faltam ' + mins + ' min.' : 'Agora, às ' + when + '.' })
    run('UPDATE events SET notified = 1 WHERE id = ?', e.id)
  }
  for (const a of all('SELECT * FROM alarms WHERE fired = 0 AND at <= ?', now).map(toAlarm)) {
    out.push({ title: 'Alarme', body: a.label })
    run('UPDATE alarms SET fired = 1 WHERE id = ?', a.id)
  }
  return out
}

/** Remove a chave de API guardada por versões anteriores: o Pio não a usa mais. */
export const dropLegacy = () => { run("DELETE FROM kv WHERE k = 'apiKey'") }

// ---------- conversa ----------
export function addChat(who: 'me' | 'pio', text: string, cards: Card[] = []): ChatMsg {
  const ts = Date.now()
  const r = run('INSERT INTO chat (who, text, cards, ts) VALUES (?, ?, ?, ?)', who, text, JSON.stringify(cards), ts)
  return { id: Number(r.lastInsertRowid), who, text, cards, ts }
}
export function updateChatCards(id: number, cards: Card[]) {
  run('UPDATE chat SET cards = ? WHERE id = ?', JSON.stringify(cards), id)
}
export const clearChat = () => { run('DELETE FROM chat') }

// ---------- ajustes ----------
export function setSettings(s: { claudePath?: string; model?: string; mailHost?: string; mailPort?: number; mailUser?: string; mailPass?: string; gClientId?: string; gClientSecret?: string }) {
  if (typeof s.gClientId === 'string') setKv('gClientId', s.gClientId.trim())
  if (typeof s.gClientSecret === 'string') setSecret('gClientSecret', s.gClientSecret.trim())
  if (typeof s.claudePath === 'string') setKv('claudePath', s.claudePath.trim())
  if (typeof s.model === 'string' && s.model.trim()) setKv('model', s.model.trim())
  if (typeof s.mailPass === 'string') setSecret('mailPass', s.mailPass.replace(/\s+/g, ''))
  const m = mailConf()
  if (typeof s.mailHost === 'string') m.host = s.mailHost.trim()
  if (typeof s.mailPort === 'number' && s.mailPort > 0) m.port = s.mailPort
  if (typeof s.mailUser === 'string') m.user = s.mailUser.trim()
  setKv('mail', m)
}

import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createHash, randomBytes } from 'node:crypto'
import { app, shell } from 'electron'
import * as store from './store'

/**
 * Sincronização de mão dupla com a agenda principal do Google.
 * Ordem de cada rodada: exclusões pendentes → trazer do Google → enviar o que é novo aqui.
 * Sem internet, as mudanças ficam no banco e seguem na rodada seguinte.
 */

// Em desenvolvimento os endereços podem ser trocados (testes); no app instalado, nunca.
const dev = (name: string, real: string) => (!app.isPackaged && process.env[name]) || real
const AUTH = dev('NINHO_GOOGLE_AUTH', 'https://accounts.google.com/o/oauth2/v2/auth')
const TOKEN = dev('NINHO_GOOGLE_TOKEN', 'https://oauth2.googleapis.com/token')
const API = dev('NINHO_GOOGLE_API', 'https://www.googleapis.com/calendar/v3')
const SCOPE = 'https://www.googleapis.com/auth/calendar.events'
const EVENTS = '/calendars/primary/events'
const DAY = 86400000

const b64 = (b: Buffer) => b.toString('base64url')
let access: { token: string; exp: number } | null = null
let onChange: () => void = () => {}
export const setOnChange = (fn: () => void) => { onChange = fn }
export const connected = () => !!store.googleCreds().refresh

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch(TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) })
  const j: any = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(j.error_description || j.error || 'Falha na autorização do Google.'), { code: j.error })
  return j as { access_token: string; expires_in: number; refresh_token?: string }
}

async function accessToken(): Promise<string> {
  if (access && access.exp > Date.now() + 60000) return access.token
  const c = store.googleCreds()
  if (!c.refresh) throw new Error('A conta Google não está conectada.')
  try {
    const t = await tokenRequest({ client_id: c.clientId, client_secret: c.clientSecret, refresh_token: c.refresh, grant_type: 'refresh_token' })
    access = { token: t.access_token, exp: Date.now() + t.expires_in * 1000 }
    return access.token
  } catch (e: any) {
    if (e.code === 'invalid_grant') {
      store.setGoogleRefresh('')
      throw new Error('A autorização do Google expirou. Conecte a conta de novo em Ajustes.')
    }
    throw e
  }
}

async function api(method: string, path: string, body?: unknown, retry = true): Promise<any> {
  const res = await fetch(API + path, {
    method,
    headers: { authorization: 'Bearer ' + (await accessToken()), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined
  })
  if (res.status === 401 && retry) { access = null; return api(method, path, body, false) }
  if (method === 'DELETE' && (res.status === 404 || res.status === 410)) return null // já não existia
  if (!res.ok) {
    const j: any = await res.json().catch(() => ({}))
    throw new Error('Google Agenda: ' + (j.error?.message || 'erro ' + res.status))
  }
  return res.status === 204 ? null : res.json()
}

const page = (msg: string) => `<!doctype html><meta charset="utf-8"><title>Ninho</title><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#161824;color:#e8e6f0;font:18px system-ui,sans-serif"><p>${msg}</p>`

/** Abre o navegador para o usuário autorizar e recebe o código em um endereço local temporário. */
export async function connect(): Promise<string> {
  const c = store.googleCreds()
  if (!c.clientId || !c.clientSecret) throw new Error('Preencha o ID do cliente e a chave secreta antes de conectar.')
  const verifier = b64(randomBytes(32))
  const state = b64(randomBytes(16))
  const { code, redirect } = await new Promise<{ code: string; redirect: string }>((resolve, reject) => {
    let redirect = ''
    const srv = createServer((req, res) => {
      const u = new URL(req.url || '/', 'http://127.0.0.1')
      if (u.pathname !== '/') { res.writeHead(404).end(); return }
      const code = u.searchParams.get('code')
      const ok = !!code && u.searchParams.get('state') === state
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(page(ok ? 'Tudo certo. Pode fechar esta aba e voltar ao Ninho.' : 'Não foi possível conectar. Volte ao Ninho e tente de novo.'))
      clearTimeout(timer)
      srv.close()
      if (ok) resolve({ code: code!, redirect })
      else reject(new Error(u.searchParams.get('error') === 'access_denied' ? 'A autorização foi recusada.' : 'A resposta do Google não pôde ser validada.'))
    })
    const timer = setTimeout(() => { srv.close(); reject(new Error('O tempo para autorizar acabou. Tente de novo.')) }, 180000)
    srv.on('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      redirect = 'http://127.0.0.1:' + (srv.address() as AddressInfo).port
      const q = new URLSearchParams({
        client_id: c.clientId, redirect_uri: redirect, response_type: 'code', scope: SCOPE, state,
        code_challenge: b64(createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256',
        access_type: 'offline', prompt: 'consent'
      })
      shell.openExternal(AUTH + '?' + q)
    })
  })
  const t = await tokenRequest({ client_id: c.clientId, client_secret: c.clientSecret, code, code_verifier: verifier, redirect_uri: redirect, grant_type: 'authorization_code' })
  if (!t.refresh_token) throw new Error('O Google não devolveu a autorização permanente. Tente conectar de novo.')
  store.setGoogleRefresh(t.refresh_token)
  access = { token: t.access_token, exp: Date.now() + t.expires_in * 1000 }
  await syncNow()
  const err = store.gcalStatus().error
  return err ? 'Conta conectada, mas a primeira sincronização falhou: ' + err : 'Conta conectada e agenda sincronizada.'
}

export function disconnect() {
  access = null
  store.unlinkGoogle()
  onChange()
}

const stripHtml = (s: string) => s.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim()
const when = (v: any): number => (v?.dateTime ? Date.parse(v.dateTime) : v?.date ? new Date(v.date + 'T00:00').getTime() : NaN)

async function doSync() {
  const now = Date.now()
  // 1. exclusões feitas no Ninho
  let pending = store.gcalDeletes()
  for (const id of pending.slice()) {
    await api('DELETE', EVENTS + '/' + encodeURIComponent(id))
    pending = pending.filter((x) => x !== id)
    store.setGcalDeletes(pending)
  }
  // 2. o que está no Google: de ontem até 90 dias à frente
  const from = now - DAY, to = now + 90 * DAY
  const remote: store.RemoteEvent[] = []
  let token = ''
  for (let i = 0; i < 6; i++) {
    const q = new URLSearchParams({ timeMin: new Date(from).toISOString(), timeMax: new Date(to).toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '250' })
    if (token) q.set('pageToken', token)
    const r = await api('GET', EVENTS + '?' + q)
    const def = (r.defaultReminders || []).find((x: any) => x.method === 'popup')
    for (const e of r.items || []) {
      const start = when(e.start), end = when(e.end)
      if (e.status === 'cancelled' || !e.id || !Number.isFinite(start)) continue
      const own = (e.reminders?.overrides || []).find((x: any) => x.method === 'popup')
      remote.push({
        id: e.id, title: e.summary || '(sem título)', start, end: Number.isFinite(end) && end > start ? end : start + 3600000,
        notes: stripHtml(e.description || ''),
        remindMin: own ? Math.min(10080, own.minutes) : e.reminders?.useDefault && def ? Math.min(10080, def.minutes) : null
      })
    }
    token = r.nextPageToken || ''
    if (!token) break
  }
  store.applyRemote(remote, from, to, now)
  // 3. o que foi criado no Ninho e ainda não está no Google
  for (const ev of store.unsyncedEvents(now)) {
    const r = await api('POST', EVENTS, {
      summary: ev.title, description: ev.notes || undefined,
      start: { dateTime: new Date(ev.start).toISOString() }, end: { dateTime: new Date(ev.end).toISOString() },
      reminders: { useDefault: false, overrides: ev.remindMin === null ? [] : [{ method: 'popup', minutes: ev.remindMin }] }
    })
    if (r?.id) store.setGoogleId(ev.id, r.id)
  }
}

let running: Promise<void> | null = null
let again = false
/** Roda uma sincronização (ou espera a que já está rodando). Nunca lança: o erro fica no status. */
export function syncNow(): Promise<void> {
  if (!connected()) return Promise.resolve()
  if (running) { again = true; return running }
  running = (async () => {
    do {
      again = false
      try {
        await doSync()
        store.setGcalStatus({ lastSync: Date.now(), error: '' })
      } catch (e: any) {
        const msg = /fetch failed|ENOTFOUND|ECONN|network/i.test(String(e?.message)) ? 'Sem conexão com o Google agora. Tento de novo em alguns minutos.' : String(e?.message || e)
        store.setGcalStatus({ lastSync: store.gcalStatus().lastSync, error: msg })
        again = false
      }
    } while (again)
  })().finally(() => { running = null; onChange() })
  return running
}

let kickTimer: ReturnType<typeof setTimeout> | undefined
/** Chamado quando um compromisso muda no Ninho: sincroniza logo em seguida. */
export function kick() {
  if (!connected()) return
  clearTimeout(kickTimer)
  kickTimer = setTimeout(() => { syncNow() }, 600)
}

export function start() {
  store.setEventsHook(kick)
  syncNow()
  setInterval(() => { syncNow() }, 5 * 60000)
}

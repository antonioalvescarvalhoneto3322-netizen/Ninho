import { useCallback, useEffect, useRef, useState } from 'react'
import type { Activity, AppState } from '../../shared/types'
import { clock, dayKey, fmt, itemMs, liveSegs, timerMs } from '../../shared/time'
import { AvatarPix, Icon, type Confirm, type Ctx, type View } from './ui'
import { Home } from './Home'
import { ActivityView } from './ActivityView'
import { Reports } from './Reports'
import { Routine } from './Routine'
import { Agenda } from './Agenda'
import { Pio } from './Pio'
import { AvatarEditor } from './AvatarEditor'
import { Settings } from './Settings'
import { ActivityForm } from './ActivityForm'

const NAV: [View, string, string][] = [
  ['home', 'Início', 'home'], ['routine', 'Rotina', 'list'], ['reports', 'Relatórios', 'chart'], ['agenda', 'Agenda', 'calendar'],
  ['pio', 'Pio', 'chat'], ['avatar', 'Avatar', 'user'], ['settings', 'Ajustes', 'gear']
]

function chime() {
  try {
    const ac = new AudioContext()
    ;[660, 880].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain()
      o.type = 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0.0001, ac.currentTime + i * 0.22)
      g.gain.exponentialRampToValueAtTime(0.18, ac.currentTime + i * 0.22 + 0.03)
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + i * 0.22 + 0.5)
      o.connect(g).connect(ac.destination)
      o.start(ac.currentTime + i * 0.22); o.stop(ac.currentTime + i * 0.22 + 0.55)
    })
  } catch { /* sem áudio: o aviso visual basta */ }
}

export function App() {
  const [st, setSt] = useState<AppState | null>(null)
  const [view, setView] = useState<View>('home')
  const [selId, setSelId] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now())
  const [toast, setToast] = useState('')
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [form, setForm] = useState<{ a: Activity | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const say = useCallback((text: string) => {
    clearTimeout(toastTimer.current)
    setToast(text)
    toastTimer.current = setTimeout(() => setToast(''), 3600)
  }, [])

  useEffect(() => {
    window.ninho.get().then(setSt)
    const offState = window.ninho.onState(setSt)
    const offNotice = window.ninho.onNotice((n) => { chime(); say(n.title + ' — ' + n.body) })
    return () => { offState(); offNotice() }
  }, [say])

  const running = !!st?.timer?.segStart
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), running ? 1000 : 20000)
    setNow(Date.now())
    return () => clearInterval(iv)
  }, [running])

  const act = useCallback(async (name: string, payload?: unknown) => {
    try { setSt(await window.ninho.act(name, payload)); setNow(Date.now()) }
    catch (e: any) { say(String(e?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')) }
  }, [say])

  const go = useCallback((v: View, id?: string) => { setView(v); setSelId(id ?? null) }, [])

  const ask = useCallback((text: string) => {
    const q = text.trim()
    setView('pio'); setSelId(null)
    if (!q || busy) return
    setBusy(true)
    window.ninho.ask(q).then(setSt).catch(() => say('Não consegui falar com o Pio agora.')).finally(() => { setBusy(false); setNow(Date.now()) })
  }, [busy, say])

  if (!st) return null

  const byId = Object.fromEntries(st.activities.map((a) => [a.id, a]))
  const tAct = st.timer ? byId[st.timer.actId] : null
  const startActivity = (a: Activity, itemId?: number) => {
    // começar uma atividade que está na rotina de hoje conta o tempo para o item dela
    if (itemId === undefined) {
      const today = dayKey(Date.now())
      const cur = st.timer && st.timer.actId === a.id ? st.routine.find((r) => r.id === st.timer!.itemId) : undefined
      itemId = (cur ?? st.routine.find((r) => r.day === today && r.actId === a.id && !r.done))?.id
    }
    if (st.timer && tAct && (tAct.id !== a.id || (st.timer.itemId ?? null) !== (itemId ?? null))) {
      setConfirm({
        title: 'Uma atividade por vez',
        body: tAct.emoji + ' ' + tAct.name + ' ainda está com o cronômetro aberto. Quer finalizar essa sessão e começar ' + a.name + '?',
        yes: 'Finalizar e iniciar', no: 'Continuar em ' + tAct.name,
        onYes: () => { act('startTimer', { actId: a.id, finishCurrent: true, itemId }); say('Sessão de ' + tAct.name + ' guardada. Boa ' + a.name + '!') }
      })
      return
    }
    act('startTimer', { actId: a.id, itemId })
    say(a.emoji + ' ' + a.name + ' iniciada. No seu ritmo.')
  }

  const finish = () => {
    const t = st.timer
    if (!t || !tAct) return
    const item = t.itemId != null ? st.routine.find((r) => r.id === t.itemId && !r.done) : undefined
    if (!item) {
      const ms = timerMs(t, Date.now())
      act('finishTimer')
      say('Sessão guardada · ' + fmt(ms) + ' em ' + tAct.name)
      return
    }
    setConfirm({
      title: 'Pausar ou concluir?',
      body: tAct.emoji + ' ' + tAct.name + ' está na sua rotina de hoje. Se pausar, o tempo fica congelado e continua de onde parou quando você voltar. Se concluir, ela é marcada como feita.',
      yes: 'Concluir', no: 'Voltar', alt: 'Pausar',
      onAlt: () => {
        act('finishTimer')
        say(tAct.name + ' pausada em ' + clock(itemMs(liveSegs(st.sessions, st.timer, Date.now()), item.id)) + '.')
      },
      onYes: async () => {
        await act('finishTimer')
        await act('setRoutineDone', { id: item.id, done: true })
        say(tAct.emoji + ' ' + tAct.name + ' concluída. Bom trabalho.')
      }
    })
  }

  const ctx: Ctx = { st, now, busy, act, ask, go, say, confirm: setConfirm, editActivity: (a) => setForm({ a }), startActivity, finish }
  const onboard = !st.profile.onboarded
  const sel = selId && byId[selId] && !byId[selId].archived ? byId[selId] : null
  const cur: View = onboard ? 'avatar' : view === 'activity' && !sel ? 'home' : view
  const day = Math.max(1, Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(st.profile.since).setHours(0, 0, 0, 0)) / 86400000) + 1)

  return (
    <div className="app">
      {!onboard && (
        <nav className="side" aria-label="Navegação principal">
          <div className="row">
            <AvatarPix avatar={st.avatar} size={48} />
            <div className="who grow">
              <div className="brand pixel-font">ninho</div>
              <div className="small muted ellipsis">{st.profile.name ? st.profile.name + ' · dia ' + day : 'dia ' + day + ' da jornada'}</div>
            </div>
          </div>
          <div className="nav">
            {NAV.map(([v, label, icon]) => (
              <button key={v} onClick={() => go(v)} aria-current={cur === v ? 'page' : undefined} aria-label={label}>
                <Icon name={icon} /><span>{label}</span>
              </button>
            ))}
          </div>
        </nav>
      )}
      <main className="main">
        <div className="page">
          {st.timer && tAct && !onboard && !(cur === 'activity' && sel?.id === tAct.id) && (
            <div className="nowbar row wrap fade" role="status">
              <span className={'dot' + (st.timer.segStart ? ' on' : '')} style={{ background: tAct.color }} />
              <span aria-hidden="true" style={{ fontSize: 22 }}>{tAct.emoji}</span>
              <b className="grow">{tAct.name} <span className="muted" style={{ fontWeight: 400 }}>· {st.timer.segStart ? 'em andamento' : 'pausado'}</span></b>
              <span className="pixel-font num" style={{ fontSize: 22 }}>{clock(st.timer.itemId != null ? itemMs(liveSegs(st.sessions, st.timer, now), st.timer.itemId) : timerMs(st.timer, now))}</span>
              <button className="btn" onClick={() => go('activity', tAct.id)}>Abrir</button>
            </div>
          )}
          {cur === 'home' && <Home ctx={ctx} />}
          {cur === 'activity' && sel && <ActivityView ctx={ctx} a={sel} />}
          {cur === 'routine' && <Routine ctx={ctx} />}
          {cur === 'reports' && <Reports ctx={ctx} />}
          {cur === 'agenda' && <Agenda ctx={ctx} />}
          {cur === 'pio' && <Pio ctx={ctx} />}
          {cur === 'avatar' && <AvatarEditor ctx={ctx} onboard={onboard} />}
          {cur === 'settings' && <Settings ctx={ctx} />}
        </div>
      </main>

      {form && <ActivityForm ctx={ctx} a={form.a} close={() => setForm(null)} />}
      {confirm && (
        <div className="overlay" style={{ zIndex: 30 }}>
          <div className="dialog fade" role="alertdialog" aria-modal="true" aria-label={confirm.title} style={{ maxWidth: 420 }}>
            <h2 style={{ fontSize: 20 }}>{confirm.title}</h2>
            <p style={{ color: '#c3c1d4' }}>{confirm.body}</p>
            <div className="row wrap" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => setConfirm(null)}>{confirm.no}</button>
              {confirm.alt && <button className="btn soft" onClick={() => { const c = confirm; setConfirm(null); c.onAlt?.() }}>{confirm.alt}</button>}
              <button className="btn primary" autoFocus onClick={() => { const c = confirm; setConfirm(null); c.onYes() }}>{confirm.yes}</button>
            </div>
          </div>
        </div>
      )}
      {toast && <div className="toast fade" role="status">{toast}</div>}
    </div>
  )
}

import { app, BrowserWindow, ipcMain, Menu, nativeImage, Notification, shell, Tray } from 'electron'
import { join } from 'node:path'
import type { Card, Notice } from '../shared/types'
import * as store from './store'
import { askPio } from './agent'
import { testMail } from './mail'
import * as gcal from './gcal'

// datas e horários dos campos seguem o formato brasileiro (dia/mês, 24h)
app.commandLine.appendSwitch('lang', 'pt-BR')

let win: BrowserWindow | null = null
let tray: Tray | null = null
let quitting = false

const iconPath = () => join(app.getAppPath(), 'resources', 'icon.png')
const push = () => win?.webContents.send('state', store.getState())

function createWindow() {
  win = new BrowserWindow({
    width: 1240, height: 860, minWidth: 380, minHeight: 560,
    backgroundColor: '#161824', title: 'Ninho', icon: iconPath(), autoHideMenuBar: true, show: false,
    webPreferences: { preload: join(__dirname, '../preload/index.js'), contextIsolation: true, nodeIntegration: false }
  })
  win.once('ready-to-show', () => win?.show())
  // fechar a janela mantém o Ninho na bandeja, para lembretes e alarmes continuarem tocando
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); win?.hide() } })
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' } })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(__dirname, '../renderer/index.html'))
}

function showWindow() {
  if (!win) createWindow()
  win!.show()
  win!.focus()
}

function createTray() {
  try {
    tray = new Tray(nativeImage.createFromPath(iconPath()).resize({ width: 20, height: 20 }))
    tray.setToolTip('Ninho')
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Abrir o Ninho', click: showWindow },
      { type: 'separator' },
      { label: 'Sair', click: () => { quitting = true; app.quit() } }
    ]))
    tray.on('click', showWindow)
  } catch {
    tray = null // sem bandeja neste sistema: fechar a janela encerra o app
    quitting = true
  }
}

/** Confere a cada 15 s se algum lembrete ou alarme venceu. */
function startScheduler() {
  const tick = () => {
    let due: Notice[] = []
    try { due = store.dueNotices(Date.now()) } catch { return }
    for (const n of due) {
      if (Notification.isSupported()) {
        const note = new Notification({ title: n.title, body: n.body, icon: iconPath() })
        note.on('click', showWindow)
        note.show()
      }
      win?.webContents.send('notice', n)
    }
    if (due.length) push()
  }
  tick()
  setInterval(tick, 15000)
}

/** Ações que a interface pode pedir. O agente usa as mesmas funções do banco. */
const actions: Record<string, (p: any) => void> = {
  setProfile: (p) => store.setProfile(p),
  setAvatar: (p) => store.setAvatar(p),
  saveActivity: (p) => { store.saveActivity(p) },
  archiveActivity: (p) => store.archiveActivity(String(p)),
  startTimer: (p) => { store.startTimer(String(p.actId), !!p.finishCurrent, typeof p.itemId === 'number' ? p.itemId : null) },
  addRoutine: (p) => { store.addRoutine(p) },
  setRoutineDone: (p) => store.setRoutineDone(Number(p.id), !!p.done),
  deleteRoutine: (p) => store.deleteRoutine(Number(p)),
  copyRoutine: (p) => { store.copyRoutine(String(p.from), String(p.to), !!p.replace) },
  pauseTimer: () => { store.pauseTimer() },
  resumeTimer: () => { store.resumeTimer() },
  finishTimer: () => { store.finishTimer() },
  addEvent: (p) => { store.addEvent(p) },
  deleteEvent: (p) => store.deleteEvent(Number(p)),
  addAlarm: (p) => { store.addAlarm(p) },
  deleteAlarm: (p) => store.deleteAlarm(Number(p)),
  clearChat: () => store.clearChat(),
  setSettings: (p) => store.setSettings(p),
  confirmCard: (p) => {
    const msg = store.chat(200).find((m) => m.id === Number(p.msgId))
    const card: Card | undefined = msg?.cards[Number(p.index)]
    if (!msg || !card || card.type !== 'confirm' || card.done) return
    if (p.accept) {
      if (card.action.kind === 'deleteEvent') store.deleteEvent(card.action.id)
      if (card.action.kind === 'deleteAlarm') store.deleteAlarm(card.action.id)
      if (card.action.kind === 'archiveActivity') store.archiveActivity(card.action.id)
    }
    card.done = true
    card.label = (p.accept ? 'Confirmado · ' : 'Mantido · ') + card.label
    store.updateChatCards(msg.id, msg.cards)
  }
}

let busy = false
function registerIpc() {
  ipcMain.handle('get', () => store.getState())
  ipcMain.handle('act', (_e, name: string, payload: unknown) => {
    const fn = Object.prototype.hasOwnProperty.call(actions, name) ? actions[name] : null
    if (!fn) throw new Error('Ação desconhecida: ' + name)
    fn(payload)
    return store.getState()
  })
  ipcMain.handle('ask', async (_e, text: string) => {
    const q = String(text || '').trim().slice(0, 2000)
    if (!q || busy) return store.getState()
    busy = true
    try {
      store.addChat('me', q)
      push()
      const r = await askPio(q)
      store.addChat('pio', r.text, r.cards)
    } finally {
      busy = false
    }
    return store.getState()
  })
  ipcMain.handle('testMail', () => testMail())
  ipcMain.handle('google', async (_e, cmd: string) => {
    try {
      if (cmd === 'connect') return await gcal.connect()
      if (cmd === 'disconnect') { gcal.disconnect(); return 'Conta Google desconectada. Os compromissos continuam no Ninho.' }
      await gcal.syncNow()
      return store.gcalStatus().error || 'Agenda sincronizada.'
    } catch (e: any) {
      return String(e?.message || e)
    } finally {
      push()
    }
  })
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', showWindow)
  app.whenReady().then(() => {
    app.setAppUserModelId('app.ninho.desktop')
    store.openStore()
    store.dropLegacy()
    registerIpc()
    createWindow()
    createTray()
    startScheduler()
    gcal.setOnChange(push)
    gcal.start()
    app.on('activate', showWindow)
  })
  app.on('before-quit', () => { quitting = true })
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
}

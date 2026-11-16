import { contextBridge, ipcRenderer } from 'electron'
import type { AppState, NinhoApi, Notice } from '../shared/types'

const api: NinhoApi = {
  get: () => ipcRenderer.invoke('get'),
  act: (name, payload) => ipcRenderer.invoke('act', name, payload),
  ask: (text) => ipcRenderer.invoke('ask', text),
  testMail: () => ipcRenderer.invoke('testMail'),
  google: (cmd) => ipcRenderer.invoke('google', cmd),
  onState: (cb) => {
    const h = (_e: unknown, s: AppState) => cb(s)
    ipcRenderer.on('state', h)
    return () => { ipcRenderer.removeListener('state', h) }
  },
  onNotice: (cb) => {
    const h = (_e: unknown, n: Notice) => cb(n)
    ipcRenderer.on('notice', h)
    return () => { ipcRenderer.removeListener('notice', h) }
  }
}

contextBridge.exposeInMainWorld('ninho', api)

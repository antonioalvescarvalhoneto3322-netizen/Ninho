export type Avatar = {
  skin: string; hair: string; hairColor: string; face: string
  cloth: string; clothColor: string; acc: string; extra: string; bg: string
}
export type Activity = { id: string; name: string; emoji: string; color: string; archived: boolean }
export type Session = { id: number; actId: string; start: number; end: number; manual: boolean; itemId: number | null }
export type Timer = { actId: string; segStart: number | null; acc: number; itemId?: number | null } | null
/** Um item da rotina de um dia. `day` é AAAA-MM-DD, ou 'template' para a rotina padrão. */
export type RoutineItem = { id: number; day: string; actId: string; note: string; atMin: number | null; planMin: number; done: boolean }
export type CalEvent = {
  id: number; title: string; start: number; end: number; notes: string
  remindMin: number | null; notified: boolean; google: boolean
}
export type Alarm = { id: number; label: string; at: number; fired: boolean }
export type EmailItem = { uid: number; from: string; subject: string; date: number; unread: boolean }
export type Tab = 'day' | 'week' | 'month'

export type ConfirmAction =
  | { kind: 'deleteEvent'; id: number }
  | { kind: 'deleteAlarm'; id: number }
  | { kind: 'archiveActivity'; id: string }

export type Card =
  | { type: 'action'; label: string }
  | { type: 'emails'; title: string; items: EmailItem[] }
  | { type: 'report'; tab: Tab; ref: number }
  | { type: 'event'; event: CalEvent }
  | { type: 'alarm'; alarm: Alarm }
  | { type: 'confirm'; label: string; action: ConfirmAction; done: boolean }

export type ChatMsg = { id: number; who: 'me' | 'pio'; text: string; cards: Card[]; ts: number }

export type Profile = { name: string; onboarded: boolean; since: number; goalMin: number }
export type Settings = {
  claude: { path: string; found: string }
  model: string
  mail: { host: string; port: number; user: string; hasPass: boolean }
  google: { clientId: string; hasSecret: boolean; connected: boolean; lastSync: number; error: string }
  usage: { month: string; input: number; output: number; requests: number }
}
export type AppState = {
  profile: Profile
  avatar: Avatar
  activities: Activity[]
  sessions: Session[]
  timer: Timer
  routine: RoutineItem[]
  events: CalEvent[]
  alarms: Alarm[]
  chat: ChatMsg[]
  settings: Settings
}
export type Notice = { title: string; body: string }

export type NinhoApi = {
  get(): Promise<AppState>
  act(name: string, payload?: unknown): Promise<AppState>
  ask(text: string): Promise<AppState>
  testMail(): Promise<string>
  google(cmd: 'connect' | 'sync' | 'disconnect'): Promise<string>
  onState(cb: (s: AppState) => void): () => void
  onNotice(cb: (n: Notice) => void): () => void
}

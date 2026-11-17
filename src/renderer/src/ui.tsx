import { useMemo, type ReactNode } from 'react'
import type { Activity, AppState, Avatar, NinhoApi } from '../../shared/types'
import { avatarPixels, birdPixels, type Px } from '../../shared/pixel'

declare global { interface Window { ninho: NinhoApi } }

export type View = 'home' | 'routine' | 'activity' | 'reports' | 'agenda' | 'pio' | 'avatar' | 'settings'
export type Confirm = { title: string; body: string; yes: string; no: string; onYes: () => void; alt?: string; onAlt?: () => void }
export type Ctx = {
  st: AppState
  now: number
  busy: boolean
  act: (name: string, payload?: unknown) => Promise<void>
  ask: (text: string) => void
  go: (v: View, selId?: string) => void
  say: (text: string) => void
  confirm: (c: Confirm) => void
  editActivity: (a: Activity | null) => void
  startActivity: (a: Activity, itemId?: number) => void
  /** Encerra o cronômetro. Se ele for de um item da rotina, pergunta antes: pausar ou concluir. */
  finish: () => void
}

function Pixels({ px, w, h, size, bg, label, radius = 0 }: { px: Px[]; w: number; h: number; size: number; bg?: string; label?: string; radius?: number }) {
  return (
    <svg className="pix" width={size} height={(size * h) / w} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges"
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}
      style={{ background: bg, borderRadius: radius }}>
      {px.map((p) => <rect key={p.x + ',' + p.y} x={p.x} y={p.y} width={1.02} height={1.02} fill={p.c} />)}
    </svg>
  )
}
export function AvatarPix({ avatar, size, label }: { avatar: Avatar; size: number; label?: string }) {
  const px = useMemo(() => avatarPixels(avatar), [avatar])
  return <Pixels px={px} w={16} h={16} size={size} bg={avatar.bg} radius={Math.round(size * 0.27)} label={label} />
}
const BIRD = birdPixels()
export function Bird({ size }: { size: number }) {
  return <Pixels px={BIRD} w={10} h={9} size={size} />
}

const paths: Record<string, ReactNode> = {
  home: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></>,
  chart: <><path d="M5 20V11" /><path d="M12 20V5" /><path d="M19 20v-6" /></>,
  list: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></>,
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  back: <path d="M15 6l-6 6 6 6" />,
  next: <path d="M9 6l6 6-6 6" />,
  send: <><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></>,
  edit: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  check: <path d="M5 13l4 4L19 7" />,
  bell: <><path d="M6 17V11a6 6 0 0112 0v6l2 2H4z" /><path d="M10 21h4" /></>,
  trash: <><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" /></>,
  shuffle: <><path d="M3 7h4l10 10h4" /><path d="M3 17h4l3-3" /><path d="M14 10l3-3h4" /><path d="M18 4l3 3-3 3" /><path d="M18 14l3 3-3 3" /></>
}
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}>
      {paths[name]}
    </svg>
  )
}

export const tint = (color: string) => color + '2e'
export function EmojiBubble({ emoji, color, size }: { emoji: string; color: string; size: number }) {
  return <span aria-hidden="true" className="bubble-emoji" style={{ width: size, height: size, background: tint(color), fontSize: size * 0.53, borderRadius: size * 0.31 }}>{emoji}</span>
}

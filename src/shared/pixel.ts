import type { Avatar } from './types'

export const PALETTE = ['#a99be0', '#e3b094', '#9cc5a1', '#8fb8de', '#dba0b4', '#d9c58f', '#86c5c0', '#b9b3cc', '#c9a0dc', '#e0a58a']
export const COLOR_NAMES = ['lavanda', 'pêssego', 'sálvia', 'céu', 'rosa antigo', 'areia', 'água', 'névoa', 'lilás', 'argila']
export const EMOJIS = ['🏋️', '🎓', '💼', '📚', '🎮', '💤', '🧘', '🏃', '🎨', '🎵', '🍳', '🧹', '💻', '✍️', '📖', '🌱', '🚶', '🛒', '🧠', '☕', '🐾', '🎬', '🚴', '🫖']
export const ACCENT = '#b3a4e0'

type Opt = [string, string]
export const AVATAR_OPTS = {
  skin: ['#f6d7bd', '#e8b996', '#c98e68', '#9a6645', '#6b4430'],
  hairColor: ['#2b2530', '#5a3a2a', '#a0633a', '#d9b36c', '#b8b5c8', '#a98bd6', '#e59aa8', '#6fa8a0'],
  bg: ['#2a2e45', '#3a3352', '#2c3f3c', '#4a3a3a', '#33405a'],
  hair: [['curto', 'Curto'], ['longo', 'Longo'], ['espetado', 'Espetado'], ['coque', 'Coque'], ['cacheado', 'Cacheado'], ['franja', 'Franja'], ['careca', 'Sem cabelo']] as Opt[],
  face: [['calmo', 'Calmo'], ['feliz', 'Feliz'], ['sereno', 'Sereno'], ['surpreso', 'Surpreso'], ['piscando', 'Piscando']] as Opt[],
  cloth: [['camiseta', 'Camiseta'], ['moletom', 'Moletom'], ['listrada', 'Listrada'], ['jaqueta', 'Jaqueta']] as Opt[],
  acc: [['nenhum', 'Nenhum'], ['oculos', 'Óculos'], ['fones', 'Fones'], ['bone', 'Boné'], ['cachecol', 'Cachecol'], ['flor', 'Flor']] as Opt[],
  extra: [['nenhum', 'Nenhum'], ['bochechas', 'Bochechas coradas'], ['sardas', 'Sardas'], ['estrelas', 'Estrelinhas']] as Opt[]
}

export const DEFAULT_AVATAR: Avatar = {
  skin: '#e8b996', hair: 'curto', hairColor: '#5a3a2a', face: 'feliz', cloth: 'moletom',
  clothColor: '#a99be0', acc: 'nenhum', extra: 'bochechas', bg: '#2a2e45'
}

export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.max(0, Math.min(255, v + amt))
  return '#' + ((1 << 24) + (c(n >> 16) << 16) + (c((n >> 8) & 255) << 8) + c(n & 255)).toString(16).slice(1)
}

export type Px = { x: number; y: number; c: string }

function painter() {
  const m = new Map<string, Px>()
  const p = (x: number, y: number, c: string) => { m.set(x + ',' + y, { x, y, c }) }
  const r = (x1: number, x2: number, y: number, c: string) => { for (let x = x1; x <= x2; x++) p(x, y, c) }
  return { p, r, out: () => Array.from(m.values()) }
}

/** Avatar em grade 16×16, montado em camadas (pele, roupa, rosto, cabelo, acessório). */
export function avatarPixels(a: Avatar): Px[] {
  const { p, r, out } = painter()
  const sk = a.skin, hc = a.hairColor, cc = a.clothColor, dk = '#2a2433', mc = shade(sk, -70)
  if (a.extra === 'estrelas') { p(1, 2, '#f1e3a6'); p(14, 5, '#f1e3a6'); p(14, 0, '#fff4c9'); p(1, 9, '#f1e3a6'); p(0, 5, '#fff4c9') }
  for (let y = 3; y <= 10; y++) r(4, 11, y, sk)
  p(3, 6, sk); p(3, 7, sk); p(12, 6, sk); p(12, 7, sk)
  r(7, 8, 11, shade(sk, -22))
  for (let y = 12; y <= 15; y++) r(3, 12, y, cc)
  for (let y = 13; y <= 15; y++) { p(2, y, cc); p(13, y, cc) }
  if (a.cloth === 'camiseta') r(7, 8, 12, sk)
  if (a.cloth === 'moletom') { const h = shade(cc, -24); r(5, 10, 12, h); p(6, 13, '#f2eef8'); p(9, 13, '#f2eef8'); r(6, 9, 15, h) }
  if (a.cloth === 'listrada') { const l = shade(cc, 45); r(7, 8, 12, sk); r(2, 13, 13, l); r(2, 13, 15, l) }
  if (a.cloth === 'jaqueta') { const h = shade(cc, -30); for (let y = 12; y <= 15; y++) r(7, 8, y, '#ece8f4'); p(6, 12, h); p(9, 12, h); p(6, 13, h); p(9, 13, h) }
  const smile = () => { p(6, 8, mc); r(7, 8, 9, mc); p(9, 8, mc) }
  if (a.face === 'calmo') { p(6, 6, dk); p(9, 6, dk); r(7, 8, 9, mc) }
  if (a.face === 'feliz') { p(6, 6, dk); p(9, 6, dk); smile() }
  if (a.face === 'sereno') { r(5, 6, 6, dk); r(9, 10, 6, dk); smile() }
  if (a.face === 'surpreso') { p(6, 6, dk); p(9, 6, dk); r(7, 8, 8, dk); r(7, 8, 9, dk) }
  if (a.face === 'piscando') { p(6, 6, dk); r(9, 10, 6, dk); smile() }
  if (a.extra === 'bochechas') { p(5, 8, '#e79aa0'); p(10, 8, '#e79aa0') }
  if (a.extra === 'sardas') { const f = shade(sk, -40); p(5, 7, f); p(10, 7, f); p(4, 8, f); p(11, 8, f) }
  const h = a.hair
  if (h !== 'careca') { r(4, 11, 2, hc); r(3, 12, 3, hc); p(3, 4, hc); p(12, 4, hc) }
  if (h === 'curto') { p(4, 4, hc); p(11, 4, hc); p(3, 5, hc); p(12, 5, hc) }
  if (h === 'longo') { p(4, 4, hc); p(11, 4, hc); for (let y = 5; y <= 12; y++) { p(3, y, hc); p(12, y, hc) } for (let y = 9; y <= 12; y++) { p(2, y, hc); p(13, y, hc) } }
  if (h === 'espetado') { p(4, 1, hc); p(6, 1, hc); p(8, 1, hc); p(10, 1, hc); p(5, 0, hc); p(9, 0, hc) }
  if (h === 'coque') { r(7, 8, 0, hc); r(6, 9, 1, hc); p(4, 4, hc); p(11, 4, hc) }
  if (h === 'cacheado') { r(5, 10, 1, hc); r(3, 12, 2, hc); r(2, 13, 3, hc); p(2, 4, hc); p(4, 4, hc); p(11, 4, hc); p(13, 4, hc); p(2, 5, hc); p(3, 5, hc); p(12, 5, hc); p(13, 5, hc); p(2, 6, hc); p(13, 6, hc) }
  if (h === 'franja') { r(4, 11, 4, hc); p(3, 5, hc); p(12, 5, hc); p(4, 5, hc); p(11, 5, hc) }
  if (a.acc === 'oculos') { const g = '#5b6aa0'; r(5, 10, 5, g); p(5, 6, g); p(7, 6, g); p(8, 6, g); p(10, 6, g); r(5, 10, 7, g); p(4, 6, g); p(11, 6, g) }
  if (a.acc === 'fones') { const g = '#8fb8de'; r(4, 11, 1, g); for (let y = 2; y <= 4; y++) { p(3, y, g); p(12, y, g) } for (let y = 5; y <= 8; y++) { p(2, y, g); p(3, y, g); p(12, y, g); p(13, y, g) } }
  if (a.acc === 'bone') { r(5, 10, 1, cc); r(4, 11, 2, cc); r(3, 12, 3, cc); r(3, 14, 4, shade(cc, -34)) }
  if (a.acc === 'cachecol') { const s = cc === '#d9c58f' ? '#dba0b4' : '#d9c58f'; r(5, 10, 11, s); r(4, 11, 12, s); p(9, 13, s); p(9, 14, s) }
  if (a.acc === 'flor') { const f = '#f0a8b8'; p(11, 1, f); p(10, 2, f); p(12, 2, f); p(11, 3, f); p(11, 2, '#f4dc8a') }
  return out()
}

/** O Pio: um passarinho de 10×9 pixels. */
export function birdPixels(accent = ACCENT): Px[] {
  const { p, r, out } = painter()
  const b = accent, w = shade(accent, -45), l = '#ece8f4', k = '#e3b094'
  r(3, 6, 0, b); r(2, 7, 1, b); r(1, 8, 2, b); r(1, 8, 3, b); r(0, 8, 4, b); r(0, 8, 5, b); r(1, 7, 6, b); r(2, 6, 7, b)
  r(4, 7, 4, l); r(3, 7, 5, l); r(3, 6, 6, l); r(1, 2, 4, w); r(1, 3, 5, w); p(6, 2, '#2a2433'); p(9, 3, k); p(3, 8, k); p(5, 8, k)
  return out()
}

// Gera resources/icon.png (o Pio em pixel art) sem dependências externas.
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'

const SIZE = 256
const CELL = 20
const bg = [0x23, 0x25, 0x40]
const B = [0xb3, 0xa4, 0xe0], W = [0x86, 0x77, 0xb3], L = [0xec, 0xe8, 0xf4], K = [0xe3, 0xb0, 0x94], D = [0x2a, 0x24, 0x33]
const grid = Array.from({ length: 9 }, () => Array(10).fill(null))
const r = (x1, x2, y, c) => { for (let x = x1; x <= x2; x++) grid[y][x] = c }
r(3, 6, 0, B); r(2, 7, 1, B); r(1, 8, 2, B); r(1, 8, 3, B); r(0, 8, 4, B); r(0, 8, 5, B); r(1, 7, 6, B); r(2, 6, 7, B)
r(4, 7, 4, L); r(3, 7, 5, L); r(3, 6, 6, L); r(1, 2, 4, W); r(1, 3, 5, W)
grid[2][6] = D; grid[3][9] = K; grid[8][3] = K; grid[8][5] = K

const ox = (SIZE - 10 * CELL) / 2, oy = (SIZE - 9 * CELL) / 2, R = 56
const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1))
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0
  for (let x = 0; x < SIZE; x++) {
    // quadrado de cantos arredondados
    const cx = Math.max(R - x, x - (SIZE - 1 - R), 0), cy = Math.max(R - y, y - (SIZE - 1 - R), 0)
    const inside = cx * cx + cy * cy <= R * R
    const gx = Math.floor((x - ox) / CELL), gy = Math.floor((y - oy) / CELL)
    const c = (gy >= 0 && gy < 9 && gx >= 0 && gx < 10 && grid[gy][gx]) || bg
    const i = y * (SIZE * 4 + 1) + 1 + x * 4
    raw[i] = c[0]; raw[i + 1] = c[1]; raw[i + 2] = c[2]; raw[i + 3] = inside ? 255 : 0
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body))
  return Buffer.concat([len, body, sum])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0); ihdr.writeUInt32BE(SIZE, 4); ihdr[8] = 8; ihdr[9] = 6
mkdirSync('resources', { recursive: true })
writeFileSync('resources/icon.png', Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))
]))
console.log('resources/icon.png gerado')

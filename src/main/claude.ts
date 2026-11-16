import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'

/**
 * Localiza o Claude Code instalado no computador. Apps abertos pelo sistema nem sempre
 * herdam o PATH do terminal, então também olhamos nas pastas de instalação mais comuns.
 */
let cache: { key: string; at: number; found: string } | null = null

export function findClaude(custom: string): string {
  if (cache && cache.key === custom && Date.now() - cache.at < 30000) return cache.found
  const win = process.platform === 'win32'
  const names = win ? ['claude.exe', 'claude.cmd'] : ['claude']
  const home = homedir()
  const dirs = [
    ...(process.env.PATH || '').split(delimiter),
    join(home, '.local', 'bin'), join(home, '.claude', 'local'), join(home, '.npm-global', 'bin'),
    '/usr/local/bin', '/opt/homebrew/bin',
    ...(win ? [join(process.env.APPDATA || '', 'npm'), join(process.env.LOCALAPPDATA || '', 'Programs', 'claude')] : [])
  ].filter(Boolean)
  let found = custom && existsSync(custom) ? custom : ''
  for (const d of dirs) {
    if (found) break
    for (const n of names) if (existsSync(join(d, n))) { found = join(d, n); break }
  }
  cache = { key: custom, at: Date.now(), found }
  return found
}

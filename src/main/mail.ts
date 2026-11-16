import { ImapFlow } from 'imapflow'
import { simpleParser } from 'mailparser'
import type { EmailItem } from '../shared/types'
import { mailConf, secret } from './store'

/** Leitura de email por IMAP. Somente leitura: nada é enviado, movido ou apagado. */
export type MailQuery = { from?: string; subject?: string; text?: string; sinceDays?: number; unreadOnly?: boolean; limit?: number }

export const mailReady = () => !!mailConf().user && !!secret('mailPass')

async function withInbox<T>(fn: (c: ImapFlow) => Promise<T>): Promise<T> {
  const conf = mailConf()
  const pass = secret('mailPass')
  if (!conf.user || !pass) throw new Error('A conta de email ainda não foi configurada em Ajustes.')
  const client = new ImapFlow({ host: conf.host, port: conf.port, secure: true, auth: { user: conf.user, pass }, logger: false })
  await client.connect()
  try {
    const lock = await client.getMailboxLock('INBOX', { readOnly: true })
    try { return await fn(client) } finally { lock.release() }
  } finally {
    await client.logout().catch(() => {})
  }
}

export async function searchMail(q: MailQuery): Promise<EmailItem[]> {
  const limit = Math.max(1, Math.min(30, q.limit ?? 15))
  const days = Math.max(1, Math.min(365, q.sinceDays ?? 30))
  return withInbox(async (c) => {
    const query: Record<string, unknown> = { since: new Date(Date.now() - days * 86400000) }
    if (q.from) query.from = q.from
    if (q.subject) query.subject = q.subject
    if (q.text) query.text = q.text
    if (q.unreadOnly) query.seen = false
    const found = await c.search(query, { uid: true })
    const uids = (found || []).slice(-limit)
    if (!uids.length) return []
    const items: EmailItem[] = []
    for await (const m of c.fetch(uids.join(','), { envelope: true, flags: true, internalDate: true }, { uid: true })) {
      const f = m.envelope?.from?.[0]
      const date = m.envelope?.date ?? m.internalDate
      items.push({
        uid: m.uid,
        from: f ? (f.name ? f.name + ' <' + f.address + '>' : f.address || '') : '',
        subject: m.envelope?.subject || '(sem assunto)',
        date: date ? new Date(date).getTime() : 0,
        unread: !(m.flags && m.flags.has('\\Seen'))
      })
    }
    return items.sort((a, b) => b.date - a.date)
  })
}

export async function readMail(uid: number): Promise<{ from: string; subject: string; date: string; body: string }> {
  return withInbox(async (c) => {
    // BODY.PEEK: ler pelo Pio não marca a mensagem como lida
    const m = await c.fetchOne(String(uid), { source: true }, { uid: true })
    if (!m || !m.source) throw new Error('Mensagem não encontrada.')
    const p = await simpleParser(m.source)
    const body = (p.text || '').replace(/\n{3,}/g, '\n\n').trim()
    return {
      from: p.from?.text || '',
      subject: p.subject || '(sem assunto)',
      date: p.date ? p.date.toISOString() : '',
      body: body.length > 6000 ? body.slice(0, 6000) + '\n[…mensagem cortada]' : body
    }
  })
}

export async function testMail(): Promise<string> {
  try {
    const n = await withInbox(async (c) => (c.mailbox && typeof c.mailbox === 'object' ? c.mailbox.exists : 0))
    return 'Conexão feita. A caixa de entrada tem ' + n + ' mensagens.'
  } catch (e: any) {
    const msg = String(e?.responseText || e?.message || e)
    return 'Não consegui conectar: ' + msg
  }
}

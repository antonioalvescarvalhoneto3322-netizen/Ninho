import { useState } from 'react'
import type { Ctx } from './ui'

const MODELS: [string, string][] = [
  ['claude-opus-5-5', 'Opus 5.5 — mais capaz'],
  ['claude-sonnet-5-5', 'Sonnet 5.5 — equilíbrio'],
  ['claude-haiku-5-5', 'Haiku 5.5 — mais rápido e econômico']
]

export function Settings({ ctx }: { ctx: Ctx }) {
  const s = ctx.st.settings
  const [apiKey, setApiKey] = useState('')
  const [host, setHost] = useState(s.mail.host)
  const [port, setPort] = useState(String(s.mail.port))
  const [user, setUser] = useState(s.mail.user)
  const [pass, setPass] = useState('')
  const [test, setTest] = useState('')
  const [testing, setTesting] = useState(false)
  const g = s.google
  const [gId, setGId] = useState(g.clientId)
  const [gSecret, setGSecret] = useState('')
  const [gMsg, setGMsg] = useState('')
  const [gBusy, setGBusy] = useState(false)
  const nf = (n: number) => n.toLocaleString('pt-BR')
  const google = async (cmd: 'connect' | 'sync' | 'disconnect') => {
    setGBusy(true)
    if (cmd === 'connect') {
      await ctx.act('setSettings', { gClientId: gId, ...(gSecret ? { gClientSecret: gSecret } : {}) })
      setGSecret('')
      setGMsg('Abri o navegador. Entre na sua conta Google e autorize o Ninho…')
    }
    setGMsg(await window.ninho.google(cmd))
    setGBusy(false)
  }

  const saveKey = async () => { await ctx.act('setSettings', { apiKey }); setApiKey(''); ctx.say(apiKey.trim() ? 'Chave guardada.' : 'Chave removida.') }
  const saveMail = async () => {
    await ctx.act('setSettings', { mailHost: host, mailPort: Number(port) || 993, mailUser: user, ...(pass ? { mailPass: pass } : {}) })
    setPass('')
    setTesting(true); setTest('Testando a conexão…')
    setTest(await window.ninho.testMail())
    setTesting(false)
  }
  const dropMail = async () => { await ctx.act('setSettings', { mailUser: '', mailPass: '' }); setUser(''); setTest(''); ctx.say('Conta de email desconectada.') }

  return (
    <section className="col fade" style={{ gap: 20 }}>
      <header className="col" style={{ gap: 6 }}>
        <h1>Ajustes</h1>
        <p className="muted">Tudo fica guardado só neste computador. Chave e senha são cifradas pelo cofre do sistema.</p>
      </header>

      <div className="card col">
        <h2>Agente Pio</h2>
        <p className="small muted">O Pio usa a API da Anthropic. Crie uma chave em console.anthropic.com e cole aqui. O uso é cobrado na sua conta da API.</p>
        <div className="field">
          <label className="label" htmlFor="apiKey">Chave da API {s.hasApiKey && <span style={{ color: '#c9e3cc' }}>· conectada</span>}</label>
          <div className="row wrap">
            <input id="apiKey" className="grow" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={s.hasApiKey ? '•••••••• (cole outra para trocar)' : 'sk-ant-…'} autoComplete="off" />
            <button className="btn primary" disabled={!apiKey.trim()} onClick={saveKey}>Guardar</button>
            {s.hasApiKey && <button className="btn danger" onClick={async () => { await ctx.act('setSettings', { apiKey: '' }); setApiKey(''); ctx.say('Chave removida.') }}>Remover</button>}
          </div>
        </div>
        <label className="field">
          <span className="label">Modelo</span>
          <select value={s.model} onChange={(e) => ctx.act('setSettings', { model: e.target.value })}>
            {MODELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            {!MODELS.some(([v]) => v === s.model) && <option value={s.model}>{s.model}</option>}
          </select>
        </label>
        <div className="inner col" style={{ gap: 4 }}>
          <div className="label">Consumo do Pio neste mês</div>
          <div className="num"><b>{nf(s.usage.input + s.usage.output)}</b> tokens em {nf(s.usage.requests)} {s.usage.requests === 1 ? 'chamada' : 'chamadas'} <span className="muted">· {nf(s.usage.input)} de entrada, {nf(s.usage.output)} de saída</span></div>
          <div className="small muted">Só o Pio consome tokens; cronômetro, relatórios, agenda e alarmes pelos botões são gratuitos. Uma pergunta pode gerar mais de uma chamada. O valor cobrado aparece no console da Anthropic.</div>
        </div>
      </div>

      <div className="card col">
        <h2>Google Agenda</h2>
        <p className="small muted">
          Sincroniza a agenda do Ninho com a sua agenda principal do Google, nos dois sentidos. O Google exige que você crie as suas próprias
          credenciais uma única vez: em console.cloud.google.com, crie um projeto, ative a “Google Calendar API”, configure a tela de consentimento
          (adicione o seu email como usuário de teste) e crie um “ID do cliente OAuth” do tipo “App para computador”. O passo a passo está no README.
        </p>
        <div className="row wrap">
          <label className="field" style={{ flex: '2 1 260px' }}><span className="label">ID do cliente</span><input value={gId} onChange={(e) => setGId(e.target.value)} placeholder="…apps.googleusercontent.com" autoComplete="off" disabled={g.connected} /></label>
          <label className="field" style={{ flex: '1 1 200px' }}><span className="label">Chave secreta do cliente {g.hasSecret && <span style={{ color: '#c9e3cc' }}>· guardada</span>}</span>
            <input type="password" value={gSecret} onChange={(e) => setGSecret(e.target.value)} placeholder={g.hasSecret ? '••••••••' : 'GOCSPX-…'} autoComplete="off" disabled={g.connected} /></label>
        </div>
        <div className="row wrap">
          {!g.connected && <button className="btn primary" disabled={gBusy || !gId.trim() || (!gSecret && !g.hasSecret)} onClick={() => google('connect')}>Conectar conta Google</button>}
          {g.connected && <button className="btn primary" disabled={gBusy} onClick={() => google('sync')}>Sincronizar agora</button>}
          {g.connected && <button className="btn danger" disabled={gBusy} onClick={() => google('disconnect')}>Desconectar</button>}
          <span className="small muted grow" role="status">{gMsg || (g.connected ? g.error || 'Conectada' + (g.lastSync ? ' · última sincronização ' + new Date(g.lastSync).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '') : '')}</span>
        </div>
      </div>

      <form className="card col" onSubmit={(e) => { e.preventDefault(); saveMail() }}>
        <h2>Email</h2>
        <p className="small muted">
          O Pio lê a sua caixa de entrada por IMAP, somente leitura. No Gmail, ative a verificação em duas etapas e crie uma
          “senha de app” em myaccount.google.com/apppasswords — use essa senha aqui, não a senha normal da conta.
        </p>
        <div className="row wrap">
          <label className="field" style={{ flex: '2 1 220px' }}><span className="label">Servidor IMAP</span><input value={host} onChange={(e) => setHost(e.target.value)} placeholder="imap.gmail.com" /></label>
          <label className="field" style={{ flex: '1 1 90px' }}><span className="label">Porta</span><input value={port} onChange={(e) => setPort(e.target.value)} inputMode="numeric" /></label>
        </div>
        <div className="row wrap">
          <label className="field" style={{ flex: '1 1 220px' }}><span className="label">Endereço de email</span><input type="email" value={user} onChange={(e) => setUser(e.target.value)} placeholder="voce@gmail.com" autoComplete="off" /></label>
          <label className="field" style={{ flex: '1 1 220px' }}><span className="label">Senha de app {s.mail.hasPass && <span style={{ color: '#c9e3cc' }}>· guardada</span>}</span>
            <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder={s.mail.hasPass ? '•••••••• (cole outra para trocar)' : '16 letras'} autoComplete="off" /></label>
        </div>
        <div className="row wrap">
          <button className="btn primary" type="submit" disabled={testing || !user.trim() || (!pass && !s.mail.hasPass)}>Guardar e testar</button>
          {s.mail.hasPass && <button className="btn danger" type="button" onClick={dropMail}>Desconectar</button>}
          <span className="small muted grow" role="status">{test}</span>
        </div>
      </form>

      <div className="card col">
        <h2>Lembretes</h2>
        <p className="small muted">Fechar a janela mantém o Ninho na bandeja do sistema, para os lembretes e alarmes continuarem tocando. Para encerrar de verdade, use “Sair” no ícone da bandeja.</p>
      </div>
    </section>
  )
}

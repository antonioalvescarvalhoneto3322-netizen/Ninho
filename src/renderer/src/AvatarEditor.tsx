import { useEffect, useState, type ReactNode } from 'react'
import type { Avatar } from '../../shared/types'
import { AVATAR_OPTS as O, PALETTE } from '../../shared/pixel'
import { AvatarPix, Icon, type Ctx } from './ui'

const pick = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)]

export function AvatarEditor({ ctx, onboard }: { ctx: Ctx; onboard: boolean }) {
  const { st } = ctx
  const av = st.avatar
  const [name, setName] = useState(st.profile.name)
  // o nome é salvo sozinho, pouco depois de parar de digitar
  useEffect(() => {
    if (name === st.profile.name) return
    const t = setTimeout(() => ctx.act('setProfile', { name }), 350)
    return () => clearTimeout(t)
  }, [name]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: keyof Avatar, v: string) => ctx.act('setAvatar', { [k]: v })
  const swatches = (k: keyof Avatar, list: string[], label: string) => (
    <Group label={label}>
      {list.map((c, i) => <button key={c} className="opt sw" aria-label={label + ' ' + (i + 1)} aria-pressed={av[k] === c} onClick={() => set(k, c)} style={{ background: c }} />)}
    </Group>
  )
  const texts = (k: keyof Avatar, list: [string, string][], label: string) => (
    <Group label={label}>
      {list.map(([v, l]) => <button key={v} className="opt" aria-pressed={av[k] === v} onClick={() => set(k, v)}>{l}</button>)}
    </Group>
  )
  const shuffle = () => ctx.act('setAvatar', {
    skin: pick(O.skin), hair: pick(O.hair)[0], hairColor: pick(O.hairColor), face: pick(O.face)[0], cloth: pick(O.cloth)[0],
    clothColor: pick(PALETTE), acc: pick(O.acc)[0], extra: pick(O.extra)[0], bg: pick(O.bg)
  })
  const done = async () => {
    await ctx.act('setProfile', { name, onboarded: true })
    ctx.go('home')
    if (onboard) ctx.say('Tudo pronto. Que bom ter você aqui.')
  }

  return (
    <section className="col fade" style={{ gap: 22 }}>
      <header className="col" style={{ gap: 6 }}>
        <h1>{onboard ? 'Boas-vindas ao seu ninho' : 'Seu avatar'}</h1>
        <p className="muted" style={{ maxWidth: 620 }}>
          {onboard ? 'Antes de começar, crie o personagem que vai acompanhar a sua jornada. Sem pressa — dá para mudar tudo depois.'
            : 'Mude o visual sempre que quiser. As alterações são salvas automaticamente.'}
        </p>
      </header>
      <div className="row wrap" style={{ gap: 22, alignItems: 'flex-start' }}>
        <div className="card col" style={{ flex: '1 1 260px', alignItems: 'center', gap: 18, padding: 24 }}>
          <AvatarPix avatar={av} size={224} label="Pré-visualização do seu avatar em pixel art" />
          <div className="field" style={{ width: '100%' }}>
            <label className="label" htmlFor="nome">Como podemos te chamar?</label>
            <input id="nome" value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} placeholder="Seu nome ou apelido" autoComplete="off" />
          </div>
          <button className="btn" onClick={shuffle}><Icon name="shuffle" size={16} />Surpreenda-me</button>
          <button className="btn primary" style={{ width: '100%', minHeight: 50, fontSize: 17 }} onClick={done}>{onboard ? 'Começar minha jornada' : 'Concluir'}</button>
        </div>
        <div className="card col" style={{ flex: '999 1 380px', gap: 20, padding: 24 }}>
          {swatches('skin', O.skin, 'Tom de pele')}
          {texts('hair', O.hair, 'Cabelo')}
          {swatches('hairColor', O.hairColor, 'Cor do cabelo')}
          {texts('face', O.face, 'Expressão')}
          {texts('cloth', O.cloth, 'Roupa')}
          {swatches('clothColor', PALETTE, 'Cor da roupa')}
          {texts('acc', O.acc, 'Acessório')}
          {texts('extra', O.extra, 'Detalhe')}
          {swatches('bg', O.bg, 'Fundo')}
        </div>
      </div>
    </section>
  )
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field" role="group" aria-label={label} style={{ gap: 10 }}>
      <div className="label" style={{ letterSpacing: 0.4, textTransform: 'uppercase' }}>{label}</div>
      <div className="opts">{children}</div>
    </div>
  )
}

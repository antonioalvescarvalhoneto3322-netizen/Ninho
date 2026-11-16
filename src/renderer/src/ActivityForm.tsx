import { useState } from 'react'
import type { Activity } from '../../shared/types'
import { COLOR_NAMES, EMOJIS, PALETTE } from '../../shared/pixel'
import { EmojiBubble, type Ctx } from './ui'

export function ActivityForm({ ctx, a, close }: { ctx: Ctx; a: Activity | null; close: () => void }) {
  const [name, setName] = useState(a?.name ?? '')
  const [emoji, setEmoji] = useState(a?.emoji ?? '🌱')
  const [color, setColor] = useState(a?.color ?? PALETTE[ctx.st.activities.length % PALETTE.length])
  const [err, setErr] = useState(false)

  const save = () => {
    if (!name.trim()) { setErr(true); return }
    ctx.act('saveActivity', { id: a?.id, name, emoji, color })
    ctx.say(a ? 'Atividade atualizada.' : (emoji.trim() || '🌱') + ' ' + name.trim() + ' agora faz parte da sua rotina.')
    close()
  }
  const remove = () => {
    if (!a) return
    close()
    ctx.confirm({
      title: 'Excluir ' + a.name + '?',
      body: 'A atividade sai da sua tela inicial. O tempo já registrado continua guardado nos relatórios.',
      yes: 'Excluir', no: 'Manter',
      onYes: () => { ctx.act('archiveActivity', a.id); ctx.go('home'); ctx.say('Atividade removida. O histórico foi preservado.') }
    })
  }

  return (
    <div className="overlay">
      <form className="dialog fade" role="dialog" aria-modal="true" aria-label={a ? 'Editar atividade' : 'Nova atividade'} onSubmit={(e) => { e.preventDefault(); save() }}>
        <div className="row" style={{ gap: 14 }}>
          <EmojiBubble emoji={emoji} color={color} size={64} />
          <h2 style={{ fontSize: 22 }}>{a ? 'Editar atividade' : 'Nova atividade'}</h2>
        </div>
        <div className="field">
          <label className="label" htmlFor="actName">Nome</label>
          <input id="actName" autoFocus value={name} onChange={(e) => { setName(e.target.value); setErr(false) }} placeholder="Ex.: Leitura" autoComplete="off" style={err ? { borderColor: 'var(--danger)' } : undefined} />
          {err && <span role="alert" className="small" style={{ color: 'var(--danger)' }}>Dê um nome para a atividade.</span>}
        </div>
        <div className="field" role="group" aria-label="Emoji">
          <div className="label">Emoji</div>
          <div className="emoji-grid">
            {EMOJIS.map((ch) => <button type="button" key={ch} aria-label={'Emoji ' + ch} aria-pressed={emoji === ch} onClick={() => setEmoji(ch)}>{ch}</button>)}
          </div>
          <div className="row">
            <label className="small muted" htmlFor="actEmoji">ou digite o seu:</label>
            <input id="actEmoji" value={emoji} onChange={(e) => setEmoji(e.target.value.trim().slice(0, 16))} autoComplete="off" style={{ width: 72, textAlign: 'center', fontSize: 22, padding: 4 }} />
          </div>
        </div>
        <div className="field" role="group" aria-label="Cor">
          <div className="label">Cor</div>
          <div className="opts">
            {PALETTE.map((c, i) => <button type="button" key={c} className="opt sw" aria-label={'Cor ' + COLOR_NAMES[i]} aria-pressed={color === c} onClick={() => setColor(c)} style={{ background: c, borderRadius: '50%', borderWidth: 3, backgroundClip: 'padding-box' }} />)}
          </div>
        </div>
        <div className="row wrap" style={{ justifyContent: 'flex-end' }}>
          {a && <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={remove}>Excluir</button>}
          <button type="button" className="btn" onClick={close}>Cancelar</button>
          <button type="submit" className="btn primary">Salvar</button>
        </div>
      </form>
    </div>
  )
}

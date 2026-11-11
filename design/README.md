# Design — Ninho (rotina e controle de tempo)

Cópia do protótipo de design, guardada como referência para a implementação.

- `Main.dc.html` — o protótipo completo (marcação das telas + lógica de exemplo).
  Não roda sozinho: depende do editor de design em que foi criado. Use-o como
  referência de layout, cores, textos e regras.
- `canvas.json` — índice do canvas de design.

## Telas

Criação de avatar (primeiro acesso), Início, Atividade (cronômetro),
Relatórios (dia / semana / mês), Pio (agente) e o formulário de atividade.

## Identidade visual

| Uso | Valor |
| --- | --- |
| Fundo | `#161824` |
| Cartões | `#1f2231` (menu `#1c1f2d`, diálogos `#212435`) |
| Texto | `#e8e6f0`, secundário `#a9a7bd` |
| Destaque | `#b3a4e0` (texto sobre ele: `#1b1a2a`) |
| Cores de atividade | `#a99be0 #e3b094 #9cc5a1 #8fb8de #dba0b4 #d9c58f #86c5c0 #b9b3cc #c9a0dc #e0a58a` |
| Fontes | Nunito (texto), Pixelify Sans (cronômetro e marca) |
| Cantos | 14px em botões, 22–30px em cartões |

## Regras que o protótipo já define

- O tempo é guardado como trechos `{ atividade, início, fim }`; totais de dia,
  semana e mês são calculados recortando esses trechos, então a virada do dia
  não apaga nada.
- O cronômetro guarda o horário de início, não um contador: sobrevive a
  navegação e a recarregar a página.
- Só uma atividade conta por vez; iniciar outra pede confirmação.
- Excluir uma atividade a arquiva: o histórico continua nos relatórios.
- O avatar é uma grade de 16×16 pixels montada em camadas (`avatarMap`).
- O Pio, no protótipo, é um interpretador de palavras-chave (`agent`); na
  versão real ele é substituído por um modelo de IA usando as mesmas ações.

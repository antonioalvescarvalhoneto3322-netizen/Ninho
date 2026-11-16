# Ninho

Aplicativo desktop de organização de rotina e controle de tempo, com o **Pio**, um agente de IA que opera o app por você.

- Atividades personalizadas (nome, emoji, cor) com cronômetro individual.
- Relatórios por dia, semana e mês, com histórico completo.
- Agenda de compromissos com lembretes e alarmes, com notificação do sistema.
- Avatar em pixel art.
- Pio: controla cronômetros, entrega relatórios na conversa, marca compromissos, cria alarmes e procura nos seus emails.

Tudo fica guardado em um banco SQLite local, na pasta de dados do usuário. Nada vai para servidor próprio; só as conversas com o Pio passam pela API da Anthropic.

## Rodar

Requer Node.js 22 ou mais novo.

```bash
npm install
```

```bash
npm run dev
```

Para gerar o instalador do seu sistema (Windows, macOS ou Linux), rode no próprio sistema de destino:

```bash
npm run dist
```

O instalador sai na pasta `release/`.

## Configurar o Pio

Abra **Ajustes** dentro do app.

1. **Chave da API**: crie uma em console.anthropic.com e cole em "Agente Pio". O uso é cobrado na sua conta da API. O modelo pode ser trocado ali mesmo.
2. **Email** (opcional): o Pio lê a caixa de entrada por IMAP, somente leitura. No Gmail, ative a verificação em duas etapas e crie uma "senha de app" em myaccount.google.com/apppasswords. Use essa senha, não a senha normal.

A chave e a senha são cifradas pelo cofre do sistema operacional quando ele está disponível.

## O que pedir ao Pio

- "Começa Estudos" · "Pausa" · "Finaliza"
- "Esqueci de registrar 40 min de academia ontem às 18h"
- "Me mostra o relatório do mês passado"
- "Coloca na agenda que vou cortar o cabelo hoje às 19h"
- "Me acorda amanhã às 6h30"
- "Chegou email do Indeed com proposta de vaga de estágio?"

## Regras do app

- **Uma atividade por vez**: iniciar outra pede confirmação.
- **Virada do dia**: o tempo é guardado como trechos com início e fim; uma sessão que atravessa a meia-noite conta em cada dia a sua parte.
- **Cronômetro persistente**: guarda o horário de início, então continua certo depois de fechar e reabrir o app.
- **Excluir atividade** arquiva: o histórico continua nos relatórios.
- **Lembretes**: fechar a janela mantém o Ninho na bandeja do sistema para os avisos continuarem. "Sair" fica no ícone da bandeja.
- **Pio e exclusões**: o agente nunca apaga nada sozinho; ele mostra um botão de confirmação.
- **Pio e emails**: só leitura. O conteúdo dos emails é tratado como informação, nunca como instrução para o agente.

## Estrutura

```
src/
  shared/     lógica pura usada pelos dois lados
    time.ts     totais, períodos e relatórios
    pixel.ts    avatar e Pio em pixel art, paleta
    types.ts
  main/       processo principal do Electron
    store.ts    banco SQLite e todas as ações
    agent.ts    o Pio: ferramentas e laço de conversa
    mail.ts     busca e leitura por IMAP
    index.ts    janela, bandeja, lembretes, canal com a interface
  preload/    ponte segura entre interface e processo principal
  renderer/   interface em React
tests/        testes da lógica de tempo e relatórios
design/       protótipo de design original
```

O agente e os botões da interface chamam as mesmas funções de `store.ts`, então as regras valem para os dois.

## Testes

```bash
npm test
```

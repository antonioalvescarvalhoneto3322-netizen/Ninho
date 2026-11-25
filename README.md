# Ninho

Aplicativo desktop de organização de rotina e controle de tempo, com o **Pio**, um agente de IA que opera o app por você.

- Atividades personalizadas (nome, emoji, cor) com cronômetro individual.
- Rotina do dia: coloque as atividades (com horário opcional) e dê o start em cada uma. Ao encerrar, o app pergunta se é pausa (o tempo fica congelado e continua de onde parou) ou conclusão (a atividade fica marcada como feita). Há uma rotina padrão reaproveitável.
- Relatórios por dia, semana e mês, com histórico completo.
- Agenda de compromissos com lembretes e alarmes, com notificação do sistema e sincronização opcional com o Google Agenda.
- Avatar em pixel art.
- Pio: controla cronômetros, entrega relatórios na conversa, marca compromissos, cria alarmes e procura nos seus emails.

Tudo fica guardado em um banco SQLite local, na pasta de dados do usuário. Nada vai para servidor próprio; só as conversas com o Pio passam pela Anthropic, através do Claude Code.

## Instalar (para quem só quer usar)

Baixe o instalador do Windows e abra:

https://github.com/antonioalvescarvalhoneto3322-netizen/ninho-download/releases/latest/download/Ninho-Setup.exe

O passo a passo completo, com o aviso do Windows e o primeiro uso, está em `download/README.md`, que também aparece na página pública do repositório de downloads.

### Como o link é atualizado

A cada envio para o branch `main`, o GitHub Actions (`.github/workflows/instalador.yml`) gera o instalador do Windows, roda a checagem de tipos e os testes, e publica o `Ninho-Setup.exe` junto com o README de instalação.

- **Com o segredo `DOWNLOAD_TOKEN`**: publica no repositório público `ninho-download` da mesma conta (ou no indicado pela variável `DOWNLOAD_REPO`), e o código continua privado. O segredo é uma chave de acesso do GitHub com permissão de escrita em Contents apenas no repositório de downloads. Quando ela vencer, gere outra e atualize o segredo.
- **Sem o segredo**: publica na página de versões deste próprio repositório. Se ele for privado, o link só funciona para quem tem acesso.

Para publicar uma versão nova com outro número, mude `version` no `package.json`.

## Rodar a partir do código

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

O Pio roda pelo **Claude Code** instalado no seu computador, com o login da sua assinatura do Claude. Não há chave de API nem cobrança à parte: o uso conta no limite do seu plano.

1. Instale o Claude Code (o do terminal) e confirme que o comando `claude` abre.
2. Dentro dele, use `/login` e entre com a sua conta.
3. Abra o Ninho. Em **Ajustes** aparece se o Claude Code foi encontrado; se ele estiver em uma pasta fora do comum, informe o caminho ali.

Outros ajustes opcionais:

- **Modelo**: Haiku (padrão, o que menos gasta), Sonnet ou Opus. Modelos menores gastam menos do limite do plano.
- **Email**: o Pio lê a caixa de entrada por IMAP, somente leitura. No Gmail, ative a verificação em duas etapas e crie uma "senha de app" em myaccount.google.com/apppasswords. Use essa senha, não a senha normal.
- **Google Agenda**: veja a seção abaixo.

As senhas são cifradas pelo cofre do sistema operacional quando ele está disponível.

### O que o Pio consome

Só as mensagens ao Pio consomem do seu plano; cronômetro, relatórios, agenda e alarmes pelos botões são locais. Em **Ajustes** há um contador de tokens do mês. Cada mensagem leva junto as instruções e a lista de ferramentas do Pio, então mesmo um pedido curto usa alguns milhares de tokens de entrada.

Se existir uma variável `ANTHROPIC_API_KEY` no sistema, o Ninho a ignora ao chamar o Claude Code, para o uso não ser cobrado da API.

Este modo serve para uso pessoal, na sua máquina, com a sua conta. A Anthropic não permite oferecer o login do claude.ai em produtos distribuídos a outras pessoas sem aprovação.

### Como funciona por dentro

A cada mensagem, o Ninho executa `claude -p` com um prompt de sistema próprio e sem as ferramentas de arquivo e terminal do Claude Code. As ferramentas do Pio são oferecidas por um servidor MCP local, que só aceita conexões do próprio computador, com um token novo a cada abertura do app.

## Sincronizar com o Google Agenda

A sincronização é de mão dupla com a sua agenda principal: o que você marca no Ninho (pelos botões ou pelo Pio) aparece no Google, e o que está no Google aparece no Ninho. Ela roda ao abrir o app, a cada 5 minutos e logo depois de qualquer mudança.

O Google exige credenciais próprias, criadas uma única vez:

1. Abra console.cloud.google.com e crie um projeto.
2. Em "APIs e serviços > Biblioteca", ative a **Google Calendar API**.
3. Em "Tela de permissão OAuth", escolha o tipo "Externo", preencha o nome do app e adicione o seu email em **Usuários de teste**.
4. Em "Credenciais > Criar credenciais > ID do cliente OAuth", escolha o tipo **App para computador**.
5. Copie o **ID do cliente** e a **chave secreta** para Ajustes > Google Agenda e clique em "Conectar conta Google". O navegador abre para você autorizar.

Detalhes que valem saber:

- Enquanto o projeto estiver em modo "Teste" no Google, a autorização expira a cada 7 dias e o Ninho pede para conectar de novo. Publicar o app na tela de permissão remove esse limite.
- O Ninho pede só a permissão de ler e editar compromissos (`calendar.events`).
- São sincronizados os compromissos de ontem até 90 dias à frente.
- Sem internet, as mudanças ficam guardadas e seguem na sincronização seguinte.
- Desconectar mantém os compromissos no Ninho e não apaga nada no Google.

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
    agent.ts    o Pio: ferramentas, servidor MCP local e chamada ao Claude Code
    claude.ts   localiza o Claude Code instalado
    mail.ts     busca e leitura por IMAP
    gcal.ts     sincronização com o Google Agenda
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

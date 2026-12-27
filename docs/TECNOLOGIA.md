# WarBaridade — Tecnologia

> **Decisão (branch `TEC`): o jogo roda só no browser. Não há engine nativa.**
> O browser é a plataforma e a engine: HTML5 + Canvas 2D + DOM, em TypeScript.

## 1. Stack — aplicação, API e dados

| Camada | Escolha | Papel |
|---|---|---|
| Plataforma | **Web — navegador desktop/mobile (HTTPS)** | Sem instalação, sem loja de apps, sem build nativo. Abre pelo link, como os city builders de navegador clássicos |
| Front/linguagem | **React + TypeScript + Vite** | React faz a UI em componentes; Vite é a ferramenta de desenvolvimento/build do front (ver nota abaixo). O mesmo TypeScript roda na API com Bun |
| Engine/render 2D | **Canvas 2D do browser** (`requestAnimationFrame`, sprites das artes em `img/`) | Animação dos 6 bichos, aldeia, mapa e batalha. Canvas aguenta o escopo: dezenas de sprites 2D, sem 3D/física pesada |
| UI (telas) | **HTML/CSS (DOM)** | Menu, HUD de recursos, nome da vila, grade de construções, treino dos heróis, ajudantes, diplomacia e relatórios — telas de formulário/lista são DOM, com acessibilidade e responsivo de graça |
| Áudio | **Web Audio API** | Sons-assinatura por espécie, efeitos e a trilha "Ópera de Brinquedo" ([TRILHA-SONORA.md](TRILHA-SONORA.md)), tudo sintetizado, sem arquivos grandes |
| Regras/IA | **Domínio em TypeScript puro, compartilhado front/API** | Economia, tropas, construção, IA dos players e luta de tabuleiro não dependem de Canvas/DOM — a API Bun roda esse mesmo core no servidor |
| API | **TypeScript (HTTP/JSON)** | Produção: função serverless da Vercel (`api/index.ts`) no mesmo deploy do front; dev local: processo Bun (`server/server.ts` na porta 3000). Os endpoints JSON ficam sob `/api/*` (WebSocket autoritativo só na fase 2+, com o PvP real) |
| Dados | **Turso (libSQL/SQLite) via `@libsql/client`** | Banco da API (contas, saves, mundo). Credenciais (`TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN`) só no ambiente da API — nunca no front |
| Save do starter | **Estado da vila na API** (conta do jogador; Turso em produção, arquivo local em dev) | A produção por tempo é calculada no servidor; o cliente envia só alocação/input, nunca o estado inteiro |
| Deploy da aplicação | **Vercel (front estático do Vite)** | CDN HTTPS; build `bun run build`, saída `dist/` |
| Deploy da API | **Vercel (função serverless, mesmo deploy do front)** | `api/index.ts` atende `/api/*` (`maxDuration` 60) reusando o handler de `server/` — sem túnel nem host externo (desde 27/12/2026; antes, API Bun atrás de túnel Cloudflare temporário) |

> **O que é o Vite:** a ferramenta de desenvolvimento e build do front. Ao desenvolver, o servidor do Vite serve os módulos direto ao browser (ES Modules nativos) com recarga rápida só do que mudou (HMR), sem empacotar tudo a cada alteração. Na publicação, `vite build` gera uma pasta estática (`dist/`: HTML, JS, CSS e imagens) — é esse build que a Vercel publica e que a API Bun serve em `GET /`. O Vite não roda na máquina do jogador e não substitui ninguém: **React faz a UI, Vite empacota o front, Bun roda a API**.

## 2. Por que só browser

- **O GDD pede 2D ilustrado e telas de gestão** (aldeia, mapa, diplomacia, preparação/relatório de batalha): DOM + Canvas cobrem isso direto, sem engine 3D.
- **Público família 10+ e sessões mistas** (curtas de gestão + longas de batalha): acesso instantâneo pelo navegador, no PC e no celular, sem download nem loja.
- **MVP em loop completo com IA:** o cliente roda no browser e a API Bun cobre conta/save no starter; Godot/Unity exigiriam engine e exportação para um escopo que o browser já resolve.
- **Custo zero de licença/engine** e pipeline dos PNGs já existentes em `img/`.

## 3. O que fica fora (e por quê)

| Opção | Motivo de não entrar agora |
|---|---|
| Unity / Godot / Unreal | Engine nativa/exportada: foge da decisão "só browser" e adiciona build além do necessário ao MVP 2D |
| App mobile nativo (lojas) | Custo/publicação de loja; o browser responsivo já roda no celular |
| Backend PvP tempo real | Fase 2+ (GDD §11): multiplayer real com servidor autoritativo entra quando houver jogadores reais suficientes — ver §4 |

## 4. API (Bun + Turso) e multiplayer real (fase 2+)

- **API em TypeScript** (HTTP/JSON; WebSocket autoritativo só na fase 2+), **dados no Turso** via `@libsql/client`, **front + API publicados na Vercel no mesmo deploy**. Em produção, quem atende `/api/*` é a função serverless `api/index.ts` (rewrite `/api/:path*` em `vercel.json`); em desenvolvimento, o mesmo handler (`handleApiRequest` em `server/server.ts`) roda no Bun local via `Bun.serve` (`bun run dev`, porta 3000). O Turso só é usado com `NODE_ENV=production` ou `WARBARIDADE_USE_TURSO=1`: sem opt-in o dev usa o arquivo local `data/warbaridade.db`; com o opt-in (como no `.env.local` desta máquina) o dev também fala com o Turso de propósito.
- O domínio em TypeScript puro é compartilhado: o front roda o core no browser; a API roda o mesmo core no servidor.
- No MVP, os players de IA são simulados no cliente e o save é local; com a API no ar (hoje: função Vercel + Turso), eles viram bots do backend e o save vira conta online no Turso, por trás da mesma interface de save.
- O PvP real continua fora do MVP (§11 do GDD): Turso/Vercel são a stack definida para os dados e o deploy — a implementação do multiplayer entra na fase 2+. WebSocket autoritativo, se um dia entrar, pede processo vivo (host contínuo/serviço dedicado); isso é decisão da fase 2+, não do MVP serverless atual.

### Rotas da API (Bun)

| Rota | Resposta |
|---|---|
| `GET /` | **Tela principal do jogo** — em produção, a Vercel serve o front buildado; em dev local, a API Bun serve o `dist/index.html` (não é JSON de status) |
| `/api/*` | Endpoints JSON da API (função serverless na Vercel em produção; processo Bun no dev), com dados no Turso; WebSocket entra na fase 2+ |

Em produção, front e API dividem o mesmo domínio (`warbaridade.vercel.app`): a Vercel serve o estático em `/` e o rewrite `/api/:path*` manda tudo para a função `api/index.ts`, que restaura o caminho real (parâmetro `path`) e chama o mesmo `handleApiRequest` do dev local. Assim tudo fica encapsulado num contrato só: o browser conhece apenas `/` e `/api/*`, cookie de sessão first-party (mesma origem), o token do Turso nunca vai para o front (só nas variáveis de ambiente do projeto Vercel) e o core TS puro fica isolado de render/UI.

## 5. Estrutura prevista do código

```
src/        # front React + Vite (Canvas + DOM) -> build estático na Vercel
  core/     # regras puras compartilhadas: economia, tropas, construção, batalha, IA, save (interface)
  canvas/   # render 2D: aldeia, mapa, batalha, sprite sheets (assets de img/)
  ui/       # telas DOM: menu, HUD, diplomacia, preparação, relatórios, tutorial
  audio/    # Web Audio: sons-assinatura por espécie, efeitos e trilha sonora (musica.ts, instrumentos.ts)
  main.ts   # liga core + canvas + ui (o "engine" é o loop do browser)
tools/artes/ # desenha os prédios e grava em img/predios e em src/canvas/predios-data.ts (node tools/artes/gerar-predios.cjs). Vilões, servos e ajudantes são pinturas prontas em img/pintados, com os tamanhos em src/canvas/pintados-data.ts
server/     # handler compartilhado da API (Bun local + função Vercel): rotas HTTP/JSON, sessão, cliente Turso
api/        # só o adaptador da função serverless (index.ts + rewrite no vercel.json); nada de lógica aqui
```

## 6. Cuidados

- **Responsivo/toque:** Canvas com escala adaptativa; alvos de toque nas telas DOM.
- **Performance:** a luta tem no máximo 12 peças. Se um dia precisar de centenas de sprites/partículas, a camada Canvas pode migrar para PixiJS **sem mudar o core** — o domínio isolado protege essa troca.
- **Estado autoritativo na API:** o cliente envia só o que a pessoa escolheu (qual ajudante vai para qual lugar, qual prédio evoluir, qual terra atacar); o servidor calcula a produção e grava com concorrência otimista por `version` — duas escritas simultâneas não se sobrescrevem em silêncio.
- **Moderação (público 10+):** filtro de nomes da vila no cliente desde o MVP; validação autoritativa no servidor depois.

## 7. Revisão adversarial — corretor e critérios

O starter passa por um corretor adversarial (revisão dura e somente-leitura) antes de ser aceito:

- **Corretor:** DeepSeek V4.1 Flash 1214, OpenCode Go, variante `max` (`opencode-go/deepseek-v4.1-flash#max`).
- **Papel:** conferir a implementação sem editar código, caçar bugs/segurança/quebras de contrato e sugerir mudanças concretas, sempre com `arquivo:linha`.
- **Nota:** 0–100 para o conjunto, com desconto justificado por severidade (segurança de auth/sessão, lógica da vila, serving do `GET /`, integração React, deploy Vercel/Bun e segredos contam mais).
- **Loop:** implementar → corrigir → reenviar ao corretor, por no máximo **5 rodadas** e parando quando a nota for **≥ 90**.
- **Regras da revisão:** nunca imprimir nem commitar o token do Turso ou o conteúdo do `.env.local`; testes da API durante a revisão usam banco local — nada de criar usuários nos dados reais do Turso.
- **Rodada 1 — 62/100 (não aprovado):** sem críticos (auth/Argon2id, SQL parametrizado e core puro foram elogiados), mas com descontos em concorrência read-modify-write, `count` de tropa confiado do cliente, dev gravando no Turso via `.env.local`, rate-limit contornável por IP/nickname, deploy Vercel sem envs documentadas, fome só no início do intervalo, arte do Urso ausente, peso de assets (Pataca de 2 MB) e falta de testes/README operacional.
- **Preferências registradas do corretor:** mutações atômicas/versionadas e servidor autoritativo de fato; isolamento total dev×produção/Turso; abuso limitado por IP **e** conta com teto de custo (Argon2); regras de jogo íntegras no intervalo inteiro; assets leves; cliente que nunca engole erro de save nem ignora `401`; docs de execução/deploy e testes como parte da entrega. As próximas rodadas atualizam esta lista.
- **Rodadas seguintes (24/12/2026):** correções aplicadas e reenviadas ao corretor (86 → 88 → **95/100 APROVADO**). O histórico das rodadas está nas passagens de `ESTADO-DO-PROJETO.md`.

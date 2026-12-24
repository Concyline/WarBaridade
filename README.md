# ⚔️ WarBaridade

![WarBaridade — arte principal](img/key-art-01-principal.jpg)

> **Em busca da batalha perfeita.**
> Estratégia, diplomacia e muita guerra — tudo em um jogo épico e divertido.

**WarBaridade** é um jogo de estratégia medieval em que **todos os bárbaros são animais engraçados** — sem bárbaros humanos, sem gore, com humor slapstick. Cada espécie tem força, custo e velocidade de ataque próprios, como na natureza: **quanto mais forte, mais lento para agir**; e cada espécie tem **1 superpoder único** e um **herói único**, com história, sonho e amigo de dupla.

- **Produção:** https://warbaridade.vercel.app — **PWA instalável** no celular (ícone da coroa; Android: Chrome → *Instalar app*; iPhone: Safari → *Adicionar à Tela de Início*)
- **Versão atual:** `0.2.0` (fonte única em `package.json`, exibida no HUD e nos menus)

## 🎮 Como se joga

- **Começa fraquinho e cresce:** o jogador nomeia sua vila, manda cada **ajudante** para uma construção por turno, evolui os prédios e treina os **seis heróis**. Comida treina Vida, Patacas treinam Força e Madeira treina Guarda.
- **Luta de tabuleiro automática:** arrume de 4 a 6 heróis, escolha o plano de cada um e veja a briga acontecer. Você tem 3 gritos para soltar superpoderes na hora certa. Nenhum golpe erra, e cada herói tem habilidades que saem sozinhas de vez em quando.
- **Vence pela inteligência e união:** vantagem e desvantagem, freguês, alvo cercado, morro, duplas de amigos e alianças derrubam até o mais forte.
- **Moeda:** a **Pataca**, com uma pata de pato carimbada de um lado da moeda.
- **Mundo:** 30 terras num continente que muda a cada temporada, e quatro vilas de **IA** com personalidades diferentes. O jogo anda por turnos: 42 fazem uma temporada, que termina em festa.
- **Placar:** a aba **Placar** (login necessário) ranqueia os jogadores pela pontuação da temporada — terras, Patacas, prédios, heróis e prestígio (`src/core/placar.ts`, endpoint `GET /api/placar`).

## ✨ Decisões já definidas

- Público **família, 10+**; sessões **mistas** (curtas de gestão + longas de batalha/diplomacia).
- Luta **de tabuleiro, automática**: arrumação e planos antes, 3 gritos durante (mudou em 22/12/2026).
- **MVP em loop completo**: vila nomeável, ajudantes trabalhando, heróis lutando, mapa com saque e diplomacia com IA. Império e Rei do Mundo ficam para depois.
- **6 espécies no MVP**: Galinha Guerreira, Ovelha, Coruja, Javali, Lobo e Urso.
- Recursos do MVP: **Patacas, Madeira e Comida** (trazidos pelos seis ajudantes, um por construção ou terra a cada turno). Ao conquistar, os sobreviventes passam ao dominante.
- Predadores e presas em **paz cômica** na mesma vila; derrota **doida e engraçada**, sem perder ninguém: um consolo e 2 turnos de vergonha.
- Traição custa **reputação + retaliação**.
- Direção **2D ilustrada**, com **som-assinatura por espécie**, humor como mecânica e modelo **grátis, sem pay-to-win**.
- **Guia do jogo** em formato de wiki, com busca (menu ou tecla G).
- Tutorial guiado na primeira sessão: nomear → trabalhar → construir → treinar um herói → passar o turno → primeira batalha → falar com um chefe.

## 📄 Documentação do projeto

- **[GDD — Game Design Document](docs/GDD.md)** — pitch, tema, pilares, sistemas, economia, progressão/jornada ao trono, MVP, roadmap e questões abertas.
- **[Pesquisa de similares e diferencial](docs/PESQUISA-SIMILARES.md)** — Clash of Clans, Rise of Kingdoms, Tribal Wars, Forge of Empires e The Battle Cats; o que cada um tem e onde mora o diferencial do WarBaridade.
- **[Artes em `img/`](img/)** — key arts do começo, moedas Pataca (taverna e frente/verso) sprite sheets de movimento dos 6 heróis e as artes dos quatro vilões, dos servos e dos ajudantes (`img/pintados/`), os 38 ícones das habilidades (`img/icones/`), os movimentos das habilidades (`img/habilidades/`), a clareira, os chefes e as vilas da diplomacia (`img/diplomacia/`) e os prédios (feitas por `tools/artes/`).
- **[Trilha sonora](docs/TRILHA-SONORA.md)** — conceito "Ópera de Brinquedo" (ópera de guerra que vira desenho animado), faixas por tela, batalha adaptativa, motivos dos heróis e plano de integração; maquete para ouvir em [docs/trilha-maquete.html](docs/trilha-maquete.html).
- **[Tecnologia](docs/TECNOLOGIA.md)** — decisão da branch `TEC`: só browser (HTML5/Canvas 2D + DOM, React + TypeScript + Vite), sem engine nativa; aplicação na Vercel, API em Bun e dados no Turso (multiplayer real na fase 2+).
- **[Estado do projeto](docs/ESTADO-DO-PROJETO.md)** — arquivo vivo com o andamento e o registro de cada thread.
- **[Banco de dados](docs/BANCO-DE-DADOS.md)** — mapa do esquema SQLite/libSQL (contas, sessões e saves) e as regras de escolha do banco.

## ▶️ Rodando o projeto

Requer [Bun](https://bun.sh) instalado. Na primeira vez:

```bash
cp .env.example .env.local   # ajuste TURSO_* só para produção; no dev o banco é local
bun install
bun run dev                  # API Bun em localhost:3000 + Vite em localhost:5173
```

- Acesse **http://localhost:5173**: crie conta (`nickname` + senha), nomeie sua vila e siga a Cocó, a conselheira do tutorial. O progresso salva na API (banco local em dev: `data/warbaridade.db`).
- **Dev nunca grava no Turso:** as credenciais só valem com `NODE_ENV=production` (deploy da API) ou `WARBARIDADE_USE_TURSO=1` explícito — ver [TECNOLOGIA.md](docs/TECNOLOGIA.md).
- **Build de produção:** `bun run build` gera `dist/`; `bun run start` sobe a API Bun servindo a tela principal em `GET /` e a API em `/api/*`.
- **Deploy:** front estático na **Vercel** (https://warbaridade.vercel.app; build `bun run build`, saída `dist/`). A API Bun roda separada (host contínuo) com `NODE_ENV=production`, Turso via `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN`, `WEB_ORIGIN` = domínio da Vercel e `SESSION_COOKIE_SAMESITE=None`. Em produção, o front chama `/api/*` na **mesma origem** (rewrite em `vercel.json` para a API pública) — login por cookie first-party, sem depender da URL pública no bundle; o destino do rewrite é temporário até a API ganhar host permanente.
- Testes: `bun run test` · typecheck + build: `bun run build`.

## 🚧 Status

Versão `0.2.0` mesclada na `main` (a branch `TEC` foi incorporada via PR #5) e em produção em https://warbaridade.vercel.app: MVP jogável de ponta a ponta — conta, vila, prédios, ajudantes, heróis, mapa, luta de tabuleiro, diplomacia, temporadas, tutorial, **Placar** e **PWA instalável** (mobile-first, com fundos desktop/mobile distintos). Faltam a validação dos números por Áureo, o teste com jogadores, um host permanente para a API Bun e o multiplayer real (fase 2+). O que foi feito em cada etapa está em [ESTADO-DO-PROJETO.md](docs/ESTADO-DO-PROJETO.md).

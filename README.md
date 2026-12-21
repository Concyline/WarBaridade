# ⚔️ WarBaridade

![WarBaridade — arte principal](img/key-art-01-principal.jpg)

> **Em busca da batalha perfeita.**
> Estratégia, diplomacia e muita guerra — tudo em um jogo épico e divertido.

**WarBaridade** é um jogo de estratégia medieval em que **todos os bárbaros são animais engraçados** — sem bárbaros humanos, sem gore, com humor slapstick. Cada espécie tem força, custo e velocidade de ataque próprios, como na natureza: **quanto mais forte, mais lento para atacar**; e cada espécie tem **1 superpoder único**, usado para fazer, do seu jeito atrapalhado, o papel de uma tropa medieval (linha de escudos, arqueiros, flanco, cerco, campeão).

## 🎮 Como se joga

- **Começa fraquinho e cresce:** o jogador nomeia sua vila, constrói e evolui construções — a fantasia central —, faz a tropa **trabalhar** para gerar Patacas/recursos e **lutar** por saque e conquista, até evoluir **Vila → Cidade → Império** e disputar o posto de **Rei do Mundo**.
- **Vence pela inteligência e união:** ninguém vence só na força bruta. Composição de espécies, superpoderes disparados na hora certa (combate híbrido), trabalho coletivo e alianças derrubam até o mais forte.
- **Moeda:** a **Pataca**, com uma pata de pato carimbada de um lado da moeda.
- **Mundo:** multiplayer povoado por **players de IA** com personalidades mistas desde o dia 1 — o mundo nunca está vazio — em temporadas contínuas, até um novo Rei do Mundo ser reconhecido pelo maior domínio (o rei paga imposto periódico; periodicidade e percentual a definir).

## ✨ Decisões já definidas

- Público **família, 10+**; sessões **mistas** (curtas de gestão + longas de batalha/diplomacia).
- Combate **híbrido**: planeja a composição antes e dispara os superpoderes durante a luta.
- **MVP em loop completo**: vila nomeável, tropa trabalhando/lutando, batalha híbrida, mapa com saque e diplomacia simples com IA. Império e Rei do Mundo ficam para depois.
- **6 espécies no MVP**: Galinha Guerreira, Ovelha, Coruja, Javali, Lobo e Urso.
- Recursos do MVP: **Patacas, Madeira e Comida** (a tropa consome comida continuamente; os fortes comem mais). Ao conquistar, todos os sobreviventes passam ao dominante.
- Predadores e presas em **paz cômica** na mesma vila; derrota **doida e engraçada**, com perda de alguns combatentes e fraqueza temporária leve.
- Traição custa **reputação + retaliação**.
- Direção **2D ilustrada**, com **som-assinatura por espécie**, humor como mecânica e modelo **grátis, sem pay-to-win**.
- Tutorial guiado na primeira sessão: nomear → trabalhar → construir → treinar → primeira batalha.

## 📄 Documentação do projeto

- **[GDD — Game Design Document](docs/GDD.md)** — pitch, tema, pilares, sistemas, economia, progressão/jornada ao trono, MVP, roadmap e questões abertas.
- **[Pesquisa de similares e diferencial](docs/PESQUISA-SIMILARES.md)** — Clash of Clans, Rise of Kingdoms, Tribal Wars, Forge of Empires e The Battle Cats; o que cada um tem e onde mora o diferencial do WarBaridade.
- **[Artes em `img/`](img/)** — key arts do começo, moedas Pataca (taverna e frente/verso) e sprite sheets de movimento dos 6 bichos.
- **[Tecnologia](docs/TECNOLOGIA.md)** — decisão da branch `TEC`: só browser (HTML5/Canvas 2D + DOM, React + TypeScript + Vite), sem engine nativa; aplicação na Vercel, API em Bun e dados no Turso (multiplayer real na fase 2+).

## ▶️ Rodando o starter

Requer [Bun](https://bun.sh) instalado. Na primeira vez:

```bash
cp .env.example .env.local   # ajuste TURSO_* só para produção; no dev o banco é local
bun install
bun run dev                  # API Bun em localhost:3000 + Vite em localhost:5173
```

- Acesse **http://localhost:5173**: crie conta (`nickname` + senha), nomeie sua vila e aloque a tropa entre trabalhar, ficar pronta ou reserva. O progresso salva na API (banco local em dev: `data/warbaridade.db`).
- **Dev nunca grava no Turso:** as credenciais só valem com `NODE_ENV=production` (deploy da API) ou `WARBARIDADE_USE_TURSO=1` explícito — ver [TECNOLOGIA.md](docs/TECNOLOGIA.md).
- **Build de produção:** `bun run build` gera `dist/`; `bun run start` sobe a API Bun servindo a tela principal em `GET /` e a API em `/api/*`.
- **Deploy:** front estático na **Vercel** (build `bun run build`, saída `dist/`, `VITE_API_BASE_URL` = URL pública da API) e API Bun separada com `NODE_ENV=production`, Turso via `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN`, `WEB_ORIGIN` = domínio da Vercel e `SESSION_COOKIE_SAMESITE=None`.
- Testes: `bun run test` · typecheck + build: `bun run build`.

## 🚧 Status

Starter jogável na branch `TEC` (login validado na API, vila nomeável, economia por tempo, tropa trabalhando/pronta/reserva e construções evolutivas) — ainda **sem** batalha, mapa, diplomacia, tutorial, treino/tempo de construção e WebSocket: são as próximas fatias do MVP (§11 do GDD). Tecnologia definida (v0.3) — veja §13 do GDD e [TECNOLOGIA.md](docs/TECNOLOGIA.md).

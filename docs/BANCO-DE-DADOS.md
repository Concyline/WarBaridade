# WarBaridade — Mapa do banco de dados

> **Situação em 27/12/2026: Turso em uso de verdade.** Em produção, a função serverless da Vercel
> (`api/index.ts` → `server/server.ts`) acessa este banco pelas variáveis `TURSO_DATABASE_URL`/
> `TURSO_AUTH_TOKEN` do projeto Vercel; no dev local, pelo `.env.local` (ignorado pelo git) com
> `WARBARIDADE_USE_TURSO=1`. `/api/health` confirma com `"storage":"turso"` nos dois ambientes.
> O esquema abaixo é o que `initDb()` cria; o que falta auditar está em
> [Conferência com o Turso](#conferência-com-o-turso).

O banco é SQLite/libSQL, acessado só pela API (`server/db.ts`, com `@libsql/client`). O front nunca fala com ele.

## Qual banco é usado

Decidido em `databaseConfig()` (`server/db.ts:26`), nesta ordem:

| Situação | Banco |
|---|---|
| `DATABASE_URL` definida | O que ela apontar (arquivo local ou Turso) |
| `TURSO_*` definidas **e** (`NODE_ENV=production` ou `WARBARIDADE_USE_TURSO=1`) | Turso |
| `TURSO_*` definidas, sem nenhuma das duas liberações | Arquivo local `data/warbaridade.db` |
| Produção sem banco configurado | A API não sobe (exceto com `ALLOW_LOCAL_DB=1`) |
| Qualquer outro caso | Arquivo local `data/warbaridade.db` |

**Atenção:** ao subir, a API chama `initDb()` (`server/server.ts:41`), que cria as tabelas que faltam e tenta adicionar
a coluna `version`. Ligar o servidor com o Turso ativo, portanto, já pode escrever no banco.

## Diagrama

```mermaid
erDiagram
    users ||--o{ sessions : "tem"
    users ||--o| game_states : "tem uma vila"

    users {
        INTEGER id PK
        TEXT nickname
        TEXT nickname_norm UK
        TEXT password_hash
        TEXT created_at
    }
    sessions {
        TEXT token_hash PK
        INTEGER user_id FK
        TEXT expires_at
        TEXT created_at
    }
    game_states {
        INTEGER user_id PK, FK
        TEXT state_json
        TEXT updated_at
        INTEGER version
    }
```

## Tabelas

Datas são texto ISO 8601 em UTC. Como o formato é fixo, comparar como texto funciona.

### `users` — contas

| Coluna | Tipo | Regras | Conteúdo |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Id da conta |
| `nickname` | TEXT | NOT NULL | Nome como a pessoa digitou |
| `nickname_norm` | TEXT | NOT NULL, UNIQUE | Nome sem espaços nas pontas e em minúsculas; usado no login |
| `password_hash` | TEXT | NOT NULL | Hash Argon2id, nunca a senha |
| `created_at` | TEXT | NOT NULL | Criação da conta |

Índice: automático do UNIQUE em `nickname_norm`. O AUTOINCREMENT também faz o SQLite criar a tabela interna
`sqlite_sequence`.

### `sessions` — logins ativos

| Coluna | Tipo | Regras | Conteúdo |
|---|---|---|---|
| `token_hash` | TEXT | PK | SHA-256 do token; o token em si só existe no cookie |
| `user_id` | INTEGER | NOT NULL, FK → `users.id`, ON DELETE CASCADE | Dono da sessão |
| `expires_at` | TEXT | NOT NULL | Validade: 7 dias após o login |
| `created_at` | TEXT | NOT NULL | Momento do login |

Índices: automático da PK, `idx_sessions_user (user_id)` e `idx_sessions_expires (expires_at)`.
Uma conta pode ter várias sessões (celular e PC).

### `game_states` — o save

| Coluna | Tipo | Regras | Conteúdo |
|---|---|---|---|
| `user_id` | INTEGER | PK, FK → `users.id`, ON DELETE CASCADE | Dono da vila (uma por conta) |
| `state_json` | TEXT | NOT NULL | `GameState` inteiro em JSON |
| `updated_at` | TEXT | NOT NULL | Última gravação |
| `version` | INTEGER | NOT NULL, DEFAULT 1 | Contador de gravações |

Índice: a própria PK (é o rowid da tabela).

O `ON DELETE CASCADE` só funciona com `foreign_keys` ligado na conexão. O código não liga isso, e hoje nenhuma rota
apaga contas. Se um dia houver "excluir conta", confira antes.

## Dentro de `state_json`

O tipo é `GameState` (`src/core/game.ts:114`) e a leitura passa por `parseGameState` (`src/core/game.ts:616`).

| Campo | Conteúdo | Se faltar |
|---|---|---|
| `villageName` | Nome da vila ou `null` | `null` |
| `resources` | Patacas, madeira, comida | Save inválido |
| `troops` | Por espécie: `count`, `working`, `standbyMode` | Save inválido |
| `buildings` | Nível de cada prédio | `barracks` e `housing` viram 1; os outros invalidam o save |
| `lastTickAt` | Última conta de produção | Save inválido |
| `queues` | Filas de obra e treino | Filas vazias |
| `world` | Mapa, IAs, marchas e diplomacia | `ensureWorld` cria outro |
| `ajudantes` | Os seis ajudantes: lugar, hora extra, experiência, montes, cercas e preparo do bando | Criados na hora. A tropa que trabalhava se aposenta e vira experiência deles; treino no Quartel volta em recursos |
| `herois` | Treino e classe de cada herói | Convertido da tropa: 4 camas viram 1 treino |
| `feitos` | Sonhos e amizade das duplas | Tudo no zero |
| `battle` | Luta em andamento: arrumação, planos e gritos do chefe | Nenhuma |
| `tutorial` | Passo do tutorial | Tutorial já feito |
| `ultimoDesfecho` | Resultado da última luta | Nenhum |
| `ultimaJogada` | Id do último pedido que valeu | Nenhum |

O mundo não tem tabela própria: cada conta carrega o seu dentro do save.

## A coluna `version`

É a trava contra duas abas gravando ao mesmo tempo. A API lê o save com a versão e grava com
`UPDATE ... SET version = version + 1 WHERE user_id = ? AND version = ?`. Se nenhuma linha mudou, alguém gravou antes:
a API lê de novo ou responde 409.

Ela conta gravações. **Não** é a versão do formato do save.

## Quem lê e grava

| Função em `server/db.ts` | Tabela | Operação | Chamada por (`server/server.ts`) |
|---|---|---|---|
| `initDb` (63) | todas | CREATE, ALTER | Início do servidor |
| `findUserByNorm` (102) | `users` | SELECT | Cadastro e login |
| `createUser` (118) | `users` | INSERT | Cadastro |
| `createSession` (137) | `sessions` | DELETE das vencidas, INSERT | `startSession` (cadastro e login) |
| `findUserBySessionTokenHash` (156) | `sessions` + `users` | SELECT com JOIN | `sessionUser`, nas rotas com login |
| `deleteSession` (174) | `sessions` | DELETE | Logout |
| `readRawGameState` (192) | `game_states` | SELECT, sem validar | `gameDeps.load` (jogo e aldeia) |
| `readVersionedGameState` (209) | `game_states` | SELECT; cria a vila só se a linha não existe | `mutateGame`, `tickedState` |
| `getGameState` (220) | `game_states` | Usa a função acima | Cadastro (cria o save) e `tickedState` |
| `saveGameStateVersioned` (225) | `game_states` | UPDATE com trava de versão | `gameDeps.save`, `mutateGame`, `tickedState` |
| `createGameState` (239) | `game_states` | INSERT; nunca grava por cima | Só `readVersionedGameState` |

- **Jogo novo:** `/api/jogo` e `/api/aldeia` chegam a `handleGameRequest` (`api/jogo.ts`) por `gameDeps`
  (`server/server.ts:278`), que converte o id de texto para número.
- **Rota antiga:** `mutateGame` (`server/server.ts:233`) atende `PUT /api/game/village` (nome da vila).
- **Leitura da sessão:** `tickedState` (`server/server.ts:248`) só grava a produção se passaram 5 minutos ou mais.

Toda alteração de um save que já existe passa pela trava de versão.

## Save ilegível

Se `state_json` não puder ser lido, a API responde 500 com "Nada foi apagado", não mexe na linha e mantém a sessão.
Vila nova só nasce quando a conta não tem linha em `game_states`. Exceção: se só o campo `world` estiver estragado, a
vila abre e o jogo cria outro mapa.

## Pontos de atenção

1. **`initDb()` não corrige tabelas diferentes.** `CREATE TABLE IF NOT EXISTS` ignora uma tabela que já existe, mesmo com
   outras colunas. Só `version` tem migração.

## Conferência com o Turso

Em uso desde 24/12/2026 (produção via função da Vercel; dev local com opt-in explícito). Conferido **em
funcionamento**: conexão ok (`/api/health` → `"storage":"turso"`), cadastro/login/sessão/save versionado e
placar lendo e gravando no Turso de verdade. Auditoria estrutural fina segue pendente:

- [x] Existem `users`, `sessions` e `game_states` (criadas pelo `initDb()` no boot; uso real confirma)
- [ ] Colunas, tipos, NOT NULL e valores padrão iguais aos daqui
- [x] `game_states.version` existe (save otimista funcionando em produção)
- [ ] Índices `idx_sessions_user` e `idx_sessions_expires`, e UNIQUE em `nickname_norm`
- [ ] Chaves estrangeiras com ON DELETE CASCADE
- [ ] Quantidade de linhas por tabela

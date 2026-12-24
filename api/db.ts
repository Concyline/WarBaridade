import { createClient, type Client } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import {
  createInitialGameState,
  parseGameState,
  type GameState,
} from "../src/core/game.ts";

export interface UserRow {
  id: number;
  nickname: string;
  nicknameNorm: string;
  passwordHash: string;
  createdAt: string;
}

export type StorageMode = "turso" | "local-dev";

function localConfig(): { url: string; mode: StorageMode } {
  const localUrl = "file:data/warbaridade.db";
  mkdirSync(dirname(localUrl.replace(/^file:/, "")), { recursive: true });
  return { url: localUrl, mode: "local-dev" };
}

function databaseConfig(): { url: string; authToken?: string; mode: StorageMode } {
  // 1) DATABASE_URL explícita manda em tudo (arquivo/memória local ou libsql://).
  const explicitUrl = process.env.DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim() || process.env.LIBSQL_AUTH_TOKEN?.trim();
  if (explicitUrl) {
    const remote = explicitUrl.startsWith("libsql://") || explicitUrl.startsWith("https://");
    return { url: explicitUrl, authToken: remote ? tursoToken : undefined, mode: remote ? "turso" : "local-dev" };
  }

  // 2) Turso só com opt-in explícito: NODE_ENV=production ou WARBARIDADE_USE_TURSO=1.
  //    Em dev, o token no .env.local é ignorado — `bun run dev` nunca grava no Turso.
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoOptIn =
    process.env.NODE_ENV === "production" || process.env.WARBARIDADE_USE_TURSO === "1";
  if (tursoUrl || tursoToken) {
    if (!tursoOptIn) return localConfig();
    if (!tursoUrl || !tursoToken) {
      throw new Error(
        "Configuração do Turso incompleta: defina TURSO_DATABASE_URL e TURSO_AUTH_TOKEN (ou remova as duas para usar o banco local).",
      );
    }
    return { url: tursoUrl, authToken: tursoToken, mode: "turso" };
  }

  // 3) Produção sem banco explícito falha no boot (nada de SQLite efêmero silencioso).
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_DB !== "1") {
    throw new Error(
      "Produção sem banco configurado: defina TURSO_DATABASE_URL + TURSO_AUTH_TOKEN (ou DATABASE_URL explícita). Para um experimento descartável com disco local, defina ALLOW_LOCAL_DB=1.",
    );
  }
  return localConfig();
}

const resolvedConfig = databaseConfig();
export const storageMode: StorageMode = resolvedConfig.mode;
export const db: Client = createClient({ url: resolvedConfig.url, authToken: resolvedConfig.authToken });

export async function initDb(): Promise<void> {
  // Um statement por vez: o transporte HTTP do Turso rejeita SQL com várias
  // instruções num único execute(); o batch write mantém tudo atômico.
  await db.batch(
    [
      `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nickname TEXT NOT NULL,
        nickname_norm TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      "CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)",
      `CREATE TABLE IF NOT EXISTS game_states (
        user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        state_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1
      )`,
      "CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)",
    ],
    "write",
  );

  // Banco criado antes da coluna `version`: migra sem recriar a tabela.
  try {
    await db.execute("ALTER TABLE game_states ADD COLUMN version INTEGER NOT NULL DEFAULT 1");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/duplicate column/i.test(message)) throw error;
  }
}

export async function findUserByNorm(nicknameNorm: string): Promise<UserRow | null> {
  const result = await db.execute({
    sql: "SELECT id, nickname, nickname_norm, password_hash, created_at FROM users WHERE nickname_norm = ?",
    args: [nicknameNorm],
  });
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: Number(row.id),
    nickname: String(row.nickname),
    nicknameNorm: String(row.nickname_norm),
    passwordHash: String(row.password_hash),
    createdAt: String(row.created_at),
  };
}

export async function createUser(
  nickname: string,
  nicknameNorm: string,
  passwordHash: string,
): Promise<UserRow> {
  const createdAt = new Date().toISOString();
  const result = await db.execute({
    sql: "INSERT INTO users (nickname, nickname_norm, password_hash, created_at) VALUES (?, ?, ?, ?) RETURNING id",
    args: [nickname, nicknameNorm, passwordHash, createdAt],
  });
  return {
    id: Number(result.rows[0]!.id),
    nickname,
    nicknameNorm,
    passwordHash,
    createdAt,
  };
}

export async function createSession(userId: number, tokenHash: string, expiresAt: string): Promise<void> {
  // Limpa só expiradas: entrar no celular não derruba a sessão do PC.
  await db.execute({
    sql: "DELETE FROM sessions WHERE expires_at <= ?",
    args: [new Date().toISOString()],
  });
  await db.execute({
    sql: "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
    args: [tokenHash, userId, expiresAt, new Date().toISOString()],
  });
}

export interface SessionUser {
  id: number;
  nickname: string;
  nicknameNorm: string;
  createdAt: string;
}

export async function findUserBySessionTokenHash(tokenHash: string): Promise<SessionUser | null> {
  // Sem DELETE por request: a limpeza roda no login (createSession).
  const result = await db.execute({
    sql: `SELECT u.id, u.nickname, u.nickname_norm, u.created_at
          FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ? AND s.expires_at > ?`,
    args: [tokenHash, new Date().toISOString()],
  });
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: Number(row.id),
    nickname: String(row.nickname),
    nicknameNorm: String(row.nickname_norm),
    createdAt: String(row.created_at),
  };
}

export async function deleteSession(tokenHash: string): Promise<void> {
  await db.execute({ sql: "DELETE FROM sessions WHERE token_hash = ?", args: [tokenHash] });
}

export interface VersionedGameState {
  state: GameState;
  version: number;
}

/** A linha existe, mas o JSON não vira GameState. Nada é gravado por cima. */
export class SaveIlegivelError extends Error {
  constructor() {
    super("Não consegui ler a sua vila. Nada foi apagado. Tente de novo daqui a pouco.");
    this.name = "SaveIlegivelError";
  }
}

/** O save como está no banco, sem validar nem gravar. null = a conta não tem linha; state null = JSON quebrado. */
export async function readRawGameState(userId: number): Promise<{ state: unknown; version: number } | null> {
  const result = await db.execute({
    sql: "SELECT state_json, version FROM game_states WHERE user_id = ?",
    args: [userId],
  });
  const row = result.rows[0];
  if (!row) return null;
  let state: unknown = null;
  try {
    state = JSON.parse(String(row.state_json));
  } catch {
    // Fica null: quem chamou avisa a pessoa, e a linha continua como está.
  }
  return { state, version: Number(row.version) };
}

/** Lê a vila; conta sem linha ganha uma nova. Lança SaveIlegivelError se a linha existe e não dá para ler. */
export async function readVersionedGameState(userId: number): Promise<VersionedGameState> {
  let saved = await readRawGameState(userId);
  if (!saved) {
    await createGameState(userId, createInitialGameState());
    saved = await readRawGameState(userId);
  }
  const state = saved && parseGameState(saved.state);
  if (!state) throw new SaveIlegivelError();
  return { state, version: saved!.version };
}

export async function getGameState(userId: number): Promise<GameState> {
  return (await readVersionedGameState(userId)).state;
}

/** Salva só se a versão lida ainda for a atual (concorrência otimista). Retorna false se alguém gravou antes. */
export async function saveGameStateVersioned(
  userId: number,
  state: GameState,
  expectedVersion: number,
): Promise<boolean> {
  const result = await db.execute({
    sql: `UPDATE game_states SET state_json = ?, updated_at = ?, version = version + 1
          WHERE user_id = ? AND version = ?`,
    args: [JSON.stringify(state), new Date().toISOString(), userId, expectedVersion],
  });
  return result.rowsAffected > 0;
}

export interface LeaderboardRow {
  nickname: string;
  stateJson: string;
  updatedAt: string;
}

/** Todas as vilas com save, para o placar (mais recentes primeiro; o servidor ordena por pontos). */
export async function listLeaderboardRows(limit = 50): Promise<LeaderboardRow[]> {
  const result = await db.execute({
    sql: `SELECT u.nickname AS nickname, g.state_json AS state_json, g.updated_at AS updated_at
          FROM game_states g JOIN users u ON u.id = g.user_id
          ORDER BY g.updated_at DESC
          LIMIT ?`,
    args: [limit],
  });
  return result.rows.map((row) => ({
    nickname: String(row.nickname),
    stateJson: String(row.state_json),
    updatedAt: String(row.updated_at),
  }));
}

/** Só cria. Se outra aba criou a vila antes, vale a dela: nunca grava por cima. */
async function createGameState(userId: number, state: GameState): Promise<void> {
  await db.execute({
    sql: `INSERT INTO game_states (user_id, state_json, updated_at, version) VALUES (?, ?, ?, 1)
          ON CONFLICT(user_id) DO NOTHING`,
    args: [userId, JSON.stringify(state), new Date().toISOString()],
  });
}

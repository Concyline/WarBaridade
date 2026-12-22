import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import {
  clearSessionCookie,
  createSessionToken,
  hashPassword,
  hashSessionToken,
  normalizeNickname,
  parseCookies,
  SESSION_COOKIE,
  sessionCookie,
  validateCredentials,
  verifyPassword,
  type FieldErrors,
} from "./auth.ts";
import {
  createSession,
  createUser,
  deleteSession,
  findUserByNorm,
  findUserBySessionTokenHash,
  getGameState,
  initDb,
  readRawGameState,
  readVersionedGameState,
  SaveIlegivelError,
  saveGameStateVersioned,
  storageMode,
  type SessionUser,
  type UserRow,
} from "./db.ts";
import { handleGameRequest, type GameDeps } from "./jogo.ts";
import {
  BUILDINGS,
  MAX_BUILDING_LEVEL,
  applyProduction,
  buildingCost,
  canAfford,
  calculateRates,
  parseTroopAllocation,
  validateVillageName,
  villageNameError,
  type BuildingId,
  type GameState,
} from "../src/core/game.ts";

await initDb();
const dummyPasswordHash = hashPassword(crypto.randomUUID());

const port = Number(process.env.PORT ?? 3000);
const rootDir = resolve(import.meta.dir, "..");
const distDir = resolve(rootDir, "dist");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

// ---------- Limites de auth (falhas por IP e por conta; sucesso não conta) ----------
const AUTH_WINDOW_MS = 15 * 60_000;
const authFailures = new Map<string, { count: number; resetAt: number }>();

function pruneAuthFailures(now: number): void {
  if (authFailures.size < 5_000) return;
  for (const [key, entry] of authFailures) {
    if (entry.resetAt <= now) authFailures.delete(key);
  }
  let overflow = authFailures.size - 5_000;
  if (overflow > 0) {
    for (const key of authFailures.keys()) {
      authFailures.delete(key);
      if (--overflow <= 0) break;
    }
  }
}

function tooManyAuthFailures(key: string, limit: number): boolean {
  const now = Date.now();
  pruneAuthFailures(now);
  const entry = authFailures.get(key);
  return Boolean(entry && entry.resetAt > now && entry.count >= limit);
}

function recordAuthFailure(key: string): void {
  const now = Date.now();
  const entry = authFailures.get(key);
  if (!entry || entry.resetAt <= now) {
    authFailures.set(key, { count: 1, resetAt: now + AUTH_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

// Teto de Argon2 concorrente: sem isso, IPs variando o nickname saturam a CPU.
let argonInFlight = 0;
const ARGON_MAX_CONCURRENT = 4;

async function verifyLimited(password: string, hash: string): Promise<boolean | "busy"> {
  if (argonInFlight >= ARGON_MAX_CONCURRENT) return "busy";
  argonInFlight += 1;
  try {
    return await verifyPassword(password, hash);
  } finally {
    argonInFlight -= 1;
  }
}

async function hashLimited(password: string): Promise<string | "busy"> {
  if (argonInFlight >= ARGON_MAX_CONCURRENT) return "busy";
  argonInFlight += 1;
  try {
    return await hashPassword(password);
  } finally {
    argonInFlight -= 1;
  }
}

// ---------- CORS / origem ----------
function allowedOrigins(request: Request): Set<string> {
  const origins = new Set<string>([new URL(request.url).origin]);
  for (const origin of (process.env.WEB_ORIGIN ?? "").split(",")) {
    const trimmed = origin.trim().replace(/\/$/, "");
    if (trimmed) origins.add(trimmed);
  }
  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:5173");
    origins.add("http://localhost:3000");
  }
  return origins;
}

function allowedOrigin(request: Request): string | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  return allowedOrigins(request).has(origin.replace(/\/$/, "")) ? origin : null;
}

function withCors(request: Request, response: Response): Response {
  const origin = allowedOrigin(request);
  if (!origin) return response;
  response.headers.set("Access-Control-Allow-Origin", origin);
  response.headers.set("Access-Control-Allow-Credentials", "true");
  response.headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,OPTIONS");
  response.headers.set("Access-Control-Allow-Headers", "Content-Type");
  response.headers.set("Access-Control-Max-Age", "86400");
  response.headers.append("Vary", "Origin");
  return response;
}

function json(request: Request, body: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  return withCors(request, new Response(JSON.stringify(body), { status, headers }));
}

function errorResponse(
  request: Request,
  status: number,
  error: string,
  fields?: FieldErrors,
  extraHeaders?: HeadersInit,
): Response {
  return json(request, fields ? { error, fields } : { error }, status, extraHeaders);
}

function retryAfterHeader(...keys: string[]): HeadersInit {
  const now = Date.now();
  let seconds = 0;
  for (const key of keys) {
    const entry = authFailures.get(key);
    if (entry && entry.resetAt > now) {
      seconds = Math.max(seconds, Math.ceil((entry.resetAt - now) / 1000));
    }
  }
  return { "Retry-After": String(seconds || 900) };
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > 65_536) return null;
  if (!request.body) return {};

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 65_536) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    // Corpo abortado no meio da leitura: dado inválido, não erro 500.
    return null;
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = new TextDecoder().decode(bytes);
  if (!text.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function publicUser(user: Pick<UserRow, "id" | "nickname" | "createdAt">) {
  return { id: user.id, nickname: user.nickname, createdAt: user.createdAt };
}

// ---------- Mutação otimista do estado (tick + escrita na mesma versão) ----------
type MutationOutcome<T> =
  | { state: GameState; value: T }
  | { error: string; status: number; fields?: FieldErrors };

async function mutateGame<T>(
  userId: number,
  mutator: (ticked: GameState) => MutationOutcome<T>,
): Promise<MutationOutcome<T>> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const row = await readVersionedGameState(userId);
    const ticked = applyProduction(row.state);
    const outcome = mutator(ticked);
    if ("error" in outcome) return outcome;
    if (JSON.stringify(outcome.state) === JSON.stringify(row.state)) return outcome;
    if (await saveGameStateVersioned(userId, outcome.state, row.version)) return outcome;
  }
  return { error: "A vila mudou enquanto salvávamos. Tente de novo.", status: 409 };
}

async function tickedState(userId: number): Promise<GameState> {
  // Leitura atualiza a produção na resposta, mas só persiste o tick a cada 5 min
  // (mutações sempre persistem tick+escrita juntas via mutateGame). Isso evita
  // 1 UPDATE no Turso a cada poll de 15s por jogador online.
  let lastTicked: GameState | null = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const row = await readVersionedGameState(userId);
    const now = Date.now();
    const lastTick = new Date(row.state.lastTickAt).getTime();
    const elapsedMinutes = Number.isFinite(lastTick) ? Math.max(0, (now - lastTick) / 60_000) : 999;
    lastTicked = applyProduction(row.state, new Date(now));
    if (elapsedMinutes < 5 || JSON.stringify(lastTicked) === JSON.stringify(row.state)) {
      return lastTicked;
    }
    if (await saveGameStateVersioned(userId, lastTicked, row.version)) return lastTicked;
  }
  return lastTicked ?? getGameState(userId);
}

function gamePayload(state: GameState) {
  return { game: state, rates: calculateRates(state) };
}

async function sessionUser(request: Request): Promise<SessionUser | null> {
  const token = parseCookies(request).get(SESSION_COOKIE);
  if (!token) return null;
  return findUserBySessionTokenHash(await hashSessionToken(token));
}

/** Liga as rotas de jogo.ts e aldeia.ts à sessão e ao banco. Lá o id é texto; no banco, número. */
const gameDeps: GameDeps = {
  async playerId(request) {
    const user = await sessionUser(request);
    return user && String(user.id);
  },
  load: (playerId) => readRawGameState(Number(playerId)),
  save: (playerId, state, expectedVersion) => saveGameStateVersioned(Number(playerId), state, expectedVersion),
};

/** Mesmos cabeçalhos de json(), para respostas montadas fora deste arquivo. */
function withApiHeaders(request: Request, response: Response): Response {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "no-referrer");
  return withCors(request, response);
}

async function startSession(request: Request, user: UserRow): Promise<Response> {
  // Lê a vila antes: se ela estiver ilegível, não sobra sessão sem cookie no banco.
  const state = await tickedState(user.id);
  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60_000).toISOString();
  await createSession(user.id, await hashSessionToken(token), expiresAt);
  return json(request, { user: publicUser(user), ...gamePayload(state) }, 200, {
    "Set-Cookie": sessionCookie(request, token),
  });
}

async function handleApi(request: Request, pathname: string, clientIp: string): Promise<Response> {
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    return withCors(request, new Response(null, { status: 204 }));
  }

  const origin = request.headers.get("origin");
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && origin && !allowedOrigin(request)) {
    return errorResponse(request, 403, "Origem não autorizada.");
  }

  if (method === "GET" && pathname === "/api/health") {
    return json(request, {
      ok: true,
      service: "warbaridade-api",
      storage: storageMode,
    });
  }

  if (pathname === "/api") {
    return errorResponse(request, 404, "Rota não encontrada.");
  }

  if (method === "POST" && pathname === "/api/auth/register") {
    const body = await readJson(request);
    if (!body) return errorResponse(request, 400, "Dados inválidos.");
    const failureKey = `register-fail:${clientIp}`;
    const attemptKey = `register-attempt:${clientIp}`;
    if (tooManyAuthFailures(failureKey, 10) || tooManyAuthFailures(attemptKey, 20)) {
      return errorResponse(
        request,
        429,
        "Muitas tentativas de cadastro. Tente de novo em alguns minutos.",
        undefined,
        retryAfterHeader(failureKey, attemptKey),
      );
    }
    const fields = validateCredentials(body.nickname, body.password);
    if (Object.keys(fields).length) {
      recordAuthFailure(failureKey);
      return errorResponse(request, 400, "Confira nickname e senha.", fields);
    }
    // Tentativas válidas contam num bucket próprio (anti-criação em massa);
    // sucessos nunca entram no bucket de falhas.
    recordAuthFailure(attemptKey);
    const nickname = String(body.nickname).trim();
    const nicknameNorm = normalizeNickname(nickname);
    if (await findUserByNorm(nicknameNorm)) {
      recordAuthFailure(failureKey);
      return errorResponse(request, 409, "Nickname já está em uso.", {
        nickname: "Este nickname já está em uso.",
      });
    }
    const passwordHash = await hashLimited(String(body.password));
    if (passwordHash === "busy") {
      return errorResponse(request, 429, "Servidor ocupado no cadastro. Tente em alguns segundos.", undefined, {
        "Retry-After": "5",
      });
    }
    try {
      const user = await createUser(nickname, nicknameNorm, passwordHash);
      await getGameState(user.id);
      return startSession(request, user);
    } catch (error) {
      if (error instanceof Error && /unique/i.test(error.message)) {
        return errorResponse(request, 409, "Nickname já está em uso.", {
          nickname: "Este nickname já está em uso.",
        });
      }
      throw error;
    }
  }

  if (method === "POST" && pathname === "/api/auth/login") {
    const body = await readJson(request);
    if (!body) return errorResponse(request, 400, "Dados inválidos.");
    const nickname = typeof body.nickname === "string" ? body.nickname.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const nicknameNorm = normalizeNickname(nickname);
    const ipKey = `login-ip:${clientIp}`;
    // Conta+IP (não global): um atacante não trava a conta para outros IPs.
    const accountKey = `login-nick:${nicknameNorm || "sem-nick"}:${clientIp}`;
    if (tooManyAuthFailures(ipKey, 30) || tooManyAuthFailures(accountKey, 10)) {
      return errorResponse(
        request,
        429,
        "Muitas tentativas. Tente de novo em alguns minutos.",
        undefined,
        retryAfterHeader(ipKey, accountKey),
      );
    }

    const fail = () => {
      recordAuthFailure(ipKey);
      recordAuthFailure(accountKey);
      return errorResponse(request, 401, "Nickname ou senha inválidos.");
    };

    if (Object.keys(validateCredentials(nickname, password)).length) return fail();

    const user = await findUserByNorm(nicknameNorm);
    const verified = await verifyLimited(password, user ? user.passwordHash : await dummyPasswordHash);
    if (verified === "busy") {
      return errorResponse(request, 429, "Servidor ocupado. Tente em alguns segundos.", undefined, {
        "Retry-After": "5",
      });
    }
    if (!user || !verified) return fail();

    authFailures.delete(accountKey);
    return startSession(request, user);
  }

  if (method === "POST" && pathname === "/api/auth/logout") {
    const token = parseCookies(request).get(SESSION_COOKIE);
    if (token) await deleteSession(await hashSessionToken(token));
    return json(request, { ok: true }, 200, { "Set-Cookie": clearSessionCookie(request) });
  }

  if (method === "GET" && pathname === "/api/auth/me") {
    const user = await sessionUser(request);
    if (!user) return json(request, { user: null, error: "Não autenticado." }, 401);
    return json(request, { user: publicUser(user), ...gamePayload(await tickedState(user.id)) });
  }

  const gameResponse = await handleGameRequest(request, gameDeps);
  if (gameResponse) return withApiHeaders(request, gameResponse);

  const user = await sessionUser(request);
  if (!user) return errorResponse(request, 401, "Não autenticado.");

  if (method === "GET" && pathname === "/api/game") {
    return json(request, gamePayload(await tickedState(user.id)));
  }

  if (method === "PUT" && pathname === "/api/game/village") {
    const body = await readJson(request);
    const outcome = await mutateGame(user.id, (state) => {
      const villageName = validateVillageName(body?.name);
      if (!villageName) {
        return {
          error: "Nome de vila inválido.",
          status: 400,
          fields: {
            villageName:
              villageNameError(typeof body?.name === "string" ? body.name : "") ?? "Nome de vila inválido.",
          },
        };
      }
      return { state: { ...state, villageName }, value: villageName };
    });
    if ("error" in outcome) return errorResponse(request, outcome.status, outcome.error, outcome.fields);
    return json(request, gamePayload(outcome.state));
  }

  if (method === "PUT" && pathname === "/api/game/troops") {
    const body = await readJson(request);
    const outcome = await mutateGame(user.id, (state) => {
      const troops = parseTroopAllocation(body?.troops, state.troops);
      if (!troops) return { error: "Alocação de tropas inválida.", status: 400 };
      return { state: { ...state, troops }, value: troops };
    });
    if ("error" in outcome) return errorResponse(request, outcome.status, outcome.error, outcome.fields);
    return json(request, gamePayload(outcome.state));
  }

  const buildingMatch = pathname.match(/^\/api\/game\/buildings\/([^/]+)\/upgrade$/);
  if (method === "POST" && buildingMatch) {
    const buildingId = buildingMatch[1] as BuildingId;
    if (!BUILDINGS.some((building) => building.id === buildingId)) {
      return errorResponse(request, 404, "Construção não encontrada.");
    }
    const outcome = await mutateGame(user.id, (state) => {
      const level = state.buildings[buildingId];
      if (level >= MAX_BUILDING_LEVEL) {
        return { error: "Esta construção já está no nível máximo.", status: 400 };
      }
      const cost = buildingCost(buildingId, level);
      if (!canAfford(state.resources, cost)) {
        return { error: "Recursos insuficientes para evoluir esta construção.", status: 400 };
      }
      return {
        state: {
          ...state,
          resources: {
            patacas: state.resources.patacas - cost.patacas,
            madeira: state.resources.madeira - cost.madeira,
            comida: state.resources.comida - cost.comida,
          },
          buildings: { ...state.buildings, [buildingId]: level + 1 },
        },
        value: buildingId,
      };
    });
    if ("error" in outcome) return errorResponse(request, outcome.status, outcome.error, outcome.fields);
    return json(request, gamePayload(outcome.state));
  }

  return errorResponse(request, 404, "Rota não encontrada.");
}

function serveStatic(request: Request, pathname: string): Response {
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    return new Response("Método não suportado.", { status: 405 });
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return new Response("Caminho inválido.", { status: 400 });
  }

  const headers = new Headers({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  const indexPath = resolve(distDir, "index.html");
  const candidate = resolve(distDir, `.${decoded}`);
  const insideDist = candidate === distDir || candidate.startsWith(distDir + sep);

  let filePath: string | null = null;
  let assetMissing = false;
  if (insideDist) {
    if (decoded === "/") {
      if (existsSync(indexPath)) filePath = indexPath;
    } else if (existsSync(candidate) && statSync(candidate).isFile()) {
      filePath = candidate;
    } else if (!extname(decoded) && !decoded.startsWith("/assets/") && existsSync(indexPath)) {
      filePath = indexPath;
    } else {
      assetMissing = true;
    }
  }

  if (!filePath) {
    return new Response(
      assetMissing
        ? "Não encontrado."
        : "Front não buildado. Rode `bun run build` para a API servir a tela principal, ou `bun run dev` para usar o Vite.",
      { status: assetMissing ? 404 : 503, headers },
    );
  }

  const extension = extname(filePath).toLowerCase();
  headers.set("Content-Type", MIME_TYPES[extension] ?? "application/octet-stream");
  headers.set(
    "Cache-Control",
    filePath.startsWith(resolve(distDir, "assets") + sep)
      ? "public, max-age=31536000, immutable"
      : "no-cache",
  );
  if (extension === ".html") {
    headers.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    );
  }

  if (method === "HEAD") {
    headers.set("Content-Length", String(statSync(filePath).size));
    return new Response(null, { headers });
  }
  return new Response(new Uint8Array(readFileSync(filePath)), { headers });
}

const server = Bun.serve({
  port,
  hostname: "0.0.0.0",
  async fetch(request, bunServer) {
    try {
      const url = new URL(request.url);
      if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
        const forwarded = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
        // Atrás de proxy/CDN, o IP do socket é o do proxy (bucket global inútil):
        // só com TRUST_PROXY=1 confiamos no último hop do X-Forwarded-For.
        const trustProxy = process.env.TRUST_PROXY === "1";
        const socketIp = bunServer.requestIP(request)?.address;
        const clientIp = trustProxy && forwarded ? forwarded : (socketIp ?? forwarded ?? "local");
        return await handleApi(request, url.pathname, clientIp);
      }
      return serveStatic(request, url.pathname);
    } catch (error) {
      if (error instanceof SaveIlegivelError) return errorResponse(request, 500, error.message);
      console.error("Erro na API:", error);
      return json(request, { error: "Erro interno do servidor." }, 500);
    }
  },
});

console.log(`WarBaridade API em http://localhost:${server.port} — GET / serve a tela principal`);

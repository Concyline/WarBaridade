/**
 * Rotas da aldeia: obras, treinos e filas. O server.ts só precisa chamar handleVillageRequest e,
 * se vier null, seguir com as rotas que já tem.
 *
 *   GET  /api/aldeia                -> estado em dia + resumo para a tela
 *   POST /api/aldeia/obras          { version, building }
 *   POST /api/aldeia/treinos        { version, species, quantity? }
 *   POST /api/aldeia/filas/cancelar { version, id }
 *
 * O cliente manda só o pedido, nunca o estado: tempo, custo e tropa saem do save do servidor.
 * Login, banco e cabeçalhos de CORS continuam no server.ts e entram aqui por VillageDeps.
 *
 * Respostas: 200 feito | 400 pedido torto | 401 sem sessão | 404 sem vila | 405 método errado |
 * 409 a vila mudou (vem o estado atual; o cliente mostra e tenta de novo) | 413 | 415 |
 * 422 a regra do jogo não deixa (vem `error` pronto para a tela) | 500 save ilegível.
 */
import { parseGameState, type GameState } from "../src/core/game.ts";
import { aTurnos } from "../src/core/turno.ts";
import { cancelJob, startBuilding, startTraining, villageOverview, type VillageResult } from "../src/core/village.ts";

export interface VillageDeps {
  /** Id do jogador da sessão, ou null se não estiver logado. */
  playerId(request: Request): Promise<string | null> | string | null;
  load(playerId: string): Promise<{ state: unknown; version: number } | null>;
  /**
   * Grava SÓ se a versão no banco ainda for `expectedVersion`, numa única instrução, e soma 1:
   * UPDATE ... SET state = ?, version = version + 1 WHERE player = ? AND version = ?
   * Devolve false quando nenhuma linha mudou.
   */
  save(playerId: string, state: GameState, expectedVersion: number): Promise<boolean>;
  now?(): Date;
}

export type Body = Record<string, unknown>;
type Action = (state: GameState, body: Body) => VillageResult;

const ACTIONS = new Map<string, Action>([
  ["/api/aldeia/obras", (state, body) => startBuilding(state, body.building)],
  ["/api/aldeia/treinos", (state, body) => startTraining(state, body.species, body.quantity ?? 1)],
  ["/api/aldeia/filas/cancelar", (state, body) => cancelJob(state, body.id)],
]);

export const MAX_BODY = 2_000;

export const json = (status: number, data: unknown, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });

const view = (state: GameState, version: number) => ({ state, version, aldeia: villageOverview(state) });

export async function readBody(request: Request, max = MAX_BODY): Promise<Body | Response> {
  // Exigir JSON também impede que um formulário de outro site use o cookie do jogador.
  const type = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json") return json(415, { error: "Envie o pedido em JSON." });
  if (Number(request.headers.get("content-length") ?? 0) > max) return json(413, { error: "Pedido grande demais." });
  const text = await request.text();
  if (text.length > max) return json(413, { error: "Pedido grande demais." });
  try {
    const body: unknown = JSON.parse(text);
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Body;
  } catch {
    // cai no 400 abaixo
  }
  return json(400, { error: "Não entendi o pedido." });
}

/** null = a rota não é da aldeia; o server.ts continua com as dele. */
export async function handleVillageRequest(request: Request, deps: VillageDeps): Promise<Response | null> {
  const { pathname } = new URL(request.url);
  const action = ACTIONS.get(pathname);
  if (!action && pathname !== "/api/aldeia") return null;

  const method = action ? "POST" : "GET";
  if (request.method !== method) return json(405, { error: "Método não aceito." }, { Allow: method });

  const player = await deps.playerId(request);
  if (!player) return json(401, { error: "Entre na sua conta para cuidar da vila." });

  let body: Body = {};
  if (action) {
    const read = await readBody(request);
    if (read instanceof Response) return read;
    if (!Number.isSafeInteger(read.version)) return json(400, { error: "Faltou a versão da vila." });
    body = read;
  }

  const saved = await deps.load(player);
  if (!saved) return json(404, { error: "Vila não encontrada." });
  const lido = parseGameState(saved.state);
  if (!lido) return json(500, { error: "Não consegui ler a sua vila. Nada foi apagado." });
  const now = deps.now?.() ?? new Date();
  const parsed = aTurnos(lido, now);

  // Ler não grava. O tempo da ilha só anda em POST /api/jogo/acoes, com a ação passarTurno.
  if (!action) return json(200, view(parsed, saved.version));

  const conflict = (state: GameState, version: number) =>
    json(409, { error: "A vila mudou em outra aba. Confira e tente de novo.", ...view(aTurnos(state, now), version) });
  if (body.version !== saved.version) return conflict(parsed, saved.version);

  const result = action(parsed, body);
  if (!result.ok) return json(422, { error: result.mensagem, ...view(result.state, saved.version) });

  if (!(await deps.save(player, result.state, saved.version))) {
    // Outro pedido gravou entre a leitura e a escrita: devolve o que está no banco agora.
    const latest = await deps.load(player);
    const state = latest && parseGameState(latest.state);
    return latest && state ? conflict(state, latest.version) : json(409, { error: "A vila mudou. Recarregue a página." });
  }
  return json(200, { mensagem: result.mensagem, ...view(result.state, saved.version + 1) });
}

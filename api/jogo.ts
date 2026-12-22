/**
 * Rotas do jogo inteiro. No server.ts, antes das rotas de lá:
 *
 *   const resposta = await handleGameRequest(request, deps);
 *   if (resposta) return resposta;      // null = a rota não é do jogo
 *
 *   GET  /api/jogo          -> { state, version, agora }
 *   POST /api/jogo/acoes    { version, acao } -> { state, version, agora, ok, mensagem, dica?, desfecho? }
 *   /api/aldeia...          -> aldeia.ts, com as mesmas deps
 *
 * O cliente manda só o pedido (Acao, em src/core/jogada.ts). Produção, custo, batalha e diplomacia
 * são calculados aqui, com o save do servidor.
 *
 * Respostas: 200 com ok = false quando a regra do jogo (ou um chefe rabugento) diz não |
 * 409 a vila mudou em outro lugar: vem o estado atual | 400, 401, 404, 405, 413, 415, 500 como em aldeia.ts.
 */
import { parseGameState, type GameState } from "../src/core/game";
import { emDia, jogar } from "../src/core/jogada";
import { handleVillageRequest, json, readBody, type VillageDeps } from "./aldeia";

export type GameDeps = VillageDeps;

/** Uma batalha longa com muitos poderes passa dos 2 KB das outras rotas. */
const MAX_BODY = 20_000;
const TENTATIVAS = 3;

const view = (state: GameState, version: number, now: Date) => ({ state, version, agora: now.toISOString() });

export async function handleGameRequest(request: Request, deps: GameDeps): Promise<Response | null> {
  const { pathname } = new URL(request.url);
  const agir = pathname === "/api/jogo/acoes";
  if (!agir && pathname !== "/api/jogo") return handleVillageRequest(request, deps);

  const method = agir ? "POST" : "GET";
  if (request.method !== method) return json(405, { error: "Método não aceito." }, { Allow: method });
  const player = await deps.playerId(request);
  if (!player) return json(401, { error: "Entre na sua conta para cuidar da vila." });

  let acao: unknown;
  let version: unknown;
  if (agir) {
    const body = await readBody(request, MAX_BODY);
    if (body instanceof Response) return body;
    if (!Number.isSafeInteger(body.version)) return json(400, { error: "Faltou a versão da vila." });
    ({ acao, version } = body);
  }

  for (let i = 0; i < TENTATIVAS; i++) {
    const saved = await deps.load(player);
    if (!saved) return json(404, { error: "Vila não encontrada.", codigo: "semVila" });
    const parsed = parseGameState(saved.state);
    if (!parsed) return json(500, { error: "Não consegui ler a sua vila. Nada foi apagado." });
    const now = deps.now?.() ?? new Date();

    if (!agir || version !== saved.version) {
      const dia = emDia(parsed, now);
      // Turno do mundo sorteia coisas: grava na hora, para a próxima leitura contar a mesma história.
      if (dia.mudou && !(await deps.save(player, dia.state, saved.version))) continue;
      const atual = view(dia.state, saved.version + (dia.mudou ? 1 : 0), now);
      return agir
        ? json(409, { error: "A vila mudou em outra aba. Confira e tente de novo.", ...atual })
        : json(200, atual);
    }

    const { state, ...resto } = jogar(parsed, acao, now);
    if (await deps.save(player, state, saved.version)) return json(200, { ...view(state, saved.version + 1, now), ...resto });
    // Alguém gravou entre a leitura e a escrita: na volta, a versão já não bate e sai o 409.
  }
  return json(409, { error: "A vila está agitada demais. Recarregue a página." });
}

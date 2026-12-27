/**
 * Rotas do jogo inteiro. No server.ts, antes das rotas de lá:
 *
 *   const resposta = await handleGameRequest(request, deps);
 *   if (resposta) return resposta;      // null = a rota não é do jogo
 *
 *   GET  /api/jogo          -> { state, version, agora }
 *   POST /api/jogo/acoes    { version, acao, id? } -> { state, version, agora, ok, mensagem, dica?, desfecho? }
 *   /api/aldeia...          -> aldeia.ts, com as mesmas deps
 *
 * O cliente manda só o pedido (Acao, em src/core/jogada.ts). Produção, custo, batalha e diplomacia
 * são calculados aqui, com o save do servidor.
 *
 * `id` identifica o pedido: se a resposta se perder e a tela mandar de novo, ele não vale duas vezes.
 * Pedido recusado que não mudou nada não é gravado, e cada conta tem um limite de pedidos por minuto (429).
 *
 * Respostas: 200 com ok = false quando a regra do jogo (ou um chefe rabugento) diz não |
 * 409 a vila mudou em outro lugar: vem o estado atual | 400, 401, 404, 405, 413, 415, 500 como em aldeia.ts.
 */
import { parseGameState, type GameState } from "../src/core/game.ts";
import { emDia, jogar } from "../src/core/jogada.ts";
import { handleVillageRequest, json, readBody, type VillageDeps } from "./aldeia.ts";

export type GameDeps = VillageDeps;

/** Uma batalha longa com muitos poderes passa dos 2 KB das outras rotas. */
const MAX_BODY = 20_000;
const TENTATIVAS = 3;
/** Folgado para quem joga (uma luta manda uns 20 pedidos por minuto), apertado para robô. */
export const PEDIDOS_POR_MINUTO = 180;

/** Contagem na memória do processo: reiniciar zera, e está tudo bem. */
const contagem = new Map<string, { desde: number; n: number }>();

function passouDoLimite(player: string, agora: number): boolean {
  const c = contagem.get(player);
  if (!c || agora - c.desde >= 60_000 || agora < c.desde) {
    if (contagem.size > 5_000) for (const [id, v] of contagem) if (agora - v.desde >= 60_000) contagem.delete(id);
    contagem.set(player, { desde: agora, n: 1 });
    return false;
  }
  return ++c.n > PEDIDOS_POR_MINUTO;
}

const view = (state: GameState, version: number, now: Date) => ({ state, version, agora: now.toISOString() });

export async function handleGameRequest(request: Request, deps: GameDeps): Promise<Response | null> {
  const { pathname } = new URL(request.url);
  const agir = pathname === "/api/jogo/acoes";
  if (!agir && pathname !== "/api/jogo") return handleVillageRequest(request, deps);

  const method = agir ? "POST" : "GET";
  if (request.method !== method) return json(405, { error: "Método não aceito." }, { Allow: method });
  const player = await deps.playerId(request);
  if (!player) return json(401, { error: "Entre na sua conta para cuidar da vila." });

  if (passouDoLimite(player, (deps.now?.() ?? new Date()).getTime())) {
    return json(429, { error: "Calma, chefe! Muitos pedidos de uma vez. Espere um minutinho." }, { "Retry-After": "60" });
  }

  let acao: unknown;
  let id: string | null = null;
  let version: unknown;
  if (agir) {
    const body = await readBody(request, MAX_BODY);
    if (body instanceof Response) return body;
    if (!Number.isSafeInteger(body.version)) return json(400, { error: "Faltou a versão da vila." });
    ({ acao, version } = body);
    if (typeof body.id === "string" && /^[\w-]{8,64}$/.test(body.id)) id = body.id;
  }

  for (let i = 0; i < TENTATIVAS; i++) {
    const saved = await deps.load(player);
    if (!saved) return json(404, { error: "Vila não encontrada.", codigo: "semVila" });
    const parsed = parseGameState(saved.state);
    if (!parsed) return json(500, { error: "Não consegui ler a sua vila. Nada foi apagado." });
    const now = deps.now?.() ?? new Date();

    const dia = emDia(parsed, now);
    const repetido = id !== null && parsed.ultimaJogada === id;
    if (!agir || repetido || version !== saved.version) {
      // Save convertido ou mundo recém-criado: grava na hora, para a próxima leitura contar a mesma história.
      if (dia.mudou && !(await deps.save(player, dia.state, saved.version))) continue;
      const atual = view(dia.state, saved.version + (dia.mudou ? 1 : 0), now);
      if (repetido) return json(200, { ...atual, ok: true, mensagem: "Esse pedido já tinha valido. Tudo certo!" });
      return agir
        ? json(409, { error: "A vila mudou em outra aba. Confira e tente de novo.", ...atual })
        : json(200, atual);
    }

    const { state: jogado, ...resto } = jogar(parsed, acao, now);
    if (!resto.ok && !dia.mudou && JSON.stringify(jogado) === JSON.stringify(dia.state)) {
      return json(200, { ...view(jogado, saved.version, now), ...resto });
    }
    const state = resto.ok && id !== null ? { ...jogado, ultimaJogada: id } : jogado;
    if (await deps.save(player, state, saved.version)) return json(200, { ...view(state, saved.version + 1, now), ...resto });
    // Alguém gravou entre a leitura e a escrita: na volta, a versão já não bate e sai o 409.
  }
  return json(409, { error: "A vila está agitada demais. Recarregue a página." });
}

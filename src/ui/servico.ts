/**
 * Conversa com o servidor. As telas não sabem se o save está na API ou no aparelho: falam com um Motor.
 *
 * Enquanto o server.ts não chama handleGameRequest (api/jogo.ts), GET /api/jogo não existe. Nesse caso o jogo
 * roda as MESMAS regras aqui no navegador e guarda no aparelho, com um aviso na tela.
 */
import { parseGameState, type GameState } from "../core/game";
import { emDia, jogar, type Acao, type Resultado } from "../core/jogada";

export const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export interface PublicUser {
  id: number;
  nickname: string;
  createdAt: string;
}

export interface GameResponse {
  game: GameState;
}

export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;
  /** Corpo da resposta: no 409, traz a vila atual. */
  data: unknown;

  constructor(status: number, message: string, fields?: Record<string, string>, data?: unknown) {
    super(message);
    this.status = status;
    this.fields = fields;
    this.data = data;
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15_000);
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      ...init,
      signal: init?.signal ?? controller.signal,
      // Content-Type só com corpo: GET sem corpo não força preflight CORS.
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(0, "Não consegui falar com a API. O servidor Bun está rodando?");
  } finally {
    window.clearTimeout(timeout);
  }

  const data = (await response.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> };
  if (!response.ok) {
    throw new ApiError(response.status, data.error ?? "Algo deu errado. Tente de novo.", data.fields, data);
  }
  return data as T;
}

export interface EstadoDoJogo {
  state: GameState;
  version: number;
  /** Relógio de quem calculou (ISO). */
  agora: string;
}
export type RespostaDoJogo = EstadoDoJogo & Omit<Resultado, "state">;

export interface Motor {
  /** true = o save está só neste aparelho. */
  local: boolean;
  ler(): Promise<EstadoDoJogo>;
  /** `id` igual ao de um pedido que já valeu não vale de novo. */
  agir(acao: Acao, version: number, id?: string): Promise<RespostaDoJogo>;
}

const temVersao = (r: unknown): r is EstadoDoJogo => typeof (r as Partial<EstadoDoJogo> | null)?.version === "number";

const servidor: Motor = {
  local: false,
  ler: () => api<EstadoDoJogo>("/api/jogo"),
  agir: (acao, version, id) => api<RespostaDoJogo>("/api/jogo/acoes", { method: "POST", body: JSON.stringify({ version, acao, id }) }),
};

/** O save do aparelho, usado só enquanto o servidor não tem as rotas do jogo. */
export function motorLocal(contaId: number, inicial: GameState, cofre: Pick<Storage, "getItem" | "setItem"> | undefined): Motor {
  const chave = `warbaridade:local:${contaId}`;
  let atual = inicial;
  const abrir = (): GameState => {
    try {
      const salvo = cofre?.getItem(chave);
      return (salvo ? parseGameState(JSON.parse(salvo)) : null) ?? atual;
    } catch {
      return atual; // armazenamento bloqueado ou estragado: vale o que está na memória
    }
  };
  const guardar = (state: GameState) => {
    atual = state;
    try {
      cofre?.setItem(chave, JSON.stringify(state));
    } catch { /* sem espaço ou navegação privada: dura até fechar a aba */ }
  };
  return {
    local: true,
    async ler() {
      const agora = new Date();
      const { state, mudou } = emDia(abrir(), agora);
      if (mudou) guardar(state);
      return { state, version: 0, agora: agora.toISOString() };
    },
    async agir(acao) {
      const agora = new Date();
      const { state, ...resto } = jogar(abrir(), acao, agora);
      guardar(state);
      return { state, version: 0, agora: agora.toISOString(), ...resto };
    },
  };
}

function armazenamento(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** Descobre onde o save mora. `doLogin` é a vila que veio com a sessão. */
export async function abrirMotor(contaId: number, doLogin: GameState): Promise<{ motor: Motor; primeira: EstadoDoJogo }> {
  try {
    const primeira = await servidor.ler();
    if (temVersao(primeira)) return { motor: servidor, primeira };
  } catch (erro) {
    const semRota = erro instanceof ApiError && (erro.status === 404 || erro.status === 405) &&
      (erro.data as { codigo?: string } | undefined)?.codigo !== "semVila";
    if (!semRota) throw erro;
  }
  const motor = motorLocal(contaId, doLogin, armazenamento());
  return { motor, primeira: await motor.ler() };
}

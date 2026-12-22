import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { applyProduction, type GameState, type SpeciesId, type TroopGroup, type TroopMap } from "../core/game";
import { realocar } from "../core/descanso";
import type { Acao } from "../core/jogada";
import { abrirMotor, ApiError, type EstadoDoJogo, type Motor, type PublicUser, type RespostaDoJogo } from "./servico";

const LER_A_CADA_MS = 15_000;
const ESPERA_ALOCAR_MS = 450;

export interface Jogo {
  /** Último estado confirmado. Só muda com resposta do servidor: use para o mapa e a batalha. */
  game: GameState;
  /** O mesmo estado com a produção andando a cada segundo: use para recursos e filas. */
  vivo: GameState;
  /** Relógio de quem guarda o save, para as barras não errarem se o do aparelho estiver torto. */
  agora(): Date;
  local: boolean;
  ocupado: boolean;
  /** Faz uma jogada. null = não deu para falar com o servidor (o aviso já aparece em `erro`). */
  agir(acao: Acao): Promise<RespostaDoJogo | null>;
  /** Recado da luta em andamento: vai em silêncio, sem travar botão. Se um se perder, o próximo leva tudo. */
  marcar(acao: Acao): void;
  /** Muda na tela na hora e grava quando o dedo descansa. */
  alocar(mudanca: Partial<Record<SpeciesId, Partial<TroopGroup>>>): void;
}

/** randomUUID só existe em página segura (https ou localhost). */
const novoId = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/** Guarda a vila, serializa as jogadas e mantém tudo em dia com o servidor. */
export function useJogo(user: PublicUser, doLogin: GameState, aoExpirar: () => void) {
  const [jogo, setJogo] = useState<{ game: GameState; local: boolean } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [, setSegundo] = useState(0);
  const motor = useRef<Motor | null>(null);
  const atual = useRef<{ game: GameState; version: number } | null>(null);
  const desvio = useRef(0);
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const naFila = useRef(0);
  /** Pedido que saiu e ficou sem resposta: repetir o mesmo usa o mesmo id. */
  const semResposta = useRef<{ acao: string; id: string } | null>(null);
  const espera = useRef<number | undefined>(undefined);
  const expirar = useRef(aoExpirar);
  const primeiroSave = useRef(doLogin);

  useEffect(() => {
    expirar.current = aoExpirar;
  }, [aoExpirar]);

  const aceitar = useCallback((r: EstadoDoJogo) => {
    desvio.current = Date.parse(r.agora) - Date.now();
    atual.current = { game: r.state, version: r.version };
    setJogo({ game: r.state, local: motor.current!.local });
  }, []);

  const falhou = useCallback((motivo: unknown) => {
    if (motivo instanceof ApiError && motivo.status === 401) expirar.current();
    else setErro(motivo instanceof ApiError ? motivo.message : "Algo deu errado. Tente de novo.");
  }, []);

  /** Uma conversa por vez: as respostas chegam na ordem e nenhuma apaga a outra. */
  const naVez = useCallback(<T,>(tarefa: () => Promise<T>): Promise<T | null> => {
    naFila.current++;
    const vez = fila.current.then(tarefa).then(
      (valor) => {
        setErro(null);
        return valor;
      },
      (motivo: unknown) => {
        falhou(motivo);
        return null;
      },
    ).finally(() => {
      naFila.current--;
    });
    fila.current = vez;
    return vez;
  }, [falhou]);

  const conversar = useCallback(async (acao: Acao, id?: string) => {
    const tentar = async () => {
      const r = await motor.current!.agir(acao, atual.current!.version, id);
      aceitar(r);
      return r;
    };
    try {
      return await tentar();
    } catch (motivo) {
      // 409: a vila mudou em outra aba. O pedido não valeu, então dá para refazer em cima do estado novo.
      const dados = motivo instanceof ApiError && motivo.status === 409 ? (motivo.data as Partial<EstadoDoJogo>) : null;
      if (typeof dados?.version !== "number") throw motivo;
      aceitar(dados as EstadoDoJogo);
      return tentar();
    }
  }, [aceitar]);

  const mandar = useCallback((acao: Acao) => naVez(async () => {
    const texto = JSON.stringify(acao);
    const id = semResposta.current?.acao === texto ? semResposta.current.id : novoId();
    try {
      const r = await conversar(acao, id);
      semResposta.current = null;
      return r;
    } catch (motivo) {
      const perdido = motivo instanceof ApiError && (motivo.status === 0 || motivo.status >= 500);
      semResposta.current = perdido ? { acao: texto, id } : null;
      throw motivo;
    }
  }), [conversar, naVez]);

  const marcar = useCallback((acao: Acao) => {
    naFila.current++;
    fila.current = fila.current.then(() => conversar(acao)).catch(() => null).finally(() => {
      naFila.current--;
    });
  }, [conversar]);

  const gravarAlocacao = useCallback(async () => {
    if (espera.current === undefined) return;
    window.clearTimeout(espera.current);
    espera.current = undefined;
    const r = await mandar({ tipo: "alocar", tropa: atual.current!.game.troops });
    if (r && !r.ok) setErro(r.mensagem);
  }, [mandar]);

  useEffect(() => {
    let saiu = false;
    void (async () => {
      try {
        const { motor: m, primeira } = await abrirMotor(user.id, primeiroSave.current);
        if (saiu) return;
        motor.current = m;
        aceitar(primeira);
      } catch (motivo) {
        if (!saiu) falhou(motivo);
      }
    })();
    return () => {
      saiu = true;
      window.clearTimeout(espera.current);
    };
  }, [user.id, aceitar, falhou]);

  useEffect(() => {
    const ler = () => {
      const parado = !atual.current || atual.current.game.battle || naFila.current > 0 || espera.current !== undefined;
      if (parado || document.visibilityState !== "visible") return;
      void naVez(async () => {
        const r = await motor.current!.ler();
        // Se o dedo mexeu na tropa enquanto a resposta vinha, vale o dedo.
        if (espera.current === undefined) aceitar(r);
      });
    };
    const leitura = window.setInterval(ler, LER_A_CADA_MS);
    const relogio = window.setInterval(() => setSegundo((n) => n + 1), 1_000);
    document.addEventListener("visibilitychange", ler);
    return () => {
      window.clearInterval(leitura);
      window.clearInterval(relogio);
      document.removeEventListener("visibilitychange", ler);
    };
  }, [aceitar, naVez]);

  const agora = useCallback(() => new Date(Date.now() + desvio.current), []);

  const agir = useCallback(async (acao: Acao) => {
    setOcupado(true);
    try {
      await gravarAlocacao();
      return await mandar(acao);
    } finally {
      setOcupado(false);
    }
  }, [gravarAlocacao, mandar]);

  const alocar = useCallback((mudanca: Partial<Record<SpeciesId, Partial<TroopGroup>>>) => {
    const a = atual.current;
    if (!a) return;
    // Parte do estado em dia: um bicho que acabou de sair do Quartel já pode pegar na enxada.
    const game = applyProduction(a.game, agora());
    const troops: TroopMap = { ...game.troops };
    for (const [id, muda] of Object.entries(mudanca) as Array<[SpeciesId, Partial<TroopGroup>]>) {
      const g = { ...troops[id], ...muda, count: troops[id].count };
      troops[id] = { ...g, working: Math.min(g.count, Math.max(0, Math.floor(g.working))) };
    }
    atual.current = { ...a, game: realocar(game, troops, agora()) };
    setJogo((j) => j && { ...j, game: atual.current!.game });
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => void gravarAlocacao(), ESPERA_ALOCAR_MS);
  }, [agora, gravarAlocacao]);

  const pronto = useMemo(() => jogo && { ...jogo, agora, ocupado, agir, marcar, alocar }, [jogo, agora, ocupado, agir, marcar, alocar]);
  // Recalculado a cada segundo, de propósito fora do useMemo.
  const completo: Jogo | null = pronto && { ...pronto, vivo: applyProduction(pronto.game, agora()) };
  return { jogo: completo, erro };
}

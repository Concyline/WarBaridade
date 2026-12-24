import { useEffect, useRef, type ReactNode } from "react";
import type { OndeLutar } from "../core/invasao";
import type { BuildingId, SpeciesId } from "../core/game";
import type { LugarDoGuia } from "./Guia";

export type Aba = "aldeia" | "mapa" | "diplomacia" | "placar";

/** O que está aberto por cima da cena. Só uma janela por vez: abrir outra fecha a primeira. */
export type JanelaAberta =
  | { tipo: "predio"; id: BuildingId }
  | { tipo: "heroi"; quem: SpeciesId }
  | { tipo: "terra"; id: string }
  | { tipo: "busca" }
  /** Arrumar o bando ocupa a tela inteira, como a luta. */
  | { tipo: "bando"; onde: OndeLutar }
  | { tipo: "chefe"; id: string }
  | { tipo: "jornal" }
  | { tipo: "guia"; onde?: LugarDoGuia }
  | { tipo: "menu" };

/** O que cada tela recebe para abrir e fechar janelas. */
export interface Janelas {
  janela: JanelaAberta | null;
  abrir(j: JanelaAberta | null): void;
}

export type Lado = "esq" | "dir" | "meio";

/** Janela de pergaminho por cima da cena. Quem foi tocado fica em pé na borda de cima. O Esc é do Jogo. */
export function Janela({ titulo, sub, figura, paisagem, lado, larga, pe, onFechar, children }: {
  titulo: ReactNode;
  sub?: ReactNode;
  figura?: ReactNode;
  /** Pintura atrás do título, com quem está em pé na frente dela. */
  paisagem?: string;
  /** De que lado abre no computador. No celular em pé, toda janela sobe de baixo. */
  lado: Lado;
  larga?: boolean;
  /** Fica sempre à vista, embaixo da parte que rola. */
  pe?: ReactNode;
  onFechar(): void;
  children: ReactNode;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  // Quem usa teclado ou leitor de tela entra na janela e, ao fechar, volta para onde estava.
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    caixa.current?.focus({ preventScroll: true });
    return () => {
      if (antes?.isConnected) antes.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div ref={caixa} className={`wb-janela ${lado}${larga ? " larga" : ""}${figura ? " com-figura" : ""}${paisagem ? " com-paisagem" : ""}`} role="dialog" aria-labelledby="janela-titulo" tabIndex={-1}>
      {figura && <div className="wb-figura" aria-hidden="true">{figura}</div>}
      <header>
        {paisagem && <img className="wb-paisagem" src={paisagem} alt="" draggable={false} />}
        <div><h2 id="janela-titulo">{titulo}</h2>{sub && <p>{sub}</p>}</div>
        <button type="button" className="wb-x" aria-label="Fechar (Esc)" onClick={onFechar}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
        </button>
      </header>
      <div className="wb-dentro">{children}</div>
      {pe && <div className="wb-janela-pe">{pe}</div>}
    </div>
  );
}

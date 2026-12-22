import { useEffect, useRef } from "react";
import { criarCenaAldeia } from "../canvas";
import { createInitialGameState, type GameState } from "../core/game";
import "./cenas.css";

/** Vila próspera de mentirinha: é o que o jogador vai construir. */
function vilaDeVitrine(): GameState {
  const g = createInitialGameState();
  for (const id of Object.keys(g.buildings) as Array<keyof GameState["buildings"]>) g.buildings[id] = 8;
  for (const t of Object.values(g.troops)) Object.assign(t, { count: 2, working: 2 });
  g.resources = { patacas: 999, madeira: 999, comida: 999 };
  return g;
}

/** A aldeia viva atrás do menu, do login e da escolha do nome. */
export function FundoVivo() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cena = criarCenaAldeia(canvas.current!, vilaDeVitrine(), { semPlacas: true, diaOuNoite: "dia" });
    return () => cena.destruir();
  }, []);
  return <div className="fundo-vivo" aria-hidden="true"><canvas ref={canvas} /></div>;
}

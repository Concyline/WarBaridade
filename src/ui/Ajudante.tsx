import { useEffect, useRef } from "react";
import { desenharAjudante, type Carga } from "../canvas";
import type { SpeciesId } from "../core/game";

/** O mesmo ajudante que anda na vila, parado, para as listas das janelas. É enfeite: o nome vem escrito ao lado. */
export function Ajudante({ id, altura = 46, carga = null }: { id: SpeciesId; altura?: number; carga?: Carga | null }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const lado = altura * 1.05;
  useEffect(() => {
    const c = tela.current!;
    const densidade = Math.min(2, devicePixelRatio || 1);
    c.width = c.height = lado * densidade;
    const g = c.getContext("2d")!;
    g.scale(densidade, densidade);
    desenharAjudante(g, id, lado * (carga ? 0.58 : 0.5), lado * 0.95, altura, { carga });
  }, [id, lado, altura, carga]);
  return <canvas ref={tela} aria-hidden="true" style={{ width: lado, height: lado, flex: "none" }} />;
}

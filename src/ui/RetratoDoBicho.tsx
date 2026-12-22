import { useState } from "react";
import { SPRITES, tamanhoDaFolha, type QuadroId } from "../canvas/sprites";
import type { SpeciesId } from "../core/game";

/** Um bicho só, tirado da folha de sprites. `altura` é a do bicho parado, em pixels. */
export function RetratoDoBicho({ id, pose = "parado", altura = 118, virado = false }: {
  id: SpeciesId;
  pose?: QuadroId;
  altura?: number;
  virado?: boolean;
}) {
  const cfg = SPRITES[id];
  const [x, y, w, h] = cfg.quadros[pose];
  const e = altura / cfg.altura;
  const folha = tamanhoDaFolha(id);
  // Cada bicho respira no seu tempo.
  const [atraso] = useState(() => `${-Math.round(Math.random() * 1_700)}ms`);
  return (
    <span aria-hidden="true" style={{ transform: virado ? "scaleX(-1)" : undefined, display: "block" }}>
      <span
        className="retrato"
        style={{
          width: w * e, height: h * e, animationDelay: atraso, backgroundImage: `url(${cfg.url})`,
          backgroundSize: `${folha.w * e}px ${folha.h * e}px`, backgroundPosition: `${-x * e}px ${-y * e}px`,
        }}
      />
    </span>
  );
}

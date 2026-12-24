import { describe, expect, test } from "bun:test";
import { ensureWorld } from "./ai";
import { BALANCE } from "./balance";
import { preparoDaLuta } from "./base";
import type { GameWithWorld } from "./diplomacy";
import { BUILDING_IDS, createInitialGameState, heroisNovos, SPECIES_IDS } from "./game";
import { pesoDoPoder, poderDoBando, poderDoHeroi, poderEsperado } from "./poder";

const T0 = new Date("2026-12-22T12:00:00Z");
const P = BALANCE.poder;
function vila({ turno = 0, treino = 0, obras = 1 } = {}): GameWithWorld {
  const g = structuredClone(ensureWorld({ ...createInitialGameState(T0), villageName: "Vila Mel" }, { seed: 7, now: T0 })) as GameWithWorld;
  g.world.turno = turno;
  g.herois = heroisNovos();
  for (const id of SPECIES_IDS) g.herois[id].forca = treino;
  for (const id of BUILDING_IDS) g.buildings[id] = obras;
  return g;
}

describe("poder secreto", () => {
  test("a galinha começa com 200, e treino, classe e obra somam", () => {
    const g = vila();
    expect(poderDoHeroi(g, "galinha")).toBe(200);
    g.herois!.galinha.vida = 1;
    expect(poderDoHeroi(g, "galinha")).toBe(200 + P.porTreino);
    g.herois!.galinha.classe = "corneteira";
    g.buildings.farm = 3;
    expect(poderDoHeroi(g, "galinha")).toBe(200 + P.porTreino + P.classe + 2 * P.porObra);
  });
  test("treinar e construir deixam os inimigos mais fracos na mesma luta", () => {
    const parado = pesoDoPoder(vila({ turno: 12 }));
    const treinou = pesoDoPoder(vila({ turno: 12, treino: 3 }));
    const construiu = pesoDoPoder(vila({ turno: 12, obras: 4 }));
    expect(treinou).toBeLessThan(parado);
    expect(construiu).toBeLessThan(parado);
    expect(preparoDaLuta(vila({ turno: 12, treino: 3 }), null).opcoes.inimigo.vida).toBeLessThan(preparoDaLuta(vila({ turno: 12 }), null).opcoes.inimigo.vida);
  });
  test("ficar parado deixa tudo mais duro com os turnos, até um limite", () => {
    const pesos = [0, 10, 20, 40].map((turno) => pesoDoPoder(vila({ turno })));
    expect(pesos).toEqual([...pesos].sort((a, b) => a - b));
    expect(pesos.at(-1)).toBe(P.limites[1]);
    expect(pesoDoPoder(vila({ treino: 5, obras: 8 }))).toBe(P.limites[0]);
  });
  test("um herói esquecido na vila não derruba a conta", () => {
    const g = vila({ treino: 3 });
    const antes = poderDoBando(g);
    g.herois!.galinha.forca = 0;
    expect(poderDoBando(g)).toBe(antes);
  });
  test("save de antes dos heróis conta os turnos a partir da chegada deles", () => {
    const g = vila({ turno: 20 });
    g.world.heroisDesde = { temporada: 1, turno: 20 };
    expect(poderEsperado(g.world)).toBe(P.esperado.inicio);
  });
});

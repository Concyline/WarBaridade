import { describe, expect, test } from "bun:test";
import { attackStatus } from "../core/ai";
import { isOver, step, troopSlots } from "../core/battle";
import { createInitialGameState, type GameState } from "../core/game";
import { ajustarMarcha, comMapa, criarTreino, marchaSugerida, maximoNaMarcha, VAGAS } from "./treino";

function vila(prontas = 12): GameState {
  const g = createInitialGameState(new Date("2026-12-22T12:00:00Z"));
  g.villageName = "Vila Pataca Feroz";
  g.troops.galinha = { ...g.troops.galinha, count: prontas, working: 0, standbyMode: "ready" };
  return g;
}
const alvoDe = (g: ReturnType<typeof comMapa>) => g.world.territorios.find((t) => attackStatus(g, t.id) === null)!.id;

describe("mapa sem ajuda do servidor", () => {
  test("a mesma conta vê sempre o mesmo mapa, mesmo com a produção andando", () => {
    const a = comMapa(vila(), 7);
    const b = comMapa({ ...vila(), lastTickAt: "2026-12-23T00:00:00.000Z" }, 7);
    expect(a.world).toEqual(b.world);
  });
  test("se o save já tem mapa, vale o do save", () => {
    const salvo = comMapa(vila(), 1);
    expect(comMapa(salvo, 99).world).toBe(salvo.world);
  });
});

describe("marcha", () => {
  test("a sugestão cabe nas vagas", () => {
    const vagas = troopSlots(marchaSugerida(vila(500)));
    expect(vagas).toBeGreaterThan(0);
    expect(vagas).toBeLessThanOrEqual(VAGAS);
  });
  test("o máximo respeita as vagas e a prontidão", () => {
    expect(maximoNaMarcha(vila(500), {}, "galinha")).toBeLessThanOrEqual(VAGAS);
    expect(maximoNaMarcha(vila(3), {}, "galinha")).toBe(3);
  });
  test("quem voltou ao trabalho sai da marcha", () => {
    const g = vila(5);
    g.troops.galinha.working = 4;
    expect(ajustarMarcha(g, { galinha: 5 }).galinha).toBe(1);
  });
});

describe("treino", () => {
  test("luta até o fim sem mexer no save", () => {
    const g = comMapa(vila(), 7);
    const antes = structuredClone(g);
    const luta = criarTreino(g, alvoDe(g), marchaSugerida(g), 3);
    for (let i = 0; i < 10_000 && !isOver(luta); i++) step(luta, 50);
    expect(isOver(luta)).toBe(true);
    expect(g).toEqual(antes);
  });
  test("não começa sem bicho, com bicho demais ou contra a capital", () => {
    const g = comMapa(vila(500), 7);
    expect(() => criarTreino(g, alvoDe(g), {})).toThrow("pelo menos um");
    expect(() => criarTreino(g, alvoDe(g), { galinha: 500 })).toThrow("Não cabe");
    const capital = g.world.territorios.find((t) => t.capital)!;
    expect(() => criarTreino(g, capital.id, { galinha: 1 })).toThrow(RangeError);
  });
});

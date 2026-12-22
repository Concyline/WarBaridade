import { describe, expect, test } from "bun:test";
import { troopSlots } from "../core/battle";
import { createInitialGameState, type GameState } from "../core/game";
import { ajustarMarcha, marchaSugerida, maximoNaMarcha, VAGAS } from "./treino";

function vila(prontas = 12): GameState {
  const g = createInitialGameState(new Date("2026-12-22T12:00:00Z"));
  g.troops.galinha = { ...g.troops.galinha, count: prontas, working: 0, standbyMode: "ready" };
  return g;
}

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

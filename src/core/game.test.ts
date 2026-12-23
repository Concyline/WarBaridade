import { describe, expect, test } from "bun:test";
import {
  applyProduction,
  buildingCost,
  containsBlockedTerm,
  calculateRates,
  createInitialGameState,
  parseTroopAllocation,
  SPECIES_IDS,
  validateVillageName,
  type GameState,
} from "./game.ts";

function stateWithUrsos(food: number, at: Date): GameState {
  const state = createInitialGameState(at);
  for (const id of Object.keys(state.troops) as Array<keyof typeof state.troops>) {
    state.troops[id] = { count: 0, working: 0, standbyMode: "ready" };
  }
  state.troops.urso = { count: 20, working: 20, standbyMode: "ready" };
  state.resources = { patacas: 0, madeira: 0, comida: food };
  return state;
}

describe("produção e fome", () => {
  test("a fome entra no meio do intervalo, não só no início", () => {
    const start = new Date("2026-01-01T00:00:00.000Z");
    const later = new Date("2026-01-01T00:30:00.000Z");
    const withFood = applyProduction(stateWithUrsos(10, start), later);
    const withoutFood = applyProduction(stateWithUrsos(0, start), later);

    expect(withFood.resources.comida).toBe(0);
    expect(withFood.resources.patacas).toBeGreaterThan(withoutFood.resources.patacas);
    expect(withFood.resources.patacas).toBeLessThan(withoutFood.resources.patacas * 1.1);
    expect(withoutFood.resources.patacas).toBeLessThan(withFood.resources.patacas);
  });

  test("intervalo zero não altera o estado", () => {
    const start = new Date("2026-01-01T00:00:00.000Z");
    const state = createInitialGameState(start);
    expect(applyProduction(state, start)).toBe(state);
  });

  test("quem descansa come metade de quem espera de elmo", () => {
    const ready = stateWithUrsos(50, new Date());
    ready.troops.urso = { count: 1, working: 0, standbyMode: "ready" };
    const reserve = stateWithUrsos(50, new Date());
    reserve.troops.urso = { count: 1, working: 0, standbyMode: "reserve" };

    expect(calculateRates(reserve).comida).toBeGreaterThan(calculateRates(ready).comida);
  });
});

describe("tropas no servidor", () => {
  test("parseTroopAllocation ignora o count do cliente", () => {
    const current = createInitialGameState().troops;
    current.urso.count = 1;
    const parsed = parseTroopAllocation(
      {
        galinha: { count: 999, working: 6, standbyMode: "ready" },
        ovelha: { count: 4, working: 2, standbyMode: "reserve" },
        coruja: { count: 2, working: 1, standbyMode: "ready" },
        javali: { count: 1, working: 0, standbyMode: "ready" },
        lobo: { count: 1, working: 0, standbyMode: "ready" },
        urso: { count: 999, working: 999, standbyMode: "ready" },
      },
      current,
    );

    expect(parsed).toBeNull();
    const valid = parseTroopAllocation(
      {
        galinha: { count: 999, working: 6, standbyMode: "ready" },
        ovelha: { count: 4, working: 2, standbyMode: "reserve" },
        coruja: { count: 2, working: 1, standbyMode: "ready" },
        javali: { count: 1, working: 0, standbyMode: "ready" },
        lobo: { count: 1, working: 0, standbyMode: "ready" },
        urso: { count: 999, working: 1, standbyMode: "ready" },
      },
      current,
    );
    expect(valid?.galinha.count).toBe(8);
    expect(valid?.urso.count).toBe(1);
    expect(valid?.urso.working).toBe(1);
    // Quem não trabalha descansa, diga o cliente o que disser.
    for (const id of SPECIES_IDS) expect(valid![id].standbyMode).toBe("reserve");
  });
});

describe("moderação e custos", () => {
  test("blocklist é por token, não substring", () => {
    expect(validateVillageName("Vila Computador")).toBe("Vila Computador");
    expect(validateVillageName("Vila Disputa")).toBe("Vila Disputa");
    expect(validateVillageName("Vila Porra")).toBeNull();
  });

  test("custo do primeiro nível da Fazenda", () => {
    expect(buildingCost("farm", 1)).toEqual({ patacas: 35, madeira: 25, comida: 0 });
  });
});

test("a vila começa só com Galinha, Ovelha e Coruja, e cabe no Alojamento", () => {
  const { troops } = createInitialGameState();
  expect(SPECIES_IDS.filter((id) => troops[id].count > 0)).toEqual(["galinha", "ovelha", "coruja"]);
  for (const id of SPECIES_IDS) expect(troops[id].working).toBeLessThanOrEqual(troops[id].count);
});

describe("nome da vila", () => {
  test("barra palavrão, ódio e disfarces", () => {
    for (const nome of ["Putas do Vale", "p o r r a", "Vila Hitler", "Nazistas", "Caralhos", "Merdinha", "Pau no Cu", "Viado",
      "Porraa", "Arrombado", "Estupro", "PQP", "VilaHitler", "C4ralho", "P0rra", "Merda2"]) {
      expect([nome, containsBlockedTerm(nome)]).toEqual([nome, true]);
      expect(validateVillageName(nome)).toBeNull();
    }
  });
  test("nome inocente passa", () => {
    for (const nome of ["Computador", "Disputa", "Vila Pataca Feroz", "Porrada Fofa", "Vila do Veado", "Pinto Bravo", "Cuscuz da Serra",
      "Oficina do Urso", "Vila A B C", "Toca do Macaco", "Reputacao", "Curral", "Massa", "Cuca Legal"]) {
      expect([nome, containsBlockedTerm(nome)]).toEqual([nome, false]);
    }
  });
});

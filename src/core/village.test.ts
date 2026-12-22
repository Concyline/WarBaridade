import { describe, expect, test } from "bun:test";
import { ensureWorld, advanceWorld } from "./ai";
import { BALANCE } from "./balance";
import {
  applyProduction, BUILDING_IDS, BUILDINGS, buildingCost, calculateRates, createInitialGameState, dueJobs,
  getQueues, MAX_BUILDING_LEVEL, parseGameState, SPECIES_IDS, type GameState, type SpeciesId,
} from "./game";
import {
  buildMinutes, buildStatus, cancelJob, housing, housingCapacity, jobProgress, startBuilding, startTraining,
  trainCost, trainMinutes, trainQueueLimit, trainStatus, villageOverview,
} from "./village";

const T0 = new Date("2026-12-22T12:00:00.000Z");
const at = (min: number) => new Date(T0.getTime() + min * 60_000);

function rica(mudar?: (g: GameState) => void): GameState {
  const g = createInitialGameState(T0);
  g.resources = { patacas: 50_000, madeira: 50_000, comida: 50_000 };
  mudar?.(g);
  return g;
}
const tropa = (g: GameState, t: Partial<Record<SpeciesId, number>>, working = false) => {
  for (const id of SPECIES_IDS) {
    g.troops[id] = { count: t[id] ?? 0, working: working ? (t[id] ?? 0) : 0, standbyMode: "ready" };
  }
};
const perto = (a: GameState, b: GameState) => {
  for (const r of ["patacas", "madeira", "comida"] as const) expect(a.resources[r]).toBeCloseTo(b.resources[r], 5);
  expect(a.troops).toEqual(b.troops);
  expect(a.buildings).toEqual(b.buildings);
  expect(a.queues).toEqual(b.queues!);
};

describe("prédios do MVP", () => {
  test("os 6 prédios existem, com texto e custo", () => {
    expect(BUILDINGS.map((b) => b.id)).toEqual([...BUILDING_IDS]);
    for (const id of BUILDING_IDS) {
      const c = buildingCost(id, 1);
      expect(c.patacas + c.madeira + c.comida).toBeGreaterThan(0);
      expect(createInitialGameState(T0).buildings[id]).toBe(1);
    }
  });
  test("o texto do Alojamento bate com o BALANCE", () => {
    expect(BUILDINGS.find((b) => b.id === "housing")!.effect).toContain(`+${BALANCE.aldeia.vagasPorNivel} vagas`);
  });
  test("custo e tempo só crescem com o nível", () => {
    for (const id of BUILDING_IDS) {
      for (let n = 1; n < MAX_BUILDING_LEVEL - 1; n++) {
        expect(buildMinutes(id, n + 1)).toBeGreaterThan(buildMinutes(id, n));
        const soma = (c: { patacas: number; madeira: number; comida: number }) => c.patacas + c.madeira + c.comida;
        expect(soma(buildingCost(id, n + 1))).toBeGreaterThan(soma(buildingCost(id, n)));
      }
    }
  });
});

describe("fila de construção", () => {
  test("cobra na hora e o nível só sobe quando o tempo passa", () => {
    const g = rica();
    const r = startBuilding(g, "farm", T0);
    expect(r.ok).toBe(true);
    expect(r.state.resources.patacas).toBe(50_000 - buildingCost("farm", 1).patacas);
    expect(r.state.buildings.farm).toBe(1);
    expect(applyProduction(r.state, at(1.99)).buildings.farm).toBe(1);
    const pronto = applyProduction(r.state, at(2));
    expect(pronto.buildings.farm).toBe(2);
    expect(getQueues(pronto).build).toEqual([]);
    expect(g).toEqual(rica());
  });
  test("obras em série: a segunda espera a primeira", () => {
    let g = startBuilding(rica(), "farm", T0).state;
    g = startBuilding(g, "housing", at(1)).state;
    const [a, b] = getQueues(g).build;
    expect(b!.startsAt).toBe(a!.endsAt);
    expect(b!.endsAt).toBe(at(5).toISOString());
    expect(applyProduction(g, at(4.9)).buildings.housing).toBe(1);
    expect(applyProduction(g, at(5)).buildings.housing).toBe(2);
  });
  test("recusa: repetida, fila cheia, sem recurso, nível máximo, Centro do Chefe baixo, prédio inventado", () => {
    let g = startBuilding(rica(), "farm", T0).state;
    expect(startBuilding(g, "farm", T0)).toMatchObject({ ok: false, mensagem: "Já está na fila de obras." });
    g = startBuilding(g, "sawmill", T0).state;
    g = startBuilding(g, "mint", T0).state;
    expect(buildStatus(g, "housing")).toContain("cheia");
    expect(buildStatus(rica((s) => (s.resources.patacas = 0)), "farm")).toBe("O cofre chorou: falta 35 de Patacas.");
    expect(buildStatus(rica((s) => (s.buildings.farm = 10)), "farm")).toContain("máximo");
    expect(buildStatus(rica((s) => (s.buildings.farm = 2)), "farm")).toContain("Centro do Chefe");
    for (const id of ["__proto__", "castelo", 3, null]) expect(startBuilding(rica(), id, T0).ok).toBe(false);
  });
});

describe("fila de treino", () => {
  test("cada bicho entra na tropa na sua hora", () => {
    const r = startTraining(rica(), "galinha", 3, T0);
    expect(r.ok).toBe(true);
    expect(r.state.resources.patacas).toBe(50_000 - 180);
    const contas = [0, 2.9, 3, 6, 8.9, 9].map((m) => applyProduction(r.state, at(m)).troops.galinha.count);
    expect(contas).toEqual([6, 6, 7, 8, 8, 9]);
  });
  test("recém-treinado não vai trabalhar sozinho", () => {
    const g = applyProduction(startTraining(rica(), "galinha", 1, T0).state, at(3));
    expect(g.troops.galinha).toEqual({ count: 7, working: 3, standbyMode: "ready" });
  });
  test("mais forte custa mais e demora mais; Quartel melhor treina mais rápido", () => {
    for (let i = 1; i < SPECIES_IDS.length; i++) {
      const [fraca, forte] = [SPECIES_IDS[i - 1]!, SPECIES_IDS[i]!];
      expect(trainCost(forte).patacas).toBeGreaterThan(trainCost(fraca).patacas);
      expect(trainMinutes(forte, 1)).toBeGreaterThan(trainMinutes(fraca, 1));
    }
    expect(trainMinutes("urso", 10)).toBeLessThan(trainMinutes("urso", 1));
    expect(trainMinutes("urso", 10)).toBeGreaterThan(0);
  });
  test("os fortes exigem Quartel melhor", () => {
    expect(trainStatus(rica(), "urso")).toContain("nível 3");
    expect(trainStatus(rica((s) => (s.buildings.barracks = 3)), "urso")).toBeNull();
  });
  test("fila cheia, sem recurso e quantidade maluca", () => {
    const g = rica((s) => (s.buildings.housing = 10));
    expect(trainQueueLimit(g)).toBe(4);
    expect(trainStatus(g, "galinha", 4)).toBeNull();
    expect(trainStatus(g, "galinha", 5)).toContain("fila");
    expect(trainStatus(rica((s) => (s.resources.patacas = 10)), "galinha")).toContain("50 de Patacas");
    for (const n of [0, -1, 1.5, NaN, Infinity, "2", null, {}]) {
      const r = startTraining(g, "galinha", n, T0);
      expect(r.ok).toBe(false);
      expect(r.state.resources).toEqual(g.resources);
    }
    for (const id of ["constructor", "dragao", undefined]) expect(startTraining(g, id, 1, T0).ok).toBe(false);
  });
});

describe("Alojamento", () => {
  test("vagas pesam por espécie e a fila de treino reserva cama", () => {
    const g = rica();
    expect(housing(g)).toEqual({ used: 19, reserved: 0, total: 24, free: 5 });
    const r = startTraining(g, "galinha", 4, T0).state;
    expect(housing(r)).toEqual({ used: 19, reserved: 4, total: 24, free: 1 });
    const depois = applyProduction(r, at(12));
    expect(housing(depois)).toEqual({ used: 23, reserved: 0, total: 24, free: 1 });
    expect(trainStatus(depois, "ovelha", 2)).toContain("Alojamento");
  });
  test("Alojamento maior abre vaga só quando a obra termina", () => {
    const cheia = rica((s) => tropa(s, { galinha: 24 }));
    const g = startBuilding(cheia, "housing", T0).state;
    expect(trainStatus(g, "galinha")).toContain("Alojamento");
    expect(trainStatus(applyProduction(g, at(3)), "galinha")).toBeNull();
    expect(housingCapacity(2)).toBe(32);
  });
  test("vila superlotada não perde ninguém, só não treina", () => {
    const g = rica((s) => tropa(s, { galinha: 60 }));
    expect(housing(g).free).toBe(0);
    expect(trainStatus(g, "galinha")).toContain("Alojamento");
    expect(applyProduction(g, at(60)).troops.galinha.count).toBe(60);
    expect(parseGameState(JSON.parse(JSON.stringify(g)))!.troops.galinha.count).toBe(60);
  });
});

describe("cancelar", () => {
  test("devolve o que não foi usado e adianta a fila", () => {
    const g = startTraining(rica(), "galinha", 3, T0).state;
    const [a, b, c] = getQueues(g).train;
    const emEspera = cancelJob(g, b!.id, T0);
    expect(emEspera.ok).toBe(true);
    expect(emEspera.state.resources.patacas).toBe(g.resources.patacas + 60);
    expect(getQueues(emEspera.state).train).toEqual([a!, { ...c!, startsAt: a!.endsAt, endsAt: at(6).toISOString() }]);

    const naMetade = cancelJob(g, a!.id, at(1.5)).state;
    expect(naMetade.resources.patacas).toBeCloseTo(applyProduction(g, at(1.5)).resources.patacas + 30, 5);
    expect(getQueues(naMetade).train[0]).toMatchObject({ id: b!.id, startsAt: at(1.5).toISOString(), endsAt: at(4.5).toISOString() });
  });
  test("obra cancelada devolve o custo e pode ser pedida de novo com id novo", () => {
    const g = startBuilding(rica(), "farm", T0).state;
    const c = cancelJob(g, 1, T0).state;
    expect(c.resources).toEqual(rica().resources);
    expect(getQueues(startBuilding(c, "farm", T0).state).build[0]!.id).toBe(2);
  });
  test("não cancela o que já ficou pronto nem id inventado", () => {
    const g = startBuilding(rica(), "farm", T0).state;
    const tarde = cancelJob(g, 1, at(2));
    expect(tarde.ok).toBe(false);
    expect(tarde.state.buildings.farm).toBe(2);
    for (const id of [99, "1", null]) expect(cancelJob(g, id, T0).ok).toBe(false);
  });
});

describe("tempo: comida e produção no intervalo inteiro", () => {
  const cheia = () => {
    let g = rica((s) => {
      tropa(s, { galinha: 3, ovelha: 2, javali: 2 }, true);
      s.buildings.barracks = 2;
      s.resources = { patacas: 3_000, madeira: 3_000, comida: 400 };
    });
    g = startBuilding(g, "farm", T0).state;
    g = startBuilding(g, "sawmill", T0).state;
    g = startTraining(g, "galinha", 2, T0).state;
    g = startTraining(g, "javali", 2, T0).state;
    expect(getQueues(g).train).toHaveLength(4);
    return g;
  };
  test("um salto grande dá o mesmo que muitos passos pequenos", () => {
    const g = cheia();
    let passos = g;
    for (let m = 0.7; m < 300; m += 0.7) passos = applyProduction(passos, at(m));
    perto(applyProduction(passos, at(300)), applyProduction(g, at(300)));
  });
  test("o mesmo vale quando a comida acaba no meio", () => {
    const g = rica((s) => {
      tropa(s, { urso: 6, galinha: 2 }, true);
      s.resources = { patacas: 0, madeira: 0, comida: 20 };
      s.queues = getQueues(startBuilding(rica(), "farm", T0).state);
    });
    expect(calculateRates(g).comida).toBeLessThan(0);
    let passos = g;
    for (let m = 0.3; m < 60; m += 0.3) passos = applyProduction(passos, at(m));
    const salto = applyProduction(g, at(60));
    perto(applyProduction(passos, at(60)), salto);
    expect(salto.resources.comida).toBe(0);
    // Com fome, a tropa rende metade: menos que a produção cheia, mais que zero.
    expect(salto.resources.patacas).toBeLessThan(calculateRates(g).patacas * 60);
    expect(salto.resources.patacas).toBeGreaterThan(calculateRates(g).patacas * 30);
  });
  test("bicho novo só come depois de pronto", () => {
    const base = rica((s) => {
      tropa(s, {});
      s.buildings.barracks = 3;
      s.resources = { patacas: 5_000, madeira: 5_000, comida: 1_000 };
    });
    const r = startTraining(base, "urso", 1, T0).state;
    const pronto = trainMinutes("urso", 3);
    const fim = applyProduction(r, at(60));
    expect(fim.resources.comida).toBeCloseTo(1_000 - 300 + 4 * 60 - 2.3 * (60 - pronto), 5);
  });
  test("fazenda nova só produz depois de pronta, e tira a vila da fome", () => {
    const g = rica((s) => {
      tropa(s, { urso: 2 });
      s.resources = { patacas: 500, madeira: 500, comida: 0 };
    });
    const fim = applyProduction(startBuilding(g, "farm", T0).state, at(12));
    expect(fim.resources.comida).toBeCloseTo((8 - 4.6) * 10, 5);
  });
  test("ausência longa: produção para em 8 h, mas a fila termina pelo relógio", () => {
    const g = rica((s) => {
      s.buildings.commandCenter = 9;
      s.buildings.barracks = 9;
      s.queues = {
        nextId: 2, train: [],
        build: [{ id: 1, building: "mint", startsAt: at(0).toISOString(), endsAt: at(9 * 60).toISOString() }],
      };
      s.resources.patacas = 0;
    });
    const fim = applyProduction(g, at(24 * 60));
    expect(fim.buildings.mint).toBe(2);
    expect(fim.resources.patacas).toBeCloseTo(calculateRates(g).patacas * 480, 5);
    expect(fim.lastTickAt).toBe(at(24 * 60).toISOString());
  });
  test("relógio para trás não muda nada; data estragada volta a andar", () => {
    const g = startTraining(rica(), "galinha", 1, T0).state;
    expect(applyProduction(g, at(-5))).toBe(g);
    expect(applyProduction({ ...g, lastTickAt: "ontem" }, at(1)).lastTickAt).toBe(at(1).toISOString());
  });
  test("dueJobs lista o que terminou, em ordem", () => {
    let g = startTraining(rica(), "galinha", 1, T0).state;
    g = startBuilding(g, "farm", T0).state;
    expect(dueJobs(g, at(1))).toEqual([]);
    expect(dueJobs(g, at(10)).map((j) => ("building" in j ? j.building : j.species))).toEqual(["farm", "galinha"]);
  });
});

describe("saves", () => {
  const antigo = () => {
    const g = JSON.parse(JSON.stringify(ensureWorld(createInitialGameState(T0), { seed: 7, now: T0 })));
    delete g.queues;
    delete g.buildings.barracks;
    delete g.buildings.housing;
    for (const ia of g.world.ias) {
      delete ia.predios.barracks;
      delete ia.predios.housing;
    }
    return g;
  };
  test("save antigo ganha Quartel e Alojamento nível 1, filas vazias, e mantém mapa e tropa", () => {
    const bruto = antigo();
    const g = parseGameState(bruto)!;
    expect(g.buildings).toEqual({ commandCenter: 1, barracks: 1, farm: 1, sawmill: 1, mint: 1, housing: 1 });
    expect(g.queues).toEqual({ nextId: 1, build: [], train: [] });
    expect(g.troops).toEqual(bruto.troops);
    expect(g.resources).toEqual(bruto.resources);
    expect(g.world!.ias).toHaveLength(4);
    expect(startTraining(g, "galinha", 1, T0).ok).toBe(true);
  });
  test("state sem o campo queues também funciona", () => {
    const g = rica((s) => delete s.queues);
    expect(applyProduction(g, at(5)).buildings).toEqual(g.buildings);
    expect(startBuilding(g, "farm", T0).ok).toBe(true);
  });
  test("ida e volta pelo JSON preserva as filas", () => {
    const g = startTraining(startBuilding(rica(), "farm", T0).state, "ovelha", 2, T0).state;
    expect(parseGameState(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });
  test("fila estragada não derruba a vila", () => {
    const g = startTraining(rica(), "ovelha", 1, T0).state;
    const bom = getQueues(g).train[0]!;
    const ler = (queues: unknown) => parseGameState({ ...g, queues })!.queues!;
    for (const lixo of [null, 3, "x", [], { build: 1, train: null }]) expect(ler(lixo)).toEqual({ nextId: 1, build: [], train: [] });
    const lida = ler({
      nextId: 1, build: [],
      train: [bom, bom, null, { ...bom, id: 9, species: "dragao" }, { ...bom, id: 10, endsAt: "nunca" }, { ...bom, id: -1 }],
    });
    expect(lida).toEqual({ nextId: 2, build: [], train: [bom] });
    expect(parseGameState({ ...g, buildings: { ...g.buildings, housing: 99 } })).toBeNull();
  });
  test("as filas atravessam os turnos do mundo", () => {
    let g = ensureWorld(rica(), { seed: 7, now: T0 }) as GameState;
    g = startTraining(g, "ovelha", 2, T0).state;
    g = advanceWorld(applyProduction(g, at(5)), at(5)).state;
    expect(getQueues(g).train).toHaveLength(1);
    expect(applyProduction(g, at(8)).troops.ovelha.count).toBe(6);
  });
});

describe("para a tela", () => {
  test("progresso de quem está em obra e de quem espera", () => {
    const [a, b] = getQueues(startTraining(rica(), "galinha", 2, T0).state).train;
    expect(jobProgress(a!, at(1.5))).toEqual({ waiting: false, remainingMs: 90_000, progress: 0.5 });
    expect(jobProgress(b!, at(1.5))).toEqual({ waiting: true, remainingMs: 270_000, progress: 0 });
  });
  test("o resumo da aldeia traz tudo", () => {
    const o = villageOverview(rica((s) => (s.buildings.farm = 10)));
    expect(o.buildings).toHaveLength(6);
    expect(o.buildings.find((b) => b.id === "farm")).toMatchObject({ cost: null, minutes: null });
    expect(o.species.find((s) => s.id === "galinha")!.blocked).toBeNull();
    expect(o.trainQueue.limit).toBe(4);
  });
});

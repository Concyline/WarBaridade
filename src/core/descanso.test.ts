import { describe, expect, test } from "bun:test";
import { applyPlayerAttack, callGuard, prepareAttack } from "./ai";
import { BALANCE } from "./balance";
import { createBattle, isOver, powerStatus, result, step, triggerPower, type Lado } from "./battle";
import { cansar, deFolga, prontosParaLutar } from "./descanso";
import { fullStrength, hasWorld, peacePrice, type GameWithWorld } from "./diplomacy";
import { containsBlockedTerm, createInitialGameState, parseGameState, SPECIES_IDS, validateVillageName, type GameState } from "./game";
import { alvoDoTutorial, emDia, jogar, type Acao } from "./jogada";
import { housing } from "./village";
import { setPact } from "./world";

const T0 = new Date("2026-12-22T12:00:00Z");
const depois = (min: number) => new Date(T0.getTime() + min * 60_000);

function fazer(g: GameState, acao: Acao, agora = T0): GameWithWorld {
  const r = jogar(g, acao, agora);
  expect(r).toMatchObject({ ok: true });
  if (!hasWorld(r.state)) throw new Error("sem mundo");
  return r.state;
}
const passar = (g: GameState) => fazer(g, { tipo: "passarTurno" });
/** Vila fora do tutorial, onde as esperas valem. */
function vila(): GameWithWorld {
  const g = fazer(createInitialGameState(T0), { tipo: "renomear", nome: "Vila Pataca Feroz" });
  return comFortes(fazer(g, { tipo: "tutorial", ir: "pular" }));
}
/** A vila com um de cada forte, como quem já evoluiu o Quartel. */
function comFortes(g: GameWithWorld): GameWithWorld {
  const um = () => ({ count: 1, working: 0, standbyMode: "ready" as const });
  return { ...g, troops: { ...g.troops, javali: um(), lobo: um(), urso: um() } };
}
const trabalho = (g: GameState, n: number) => Object.fromEntries(SPECIES_IDS.map((id) =>
  [id, { ...g.troops[id], working: Math.min(n, g.troops[id].count) }])) as GameState["troops"];
describe("trabalhar ou lutar", () => {
  test("largar o trabalho leva um turno; voltar é na hora e desfaz a espera", () => {
    const g0 = vila();
    const g = fazer(g0, { tipo: "alocar", tropa: trabalho(g0, 0) });
    expect(prontosParaLutar(g).galinha).toBe(4); // 4 já estavam prontas; as outras 4 procuram o elmo
    expect(prontosParaLutar(emDia(g, depois(600)).state).galinha).toBe(4); // esperar de verdade não adianta
    expect(prontosParaLutar(passar(g)).galinha).toBe(8);
    const voltou = fazer(g, { tipo: "alocar", tropa: trabalho(g, 4) });
    expect(deFolga(voltou, "galinha", "trocou").quantos).toBe(0);
    expect(prontosParaLutar(voltou).galinha).toBe(4);
  });
  test("passar pela reserva não encurta a espera", () => {
    let g = vila();
    const tropa = trabalho(g, 0);
    g = fazer(g, { tipo: "alocar", tropa: { ...tropa, galinha: { ...tropa.galinha, standbyMode: "reserve" } } });
    g = fazer(g, { tipo: "alocar", tropa });
    expect(prontosParaLutar(g).galinha).toBe(4);
  });
  test("no tutorial da primeira vez ninguém espera", () => {
    const g0 = fazer(createInitialGameState(T0), { tipo: "renomear", nome: "Vila Mel" });
    expect(prontosParaLutar(fazer(g0, { tipo: "alocar", tropa: trabalho(g0, 0) })).galinha).toBe(8);
  });
  test("mexer muito na barra não enche o save", () => {
    let g = vila();
    for (let i = 0; i < 60; i++) g = fazer(g, { tipo: "alocar", tropa: trabalho(g, i % 2 ? 0 : 3) }, depois(i / 600));
    expect(g.folgas!.length).toBeLessThanOrEqual(2);
  });
});

test("revezar o cansado com quem estava na roça não apaga o descanso", () => {
  let g = vila();
  g = cansar(g, prontosParaLutar(g));
  const cansadas = deFolga(g, "galinha", "lutou").quantos;
  expect(cansadas).toBeGreaterThan(0);
  g = fazer(g, { tipo: "alocar", tropa: trabalho(g, 99) }, depois(2));
  g = fazer(g, { tipo: "alocar", tropa: trabalho(g, 0) }, depois(3));
  expect(deFolga(g, "galinha", "lutou").quantos).toBe(cansadas);
  expect(prontosParaLutar(g).galinha).toBe(0);
  g = passar(g);
  expect(prontosParaLutar(g).galinha).toBe(g.troops.galinha.count);
});

describe("capturados e camas", () => {
  test("todos mudam de lado: quem não tem cama fica de guarda e pode ser chamado", () => {
    const g = structuredClone(vila());
    const t = alvoDoTutorial(g)!;
    t.guarnicao = { galinha: 14 };
    for (const id of SPECIES_IDS) g.troops[id].working = 0;
    g.troops.urso.count = 7;
    const p = prepareAttack(g, t.id, { urso: 7, lobo: 1, javali: 1 });
    const luta = createBattle(p.ataque, p.defesa, p.opcoes);
    step(luta, BALANCE.batalha.limiteMs + 50);
    const r = result(luta)!;
    expect(r.conquista).toBe(true);
    const depoisDaLuta = applyPlayerAttack(g, t.id, r);
    const terra = depoisDaLuta.world.territorios.find((x) => x.id === t.id)!;
    const camas = housing(depoisDaLuta);
    expect(terra.guarnicao.galinha).toBeGreaterThan(0);
    // Ninguém some: vila + guarda = os que já moravam, menos as perdas, mais todos os capturados.
    expect(depoisDaLuta.troops.galinha.count + terra.guarnicao.galinha!).toBe(8 + r.capturados.galinha);

    expect(callGuard(depoisDaLuta, t.id).vieram).toEqual(camas.free > 0 ? { galinha: camas.free } : {});
    const maior = { ...depoisDaLuta, buildings: { ...depoisDaLuta.buildings, housing: 9 } };
    const chamou = fazer(maior, { tipo: "chamarGuarda", territorio: t.id });
    expect(chamou.world.territorios.find((x) => x.id === t.id)!.guarnicao).toEqual({});
    expect(housing(chamou).used).toBeLessThanOrEqual(housing(chamou).total);
  });
});

test("sozinha, a tropa usa os poderes: numa luta igual ela vence uma boa parte", () => {
  const tropa = { galinha: 5, ovelha: 4, javali: 2, lobo: 2, urso: 1 };
  const vitorias = (auto: boolean) => {
    let n = 0;
    for (let seed = 0; seed < 24; seed++) {
      const luta = createBattle(tropa, tropa, { diaOuNoite: "dia", seed: seed * 7919, ia: auto ? ["ataque", "defesa"] : ["defesa"] });
      step(luta, BALANCE.batalha.limiteMs + 50);
      if (result(luta)!.vencedor === "ataque") n++;
    }
    return n;
  };
  expect(vitorias(true)).toBeGreaterThan(vitorias(false) + 4);
});

test("a coruja chega a tempo de revelar a emboscada, sem mexer na recarga", () => {
  const revelou = (diaOuNoite: "dia" | "noite") => {
    let n = 0;
    for (let seed = 0; seed < 10; seed++) {
      const lado: Lado = "ataque";
      const s = createBattle({ coruja: 4, ovelha: 6, urso: 2 }, { ovelha: 12, lobo: 2 }, { diaOuNoite, terreno: "floresta", seed, ia: ["defesa"] });
      while (!isOver(s) && !powerStatus(s, lado, "coruja").pronto) step(s, 50);
      if (s.unidades.some((u) => u.oculto)) triggerPower(s, lado, "coruja");
      step(s, 6_000);
      if (s.diario.some((d) => d.tipo === "revelado")) n++;
    }
    return n;
  };
  expect(revelou("dia")).toBeGreaterThan(5);
  expect(revelou("noite")).toBeGreaterThan(5);
});

test("pôr a tropa de prontidão não barateia a paz", () => {
  const g = vila();
  setPact(g.world, "encrenca", "jogador", "guerra");
  const naRoca = { ...g, troops: trabalho(g, 99) };
  expect(fullStrength(naRoca, "jogador")).toBe(fullStrength(g, "jogador"));
  expect(peacePrice(naRoca, "encrenca")).toBe(peacePrice(g, "encrenca"));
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

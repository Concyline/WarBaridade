import { describe, expect, test } from "bun:test";
import { ensureWorld } from "./ai";
import { BALANCE } from "./balance";
import { createInitialGameState, parseGameState, SPECIES_IDS } from "./game";
import { jogar } from "./jogada";
import { readyTroops, troopSlots, troopStrength } from "./tropa";
import { housing } from "./village";
import { JOGADOR } from "./world";

const T0 = new Date("2026-12-22T12:00:00Z");
const E = BALANCE.especies;
const mundo = () => ensureWorld({ ...createInitialGameState(T0), villageName: "Vila Mel" }, { seed: 7, now: T0 });

test("quanto mais forte, mais caro, mais comilão e menos treinos por turno", () => {
  for (let i = 1; i < SPECIES_IDS.length; i++) {
    const [fraco, forte] = [E[SPECIES_IDS[i - 1]!], E[SPECIES_IDS[i]!]];
    const preco = (e: typeof fraco) => e.custo.patacas + e.custo.madeira + e.custo.comida;
    expect(forte.forca).toBeGreaterThan(fraco.forca);
    expect(preco(forte)).toBeGreaterThan(preco(fraco));
    expect(forte.treinoLugares).toBeGreaterThanOrEqual(fraco.treinoLugares);
    expect(forte.vagas).toBeGreaterThanOrEqual(fraco.vagas);
  }
  const come = SPECIES_IDS.map((id) => E[id].comidaPorMin);
  expect(Math.max(...come.slice(0, 3))).toBeLessThan(Math.min(...come.slice(3))); // os três fracos comem menos que os três fortes
});

test("todo bicho tem um freguês, e ninguém é freguês de si mesmo", () => {
  for (const id of SPECIES_IDS) {
    expect(SPECIES_IDS).toContain(E[id].fregues);
    expect(E[id].fregues).not.toBe(id);
  }
});

test("força, camas e quem está de elmo", () => {
  const { troops } = mundo();
  troops.galinha = { count: 5, working: 2, standbyMode: "ready" };
  troops.ovelha = { count: 5, working: 2, standbyMode: "reserve" };
  expect(readyTroops(troops)).toMatchObject({ galinha: 3, ovelha: 0 });
  expect(troopSlots({ galinha: 2, urso: 1 })).toBe(2 * E.galinha.vagas + E.urso.vagas);
  expect(troopStrength({ galinha: 2, lobo: 1 }, "dia")).toBe(Math.round(2 * E.galinha.forca + E.lobo.forca));
  expect(troopStrength({ coruja: 10 }, "noite")).toBeGreaterThan(troopStrength({ coruja: 10 }, "dia"));
});

describe("guarda que sobrou por falta de cama", () => {
  test("vem para a vila até encher as camas, e ninguém some", () => {
    const g = structuredClone(mundo());
    const t = g.world.territorios.find((x) => !x.capital)!;
    Object.assign(t, { dono: JOGADOR, guarnicao: { galinha: 60 } });
    const antes = g.troops.galinha.count;
    const r = jogar(g, { tipo: "chamarGuarda", territorio: t.id }, T0);
    expect(r.ok).toBe(true);
    const ficou = r.state.world!.territorios.find((x) => x.id === t.id)!.guarnicao.galinha!;
    expect(ficou).toBeGreaterThan(0);
    expect(r.state.troops.galinha.count + ficou).toBe(antes + 60);
    expect(housing(r.state).free).toBe(0);
  });
});

test("save do tempo da luta antiga abre, joga e larga o que não existe mais", () => {
  const velho = JSON.parse(JSON.stringify(mundo()));
  velho.folgas = [{ ate: T0.toISOString(), motivo: "lutou", tropa: { galinha: 2 } }];
  velho.world.agenda = { cafune: { mimos: 1, mimoTurno: 2, recusaAteTurno: 0, trocaAteTurno: 0, ajudaAteTurno: 9 } };
  const lido = parseGameState(velho)!;
  expect(lido).not.toHaveProperty("folgas");
  expect(lido.world!.agenda!.cafune).toEqual({ mimos: 1, mimoTurno: 2, recusaAteTurno: 0, trocaAteTurno: 0 });
  expect(lido.troops).toEqual(mundo().troops);
  expect(jogar(lido, { tipo: "passarTurno" }, T0).ok).toBe(true);
});

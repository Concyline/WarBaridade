import { describe, expect, test } from "bun:test";
import { BALANCE } from "./balance";
import { agendaDe } from "./diplomacy";
import { applyProduction, calculateRates, createInitialGameState, getQueues, parseGameState, type GameState } from "./game";
import { emDia, jogar } from "./jogada";
import { aTurnos, relogio, TURNO_MS, turnosAte } from "./turno";
import { setPact } from "./world";

const T0 = new Date("2026-12-22T12:00:00Z");
const depois = (min: number) => new Date(T0.getTime() + min * 60_000);
const vila = (): GameState => {
  const g = jogar(createInitialGameState(T0), { tipo: "renomear", nome: "Vila Pataca Feroz" }, T0).state;
  return jogar(g, { tipo: "tutorial", ir: "pular" }, T0).state;
};

describe("o tempo só anda com o turno", () => {
  test("esperar horas não produz, não constrói e não mexe nos rivais", () => {
    const g = jogar(vila(), { tipo: "construir", predio: "farm" }, T0).state;
    expect(emDia(g, depois(60 * 24))).toEqual({ state: g, mudou: false });
  });
  test("passar o turno dá 10 minutos da ilha de produção e um turno do mundo", () => {
    const g = vila();
    for (const ia of g.world!.ias) agendaDe(g.world!, ia.id).conversaAteTurno = 99; // sem presente de vizinho na conta
    const r = jogar(g, { tipo: "passarTurno" }, depois(999));
    expect(r.ok).toBe(true);
    expect(relogio(r.state).getTime() - relogio(g).getTime()).toBe(TURNO_MS);
    expect(r.state.world!.turno).toBe(g.world!.turno + 1);
    expect(r.state.resources.patacas).toBeCloseTo(g.resources.patacas + calculateRates(g).patacas * BALANCE.mundo.turnoMin, 5);
  });
  test("a mesma vila passa o mesmo turno, a qualquer hora do dia", () => {
    const g = vila();
    expect(jogar(g, { tipo: "passarTurno" }, depois(1)).state).toEqual(jogar(g, { tipo: "passarTurno" }, depois(5_000)).state);
  });
  test("sem nome não há turno", () => {
    expect(jogar(createInitialGameState(T0), { tipo: "passarTurno" }, T0).ok).toBe(false);
  });
  test("a marcha avisada chega depois do aviso inteiro", () => {
    let g = structuredClone(vila());
    const terra = g.world!.territorios.find((t) => !t.capital && t.dono === null)!;
    terra.dono = "jogador";
    terra.guarnicao = {};
    setPact(g.world!, "encrenca", "jogador", "guerra");
    const { aviso } = BALANCE.ia.contraJogador;
    g.world!.marchas.push({ id: 7, ia: "encrenca", alvo: terra.id, tropa: { galinha: 1 }, chegaNoTurno: g.world!.turno + aviso, motivo: "ambicao" });
    for (let i = 0; i < aviso; i++) {
      expect(g.world!.marchas.some((m) => m.id === 7)).toBe(true);
      g = jogar(g, { tipo: "passarTurno" }, T0).state;
    }
    expect(g.world!.marchas.some((m) => m.id === 7)).toBe(false);
    expect(g.ultimoDesfecho?.lado).toBe("defesa");
  });
});

describe("save do tempo do relógio", () => {
  const antigo = (): GameState => {
    const { ritmo: _, ...g } = vila();
    const daqui = (min: number) => depois(min).toISOString();
    const velho = {
      ...g,
      queues: {
        nextId: 5,
        build: [
          { id: 1, building: "farm", startsAt: daqui(0), endsAt: daqui(5) },
          { id: 2, building: "mint", startsAt: daqui(5), endsAt: daqui(90) },
          { id: 3, building: "sawmill", startsAt: daqui(90), endsAt: daqui(200) },
        ],
        train: [{ id: 4, species: "urso", startsAt: daqui(0), endsAt: daqui(60) }],
      },
      folgas: [{ ate: daqui(45), motivo: "lutou", tropa: { galinha: 2 } }], // campo do tempo da luta antiga
    };
    return velho as GameState;
  };
  test("recebe o que produziu, e o resto termina no primeiro turno", () => {
    const { state: g, mudou } = emDia(parseGameState(JSON.parse(JSON.stringify(antigo())))!, depois(30));
    expect(mudou).toBe(true);
    expect(g.ritmo).toBe("turnos");
    expect(g.resources).toEqual(applyProduction(antigo(), depois(30)).resources);
    expect(g.buildings.farm).toBe(2);
    for (const job of [...getQueues(g).build, ...getQueues(g).train]) expect(turnosAte(g, job.endsAt)).toBe(1);

    const virou = jogar(g, { tipo: "passarTurno" }, depois(30)).state;
    expect(virou.buildings).toMatchObject({ farm: 2, mint: 2, sawmill: 2 });
    expect(virou.troops.urso.count).toBe(1);
    expect(virou).not.toHaveProperty("folgas"); // o descanso acabou junto com a luta antiga
    expect(getQueues(virou)).toEqual({ nextId: 5, build: [], train: [] });
  });
  test("converte uma vez só, e a conversão sobrevive a gravar", () => {
    const g = aTurnos(antigo(), depois(30));
    expect(aTurnos(g, depois(600))).toBe(g);
    expect(parseGameState(JSON.parse(JSON.stringify(g)))!.ritmo).toBe("turnos");
  });
  test("data estragada não trava a vila", () => {
    const g = aTurnos({ ...antigo(), lastTickAt: "ontem" }, depois(30));
    expect(jogar(g, { tipo: "passarTurno" }, depois(30)).ok).toBe(true);
    expect(turnosAte({ ...g, lastTickAt: "ontem" }, depois(0).toISOString())).toBeGreaterThan(0);
  });
});

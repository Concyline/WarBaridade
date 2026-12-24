import { describe, expect, test } from "bun:test";
import {
  AJUDANTES, ajudantesNaTerra, ajudantesNovos, assustado, cercaDe, colher, colheitaPrevista, comAjudantes, comFome, deFolga, fugirDaInvasao, horaExtra, lugares, mandar, montesEm, moradoresDaVila,
  nivelDoAjudante, previsao, problemaDaOrdem, quemEstaEm, rendaDoTurno, trabalhando, vezesDoDia,
} from "./ajudantes";
import { ensureWorld } from "./ai";
import { BALANCE } from "./balance";
import { preparoDaLuta } from "./base";
import type { GameWithWorld } from "./diplomacy";
import { AJUDANTE_IDS, applyProduction, BUILDING_IDS, createInitialGameState, parseGameState, SPECIES, SPECIES_IDS, type AjudanteId, type GameState, type LugarDeTrabalho } from "./game";
import { emDia, jogar } from "./jogada";
import { relogio, TURNO_MS } from "./turno";
import { SERVOS, VILOES } from "./viloes";
import { JOGADOR } from "./world";

const A = BALANCE.ajudantes;
const T0 = new Date("2026-12-22T12:00:00Z");
/** Vila com mundo, todos os ajudantes em casa e `terras` conquistadas. */
function vila(terras = 0, alojamento = 6): GameWithWorld {
  const g = structuredClone(comAjudantes(ensureWorld({ ...createInitialGameState(T0), villageName: "Vila Mel" }, { seed: 7, now: T0 })));
  g.buildings.housing = alojamento;
  for (const t of g.world!.territorios.filter((x) => x.dono === null).slice(0, terras)) t.dono = JOGADOR;
  return g as GameWithWorld;
}
const mande = (g: GameState, ...ordens: Array<[AjudanteId, LugarDeTrabalho | null]>): GameWithWorld => ordens.reduce<GameState>((s, [id, lugar]) => {
  const r = mandar(s, id, lugar);
  expect([id, lugar, r.mensagem, r.ok]).toEqual([id, lugar, "", true]);
  return r.state;
}, g) as GameWithWorld;
const minhas = (g: GameWithWorld) => g.world.territorios.filter((t) => t.dono === JOGADOR && !t.capital).map((t) => t.id);
const passar = (g: GameState) => { const r = jogar(g, { tipo: "passarTurno" }, T0); expect(r.ok).toBe(true); return r.state as GameWithWorld; };

describe("quem são", () => {
  test("são seis, e nenhum é da espécie de um herói, de um vilão ou de um servo", () => {
    const outros = [...SPECIES.map((s) => s.name), ...Object.values(VILOES).map((v) => v.bicho), ...Object.values(SERVOS).map((s) => s.nome)];
    expect(AJUDANTE_IDS).toHaveLength(6);
    for (const id of AJUDANTE_IDS) expect(outros.some((o) => o.startsWith(AJUDANTES[id].bicho))).toBe(false);
  });
  test("começam três, e o Alojamento chama os outros", () => {
    expect(moradoresDaVila(vila(0, 1))).toHaveLength(3);
    expect(moradoresDaVila(vila(0, 6))).toEqual([...AJUDANTE_IDS]);
    expect(problemaDaOrdem(vila(0, 1), "preguica", "farm")).toContain("Alojamento");
  });
});

describe("mandar para o trabalho", () => {
  test("um por lugar: quem chega troca com quem estava", () => {
    const g = mande(vila(), ["capivara", "farm"], ["castor", "sawmill"], ["capivara", "sawmill"]);
    expect([quemEstaEm(g, "sawmill"), quemEstaEm(g, "farm")]).toEqual(["capivara", "castor"]);
    expect(trabalhando(g)).toBe(2);
    expect(deFolga(mande(g, ["castor", null]))).toContain("castor");
  });
  test("os seis prédios aceitam ajuda, e cada terra abre a colheita e a cerca", () => {
    expect(lugares(vila())).toEqual([...BUILDING_IDS]);
    const g = vila(2);
    const [a] = minhas(g);
    expect(lugares(g)).toHaveLength(6 + 4);
    expect(mandar(g, "castor", `colher:${a}`).ok).toBe(true);
    expect(mandar(vila(), "castor", `colher:${a}`).ok).toBe(false);
  });
  test("a ordem vale até mudar, e quem trabalha pega experiência", () => {
    let g = mande(vila(), ["castor", "sawmill"]);
    for (let i = 0; i < A.experiencia.turnos; i++) g = passar(g);
    expect(quemEstaEm(g, "sawmill")).toBe("castor");
    expect(nivelDoAjudante(g.ajudantes!.time.castor)).toBe(2);
    expect(nivelDoAjudante(g.ajudantes!.time.capivara)).toBe(1);
  });
});

describe("quanto rende", () => {
  const total = (g: GameState, id: AjudanteId, lugar: LugarDeTrabalho, extra = false) => {
    const { recursos } = previsao(g, id, lugar, extra);
    return recursos.patacas + recursos.madeira + recursos.comida;
  };
  test("cada um rende mais no seu ofício, e o prédio melhor rende mais", () => {
    const g = vila(1);
    const [t] = minhas(g);
    for (const [id, lugar] of [["capivara", "farm"], ["castor", "sawmill"], ["esquilo", "mint"], ["jumento", `colher:${t}`]] as Array<[AjudanteId, LugarDeTrabalho]>) {
      for (const outro of AJUDANTE_IDS) if (outro !== id) expect(total(g, id, lugar)).toBeGreaterThan(total(g, outro, lugar));
    }
    const maior = { ...g, buildings: { ...g.buildings, farm: 4 } };
    expect(total(maior, "capivara", "farm")).toBeGreaterThan(total(g, "capivara", "farm") * 1.9);
  });
  test("a ilha rende mais a cada dia, e no último dia o mesmo ajudante traz bem mais que no primeiro", () => {
    const em = (turno: number) => { const g = vila(); g.world.turno = turno; return g; };
    const dias = [0, 6, 12, 18, 24, 30, 36].map((t) => total(em(t), "macaco", "farm"));
    for (let i = 1; i < 7; i++) expect(dias[i]!).toBeGreaterThan(dias[i - 1]!);
    expect(vezesDoDia(em(41))).toBeCloseTo(1 + 6 * A.porDia);
  });
  test("lugar parado junta até três montes; colher zera, e o castor aproveita melhor", () => {
    let g = passar(passar(passar(vila())));
    expect(montesEm(g, "farm")).toBe(3);
    expect(total(g, "macaco", "farm") / total(vila(), "macaco", "farm")).toBeCloseTo(A.montes[2]!, 1);
    expect(previsao(g, "castor", "farm").fatores.map((f) => f.nome)).toContain("Dente afiado");
    g = passar(mande(g, ["capivara", "farm"]));
    expect(montesEm(g, "farm")).toBe(1);
  });
  test("a preguiça pega no tranco e volta ao começo se mudar de lugar", () => {
    let g = mande(vila(), ["preguica", "farm"]);
    const primeiro = total(g, "preguica", "farm");
    g = passar(passar(g));
    expect(total(g, "preguica", "farm")).toBeGreaterThan(primeiro * 1.3);
    g = mande(g, ["preguica", "sawmill"], ["preguica", "farm"]);
    expect(g.ajudantes!.time.preguica.seguidos).toBe(0);
  });
  test("o que a tela prevê é o que o cofre recebe", () => {
    const g = mande(vila(1), ["capivara", "farm"], ["castor", "sawmill"], ["esquilo", "mint"], ["macaco", "commandCenter"]);
    const renda = rendaDoTurno(g);
    const { state, colheita } = colher(g, g);
    expect(colheita.total).toEqual(colheitaPrevista(g));
    expect(state.resources.comida).toBe(g.resources.comida + colheita.total.comida);
    const depois = colher(g, applyProduction(g, new Date(relogio(g).getTime() + TURNO_MS))).state;
    for (const r of ["patacas", "madeira", "comida"] as const) expect(Math.abs(depois.resources[r] - g.resources[r] - renda[r])).toBeLessThanOrEqual(1);
  });
  test("com fome, rendem metade; com gente na Fazenda a vila se paga", () => {
    const g = mande(vila(), ["castor", "sawmill"]);
    const cheia = colher(g, g).colheita.total.madeira;
    g.resources.comida = 0;
    expect(comFome(g)).toBe(true);
    expect(colher(g, g).colheita.total.madeira).toBe(Math.round(cheia / 2));
    expect(rendaDoTurno(mande(g, ["capivara", "farm"])).comida).toBeGreaterThan(0);
  });
});

describe("hora extra", () => {
  test("rende mais; às vezes o ajudante se enrola, traz menos e descansa um turno", () => {
    let base = mande(vila(), ["castor", "sawmill"]);
    expect(horaExtra(base, "capivara", true).ok).toBe(false); // está de folga
    base = horaExtra(base, "castor", true).state as GameWithWorld;
    const p = previsao(base, "castor", "sawmill", true);
    expect(p.risco).toBe(A.extra.risco);
    let enrolou = 0;
    for (let seed = 0; seed < 200; seed++) {
      const g = { ...base, world: { ...base.world, seed } };
      const { state, colheita } = colher(g, g);
      expect(colher(g, g).colheita).toEqual(colheita); // recarregar não muda a sorte
      if (!colheita.enrolados.length) { expect(colheita.total.madeira).toBe(p.recursos.madeira); continue; }
      enrolou++;
      expect(colheita.total.madeira).toBeLessThan(previsao(base, "castor", "sawmill").recursos.madeira);
      expect(problemaDaOrdem(state, "castor", "sawmill")).toContain("descansa");
      expect(problemaDaOrdem(colher(state, state).state, "castor", "sawmill")).toBeNull();
    }
    expect(enrolou / 200).toBeGreaterThan(A.extra.risco - 0.12);
    expect(enrolou / 200).toBeLessThan(A.extra.risco + 0.12);
  });
  test("a capivara nunca se enrola", () => {
    const g = mande(vila(), ["capivara", "farm"]);
    expect(previsao(g, "capivara", "farm", true).risco).toBe(0);
  });
});

describe("terras, cerca e preparo do bando", () => {
  test("a cerca custa madeira, sobe até o teto e enfraquece quem ataca", () => {
    let g = vila(1);
    const [t] = minhas(g) as [string];
    g.resources.madeira = 1_000;
    g = mande(g, ["jumento", `cercar:${t}`]);
    const { state } = colher(g, g);
    expect([cercaDe(state, t), state.resources.madeira]).toEqual([2, 1_000 - 2 * A.cerca.madeira]);
    const sem = preparoDaLuta(g, "encrenca", t).opcoes.inimigo;
    const com = preparoDaLuta(state as GameWithWorld, "encrenca", t).opcoes.inimigo;
    expect(com.vida).toBeCloseTo(sem.vida * (1 - 2 * A.cerca.vale));
    expect(preparoDaLuta(state as GameWithWorld, "encrenca").opcoes.inimigo).toEqual(sem); // só vale defendendo
    const outra = colher(state, state).state;
    expect(cercaDe(outra, t)).toBe(A.cerca.degraus);
    expect(lugares(outra)).not.toContain(`cercar:${t}`);
  });
  test("sem madeira a cerca espera, e a madeira não fica negativa", () => {
    const g = vila(1);
    const [t] = minhas(g) as [string];
    g.resources.madeira = A.cerca.madeira - 1;
    const { state } = colher(mande(g, ["jumento", `cercar:${t}`]), g);
    expect([cercaDe(state, t), state.resources.madeira]).toEqual([0, A.cerca.madeira - 1]);
  });
  test("terra perdida leva a cerca e devolve quem trabalhava lá", () => {
    let g = vila(1);
    const [t] = minhas(g) as [string];
    g = mande(g, ["jumento", `colher:${t}`]);
    g.ajudantes!.cercas[t] = 2;
    const perdida = { ...g, world: { ...g.world, territorios: g.world.territorios.map((x) => (x.id === t ? { ...x, dono: "encrenca" } : x)) } };
    const { state } = emDia(perdida, T0);
    expect([state.ajudantes!.time.jumento.lugar, state.ajudantes!.cercas]).toEqual([null, {}]);
  });
  test("Quartel e Alojamento rendem recurso, e nenhum ajudante mexe na luta", () => {
    const g = mande(vila(), ["macaco", "barracks"], ["castor", "housing"]);
    for (const [id, lugar] of [["macaco", "barracks"], ["castor", "housing"]] as const) {
      const { patacas, madeira, comida } = previsao(g, id, lugar).recursos;
      expect(patacas + madeira + comida).toBeGreaterThan(0);
    }
    const pronto = passar(g);
    expect(preparoDaLuta(pronto, null).reforcos).toEqual(preparoDaLuta(passar(vila()), null).reforcos);
  });
});

describe("invasão", () => {
  const colhendo = () => {
    const g = vila(1);
    const [t] = minhas(g) as [string];
    const pronto = mande(g, ["capivara", `colher:${t}`], ["castor", "sawmill"]);
    pronto.ajudantes!.montes = { [`colher:${t}`]: 3 };
    pronto.ajudantes!.cercas = { [t]: 2 };
    return { g: pronto, t };
  };
  test("quem estava na terra foge por dois turnos e perde os montes; a cerca e os outros ficam", () => {
    const { g, t } = colhendo();
    expect(ajudantesNaTerra(g, t)).toEqual(["capivara"]);
    const depois = structuredClone(g);
    expect(fugirDaInvasao(depois, t)).toEqual(["capivara"]);
    expect(depois.ajudantes!.time.capivara).toMatchObject({ lugar: null, seguidos: 0, susto: A.susto });
    expect(depois.ajudantes!.time.castor.lugar).toBe("sawmill");
    expect([montesEm(depois, `colher:${t}`), cercaDe(depois, t)]).toEqual([1, 2]);
    expect(problemaDaOrdem(depois, "capivara", "farm")).toContain("2 turnos");
    expect(fugirDaInvasao(depois, t)).toEqual([]);
  });
  test("volta a trabalhar depois de dois turnos", () => {
    const { g, t } = colhendo();
    fugirDaInvasao(g, t);
    const um = passar(g);
    expect(assustado(um, "capivara")).toBe(1);
    expect(mandar(um, "capivara", "farm").ok).toBe(false);
    expect(mandar(passar(um), "capivara", "farm").ok).toBe(true);
  });
  test("terra que recebe marcha neste turno não entrega a colheita", () => {
    const { g, t } = colhendo();
    const livre = colher(g, g).colheita.total;
    const invadida = colher(g, g, [t]).colheita.total;
    expect(invadida.madeira).toBeGreaterThan(0); // a serraria continua
    expect(invadida.patacas + invadida.comida).toBeLessThan(livre.patacas + livre.comida);
  });
});

describe("saves", () => {
  test("a tropa que trabalhava se aposenta uma vez só, vira experiência e devolve o treino pago", () => {
    const g = ensureWorld({ ...createInitialGameState(T0), villageName: "Vila Mel" }, { seed: 7, now: T0 });
    g.troops.galinha.count = 60;
    g.queues = { nextId: 2, build: [], train: [{ id: 1, species: "urso", startsAt: T0.toISOString(), endsAt: "2026-12-22T12:10:00.000Z" }] };
    const { state } = emDia(g, T0);
    expect(SPECIES_IDS.every((id) => state.troops[id].count === 0)).toBe(true);
    expect(state.queues!.train).toEqual([]);
    expect(state.resources.patacas).toBe(g.resources.patacas + BALANCE.especies.urso.custo.patacas);
    expect(nivelDoAjudante(state.ajudantes!.time.castor)).toBeGreaterThan(1);
    expect(emDia(state, T0)).toEqual({ state, mudou: false });
  });
  test("vila nova começa do zero", () => {
    const { state } = emDia({ ...createInitialGameState(T0), villageName: "Vila Mel" }, T0);
    expect(state.ajudantes).toEqual(ajudantesNovos());
  });
  test("gravar e abrir não muda nada; pedaço estragado volta ao começo sem perder a vila", () => {
    const g = passar(mande(vila(1), ["castor", "sawmill"], ["jumento", "farm"]));
    expect(parseGameState(JSON.parse(JSON.stringify(g)))).toEqual(g);
    const ruim = JSON.parse(JSON.stringify(g));
    Object.assign(ruim.ajudantes.time.castor, { lugar: "lua", turnos: -4 });
    ruim.ajudantes.time.macaco = 7;
    ruim.ajudantes.montes = { farm: 99, "<script>": 2 };
    ruim.ajudantes.preparo = { forca: 50, vida: 2 }; // save de antes: o preparo saiu do jogo
    ruim.ajudantes.time.preguica.susto = 99;
    const lido = parseGameState(ruim)!.ajudantes!;
    expect(lido.time.castor).toMatchObject({ lugar: null, turnos: 0 });
    expect(lido.time.macaco.lugar).toBeNull();
    expect(lido.time.jumento.lugar).toBe("farm");
    expect(lido.montes).toEqual({ farm: 3 });
    expect("preparo" in lido).toBe(false);
    expect(lido.time.preguica.susto ?? 0).toBeLessThan(10);
  });
  test("dois ajudantes no mesmo lugar no save: fica o primeiro", () => {
    const g = JSON.parse(JSON.stringify(mande(vila(), ["castor", "farm"])));
    g.ajudantes.time.capivara.lugar = "farm";
    const { time } = parseGameState(g)!.ajudantes!;
    expect([time.capivara.lugar, time.castor.lugar]).toEqual(["farm", null]);
  });
});

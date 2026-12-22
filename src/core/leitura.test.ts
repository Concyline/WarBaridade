import { describe, expect, test } from "bun:test";
import { answerProposal, createWorld, ensureWorld, prepareDefense, applyPlayerDefense, runWorldTurn, type GameWithWorld } from "./ai";
import { BALANCE } from "./balance";
import { createBattle, result, step, type Tropa } from "./battle";
import { ATRIBUTOS, createInitialGameState, heroisNovos, parseGameState, SPECIES_IDS } from "./game";
import { FRASES_DE_MOTIVO, guardaReforcada, lerJogador, naUniao, porque, terrasAMais, topaUniao } from "./leitura";
import { changeOpinion, getAi, getTerritory, JOGADOR, pactBetween, setPact, territoriesOf, type Noticia } from "./world";

const AGORA = new Date("2026-12-22T12:00:00.000Z");
const R = BALANCE.ia.reage;

/** Jogador com `terras` terras (as mais perto da vila) e a tropa pedida, já fora do sossego do começo. */
function cena(seed: number, terras: number, tropa: Tropa = { galinha: 6, ovelha: 4, lobo: 2 }): GameWithWorld {
  const g = ensureWorld(createInitialGameState(AGORA), { seed, now: AGORA });
  g.world.turno = 20;
  g.world.sossegoAteTurno = 0;
  const livres = g.world.territorios.filter((t) => !t.capital).sort((a, b) => a.nivel - b.nivel);
  for (const t of livres.slice(0, terras)) { t.dono = JOGADOR; t.guarnicao = {}; }
  for (const id of SPECIES_IDS) g.troops[id] = { count: tropa[id] ?? 0, working: 0, standbyMode: "ready" };
  for (const ia of g.world.ias) ia.agirNoTurno = 0;
  return g;
}
const darTropa = (g: GameWithWorld, n: number) => {
  for (const ia of g.world.ias) for (const id of SPECIES_IDS) ia.tropa[id].count = n;
};
function rodar(g: GameWithWorld, turnos: number) {
  const eventos: Noticia[] = [];
  for (let i = 0; i < turnos; i++) {
    const r = runWorldTurn(g);
    g = r.state;
    eventos.push(...r.eventos);
  }
  return { g, eventos };
}

describe("todo chefe joga em todo turno e conta o motivo", () => {
  test("cada rival aparece no jornal de cada turno com um porquê", () => {
    let g = cena(4, 2);
    for (let i = 0; i < 42; i++) {
      const r = runWorldTurn(g);
      g = r.state;
      for (const ia of g.world.ias) {
        const jogadas = r.eventos.filter((n) => n.quem === ia.id && n.porque);
        expect(jogadas.length).toBeGreaterThanOrEqual(1);
      }
    }
    expect(parseGameState(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });

  test("as frases são curtas, variam e não gastam o sorteio do mundo", () => {
    expect(new Set(FRASES_DE_MOTIVO).size).toBe(FRASES_DE_MOTIVO.length);
    for (const f of FRASES_DE_MOTIVO) expect(f.length).toBeLessThanOrEqual(90);
    const w = createWorld(1, AGORA);
    const rng = w.rng;
    const frase = porque(w, "encrenca", "crescendo", JOGADOR, 7);
    expect(frase).toContain("7 terras");
    expect(porque(w, "encrenca", "crescendo", JOGADOR, 7)).toBe(frase);
    expect(w.rng).toBe(rng);
  });
});

describe("jogador crescendo demais", () => {
  test("até o tolerado ninguém se incomoda; depois, a guarda dos outros cresce até o teto", () => {
    expect(terrasAMais(cena(1, R.terrasLivres).world)).toBe(0);
    expect(guardaReforcada(cena(1, R.terrasLivres).world)).toBe(1);
    expect(guardaReforcada(cena(1, R.terrasLivres + 2).world)).toBeCloseTo(1 + 2 * R.guarda);
    expect(guardaReforcada(cena(1, 12).world)).toBeLessThanOrEqual(R.guardaMaxima);
  });

  test("os rivais se unem, param de brigar entre si, e amigo do jogador fica de fora", () => {
    const g = cena(2, R.terrasLivres + R.uniao.aPartir);
    setPact(g.world, "encrenca", "jeitinho", "guerra");
    changeOpinion(g.world, "cafune", JOGADOR, 100);
    const { g: fim, eventos } = rodar(g, 1);
    expect(eventos.some((n) => n.tipo === "uniao")).toBe(true);
    expect(fim.world.uniao!.membros).not.toContain("cafune");
    expect(naUniao(fim.world, "encrenca")).toBe(true);
    expect(pactBetween(fim.world, "encrenca", "jeitinho")?.tipo).not.toBe("guerra");

    // Fechar acordo depois também tira o chefe da união.
    setPact(fim.world, "encrenca", JOGADOR, "tregua", 10);
    expect(topaUniao(fim.world, "encrenca")).toBe(false);
    expect(naUniao(fim.world, "encrenca")).toBe(false);
  });

  test("com poucas terras não há união", () => {
    expect(rodar(cena(2, R.terrasLivres), 12).eventos.some((n) => n.tipo === "uniao")).toBe(false);
  });

  test("marcha conjunta: ninguém ganha nem perde bicho na conta, e cada sócio recebe os seus de volta", () => {
    for (let seed = 0; seed < 40; seed++) {
      const g = cena(seed, 7, { ovelha: 12, lobo: 6 });
      darTropa(g, 4);
      let fim = g;
      for (let i = 0; i < 6 && !fim.world.marchas.some((item) => item.socios); i++) fim = runWorldTurn(fim).state;
      const m = fim.world.marchas.find((item) => item.socios);
      if (!m) continue;
      expect(m.socios!.every((s) => s.ia !== m.ia)).toBe(true);
      const contar = (x: GameWithWorld) => x.world.ias.reduce((soma, ia) => soma + SPECIES_IDS.reduce((a, id) => a + ia.tropa[id].count, 0), 0);
      const { ataque, defesa, opcoes } = prepareDefense(fim, m.id);
      const luta = createBattle(ataque, defesa, { ...opcoes, ia: ["ataque", "defesa"] });
      for (const u of luta.unidades) if (u.lado === "ataque") u.vida = 1;
      step(luta, BALANCE.batalha.limiteMs + 100);
      const relatorio = result(luta)!;
      const depois = applyPlayerDefense(fim, m.id, relatorio);
      const voltaram = SPECIES_IDS.reduce((a, id) => a + relatorio.ataque.sobreviventes[id], 0);
      expect(contar(depois) - contar(fim)).toBe(voltaram);
      expect(parseGameState(JSON.parse(JSON.stringify(fim)))).toEqual(fim);
      return;
    }
    throw new Error("Nenhuma seed teve marcha conjunta.");
  });

  test("aliado pede uma terra; aceitar entrega e agrada, recusar esfria", () => {
    for (let seed = 0; seed < 60; seed++) {
      const g = cena(seed, 6);
      setPact(g.world, "cafune", JOGADOR, "alianca");
      changeOpinion(g.world, "cafune", JOGADOR, 40);
      const { g: fim } = rodar(g, 6);
      const p = fim.world.propostas.find((item) => item.tipo === "divisao");
      if (!p) continue;
      const antes = territoriesOf(fim.world, JOGADOR).length;
      const sim = answerProposal(fim, p.id, true);
      expect(sim.ok).toBe(true);
      expect(getTerritory(sim.state.world, p.terra!).dono).toBe("cafune");
      expect(territoriesOf(sim.state.world, JOGADOR)).toHaveLength(antes - 1);
      expect(getAi(sim.state.world, "cafune").opiniao[JOGADOR]!).toBeGreaterThan(getAi(fim.world, "cafune").opiniao[JOGADOR]!);
      expect(parseGameState(JSON.parse(JSON.stringify(sim.state)))).toEqual(sim.state);

      const nao = answerProposal(fim, p.id, false);
      expect(getTerritory(nao.state.world, p.terra!).dono).toBe(JOGADOR);
      expect(getAi(nao.state.world, "cafune").opiniao[JOGADOR]!).toBeLessThan(getAi(fim.world, "cafune").opiniao[JOGADOR]!);

      // Terra que já caiu na mão de outro: a proposta caduca sem dar nada.
      getTerritory(fim.world, p.terra!).dono = "encrenca";
      expect(answerProposal(fim, p.id, true).ok).toBe(false);
      return;
    }
    throw new Error("Nenhuma seed teve pedido de divisão.");
  });
});

describe("jogador em apuros", () => {
  test("a leitura vê o bando sem treino e a fome", () => {
    const g = cena(3, 1, { galinha: 1 });
    darTropa(g, 5);
    expect(lerJogador(g)).toMatchObject({ fraco: true, fome: false });
    for (const id of SPECIES_IDS) g.troops[id] = { count: 20, working: 0, standbyMode: "ready" };
    expect(lerJogador(g).fraco).toBe(true); // tropa cheia não assusta ninguém: quem luta é o bando
    g.herois = heroisNovos();
    for (const id of SPECIES_IDS) for (const a of ATRIBUTOS) g.herois[id][a] = 4;
    expect(lerJogador(g).fraco).toBe(false);
    for (const id of SPECIES_IDS) g.troops[id] = { count: 8, working: 0, standbyMode: "ready" };
    g.resources.comida = 0;
    expect(lerJogador(g).fome).toBe(true);
  });

  test("o amistoso manda bichos para o fraco, só onde há cama", () => {
    const ajudas = Array.from({ length: 15 }, (_, seed) => {
      const g = cena(seed, 1, { galinha: 1 });
      darTropa(g, 5);
      return rodar(g, 8).eventos.filter((n) => n.tipo === "presente" && n.quem === "cafune" && n.texto.includes("morar com você")).length;
    });
    expect(ajudas.filter((n) => n > 0).length).toBeGreaterThanOrEqual(8);
  });

  test("com fome, o comerciante vende comida cara e o amistoso, barata", () => {
    const rende: Record<string, number[]> = { cafune: [], pataquinha: [] };
    for (let seed = 0; seed < 25; seed++) {
      const g = cena(seed, 1, { galinha: 8, ovelha: 8, lobo: 8 });
      g.resources = { patacas: 500, madeira: 300, comida: 0 };
      for (const ia of g.world.ias) ia.recursos.comida = 2_000;
      for (const p of rodar(g, 3).g.world.propostas) if (p.tipo === "troca" && p.oferece.comida > 0 && rende[p.ia]) rende[p.ia]!.push(p.oferece.comida / p.pede.patacas);
    }
    expect(rende.cafune!.length).toBeGreaterThan(5);
    expect(rende.pataquinha!.length).toBeGreaterThan(5);
    expect(Math.min(...rende.cafune!)).toBeGreaterThan(1);
    expect(Math.max(...rende.pataquinha!)).toBeLessThan(1);
  });
});

test("acordo que dura vira confiança, e o jornal conta", () => {
  const A = BALANCE.diplomacia.acordoCumprido;
  const g = cena(5, 1);
  setPact(g.world, "pataquinha", JOGADOR, "alianca");
  const { eventos } = rodar(g, A.cada);
  const elogio = eventos.find((n) => n.tipo === "acordo" && n.quem === "pataquinha");
  expect(elogio?.porque).toContain(`${A.cada} turnos`);
});

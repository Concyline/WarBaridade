import { describe, expect, test } from "bun:test";
import { createWorld, ensureWorld, runWorldTurn } from "./ai";
import { BALANCE } from "./balance";
import { createInitialGameState, SPECIES_IDS } from "./game";
import {
  betray, canReach, changeOpinion, getTerritory, JOGADOR, mapaDe, mapCells, pactBetween, relation, setPact,
  territoriesOf, territoryBonus, type WorldState,
} from "./world";
import { proximaTemporada, TURNOS_DA_TEMPORADA } from "./temporada";
import { parseWorld } from "./world-save";

const AGORA = new Date("2026-12-21T12:00:00.000Z");
const SEEDS = Array.from({ length: 150 }, (_, i) => i * 7_919);
const mundo = (seed = 1): WorldState => createWorld(seed, AGORA);
const area = (p: readonly { x: number; y: number }[]) =>
  Math.abs(p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]!; return a + q.x * r.y - r.x * q.y; }, 0)) / 2;
const bichos = (t: Partial<Record<string, number>>) => Object.values(t).reduce<number>((a, n) => a + (n ?? 0), 0);

describe("geração do mapa", () => {
  test("mesma seed = mesmo mundo; outra seed = outro mapa", () => {
    expect(mundo(42)).toEqual(mundo(42));
    expect(mundo(42).territorios).not.toEqual(mundo(43).territorios);
  });

  test("em 150 seeds: ids e nomes únicos, mapa ligado e vizinhança de mão dupla", () => {
    for (const seed of SEEDS) {
      const { territorios } = mundo(seed);
      expect(territorios.length).toBe(BALANCE.mundo.mapa.territorios + 5);
      expect(new Set(territorios.map((t) => t.id)).size).toBe(territorios.length);
      expect(new Set(territorios.map((t) => t.nome)).size).toBe(territorios.length);
      const porId = new Map(territorios.map((t) => [t.id, t]));
      const vistos = new Set(["capital"]);
      for (const id of vistos) for (const v of porId.get(id)!.vizinhos) vistos.add(v);
      expect(vistos.size).toBe(territorios.length);
      for (const t of territorios) {
        expect(t.vizinhos).not.toContain(t.id);
        for (const v of t.vizinhos) expect(porId.get(v)!.vizinhos).toContain(t.id);
      }
    }
  });

  test("em 150 seeds: começo justo para o jogador e para as IAs", () => {
    for (const seed of SEEDS) {
      const w = mundo(seed);
      const capital = getTerritory(w, "capital");
      expect(capital.dono).toBe(JOGADOR);
      expect(capital.vizinhos.length).toBeGreaterThanOrEqual(BALANCE.mundo.mapa.vizinhasDaVila);
      for (const v of capital.vizinhos) {
        const t = getTerritory(w, v);
        expect([t.dono, t.nivel, t.terreno, t.capital]).toEqual([null, 1, "campo", false]);
      }
      for (const c of w.territorios.filter((t) => t.capital)) {
        expect(c.vizinhos.some((v) => getTerritory(w, v).capital)).toBe(false);
      }
      for (const ia of w.ias) {
        const terras = territoriesOf(w, ia.id);
        expect(terras.length).toBe(BALANCE.mundo.mapa.territoriosPorIa);
        expect(terras.some((t) => canReach(w, ia.id, t))).toBe(true);
      }
    }
  });

  test("toda terra comum tem guarda, saque e bônus; mais longe = mais forte e mais rica", () => {
    for (const seed of SEEDS.slice(0, 40)) {
      for (const t of mundo(seed).territorios.filter((item) => !item.capital)) {
        expect(bichos(t.guarnicao)).toBeGreaterThan(0);
        expect(bichos({ ...t.bonus })).toBeGreaterThan(0);
        expect(t.saque.patacas).toBe(BALANCE.mundo.saquePorNivel[t.nivel]!);
        const forca = SPECIES_IDS.reduce((a, id) => a + (t.guarnicao[id] ?? 0) * BALANCE.especies[id].forca, 0);
        expect(Math.abs(forca - BALANCE.mundo.forcaPorNivel[t.nivel]!)).toBeLessThanOrEqual(15);
      }
    }
  });

  test("em 150 seeds: 30 terras, todos os tipos, passagens livres e mais de um caminho até cada rival", () => {
    const M = BALANCE.mundo.mapa;
    for (const seed of SEEDS) {
      const { territorios } = mundo(seed);
      const comuns = territorios.filter((t) => !t.capital);
      expect(comuns).toHaveLength(30);
      const livres = comuns.filter((t) => t.dono === null);
      for (const tipo of Object.keys(M.terrenos)) expect(livres.filter((t) => t.terreno === tipo).length).toBeGreaterThanOrEqual(2);
      const passagens = territorios.filter((t) => t.passagem);
      expect(passagens.length).toBeGreaterThanOrEqual(2);
      expect(passagens.length).toBeLessThanOrEqual(M.passagens);
      for (const t of passagens) expect([t.capital, t.dono]).toEqual([false, null]);
      // Fechar qualquer terra, até uma passagem, não corta o caminho de ninguém.
      const porId = new Map(territorios.map((t) => [t.id, t]));
      for (const fora of comuns) {
        const vistos = new Set(["capital"]);
        for (const id of vistos) for (const v of porId.get(id)!.vizinhos) if (v !== fora.id) vistos.add(v);
        expect(vistos.size).toBe(territorios.length - 1);
      }
      // Cada rival tem terra livre fácil por perto para crescer.
      for (const vaga of territorios.filter((t) => t.capital && t.id !== "capital")) {
        const minhas = territorios.filter((t) => t.dono === vaga.dono);
        expect(livres.some((t) => t.nivel <= 3 && t.vizinhos.some((v) => minhas.some((m) => m.id === v)))).toBe(true);
      }
    }
  });

  test("dono de passagem fica sabendo da marcha antes", () => {
    const espera = (comPassagem: boolean): number => {
      for (let seed = 0; seed < 30; seed++) {
        let g = ensureWorld(createInitialGameState(AGORA), { seed, now: AGORA });
        g.world.turno = 20;
        g.world.sossegoAteTurno = 0;
        for (const id of SPECIES_IDS) g.troops[id] = { count: id === "galinha" ? 2 : 0, working: 0, standbyMode: "ready" };
        for (const t of g.world.territorios) {
          if (t.passagem === true && !comPassagem) delete t.passagem;
          if (!t.capital && t.dono === null) { t.dono = JOGADOR; t.guarnicao = {}; }
        }
        for (const ia of g.world.ias) ia.agirNoTurno = 0;
        g = runWorldTurn(g).state;
        const m = g.world.marchas[0];
        if (m) return m.chegaNoTurno - g.world.turno;
      }
      throw new Error("Nenhuma marcha.");
    };
    expect(espera(true) - espera(false)).toBe(BALANCE.mundo.mapa.passagemAvisa);
  });

  test("mapa de 12 terras, de um save antigo, continua abrindo", () => {
    const w = mundo(3);
    const sobra = new Set(w.territorios.filter((t) => !t.capital && t.dono === null).slice(0, 10).map((t) => t.id));
    w.territorios = w.territorios.filter((t) => !sobra.has(t.id));
    for (const t of w.territorios) {
      delete t.passagem;
      t.vizinhos = t.vizinhos.filter((v) => !sobra.has(v));
    }
    expect(parseWorld(JSON.parse(JSON.stringify(w)))).toEqual(w);
  });

  test("mapCells dá um pedaço do continente para cada território, sem sobra", () => {
    const w = mundo(5);
    const formas = mapCells(w);
    expect(Object.keys(formas)).toEqual(w.territorios.map((t) => t.id));
    const soma = Object.values(formas).reduce((a, forma) => a + area(forma), 0);
    expect(soma).toBeCloseTo(area(mapaDe(w).costa), 3);
  });

  test("cada temporada tem a sua costa, sempre dentro do mapa, e a mesma seed repete o desenho", () => {
    const { largura, altura } = mapaDe(mundo(1));
    const costas = SEEDS.slice(0, 40).map((seed) => mundo(seed).costa!);
    for (const costa of costas) {
      for (const p of costa) {
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(largura);
        expect(p.y).toBeGreaterThan(0);
        expect(p.y).toBeLessThan(altura);
      }
    }
    expect(new Set(costas.map((c) => JSON.stringify(c))).size).toBe(costas.length);
    expect(mundo(42).costa).toEqual(mundo(42).costa!);
  });

  test("o continente tem baías, e as terras têm tamanhos bem diferentes sem que um nome cubra o outro", () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const w = mundo(seed);
      const { costa } = mapaDe(w);
      // Numa ilha oval a praia só vira para um lado. Com baías, ela vira para os dois.
      const viradas = costa.map((a, i) => {
        const [b, c] = [costa[(i + 1) % costa.length]!, costa[(i + 2) % costa.length]!];
        return Math.sign((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x));
      });
      expect(new Set(viradas.filter(Boolean)).size).toBe(2);
      const areas = Object.values(mapCells(w)).map(area).sort((a, b) => a - b);
      expect(areas.at(-3)! / areas[2]!).toBeGreaterThan(1.5);
      for (const [i, a] of w.territorios.entries()) {
        for (const b of w.territorios.slice(i + 1)) expect(Math.abs(a.x - b.x) >= 78 || Math.abs(a.y - b.y) >= 70 || a.capital && b.capital).toBe(true);
      }
    }
  });

  test("save de antes do continente é lido com a ilha oval, e o core não troca o mapa sozinho", () => {
    const g = ensureWorld(createInitialGameState(AGORA), { seed: 7, now: AGORA });
    const { costa: _, ...antigo } = g.world;
    const lido = parseWorld(JSON.parse(JSON.stringify(antigo)))!;
    expect(lido).toEqual(antigo);
    expect(mapaDe(lido)).toMatchObject({ largura: 1_000, altura: 700 });
    // Quem troca é continente.ts, chamado por emDia e jogar.
    const aberto = ensureWorld({ ...g, world: lido }, { seed: 99, now: AGORA });
    expect(aberto.world.costa).toBeUndefined();
    expect(runWorldTurn(aberto).state.world.costa).toBeUndefined();
    const proxima = proximaTemporada({ ...aberto, world: { ...lido, turno: TURNOS_DA_TEMPORADA } });
    expect(proxima.world.costa!.length).toBeGreaterThan(20);
    expect(mapaDe(proxima.world)).toMatchObject({ largura: 1_300, altura: 910 });
    expect(proxima.world.territorios).toHaveLength(BALANCE.mundo.mapa.territorios + 5);
  });
});

describe("posse e diplomacia", () => {
  test("bônus soma só as terras do dono", () => {
    const w = mundo();
    expect(territoryBonus(w, JOGADOR)).toEqual({ patacas: 0, madeira: 0, comida: 0 });
    const [a, b] = getTerritory(w, "capital").vizinhos.map((id) => getTerritory(w, id));
    a!.dono = JOGADOR;
    b!.dono = JOGADOR;
    expect(territoryBonus(w, JOGADOR).patacas).toBe(a!.bonus.patacas + b!.bonus.patacas);
  });

  test("relação segue a opinião, e o pacto manda mais que a opinião", () => {
    const w = mundo();
    changeOpinion(w, "cafune", JOGADOR, 100);
    expect(relation(w, "cafune")).toBe("amizade");
    setPact(w, "cafune", JOGADOR, "guerra");
    expect(relation(w, "cafune")).toBe("guerra");
    setPact(w, JOGADOR, "cafune", "alianca"); // a ordem dos nomes não importa
    expect(relation(w, "cafune")).toBe("alianca");
    expect(w.pactos).toHaveLength(1);
    setPact(w, "cafune", JOGADOR, null);
    changeOpinion(w, "cafune", JOGADOR, -999);
    expect(relation(w, "cafune")).toBe("hostil");
    expect(w.ias.find((ia) => ia.id === "cafune")!.opiniao[JOGADOR]).toBe(-100);
  });

  test("traição custa reputação com todos e o traído quer vingança", () => {
    const w = mundo();
    expect(betray(w, JOGADOR, "cafune")).toBe(false); // sem aliança não há traição
    setPact(w, JOGADOR, "cafune", "alianca");
    const antes = structuredClone(w);
    expect(betray(w, JOGADOR, "cafune")).toBe(true);
    expect(pactBetween(w, "cafune", JOGADOR)!.tipo).toBe("guerra");
    expect(w.reputacao[JOGADOR]!).toBeLessThan(antes.reputacao[JOGADOR]!);
    w.ias.forEach((ia, i) => expect(ia.opiniao[JOGADOR]!).toBeLessThan(antes.ias[i]!.opiniao[JOGADOR]!));
    expect(w.ias.find((ia) => ia.id === "cafune")!.vinganca!.contra).toBe(JOGADOR);
    expect(w.noticias[0]!.tipo).toBe("traicao");
  });
});

describe("leitura do save", () => {
  test("vai e volta por JSON sem perder nada", () => {
    const w = mundo(9);
    expect(parseWorld(JSON.parse(JSON.stringify(w)))).toEqual(w);
  });

  test("recusa mundo estragado", () => {
    const estragos: Array<(w: any) => void> = [
      (w) => { w.versao = 2; },
      (w) => { w.ultimoTurnoEm = "ontem"; },
      (w) => { w.territorios[1].dono = "ninguem"; },
      (w) => { w.territorios[6].bonus.patacas = "muitas"; },
      (w) => { w.territorios.find((t: any) => !t.capital).guarnicao = {}; },
      (w) => { w.territorios[0].dono = "encrenca"; }, // roubar a capital do jogador
      (w) => { w.ias[0].tropa.urso.count = -1; },
      (w) => { w.ias[0].personalidade = "fofo"; },
      (w) => { delete w.pactos; },
      (w) => { w.costa = []; },
      (w) => { w.costa[3].x = "longe"; },
      (w) => { w.marchas = [{ id: 1, ia: "encrenca", alvo: "capital", tropa: { lobo: 3 }, chegaNoTurno: 1, motivo: "ambicao" }]; },
    ];
    for (const estragar of estragos) {
      const w = JSON.parse(JSON.stringify(mundo()));
      estragar(w);
      expect(parseWorld(w)).toBeNull();
    }
    for (const lixo of [null, undefined, 3, "mundo", [], {}]) expect(parseWorld(lixo)).toBeNull();
  });

  test("a IA começa com a mesma vila do jogador", () => {
    const vila = createInitialGameState(AGORA);
    for (const ia of mundo().ias) {
      expect(ia.predios).toEqual(vila.buildings);
      // Os mesmos bichos. Só que lá quem não trabalha põe o elmo em vez de descansar.
      for (const id of SPECIES_IDS) expect(ia.tropa[id]).toEqual({ ...vila.troops[id], standbyMode: "ready" });
    }
  });
});

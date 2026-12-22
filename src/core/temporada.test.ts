import { describe, expect, test } from "bun:test";
import { marchaDeQuemEstudou } from "./ai";
import { BALANCE } from "./balance";
import { troopSlots, type Tropa } from "./battle";
import { hasWorld, type GameWithWorld } from "./diplomacy";
import { createInitialGameState, parseGameState, SPECIES_IDS, type GameState } from "./game";
import { emDia, jogar, type Acao } from "./jogada";
import {
  diaDaIlha, placar, posicaoDoJogador, premioDaFesta, temporadaAcabou, temporadaDe, turnosQueFaltam, TURNOS_DA_TEMPORADA,
} from "./temporada";
import { housing } from "./village";
import { dayOrNight, getAi, JOGADOR, setPact, territoriesOf } from "./world";

const T0 = new Date("2026-12-22T12:00:00Z");

function fazer(g: GameState, acao: Acao): GameWithWorld {
  const r = jogar(g, acao, T0);
  expect(r).toMatchObject({ ok: true });
  if (!hasWorld(r.state)) throw new Error("sem mundo");
  return r.state;
}
function vila(): GameWithWorld {
  return structuredClone(fazer(fazer(createInitialGameState(T0), { tipo: "renomear", nome: "Vila Mel" }), { tipo: "tutorial", ir: "pular" }));
}
/** Vila no último turno, com `terras` conquistadas. */
function noFim(terras = 0): GameWithWorld {
  const g = vila();
  g.world.turno = TURNOS_DA_TEMPORADA;
  for (const t of g.world.territorios.filter((x) => x.dono === null).slice(0, terras)) {
    t.dono = JOGADOR;
    t.guarnicao = {};
  }
  return g;
}

describe("dias da ilha", () => {
  test("são 7 dias de 6 turnos, 3 de dia e 3 de noite", () => {
    expect(TURNOS_DA_TEMPORADA).toBe(42);
    const { world } = vila();
    const horas = [0, 1, 2, 3, 4, 5, 6].map((turno) => dayOrNight({ ...world, turno }));
    expect(horas).toEqual(["dia", "dia", "dia", "noite", "noite", "noite", "dia"]);
    expect([0, 5, 6, 41, 42].map((turno) => diaDaIlha({ ...world, turno }))).toEqual([1, 1, 2, 7, 7]);
  });
  test("quem joga todos os turnos chega na festa", () => {
    let g = vila();
    const frases: string[] = [];
    for (let i = 0; i < TURNOS_DA_TEMPORADA; i++) {
      const r = jogar(g, { tipo: "passarTurno" }, T0);
      expect(r.ok).toBe(true);
      g = r.state as GameWithWorld;
      frases.push(r.mensagem);
    }
    expect(frases[5]).toContain("dia 2");
    expect(frases[35]).toContain("último dia");
    expect(frases[41]).toContain("festa");
    expect(temporadaAcabou(g)).toBe(true);
    expect(jogar(g, { tipo: "passarTurno" }, T0)).toMatchObject({ ok: false });
    expect(parseGameState(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });
});

describe("festa", () => {
  test("o mapa para, mas a vila continua abrindo", () => {
    const g = noFim();
    for (const acao of [{ tipo: "atacar", territorio: "t6", bando: [] }, { tipo: "guerra", ia: "encrenca" }]) {
      expect(jogar(g, acao, T0).mensagem).toContain("festa");
    }
    fazer(g, { tipo: "construir", predio: "farm" });
    expect(jogar(vila(), { tipo: "novaTemporada" }, T0).ok).toBe(false); // antes da hora, nada de prêmio
  });
  test("uma luta em aberto termina antes da festa", () => {
    const g = noFim();
    expect(temporadaAcabou({ ...g, battle: { territorio: "t6", marcha: null, bando: [], opcoes: { gritos: 3, inimigo: { vida: 1, forca: 1 } }, gritos: [], visto: 0, desde: T0.toISOString() } })).toBe(false);
  });
  test("o placar conta terras, e a força desempata", () => {
    const g = noFim(5);
    expect(placar(g)[0]).toMatchObject({ id: JOGADOR, terras: 5 });
    expect(posicaoDoJogador(noFim(0))).toBe(5);
    const linhas = placar(g);
    for (let i = 1; i < linhas.length; i++) {
      const [a, b] = [linhas[i - 1]!, linhas[i]!];
      expect(a.terras > b.terras || (a.terras === b.terras && a.forca >= b.forca)).toBe(true);
    }
  });
  test("todo mundo ganha prêmio, e quem domina mais ganha mais", () => {
    const [ultimo, primeiro] = [premioDaFesta(noFim(0)), premioDaFesta(noFim(8))];
    expect(ultimo.patacas).toBeGreaterThan(0);
    for (const r of ["patacas", "madeira", "comida"] as const) expect(primeiro[r]).toBeGreaterThan(ultimo[r]);
  });
});

describe("temporada seguinte", () => {
  test("a vila continua, o mapa muda e o prêmio entra", () => {
    const g = noFim(6);
    g.buildings.farm = 4;
    const nova = fazer(g, { tipo: "novaTemporada" });
    expect(nova).toMatchObject({ villageName: "Vila Mel", buildings: g.buildings, troops: g.troops, queues: g.queues });
    expect(nova.resources.patacas).toBe(g.resources.patacas + premioDaFesta(g).patacas);
    expect(nova.world.turno).toBe(0);
    expect(turnosQueFaltam(nova.world)).toBe(TURNOS_DA_TEMPORADA);
    expect(temporadaDe(nova.world)).toEqual({ numero: 2, vitorias: 0, derrotas: 0 });
    expect(territoriesOf(nova.world, JOGADOR)).toEqual([]);
    expect(nova.world.territorios.map((t) => t.nome)).not.toEqual(g.world.territorios.map((t) => t.nome));
    expect(jogar(nova, { tipo: "novaTemporada" }, T0).ok).toBe(false); // o prêmio não vale duas vezes
    expect(parseGameState(JSON.parse(JSON.stringify(nova)))).toEqual(nova);
  });
  test("os rivais também continuam de onde estavam e lembram de você pela metade", () => {
    const g = noFim();
    const encrenca = getAi(g.world, "encrenca");
    encrenca.tropa.lobo.count = 9;
    encrenca.opiniao[JOGADOR] = -100;
    setPact(g.world, "encrenca", JOGADOR, "guerra");
    g.world.reputacao[JOGADOR] = 20;
    g.world.marchas.push({ id: 90, ia: "encrenca", alvo: "t6", tropa: { lobo: 2 }, chegaNoTurno: 50, motivo: "ambicao" });
    const nova = fazer(g, { tipo: "novaTemporada" });
    const depois = getAi(nova.world, "encrenca");
    expect(depois.tropa.lobo.count).toBe(11); // a marcha voltou para casa antes da festa
    expect(depois.opiniao[JOGADOR]).toBe(-60); // base -20
    expect(nova.world.reputacao[JOGADOR]).toBe(40); // base 60
    expect([nova.world.pactos, nova.world.marchas, nova.world.propostas]).toEqual([[], [], []]);
  });
  test("a guarda das terras volta até encher as camas", () => {
    const g = noFim(2);
    for (const t of territoriesOf(g.world, JOGADOR)) t.guarnicao = { galinha: 6 };
    const livres = housing(g).free;
    const nova = fazer(g, { tipo: "novaTemporada" });
    expect(nova.troops.galinha.count).toBe(g.troops.galinha.count + Math.min(12, livres));
    expect(housing(nova).used).toBeLessThanOrEqual(housing(nova).total);
  });
  test("as terras ficam mais difíceis, mas a vizinha continua ao alcance de uma marcha", () => {
    const nova = fazer(noFim(), { tipo: "novaTemporada" });
    const niveis = (g: GameWithWorld) => g.world.territorios.filter((t) => !t.capital).map((t) => t.nivel);
    expect(Math.min(...niveis(nova))).toBe(2);
    expect(Math.max(...niveis(nova))).toBeLessThanOrEqual(5);
    const terceira = fazer({ ...nova, world: { ...nova.world, turno: TURNOS_DA_TEMPORADA } }, { tipo: "novaTemporada" });
    expect(Math.min(...niveis(terceira))).toBe(2);
    expect(temporadaDe(terceira.world).numero).toBe(3);
  });
});

test("save antigo de 12 terras e muitos turnos abre na festa e recebe o mapa grande", () => {
  const g = vila();
  const ids = new Set(g.world.territorios.filter((t) => t.capital).map((t) => t.id));
  for (const t of g.world.territorios) if (ids.size < 17) ids.add(t.id);
  g.world.territorios = g.world.territorios.filter((t) => ids.has(t.id)).map((t) => ({ ...t, vizinhos: t.vizinhos.filter((v) => ids.has(v)) }));
  g.world.turno = 300;
  const lido = parseGameState(JSON.parse(JSON.stringify(g)))!;
  const aberto = emDia(lido, T0).state as GameWithWorld;
  expect(temporadaAcabou(aberto)).toBe(true);
  expect(temporadaDe(aberto.world).numero).toBe(1);
  const nova = fazer(aberto, { tipo: "novaTemporada" });
  expect(nova.world.territorios.filter((t) => !t.capital)).toHaveLength(BALANCE.mundo.mapa.territorios);
});

test("da segunda temporada em diante o rival escolhe quem bate no bicho preferido do jogador", () => {
  const g = vila(); // o que mais pesa na vila nova é a Galinha
  g.troops.javali.count = 12;
  const prontos: Tropa = { galinha: 9, ovelha: 9, coruja: 9, javali: 3, lobo: 3, urso: 3 };
  const caca = SPECIES_IDS.find((id) => BALANCE.especies[id].fregues === "javali")!;
  const antes = marchaDeQuemEstudou(g, prontos, 400);
  g.world.temporada = { numero: 2, vitorias: 0, derrotas: 0 };
  const depois = marchaDeQuemEstudou(g, prontos, 400);
  expect(depois[caca]!).toBeGreaterThan(antes[caca]!);
  for (const id of SPECIES_IDS) expect(depois[id] ?? 0).toBeLessThanOrEqual(prontos[id]!);
  expect(troopSlots(marchaDeQuemEstudou(g, { coruja: 99, urso: 99 }, Infinity))).toBeLessThanOrEqual(BALANCE.batalha.vagasDaMarcha);
});

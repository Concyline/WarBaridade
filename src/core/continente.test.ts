import { describe, expect, test } from "bun:test";
import { AI_PROFILES, comChefesDeHoje, ensureWorld } from "./ai";
import { irParaOContinente, MAPA_CHEGOU } from "./continente";
import { copiar, hasWorld, type GameWithWorld } from "./diplomacy";
import { createInitialGameState, heroisNovos, parseGameState, type GameState } from "./game";
import { emDia, jogar } from "./jogada";
import { TURNOS_DA_TEMPORADA } from "./temporada";
import { addNews, getTerritory, JOGADOR, mapaDe, setPact, territoriesOf, type WorldState } from "./world";

const T0 = new Date("2026-12-22T12:00:00Z");
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

/** Save da ilha oval: sem `costa`, com `minhas` terras do jogador e `dele` do primeiro rival. */
function ilha(minhas = 0, dele = 3, seed = 7): GameWithWorld {
  const g = copiar(ensureWorld({ ...createInitialGameState(T0), villageName: "Vila Mel", herois: heroisNovos() }, { seed, now: T0 }));
  delete g.world.costa;
  const w = g.world;
  const livres = () => w.territorios.filter((t) => t.dono === null);
  for (const t of livres().slice(0, minhas)) Object.assign(t, { dono: JOGADOR, guarnicao: { lobo: 2 } });
  for (const t of livres().slice(0, dele - 3)) t.dono = w.ias[0]!.id;
  w.turno = 9;
  return g;
}
const contar = (w: WorldState) => Object.fromEntries([JOGADOR, ...w.ias.map((ia) => ia.id)].map((id) => [id, territoriesOf(w, id).length]));
const aberto = (g: GameState): GameWithWorld => {
  const { state } = emDia(g, T0);
  if (!hasWorld(state)) throw new Error("sem mundo");
  return state;
};
/** Dá para ir da capital até todas as terras do jogador sem pisar na dos outros? */
function juntas(w: WorldState): boolean {
  const minhas = new Set(["capital"]);
  for (const id of minhas) for (const v of getTerritory(w, id).vizinhos) if (getTerritory(w, v).dono === JOGADOR) minhas.add(v);
  return minhas.size === territoriesOf(w, JOGADOR).length + 1;
}

describe("da ilha oval para o continente", () => {
  test("abrir o save troca o mapa na hora, uma vez só, e o resultado é um save válido", () => {
    const g = ilha(4);
    const antes = structuredClone(g);
    const novo = aberto(g);
    expect(g).toEqual(antes);
    expect(mapaDe(novo.world)).toMatchObject({ largura: 1_300, altura: 910 });
    expect(parseGameState(JSON.parse(JSON.stringify(novo)))).toEqual(novo);
    expect(emDia(novo, T0)).toEqual({ state: novo, mudou: false });
    expect(aberto(g)).toEqual(novo); // o mesmo save dá sempre o mesmo mapa
  });

  test("vila, heróis, sonhos, recursos, turno, acordos e amizades ficam iguais", () => {
    const g = ilha(3);
    g.resources = { patacas: 20_155, madeira: 11_261, comida: 16_092 };
    g.buildings.farm = 2;
    g.herois!.ovelha.forca = 3;
    g.feitos = { sonhos: { galinha: 5 }, duplas: { cincoDaManha: 7 } } as never;
    const w = g.world;
    w.ias[0]!.opiniao[JOGADOR] = 44;
    w.ias[1]!.predios.farm = 4;
    w.reputacao[JOGADOR] = 81;
    w.ataqueNoTurno = 9;
    w.temporada = { numero: 2, vitorias: 6, derrotas: 1 };
    setPact(w, w.ias[0]!.id, JOGADOR, "alianca");
    const novo = aberto(g);
    const { troops: _tropa, ajudantes: _ajudantes, ...hoje } = novo;
    const { troops: _antiga, ...antes } = g;
    const semMapa = ({ world, ...vila }: Omit<GameWithWorld, "troops">) => {
      const { territorios: _t, costa: _c, seed: _s, rng: _r, noticias: _n, ...resto } = world;
      return { vila, resto };
    };
    expect(semMapa(hoje)).toEqual(semMapa(antes));
  });

  test("cada um fica com a mesma quantidade de terras, e as do jogador ficam juntas e coladas na vila", () => {
    for (const seed of SEEDS) for (const [minhas, dele] of [[0, 3], [1, 5], [6, 8], [14, 4], [18, 3]] as const) {
      const g = ilha(minhas, dele, seed);
      const { world } = aberto(g);
      expect(contar(world)).toEqual(contar(g.world));
      expect(juntas(world)).toBe(true);
      expect(world.territorios.filter((t) => t.capital).every((t) => t.dono !== null)).toBe(true);
    }
  });

  test("a guarda das terras vai junto e nenhuma terra dos outros fica vazia", () => {
    const { world } = aberto(ilha(5, 6));
    expect(territoriesOf(world, JOGADOR).map((t) => t.guarnicao)).toEqual(Array(5).fill({ lobo: 2 }));
    for (const t of world.territorios) if (!t.capital) expect(Object.values(t.guarnicao).some((n) => n! > 0)).toBe(true);
  });

  test("quem tinha menos terras do que o começo de hoje continua com menos", () => {
    const g = ilha(2);
    const [a, b] = g.world.ias;
    territoriesOf(g.world, a!.id).forEach((t) => { t.dono = null; });
    territoriesOf(g.world, b!.id).slice(1).forEach((t) => { t.dono = null; });
    expect(contar(aberto(g).world)).toEqual(contar(g.world));
  });

  test("proposta de dividir terra volta para o chefe, e notícia velha não aponta para o mapa novo", () => {
    const g = ilha(2);
    const w = g.world;
    const terra = territoriesOf(w, JOGADOR)[0]!.id;
    const ia = w.ias[0]!;
    const cofre = ia.recursos.patacas;
    const base = { ia: ia.id, pede: { patacas: 0, madeira: 0, comida: 0 }, expiraNoTurno: 20, texto: "Que tal?" };
    w.propostas = [
      { ...base, id: 1, tipo: "divisao", terra, oferece: { patacas: 50, madeira: 0, comida: 0 } },
      { ...base, id: 2, tipo: "troca", oferece: { patacas: 10, madeira: 0, comida: 0 } },
    ];
    addNews(w, "conquista", "Sua!", JOGADOR, null, terra);
    const { world } = aberto(g);
    expect(world.propostas.map((p) => p.id)).toEqual([2]);
    expect(world.ias[0]!.recursos.patacas).toBe(cofre + 50);
    expect(world.noticias.map((n) => n.texto)).toEqual([MAPA_CHEGOU, "Sua!"]);
    expect(world.noticias.every((n) => n.territorio === null)).toBe(true);
  });
});

describe("espera a luta e a marcha", () => {
  const comMarcha = () => {
    const g = ilha(2);
    const alvo = territoriesOf(g.world, JOGADOR)[0]!;
    setPact(g.world, "encrenca", JOGADOR, "guerra");
    g.world.marchas.push({ id: 700, ia: "encrenca", alvo: alvo.id, tropa: { galinha: 2 }, chegaNoTurno: 10, motivo: "ambicao" });
    return g;
  };

  test("com marcha a caminho o mapa não muda; depois da luta e do relatório, muda", () => {
    const g = comMarcha();
    expect(aberto(g).world.costa).toBeUndefined();
    const passou = jogar(g, { tipo: "passarTurno" }, T0); // o bando defende sozinho
    expect(passou.state.ultimoDesfecho).toBeDefined();
    expect(passou.state.world!.costa).toBeUndefined();
    // Se outra marcha saiu no mesmo turno, ela também segura o mapa: aqui só interessa a primeira.
    const lido = jogar({ ...passou.state, world: { ...passou.state.world!, marchas: [] } }, { tipo: "lerRelatorio" }, T0);
    expect(lido.state.world!.costa).toBeDefined();
    expect(lido).toMatchObject({ ok: true, mensagem: MAPA_CHEGOU });
  });

  test("com luta aberta o mapa não muda", () => {
    const g = ilha();
    g.battle = { territorio: "t1", marcha: null, bando: [], opcoes: { gritos: 3, inimigo: { vida: 1, forca: 1 }, semente: 1 }, gritos: [], visto: 0, desde: T0.toISOString() };
    expect(irParaOContinente(g)).toBe(g);
  });

  test("na festa, quem troca o mapa é a temporada nova", () => {
    const g = ilha(3);
    g.world.turno = TURNOS_DA_TEMPORADA;
    expect(aberto(g).world.costa).toBeUndefined();
    expect(jogar(g, { tipo: "novaTemporada" }, T0).state.world!.costa).toBeDefined();
  });

  test("tela velha aberta: pedido de mapa não acerta uma terra errada; o resto vale", () => {
    const g = ilha();
    const ataque = jogar(g, { tipo: "atacar", territorio: "t6", bando: [] }, T0);
    expect(ataque).toMatchObject({ ok: false, mensagem: MAPA_CHEGOU });
    expect(ataque.state.world!.costa).toBeDefined();
    const nome = jogar(g, { tipo: "renomear", nome: "Vila Pena" }, T0);
    expect(nome.ok).toBe(true);
    expect(nome.state).toMatchObject({ villageName: "Vila Pena" });
    expect(nome.state.world!.costa).toBeDefined();
  });
});

describe("nome dos chefes", () => {
  test("save antigo recebe os nomes novos, também nas notícias, e só isso muda", () => {
    const g = copiar(ensureWorld({ ...createInitialGameState(T0), villageName: "Vila Mel" }, { seed: 7, now: T0 }));
    addNews(g.world, "rotina", "Barão Pataquinha contou moedas.", "pataquinha", null, null, "Dona Cafuné pediu.");
    expect(comChefesDeHoje(g)).toBe(g);
    const velho = structuredClone(g);
    velho.world.ias.find((ia) => ia.id === "cafune")!.chefe = "Dona Lãzinha";
    velho.world.ias.find((ia) => ia.id === "pataquinha")!.chefe = "Barão Melado";
    Object.assign(velho.world.noticias[0]!, { texto: "Barão Melado contou moedas.", porque: "Dona Lãzinha pediu." });
    expect(comChefesDeHoje(velho)).toEqual(g);
    expect(AI_PROFILES.map((p) => p.chefe)).toEqual(["Dona Cafuné", "Urubu Migué", "Barão Pataquinha", "Capitão Grasnado"]);
  });
});

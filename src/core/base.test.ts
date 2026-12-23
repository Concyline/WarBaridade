import { describe, expect, test } from "bun:test";
import { BALANCE } from "./balance";
import {
  AJUDA, aliadosNaLuta, atributosDoHeroi, comHerois, custoDaClasse, custoDoTreino, escolherClasse, nivelDoHeroi, nivelLiberado, premioDaLuta, preparoDaLuta,
  problemaDaClasse, problemaDoTreino, totalDeTreinos, treinarHeroi, treinoDosRivais, vagasDoBando,
} from "./base";
import { ensureWorld } from "./ai";
import { allianceObstacle, proposeAlliance, type GameWithWorld } from "./diplomacy";
import {
  ATRIBUTOS, CLASSES_DO_HEROI, createInitialGameState, heroisNovos, MAX_TREINO, parseGameState, SPECIES_IDS, type BuildingId, type GameState,
} from "./game";
import { CLASSES, classesDe } from "./herois";
import { emDia, jogar } from "./jogada";
import { criarLuta, casaDoJogador, pecaDe, proximoLance, repetirLuta, type GritoDado } from "./tabuleiro";
import { proximaTemporada } from "./temporada";
import { tabuleiroDaTerra } from "./terras";
import { getAi, JOGADOR, setPact, type Personalidade } from "./world";

const T0 = new Date("2026-12-22T12:00:00Z");
const B = BALANCE.base;
const RICO = { patacas: 99_999, madeira: 99_999, comida: 99_999 };

function vila(predios: Partial<Record<BuildingId, number>> = {}): GameWithWorld {
  const g = createInitialGameState(T0);
  return ensureWorld({ ...g, villageName: "Vila Pataca", resources: { ...RICO }, buildings: { ...g.buildings, ...predios } }, { seed: 7, now: T0 });
}
const chefe = (g: GameWithWorld, p: Personalidade) => g.world.ias.find((ia) => ia.personalidade === p)!.id;
function aliada(g: GameWithWorld, ...quem: Personalidade[]): GameWithWorld {
  const novo = structuredClone(g);
  for (const p of quem) setPact(novo.world, JOGADOR, chefe(novo, p), "alianca");
  return novo;
}
/** Save de antes dos heróis. */
function antigo(tropa: Partial<Record<(typeof SPECIES_IDS)[number], number>>, barracks = 5): GameState {
  const { herois: _, ...g } = vila({ barracks });
  for (const id of SPECIES_IDS) g.troops[id] = { ...g.troops[id], count: tropa[id] ?? 0, working: 0 };
  return g;
}

describe("treino", () => {
  test("cada atributo gasta só o recurso dele, e o preço sobe a cada nível", () => {
    let g: GameState = vila({ barracks: MAX_TREINO });
    for (const a of ATRIBUTOS) {
      let antes = 0;
      for (let n = 1; n <= MAX_TREINO; n++) {
        const custo = custoDoTreino(g, "lobo", a)!;
        const recurso = B.treino.recurso[a];
        expect(Object.entries(custo).filter(([, v]) => v > 0).map(([r]) => r)).toEqual([recurso]);
        expect(custo[recurso]).toBeGreaterThan(antes);
        antes = custo[recurso];
        const r = treinarHeroi(g, "lobo", a);
        expect(r.ok).toBe(true);
        expect(r.state.resources[recurso]).toBe(g.resources[recurso] - custo[recurso]);
        expect(r.state.herois!.lobo[a]).toBe(n);
        g = r.state;
      }
      expect(custoDoTreino(g, "lobo", a)).toBeNull();
      expect(treinarHeroi(g, "lobo", a).ok).toBe(false);
    }
    expect(nivelDoHeroi(g.herois!.lobo)).toBe(1 + 3 * MAX_TREINO);
    expect(totalDeTreinos(g.herois!.urso)).toBe(0);
  });

  test("o Quartel segura o nível do treino e, acima do 5, dá desconto", () => {
    const g = treinarHeroi(vila(), "galinha", "vida").state;
    expect(problemaDoTreino(g, "galinha", "vida")).toBe("Precisa do Quartel nível 2.");
    expect(problemaDoTreino(g, "galinha", "forca")).toBeNull();
    expect(nivelLiberado(vila({ barracks: 10 }))).toBe(MAX_TREINO);
    expect(custoDoTreino(vila({ barracks: 10 }), "urso", "forca")!.patacas).toBeLessThan(custoDoTreino(vila({ barracks: 5 }), "urso", "forca")!.patacas);
  });

  test("sem recurso não treina, e o state recebido não muda", () => {
    const g = { ...vila(), resources: { patacas: 0, madeira: 0, comida: 0 } };
    const antes = JSON.stringify(g);
    expect(treinarHeroi(g, "coruja", "guarda")).toMatchObject({ ok: false, mensagem: expect.stringContaining("Madeira") });
    const rico = vila();
    const copia = JSON.stringify(rico);
    treinarHeroi(rico, "coruja", "guarda");
    expect([JSON.stringify(g), JSON.stringify(rico)]).toEqual([antes, copia]);
  });

  test("pedido estranho do cliente é recusado", () => {
    const g = vila({ barracks: 5 });
    for (const [heroi, atributo] of [["dragao", "vida"], ["galinha", "classe"], ["__proto__", "vida"], [null, null]]) {
      expect(treinarHeroi(g, heroi, atributo)).toMatchObject({ ok: false, state: g });
    }
    expect(escolherClasse(g, "galinha", "muralha").ok).toBe(false);
    expect(escolherClasse(g, "galinha", undefined).ok).toBe(false);
  });
});

describe("classes", () => {
  const treinado = (n: number, barracks = 3) => {
    let g: GameState = vila({ barracks });
    for (let i = 0; i < n; i++) g = treinarHeroi(g, "ovelha", ATRIBUTOS[i % 3]!).state;
    return g;
  };

  test("pede 3 treinos e Quartel 2; trocar custa metade", () => {
    expect(problemaDaClasse(treinado(2), "ovelha", "muralha")).toBe("Falta 1 treino para escolher a classe.");
    expect(problemaDaClasse(treinado(3, 1), "ovelha", "muralha")).toBe("Precisa do Quartel nível 2.");
    const r = escolherClasse(treinado(3), "ovelha", "muralha");
    expect(r.state.herois!.ovelha.classe).toBe("muralha");
    expect(problemaDaClasse(r.state, "ovelha", "muralha")).not.toBeNull();
    expect(custoDaClasse(r.state, "ovelha").patacas).toBe(B.classe.custo.patacas * B.classe.troca);
    expect(escolherClasse(r.state, "ovelha", "tricoteira").state.herois!.ovelha.classe).toBe("tricoteira");
  });

  test("a lista de classes do save é a mesma da luta", () => {
    for (const id of SPECIES_IDS) expect(classesDe(id).map((c) => c.id).sort()).toEqual([...CLASSES_DO_HEROI[id]].sort());
    expect(Object.keys(CLASSES)).toHaveLength(12);
  });
});

describe("o que a vila leva para a luta", () => {
  test("o Alojamento aumenta o bando de 4 até 6", () => {
    expect([1, 3, 4, 7, 8, 10].map((housing) => vagasDoBando(vila({ housing })))).toEqual([4, 4, 5, 5, 6, 6]);
  });

  test("cada aliado ajuda do seu jeito", () => {
    const base = preparoDaLuta(vila(), null);
    expect(base.avisos).toEqual([]);
    const com = (p: Personalidade) => preparoDaLuta(aliada(vila(), p), null);
    expect(com("amistoso").reforcos.lobo.vida).toBeCloseTo(base.reforcos.lobo.vida * B.ajuda.vida);
    expect(com("oportunista").opcoes.inimigo.vida).toBeCloseTo(base.opcoes.inimigo.vida * B.ajuda.inimigoVida);
    expect(com("agressivo").opcoes.gritos).toBe(base.opcoes.gritos + 1);
    const terra = { saque: { patacas: 100, madeira: 100, comida: 100 }, dono: null };
    expect(premioDaLuta(vila(), terra, true)).toEqual(terra.saque);
    expect(premioDaLuta(aliada(vila(), "comerciante"), terra, true).patacas).toBe(100 * B.ajuda.saque);
    expect(premioDaLuta(vila(), terra, false).patacas).toBe(100 * B.consolo);
    expect(com("amistoso").avisos).toEqual([AJUDA.amistoso]);
  });

  test("aliado não ajuda contra si mesmo nem contra amigo dele", () => {
    const g = aliada(vila(), "amistoso");
    const [amiga, outra] = [chefe(g, "amistoso"), chefe(g, "agressivo")];
    expect(aliadosNaLuta(g.world, amiga)).toEqual([]);
    expect(aliadosNaLuta(g.world, outra)).toEqual(["amistoso"]);
    setPact(g.world, amiga, outra, "alianca");
    expect(aliadosNaLuta(g.world, outra)).toEqual([]);
    expect(aliadosNaLuta(g.world, null)).toEqual(["amistoso"]);
  });

  test("são no máximo duas alianças, e um save com mais só conta duas", () => {
    const g = aliada(vila(), "amistoso", "comerciante");
    const terceiro = chefe(g, "oportunista");
    const ia = getAi(g.world, terceiro);
    ia.opiniao[JOGADOR] = 100;
    ia.tropa = createInitialGameState(T0).troops;
    expect(allianceObstacle(g, terceiro, JOGADOR)).toBe("naoLotado");
    expect(proposeAlliance(g, terceiro)).toMatchObject({ ok: false });
    expect(aliadosNaLuta(aliada(g, "oportunista").world, null)).toHaveLength(B.maxAliancas);
  });

  test("chefe que só anda com gente forte também conta os heróis", () => {
    const g = vila();
    const id = chefe(g, "agressivo");
    getAi(g.world, id).opiniao[JOGADOR] = 100;
    for (const especie of SPECIES_IDS) getAi(g.world, id).tropa[especie].count = 5;
    expect(allianceObstacle(g, id, JOGADOR)).toBe("naoForca");
    const forte = Object.fromEntries(SPECIES_IDS.map((e) => [e, { vida: 5, forca: 5, guarda: 5, classe: null }])) as GameState["herois"];
    expect(allianceObstacle({ ...g, herois: forte }, id, JOGADOR)).toBeNull();
  });

  test("fome e vergonha enfraquecem o golpe", () => {
    const g = vila();
    const bem = preparoDaLuta(g, null).reforcos.urso.forca;
    g.resources.comida = 0;
    g.troops.urso.count = 60;
    const mal = preparoDaLuta(g, null);
    expect(mal.reforcos.urso.forca).toBeCloseTo(bem * B.fomeForca);
    expect(mal.avisos).toHaveLength(1);
  });

  test("o treino chega na peça, e o servidor repete a mesma luta", () => {
    let g = vila({ barracks: 5 });
    for (let i = 0; i < 6; i++) g = treinarHeroi(g, "urso", ATRIBUTOS[i % 3]!).state as GameWithWorld;
    g = escolherClasse(g, "urso", "lutador").state as GameWithWorld;
    const alvo = g.world.territorios.find((t) => !t.capital && t.nivel === 1)!;
    const terra = tabuleiroDaTerra(g.world, alvo.id);
    const casas = Array.from({ length: 77 }, (_, i) => i).filter((c) => casaDoJogador(terra, c));
    const p = preparoDaLuta(g, alvo.dono);
    const bando = SPECIES_IDS.slice(6 - p.vagas).map((heroi, i) => ({ heroi, casa: casas[i]!, plano: "avancar" as const, reforco: p.reforcos[heroi] }));
    const luta = criarLuta(terra, bando, p.opcoes);
    const urso = pecaDe(luta, luta.pecas.find((x) => x.time === "jogador" && x.especie === "urso")!.id)!;
    expect(urso.vidaMax).toBeGreaterThan(BALANCE.tabuleiro.fichas.urso.vida);
    while (!luta.fim) proximoLance(luta);
    const gritos: GritoDado[] = [];
    expect(repetirLuta(terra, bando, gritos, p.opcoes)!.fim).toEqual(luta.fim);
  });
});

describe("rivais também treinam", () => {
  test("ficam mais fortes com os turnos e as temporadas, até o teto", () => {
    const { world } = vila();
    const em = (numero: number, turno: number) => treinoDosRivais({ ...world, turno, temporada: { numero, vitorias: 0, derrotas: 0 } });
    expect(em(1, B.rivaisTreinam.sossego)).toBe(1);
    expect(em(1, 20)).toBeGreaterThan(em(1, 10));
    expect(em(2, 0)).toBeCloseTo(1 + B.rivaisTreinam.porTemporada);
    expect(em(99, 42)).toBe(B.rivaisTreinam.maximo);
  });
});

describe("saves antigos", () => {
  test("a tropa de cada espécie vira treino do herói dela e experiência dos ajudantes, e se aposenta", () => {
    const g = antigo({ galinha: 40, ovelha: 8, urso: 1 });
    const { state } = emDia(g, T0);
    const { herois } = state;
    expect(totalDeTreinos(herois!.galinha)).toBe(B.veterano.maximo);
    expect(totalDeTreinos(herois!.galinha)).toBeGreaterThan(totalDeTreinos(herois!.ovelha));
    expect(totalDeTreinos(herois!.lobo)).toBe(0);
    expect(SPECIES_IDS.every((id) => state.troops[id].count === 0)).toBe(true);
    expect(state.ajudantes!.time.castor.turnos).toBeGreaterThan(0);
    expect(state.resources).toEqual(g.resources);
    expect(state.buildings).toEqual(g.buildings);
    // Abrir de novo não treina de novo.
    expect(comHerois(state)).toBe(state as ReturnType<typeof comHerois>);
  });

  test("o Quartel fraco também segura os veteranos", () => {
    const { herois } = comHerois(antigo({ galinha: 99 }, 1));
    expect(herois.galinha).toEqual({ vida: 1, forca: 1, guarda: 1, classe: null });
  });

  test("quem já estava na terceira temporada não encontra rivais adiantados", () => {
    const g = antigo({ galinha: 5 }) as GameWithWorld;
    g.world.turno = 30;
    g.world.temporada = { numero: 3, vitorias: 9, derrotas: 1 };
    const pronto = comHerois(g);
    expect(treinoDosRivais(pronto.world)).toBe(1);
    const lido = parseGameState(JSON.parse(JSON.stringify(pronto)))!;
    expect(lido.world!.heroisDesde).toEqual({ temporada: 3, turno: 30 });
    expect(treinoDosRivais(proximaTemporada(pronto).world)).toBeCloseTo(1 + B.rivaisTreinam.porTemporada);
  });

  test("os heróis sobrevivem a salvar e abrir; herói estragado é refeito sem perder o save", () => {
    const g = treinarHeroi(vila(), "javali", "forca").state;
    expect(parseGameState(JSON.parse(JSON.stringify(g)))!.herois).toEqual(g.herois);
    for (const ruim of [{ vida: 99, forca: 0, guarda: 0, classe: null }, { vida: -1 }, null, "oi"]) {
      const lido = parseGameState({ ...g, herois: { ...heroisNovos(), javali: ruim } });
      expect(lido).not.toBeNull();
      expect(lido!.herois).toBeUndefined();
    }
    const trocado = parseGameState({ ...g, herois: { ...heroisNovos(), javali: { vida: 1, forca: 1, guarda: 1, classe: "muralha" } } });
    expect(trocado!.herois!.javali.classe).toBeNull();
  });

  test("as ações novas passam pela porta do jogo", () => {
    const g = vila({ barracks: 5 });
    let s: GameState = g;
    for (const atributo of ATRIBUTOS) s = jogar(s, { tipo: "treinarHeroi", heroi: "coruja", atributo }, T0).state;
    const r = jogar(s, { tipo: "escolherClasse", heroi: "coruja", classe: "olho" }, T0);
    expect(r).toMatchObject({ ok: true, state: { herois: { coruja: { vida: 1, forca: 1, guarda: 1, classe: "olho" } } } });
  });

  test("a tela mostra os mesmos números que vão para a luta", () => {
    const g = vila({ barracks: 5 });
    const treino = { vida: 2, forca: 3, guarda: 1, classe: null };
    const pronto = { ...g, herois: { ...heroisNovos(), urso: treino } } as GameWithWorld;
    const p = preparoDaLuta(pronto, null);
    const { terra } = { terra: tabuleiroDaTerra(pronto.world, pronto.world.territorios.find((t) => t.nivel === 1)!.id) };
    const urso = criarLuta(terra, [{ heroi: "urso", casa: 0, plano: "avancar", reforco: p.reforcos.urso }], p.opcoes).pecas.find((x) => x.time === "jogador")!;
    const { vida, forca, guarda } = atributosDoHeroi("urso", treino);
    expect([vida, forca, guarda]).toEqual([urso.vidaMax, Math.round(urso.forca), urso.guarda]);
  });
});

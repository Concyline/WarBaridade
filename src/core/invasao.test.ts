import { describe, expect, test } from "bun:test";
import { ajudantesNovos } from "./ajudantes";
import { ensureWorld, runWorldTurn } from "./ai";
import { BALANCE } from "./balance";
import { preparoDaLuta, vagasDoBando } from "./base";
import { copiar, readyStrength, type GameWithWorld } from "./diplomacy";
import { ATRIBUTOS, createInitialGameState, heroisNovos, parseGameState, SPECIES_IDS, type GameState } from "./game";
import {
  aplicarLuta, bandoSugerido, comecoDaLuta, estrelasDaLuta, jaAtacou, prepararBatalha, problemaDoAtaque, refazerLuta, sementeDaLuta, terraDaLuta,
  type BatalhaPendente, type OndeLutar,
} from "./invasao";
import { alvoDoTutorial, jogar } from "./jogada";
import { problemaDaArrumacao, type Luta } from "./tabuleiro";
import { proximaTemporada, temporadaDe } from "./temporada";
import { fightsAshamed } from "./diplomacy";
import { getTerritory, JOGADOR, pactBetween, setPact, type Territorio } from "./world";

const T0 = new Date("2026-12-22T12:00:00Z");
const mundo = (seed = 7): GameWithWorld => ensureWorld({ ...createInitialGameState(T0), villageName: "Vila Mel" }, { seed, now: T0 });
const treinado = (g: GameWithWorld, nivel: number): GameWithWorld => {
  const herois = heroisNovos();
  for (const id of SPECIES_IDS) for (const a of ATRIBUTOS) herois[id][a] = nivel;
  return { ...g, herois };
};
const noAtaque = (t: Territorio): OndeLutar => ({ territorio: t.id, marcha: null });
function batalha(g: GameWithWorld, onde: OndeLutar): BatalhaPendente {
  const b = prepararBatalha(g, onde, bandoSugerido(g, terraDaLuta(g, onde), vagasDoBando(g)), T0.toISOString());
  if (typeof b === "string") throw new Error(b);
  return b;
}
/** Uma luta que acaba do jeito pedido, sem depender do tabuleiro sorteado. */
const luta = (g: GameWithWorld, onde: OndeLutar, venceu: boolean): Luta =>
  ({ ...comecoDaLuta(g, batalha(g, onde)), rodada: 5, fim: { venceu, motivo: venceu ? "capitao" : "bandoCaiu" } });
/** Terra de um rival encostada na vila do jogador. */
function terraDoRival(g: GameWithWorld, ia = "encrenca"): Territorio {
  const t = alvoDoTutorial(g)!;
  t.dono = ia;
  return t;
}
/** Marcha do valentão contra a primeira terra do jogador. */
function comMarcha(tropa = { galinha: 2 }, guarda = {}): { g: GameWithWorld; t: Territorio; onde: OndeLutar } {
  const g = copiar(mundo());
  const t = alvoDoTutorial(g)!;
  t.dono = JOGADOR;
  t.guarnicao = guarda;
  setPact(g.world, "encrenca", JOGADOR, "guerra");
  g.world.marchas.push({ id: 700, ia: "encrenca", alvo: t.id, tropa, chegaNoTurno: 1, motivo: "ambicao" });
  return { g, t, onde: { territorio: t.id, marcha: 700 } };
}
const bichos = (tropa: Partial<Record<string, number>>) => Object.values(tropa).reduce<number>((a, b) => a + (b ?? 0), 0);

describe("arrumação", () => {
  test("a sugerida vale em qualquer terra do mapa e leva os mais treinados", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const g = mundo(seed);
      for (const t of g.world.territorios.filter((x) => !x.capital)) {
        const terra = terraDaLuta(g, noAtaque(t));
        for (const vagas of [4, 5, 6]) {
          const bando = bandoSugerido(g, terra, vagas);
          expect(bando).toHaveLength(vagas);
          expect(problemaDaArrumacao(terra, bando, vagas)).toBeNull();
        }
      }
    }
    const g = mundo();
    const herois = heroisNovos();
    herois.galinha.vida = 2;
    const terra = terraDaLuta(g, noAtaque(alvoDoTutorial(g)!));
    expect(bandoSugerido({ ...g, herois }, terra, 4)[0]!.heroi).toBe("galinha");
  });
  test("na primeira luta, sem treino e sem gritos, a arrumação sugerida vence", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const g = mundo(seed);
      const b = batalha(g, noAtaque(alvoDoTutorial(g)!));
      expect([seed, refazerLuta(g, b, [])!.fim!.venceu]).toEqual([seed, true]);
    }
  });
  test("o que a vila tinha na hora do ataque fica valendo até o fim da luta", () => {
    const g = mundo();
    const onde = noAtaque(alvoDoTutorial(g)!);
    const b = batalha(treinado(g, 2), onde);
    const p = preparoDaLuta(treinado(g, 2), null);
    expect(b.opcoes).toEqual({ ...p.opcoes, semente: sementeDaLuta(onde.territorio, b.desde) });
    for (const m of b.bando) expect(m.reforco).toEqual(p.reforcos[m.heroi]);
    // Treinar no meio da luta não muda a luta.
    expect(refazerLuta(treinado(g, 5), b, [])).toEqual(refazerLuta(g, b, []));
  });
});

describe("ajudante na terra invadida", () => {
  test("foge com o bando ganhando ou perdendo, vira notícia e aparece no relatório", () => {
    for (const venceu of [true, false]) {
      const { g, t, onde } = comMarcha();
      g.ajudantes = ajudantesNovos();
      g.ajudantes.time.capivara.lugar = `colher:${t.id}`;
      const d = aplicarLuta(g, onde, luta(g, onde, venceu), "agora");
      expect(d.fugiram).toEqual(["capivara"]);
      expect(g.ajudantes.time.capivara).toMatchObject({ lugar: null, susto: BALANCE.ajudantes.susto });
      expect(g.world.noticias.some((n) => n.tipo === "susto" && n.texto.includes("Capi"))).toBe(true);
      const lido = parseGameState(JSON.parse(JSON.stringify({ ...g, ultimoDesfecho: d })))!;
      expect(lido.ultimoDesfecho!.fugiram).toEqual(["capivara"]);
    }
  });
  test("atacar terra dos outros não assusta ninguém", () => {
    const g = copiar(mundo());
    const t = alvoDoTutorial(g)!;
    expect(aplicarLuta(g, noAtaque(t), luta(g, noAtaque(t), true), "agora").fugiram).toBeUndefined();
  });
});

describe("luta aberta de um save antigo", () => {
  test("sem a semente, recomeça do primeiro lance com o mesmo bando", () => {
    const g = mundo();
    const battle = { ...batalha(g, noAtaque(alvoDoTutorial(g)!)), visto: 9, gritos: [{ lance: 3, grito: { tipo: "poder", heroi: "galinha" } }] };
    const save = JSON.parse(JSON.stringify({ ...g, battle }));
    delete save.battle.opcoes.semente;
    const lida = parseGameState(save)!.battle!;
    expect(lida).toMatchObject({ visto: 0, gritos: [], bando: battle.bando });
    expect(lida.opcoes.semente).toBeNumber();
    expect(refazerLuta(g, lida, [])!.fim).not.toBeNull();
    // Aberta e gravada de novo, a semente não muda mais.
    expect(parseGameState(JSON.parse(JSON.stringify({ ...g, battle: lida })))!.battle).toEqual(lida);
  });
});

describe("resultado do ataque", () => {
  test("vencer dá a terra e o saque, e os vencidos pegam na enxada", () => {
    const g = copiar(mundo());
    const t = alvoDoTutorial(g)!;
    t.guarnicao = { galinha: 4, ovelha: 1 };
    const antes = structuredClone(g);
    const d = aplicarLuta(g, noAtaque(t), luta(g, noAtaque(t), true), "agora");
    expect(d).toMatchObject({ lado: "ataque", contra: null, venceu: true, premio: t.saque, rodadas: 5 });
    expect(t.dono).toBe(JOGADOR);
    expect(g.resources.patacas).toBe(antes.resources.patacas + t.saque.patacas);
    expect(g.troops).toEqual(antes.troops);
    expect([bichos(t.guarnicao), bichos(d.guarda!)]).toEqual([2, 2]); // das 4 galinhas ficam 2; a ovelha fugiu
    expect(g.world.noticias[0]).toMatchObject({ tipo: "conquista", quem: JOGADOR });
  });
  test("perder traz um consolo e um pouco de vergonha; prédio, tropa e terra ficam como estavam", () => {
    const g = copiar(mundo());
    const t = alvoDoTutorial(g)!;
    const antes = structuredClone(g);
    const d = aplicarLuta(g, noAtaque(t), luta(g, noAtaque(t), false), "agora");
    expect(d.premio.patacas).toBe(Math.round(t.saque.patacas * BALANCE.base.consolo));
    expect(g.resources.patacas).toBe(antes.resources.patacas + d.premio.patacas);
    expect([g.buildings, g.troops, t.dono, t.guarnicao]).toEqual([antes.buildings, antes.troops, null, getTerritory(antes.world, t.id).guarnicao]);
    expect(fightsAshamed(g.world, JOGADOR, "encrenca")).toBe(true);
    const doisTurnos = runWorldTurn(runWorldTurn(g).state).state;
    expect(fightsAshamed(doisTurnos.world, JOGADOR, "encrenca")).toBe(false);
  });
  test("atacar um chefe começa uma guerra, ganhando ou perdendo", () => {
    for (const venceu of [true, false]) {
      const g = copiar(mundo());
      const t = terraDoRival(g, "pataquinha");
      const reputacao = g.world.reputacao[JOGADOR]!;
      expect(aplicarLuta(g, noAtaque(t), luta(g, noAtaque(t), venceu), "agora").contra).toBe("pataquinha");
      expect(pactBetween(g.world, "pataquinha", JOGADOR)!.tipo).toBe("guerra");
      expect(g.world.reputacao[JOGADOR]).toBeLessThan(reputacao); // não declarou antes
    }
  });
  test("um ataque por turno; no turno seguinte pode de novo, e a temporada nova começa livre", () => {
    let g = copiar(mundo());
    const t = alvoDoTutorial(g)!;
    expect(problemaDoAtaque(g, t.id)).toBeNull();
    aplicarLuta(g, noAtaque(t), luta(g, noAtaque(t), false), "agora");
    expect(problemaDoAtaque(g, t.id)).toContain("já atacou");
    expect(jogar(g, { tipo: "atacar", territorio: t.id, bando: bandoSugerido(g, terraDaLuta(g, noAtaque(t)), 4) }, T0)).toMatchObject({ ok: false });
    expect(jaAtacou(runWorldTurn(g).state.world)).toBe(false);
    g.world.turno = 0;
    g.world.ataqueNoTurno = 0;
    g = proximaTemporada(g);
    expect(jaAtacou(g.world)).toBe(false);
  });
});

describe("defesa", () => {
  test("vencer manda a marcha para casa menor do que veio, e a terra continua sua", () => {
    const { g, t, onde } = comMarcha({ galinha: 10 }, { ovelha: 1 });
    const casa = g.world.ias.find((ia) => ia.id === "encrenca")!;
    const antes = casa.tropa.galinha.count;
    const d = aplicarLuta(g, onde, luta(g, onde, true), "agora");
    expect(d).toMatchObject({ lado: "defesa", contra: "encrenca", venceu: true });
    expect(g.world.marchas).toEqual([]);
    expect([t.dono, t.guarnicao]).toEqual([JOGADOR, { ovelha: 1 }]);
    expect(casa.tropa.galinha.count).toBe(antes + 4);
    expect(jaAtacou(g.world)).toBe(false);
  });
  test("perder entrega a terra e a guarda dela, e mais nada", () => {
    const { g, t, onde } = comMarcha({ galinha: 2 }, { ovelha: 4 });
    const tropa = structuredClone(g.troops);
    aplicarLuta(g, onde, luta(g, onde, false), "agora");
    expect(t.dono).toBe("encrenca");
    expect(t.guarnicao.ovelha).toBeGreaterThan(0);
    expect(g.troops).toEqual(tropa);
  });
  test("marcha que chega sem resposta: o bando se defende sozinho e o resultado fica guardado", () => {
    const { g, t } = comMarcha();
    const fim = jogar(treinado(g, 3), { tipo: "passarTurno" }, T0).state as GameWithWorld;
    expect(getTerritory(fim.world, t.id).dono).toBe(JOGADOR);
    expect(fim.ultimoDesfecho).toMatchObject({ lado: "defesa", territorio: t.id, venceu: true, sozinho: true });
    expect(temporadaDe(fim.world)).toMatchObject({ vitorias: 1, derrotas: 0 });
    expect(parseGameState(JSON.parse(JSON.stringify(fim)))).toEqual(fim);
  });
  test("quem atacou no turno ainda defende, uma marcha de cada vez", () => {
    const { g, t } = comMarcha();
    const outra = g.world.territorios.find((x) => !x.capital && x.dono === null && x.nivel === 1)!;
    outra.dono = JOGADOR;
    outra.guarnicao = {};
    g.world.marchas.push({ id: 701, ia: "encrenca", alvo: outra.id, tropa: { galinha: 2 }, chegaNoTurno: 1, motivo: "ambicao" });
    g.world.ataqueNoTurno = g.world.turno;
    const fim = runWorldTurn(treinado(g, 3)).state;
    expect([getTerritory(fim.world, t.id).dono, getTerritory(fim.world, outra.id).dono]).toEqual([JOGADOR, JOGADOR]);
  });
});

test("os chefes medem o jogador pelo treino dos heróis, e não pela tropa que trabalha", () => {
  const g = mundo();
  const naRoca = { ...g, troops: { ...g.troops, galinha: { ...g.troops.galinha, working: g.troops.galinha.count } } };
  expect(readyStrength(naRoca, JOGADOR)).toBe(readyStrength(g, JOGADOR));
  expect(readyStrength(treinado(g, 2), JOGADOR)).toBe(readyStrength(g, JOGADOR) + 36 * BALANCE.base.forca.porTreino);
});

describe("saves de antes do tabuleiro", () => {
  const velho = (extra: object): GameState => parseGameState(JSON.parse(JSON.stringify({ ...mundo(), ...extra })))!;
  test("luta antiga no meio: é cancelada, ninguém some e dá para atacar de novo", () => {
    const g = mundo();
    const territorio = alvoDoTutorial(g)!.id;
    const lido = velho({ battle: { territorio, marcha: null, enviados: { galinha: 8, ovelha: 5 }, reforcos: [], desde: T0.toISOString(), comandos: [{ em: 500, especie: "galinha" }], visto: 1000 } });
    expect(lido.battle).toBeUndefined();
    expect(lido.troops).toEqual(g.troops);
    expect(lido.world).toEqual(g.world);
    const bando = bandoSugerido(g, terraDaLuta(g, { territorio, marcha: null }), 4);
    expect(jogar(lido, { tipo: "atacar", territorio, bando }, T0).ok).toBe(true);
  });
  test("relatório antigo some sem levar mais nada", () => {
    const lido = velho({ ultimoDesfecho: { lado: "ataque", territorio: "t1", quando: "ontem", relatorio: {}, meu: {}, aliados: [] } });
    expect(lido.ultimoDesfecho).toBeUndefined();
    expect(lido.world).toBeDefined();
  });
  test("batalha estragada some, e as certas ficam", () => {
    const g = mundo();
    const b = batalha(g, noAtaque(alvoDoTutorial(g)!));
    expect(velho({ battle: b }).battle).toEqual(b);
    for (const ruim of [{ bando: [] }, { bando: [b.bando[0], b.bando[0]] }, { bando: [{ ...b.bando[0], casa: 99 }] }, { marcha: 5 }, { territorio: "lua" },
      { opcoes: { gritos: -1, inimigo: { vida: 1, forca: 1 } } }, { gritos: "nenhum" }, { visto: null }]) {
      expect(velho({ battle: { ...b, ...ruim } }).battle).toBeUndefined();
    }
  });
});

describe("estrelas do resultado", () => {
  const conta = (venceu: boolean, rodadas: number, caiu: boolean) =>
    estrelasDaLuta({ venceu, rodadas, bando: [{ heroi: "urso", caiu }] }).filter((e) => e.ganhou).length;
  test("vencer, ninguém cair e ser rápido valem uma cada; quem perde não leva nenhuma", () => {
    const limite = BALANCE.tabuleiro.rodadasDaEstrela;
    expect([conta(true, limite, false), conta(true, limite + 1, false), conta(true, limite + 1, true), conta(false, 1, false)]).toEqual([3, 2, 1, 0]);
  });
});

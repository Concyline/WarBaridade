import { describe, expect, test } from "bun:test";
import { ensureWorld } from "../core/ai";
import { ajudantesNovos, colher, mandar } from "../core/ajudantes";
import { applyProduction, createInitialGameState, SPECIES_IDS, type SpeciesId } from "../core/game";
import { mapCells } from "../core/world";
import { startBuilding } from "../core/village";
import { VILOES, vilaoDaTerra } from "../core/viloes";
import { LOTES, moradores, mudancas, prontosParaEvoluir } from "./aldeia";
import { duasLinhas, origemDaMarcha, retrato } from "./mapa";
import { SPRITES } from "./sprites";
import { aplicarCamera, dentro, encaixar, formatoDe, paraMundo, paraTela, prenderCamera, zoomNoPonto } from "./vista";

const campo = { largura: 900, altura: 520 };

/** Tamanho escrito no cabeçalho do WebP com transparência (bloco VP8X). */
async function tamanhoDoWebp(url: string): Promise<{ w: number; h: number }> {
  const b = new DataView(await Bun.file(new URL(url)).arrayBuffer());
  const u24 = (i: number) => b.getUint8(i) | (b.getUint8(i + 1) << 8) | (b.getUint8(i + 2) << 16);
  expect(b.getUint32(12)).toBe(0x56503858); // "VP8X"
  return { w: u24(24) + 1, h: u24(27) + 1 };
}

describe("sprites", () => {
  test("todo quadro cabe na folha e o pé fica dentro ou logo abaixo do desenho", async () => {
    for (const id of SPECIES_IDS) {
      const folha = await tamanhoDoWebp(SPRITES[id].url);
      const quadros = Object.entries(SPRITES[id].quadros);
      expect(quadros).toHaveLength(8);
      for (const [nome, [x, y, w, h, px, py]] of quadros) {
        expect(x + w, `${id}.${nome}`).toBeLessThanOrEqual(folha.w);
        expect(y + h, `${id}.${nome}`).toBeLessThanOrEqual(folha.h);
        expect(px > 0 && px < w, `${id}.${nome}`).toBe(true);
        expect(py > h * 0.7 && py < h * 1.3, `${id}.${nome}`).toBe(true);
      }
    }
  });

  test("mais forte aparece maior, da galinha ao urso", () => {
    const t = (id: SpeciesId) => SPRITES[id].tamanho;
    expect(t("galinha")).toBeLessThan(t("javali"));
    expect(t("javali")).toBeLessThan(t("urso"));
  });
});

describe("escala adaptativa", () => {
  const folga = { cima: 74, baixo: 20, lados: 34 };
  for (const [nome, w, h, girado] of [["monitor", 1_200, 640, false], ["celular em pé", 390, 600, true], ["celular deitado", 800, 330, false]] as const) {
    test(`${nome}: o campo inteiro cabe e o toque volta ao mesmo lugar`, () => {
      const v = encaixar(w, h, { mundo: campo, folga, podeGirar: true });
      expect(v.girado).toBe(girado);
      for (const [x, y] of [[0, 0], [900, 520], [900, 0], [123, 456]] as const) {
        const p = paraTela(v, x, y);
        expect(p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h).toBe(true);
        const volta = paraMundo(v, p.x, p.y);
        expect(volta.x).toBeCloseTo(x, 6);
        expect(volta.y).toBeCloseTo(y, 6);
      }
    });
  }

  test("em pé, o ataque começa embaixo e sobe", () => {
    const v = encaixar(390, 600, { mundo: campo, podeGirar: true });
    expect(paraTela(v, 100, 260).y).toBeGreaterThan(paraTela(v, 800, 260).y);
  });

  test("cada aparelho cai no arranjo de tela certo", () => {
    expect([[1280, 720], [1920, 1080], [390, 844], [844, 390], [768, 1024]].map(([w, h]) => formatoDe(w!, h!)))
      .toEqual(["largo", "largo", "pe", "baixo", "pe"]);
  });

  test("zoom segura o ponto sob o dedo e a câmera não sai do mapa", () => {
    const base = encaixar(1_000, 700, { mundo: { largura: 1_000, altura: 700 } });
    const q = { largura: 1_000, altura: 700, meioX: 500, meioY: 350 };
    const c = zoomNoPonto(base, { zoom: 1, x: 500, y: 350 }, 2, 620, 300, q, 3);
    const sob = paraMundo(aplicarCamera(base, c, q), 620, 300);
    expect(sob.x).toBeCloseTo(620, 6);
    expect(sob.y).toBeCloseTo(300, 6);
    expect(prenderCamera(base, { zoom: 9, x: -500, y: 9_999 }, q, 2)).toEqual({ zoom: 2, x: 250, y: 525 });
    expect(prenderCamera(base, { zoom: 0.2, x: 0, y: 0 }, q, 2)).toEqual({ zoom: 1, x: 500, y: 350 });
    // Com um painel de lado, a vila escolhida fica no meio do pedaço que sobrou.
    const deLado = { ...q, meioX: 300 };
    const v = aplicarCamera(base, prenderCamera(base, { zoom: 2, x: 500, y: 350 }, deLado, 3, 50), deLado);
    expect(paraTela(v, 500, 350)).toEqual({ x: 300, y: 350 });
  });
});

describe("mapa", () => {
  const g = ensureWorld(createInitialGameState(), { seed: 7 });

  test("tocar no centro de um território acha só ele", () => {
    const celulas = mapCells(g.world);
    for (const t of g.world.territorios) {
      expect(g.world.territorios.filter((o) => dentro(t, celulas[o.id]!)).map((o) => o.id)).toEqual([t.id]);
    }
    expect(Object.values(celulas).some((c) => dentro({ x: 2, y: 2 }, c))).toBe(false);
  });

  test("marcha sai da terra da IA mais perto do alvo", () => {
    const alvo = g.world.territorios.find((t) => t.dono === null)!;
    const ia = g.world.ias[0]!.id;
    const de = origemDaMarcha(g.world, { id: 1, ia, alvo: alvo.id, tropa: { lobo: 1 }, chegaNoTurno: 3, motivo: "ambicao" });
    expect(de.dono).toBe(ia);
  });

  test("retrato é o servo que mais aparece e nome comprido quebra em duas linhas", () => {
    const t = g.world.territorios.find((x) => !x.capital)!;
    const { servos } = VILOES[vilaoDaTerra(g.world, t)];
    expect(retrato(g.world, { ...t, guarnicao: { galinha: 9, coruja: 1 } })).toBe(servos[0]);
    expect(retrato(g.world, { ...t, guarnicao: { galinha: 1, coruja: 9 } })).toBe(servos[1]);
    expect(retrato(g.world, { ...t, guarnicao: {} })).toBeNull();
    expect(duasLinhas("Barranco da Vergonha")).toEqual(["Barranco", "da Vergonha"]);
    expect(duasLinhas("Ponte Bamba")).toEqual(["Ponte Bamba"]);
  });
});

describe("aldeia", () => {
  const agora = new Date("2026-12-22T12:00:00Z");
  const rica = { ...createInitialGameState(agora), resources: { patacas: 9_000, madeira: 9_000, comida: 9_000 } };

  test("percebe obra pronta e ajudante que chegou, e nada quando só o tempo passa", () => {
    const comFila = startBuilding({ ...rica, buildings: { ...rica.buildings } }, "housing").state;
    const logo = applyProduction(comFila, new Date(agora.getTime() + 1_000));
    expect(mudancas(comFila, logo)).toEqual({ prontos: [], chegou: [], colheita: [] });
    const depois = applyProduction(comFila, new Date(agora.getTime() + 3_600_000));
    expect(mudancas(comFila, depois)).toEqual({ prontos: ["housing"], chegou: ["jumento"], colheita: [] });
  });

  test("a colheita que sobe na tela é a que entrou no cofre", () => {
    const g = ensureWorld({ ...rica, ajudantes: ajudantesNovos() }, { seed: 7 });
    const com = mandar(mandar(g, "capivara", "farm").state, "castor", "barracks").state as typeof g;
    const { state, colheita } = colher(com, com);
    const depois = { ...state, world: { ...com.world, turno: com.world.turno + 1 } };
    const naTela = mudancas(com, depois).colheita;
    expect(naTela.map((c) => [c.id, c.predio])).toEqual([["capivara", "farm"], ["castor", "barracks"]]);
    for (const r of ["patacas", "madeira", "comida"] as const) expect(naTela.reduce((n, c) => n + c.recursos![r], 0)).toBe(colheita.total[r]);
  });

  test("cada ajudante aparece onde está, e quem foi para uma terra sai da vila", () => {
    const g = ensureWorld({ ...rica, buildings: { ...rica.buildings, housing: 2 }, ajudantes: ajudantesNovos() }, { seed: 7 });
    const terra = g.world.territorios.find((t) => !t.capital)!;
    terra.dono = "jogador";
    const com = mandar(mandar(g, "capivara", "farm").state, "jumento", `cercar:${terra.id}`).state;
    expect(moradores(com)).toEqual([
      { id: "capivara", faz: "trabalha", predio: "farm", extra: false },
      { id: "castor", faz: "folga", predio: "housing", extra: false },
      { id: "esquilo", faz: "folga", predio: "housing", extra: false },
    ]);
  });

  test("a seta verde só aparece no que dá para evoluir agora", () => {
    expect([...prontosParaEvoluir(rica)].sort()).toEqual(Object.keys(rica.buildings).sort());
    expect(prontosParaEvoluir(startBuilding(rica, "farm").state).has("farm")).toBe(false);
    expect(prontosParaEvoluir({ ...rica, resources: { patacas: 0, madeira: 0, comida: 0 } }).size).toBe(0);
  });

  test("os seis prédios têm lote nas duas orientações, dentro da tela", () => {
    for (const lotes of Object.values(LOTES)) {
      expect(Object.keys(lotes)).toHaveLength(6);
      for (const [x, y] of Object.values(lotes)) expect(x > 0.05 && x < 0.95 && y > 0.3 && y < 0.95).toBe(true);
    }
  });
});

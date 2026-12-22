import { describe, expect, test } from "bun:test";
import { createBattle, drainEvents, step, triggerPower, unitPose, type BattleState, type Pose } from "../core/battle";
import { ensureWorld } from "../core/ai";
import { applyProduction, createInitialGameState, SPECIES_IDS, type SpeciesId } from "../core/game";
import { mapCells } from "../core/world";
import { startBuilding, startTraining } from "../core/village";
import { LOTES_DEITADO, LOTES_EM_PE, moradores, mudancas } from "./aldeia";
import { arrumar, escolherEtiquetas, ETIQUETAS, fraquezaDe, novaFala, type Caixa, type Fala, type Fraqueza } from "./baloes";
import { idsDosAliados, quadroDoBicho } from "./batalha";
import { envelhecer, juntarParticulas, particulasDe, type Particula } from "./efeitos";
import { duasLinhas, origemDaMarcha, retrato } from "./mapa";
import { SPRITES } from "./sprites";
import { aplicarCamera, dentro, encaixar, paraMundo, paraTela, prenderCamera, zoomNoPonto } from "./vista";

const mundoDaLuta = { largura: 900, altura: 520 };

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

  test("cada pose da luta escolhe o quadro certo", () => {
    const s = createBattle({ ovelha: 1 }, { urso: 1 }, { diaOuNoite: "dia", seed: 1 });
    const u = s.unidades[0]!;
    const calma = { andando: false, golpeando: false, segundoGolpe: false, usandoPoder: false, venceu: null };
    const casos: Array<[Partial<typeof u>, Pose, string]> = [
      [{}, "normal", "parado"], [{ caiu: true }, "caiu", "tonto"], [{ investidaMs: 1 }, "investida", "poder"],
      [{ tontoMs: 1 }, "tonto", "tonto"], [{ cochiloMs: 1 }, "cochilo", "tonto"], [{ panicoMs: 1 }, "panico", "correndo"],
      [{ comendoMs: 1 }, "comendo", "parado"], [{ vooMs: 1 }, "voo", "poder"], [{ tosquiadaMs: 1 }, "tosquiada", "defesa"],
      [{ atordoadoMs: 1 }, "atordoado", "tonto"], [{ oculto: true }, "oculto", "defesa"],
    ];
    for (const [muda, pose, quadro] of casos) {
      const x = { ...u, ...muda };
      expect(unitPose(x)).toBe(pose);
      expect(quadroDoBicho(x, calma), pose).toBe(quadro as never);
    }
    expect(quadroDoBicho(u, { ...calma, andando: true })).toBe("correndo");
    expect(quadroDoBicho(u, { ...calma, golpeando: true, segundoGolpe: true })).toBe("golpe2");
    expect(quadroDoBicho(u, { ...calma, venceu: true })).toBe("festa");
  });
});

describe("escala adaptativa", () => {
  const folga = { cima: 74, baixo: 20, lados: 34 };
  for (const [nome, w, h, girado] of [["monitor", 1_200, 640, false], ["celular em pé", 390, 600, true], ["celular deitado", 800, 330, false]] as const) {
    test(`${nome}: o campo inteiro cabe e o toque volta ao mesmo lugar`, () => {
      const v = encaixar(w, h, { mundo: mundoDaLuta, folga, podeGirar: true });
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
    const v = encaixar(390, 600, { mundo: mundoDaLuta, podeGirar: true });
    expect(paraTela(v, 100, 260).y).toBeGreaterThan(paraTela(v, 800, 260).y);
  });

  test("zoom segura o ponto sob o dedo e a câmera não sai do mapa", () => {
    const base = encaixar(1_000, 700, { mundo: { largura: 1_000, altura: 700 } });
    const c = zoomNoPonto(base, { zoom: 1, x: 500, y: 350 }, 2, 620, 300, 1_000, 700, 3);
    const sob = paraMundo(aplicarCamera(base, c, 1_000, 700), 620, 300);
    expect(sob.x).toBeCloseTo(620, 6);
    expect(sob.y).toBeCloseTo(300, 6);
    expect(prenderCamera(base, { zoom: 9, x: -500, y: 9_999 }, 1_000, 700, 2)).toEqual({ zoom: 2, x: 250, y: 525 });
    expect(prenderCamera(base, { zoom: 0.2, x: 0, y: 0 }, 1_000, 700, 2)).toEqual({ zoom: 1, x: 500, y: 350 });
  });
});

/** Luta de verdade até a fraqueza aparecer. */
function ateFraqueza(s: BattleState, f: Fraqueza, poder?: SpeciesId): boolean {
  for (let i = 0; i < 1_400 && !s.fim; i++) {
    step(s, 50);
    if (poder) triggerPower(s, "ataque", poder);
    if (s.unidades.some((u) => fraquezaDe(s, u) === f)) return true;
  }
  return false;
}

describe("balões de fraqueza", () => {
  test("toda fraqueza do GDD aparece em lutas reais", () => {
    const luta = (a: object, d: object, seed: number, hora: "dia" | "noite" = "dia") =>
      createBattle(a, d, { diaOuNoite: hora, seed, terreno: "mel", ia: [] });
    const vista = (f: Fraqueza, a: object, d: object, poder?: SpeciesId) =>
      [1, 2, 3, 4, 5, 6, 7, 8].some((seed) => ateFraqueza(luta(a, d, seed), f, poder));
    expect(vista("panico", { galinha: 6 }, { lobo: 2 }, "galinha")).toBe(true);
    expect(vista("tosquiada", { ovelha: 4 }, { urso: 1 }, "ovelha")).toBe(true);
    expect(vista("sono", { coruja: 4 }, { ovelha: 4 })).toBe(true);
    expect(vista("tonto", { javali: 2 }, { ovelha: 4 }, "javali")).toBe(true);
    // O terceiro uivo só chega depois de 40 s de luta; aqui os dois primeiros já foram.
    const matilha = luta({ lobo: 5 }, { ovelha: 12 }, 1);
    matilha.usos.ataque.lobo = 2;
    expect(ateFraqueza(matilha, "rouco", "lobo")).toBe(true);
    expect(vista("mel", { urso: 2 }, { urso: 2 })).toBe(true);
    expect(vista("cercado", { galinha: 10 }, { urso: 1 })).toBe(true);
  });

  test("etiquetas: no máximo duas por fraqueza e lado", () => {
    const s = createBattle({ galinha: 8 }, { galinha: 5 }, { diaOuNoite: "dia", seed: 1 });
    for (const u of s.unidades) u.panicoMs = 500;
    const e = escolherEtiquetas(s, 2);
    expect(e.size).toBe(4);
    expect([...e.values()].every((f) => ETIQUETAS[f].texto.length > 0)).toBe(true);
  });

  test("falas: uma por bicho, sem repetir frase, e a de fraqueza fica", () => {
    const f = (unidade: number, texto: string, fraqueza: Fraqueza | null = null): Fala => ({ unidade, texto, fraqueza, restaMs: 1 });
    let l = novaFala([], f(1, "oi"), 3);
    l = novaFala(l, f(1, "tchau"), 3);
    expect(l.map((x) => x.texto)).toEqual(["tchau"]);
    expect(novaFala(l, f(2, "tchau"), 3)).toHaveLength(1);
    l = [f(1, "a", "mel"), f(2, "b"), f(3, "c")];
    expect(novaFala(l, f(4, "d"), 3).map((x) => x.unidade)).toEqual([1, 3, 4]);
  });

  test("nenhum balão tapa outro nem sai da tela", () => {
    const caixas: Caixa[] = Array.from({ length: 14 }, (_, i) => ({ x: (i * 47) % 390, y: 20 + ((i * 31) % 200), largura: 90 + (i % 4) * 20, altura: 25 }));
    const lugares = arrumar(caixas, 390, 600);
    const postos = lugares.flatMap((l, i) => (l ? [{ ...l, w: caixas[i]!.largura, h: 25 }] : []));
    expect(postos.length).toBeGreaterThan(8);
    postos.forEach((a, i) => {
      expect(a.esquerda >= 0 && a.esquerda + a.w <= 390 && a.topo >= 0 && a.topo + a.h <= 600).toBe(true);
      for (const b of postos.slice(i + 1)) {
        expect(a.esquerda < b.esquerda + b.w && b.esquerda < a.esquerda + a.w && a.topo < b.topo + b.h && b.topo < a.topo + a.h).toBe(false);
      }
    });
  });
});

describe("efeitos da batalha", () => {
  test("todo evento de uma luta cheia vira partícula válida, sem passar do limite", () => {
    const s = createBattle(
      { galinha: 8, ovelha: 4, coruja: 3, javali: 2, lobo: 2, urso: 2 }, { galinha: 8, ovelha: 4, coruja: 3, javali: 2, lobo: 2, urso: 2 },
      { diaOuNoite: "dia", seed: 9, terreno: "forte", ia: ["ataque", "defesa"] },
    );
    const vistos = new Set<string>();
    let lista: Particula[] = [];
    while (!s.fim) {
      step(s, 50);
      for (const e of drainEvents(s)) {
        vistos.add(e.tipo);
        juntarParticulas(lista, particulasDe(e, (id) => s.unidades[id]!), 90);
      }
      expect(lista.length).toBeLessThanOrEqual(90);
      for (const p of lista) expect(Number.isFinite(p.x + p.y) && p.dura > 0).toBe(true);
      lista = envelhecer(lista, 50);
    }
    for (const t of ["poder", "dano", "flecha", "casulo", "parede", "caiu", "fala", "fim"]) expect(vistos, t).toContain(t);
    expect(envelhecer(lista, 5_000)).toHaveLength(0);
  });

  test("golpes seguidos no mesmo bicho somam no mesmo número", () => {
    const lista: Particula[] = [];
    const dano = { tipo: "dano", unidade: 3, x: 1, y: 1, valor: 10 } as const;
    for (let i = 0; i < 3; i++) juntarParticulas(lista, particulasDe(dano, () => ({ x: 0, y: 0 })));
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ tipo: "numero", valor: 30 });
  });

  test("reforço de aliado marca só os bichos emprestados", () => {
    const s = createBattle({ galinha: 5, urso: 1 }, { galinha: 5 }, { diaOuNoite: "dia", seed: 1 });
    const ids = idsDosAliados(s, "ataque", { galinha: 2 });
    expect(ids.size).toBe(2);
    for (const id of ids) expect(s.unidades[id]).toMatchObject({ lado: "ataque", especie: "galinha" });
    expect(idsDosAliados(s, "ataque", undefined).size).toBe(0);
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

  test("retrato é o mais forte e nome comprido quebra em duas linhas", () => {
    const t = g.world.territorios.find((x) => !x.capital)!;
    expect(retrato({ ...t, guarnicao: { galinha: 9, javali: 1 } })).toBe("javali");
    expect(retrato({ ...t, guarnicao: {} })).toBeNull();
    expect(duasLinhas("Barranco da Vergonha")).toEqual(["Barranco", "da Vergonha"]);
    expect(duasLinhas("Ponte Bamba")).toEqual(["Ponte Bamba"]);
  });
});

describe("aldeia", () => {
  const agora = new Date("2026-12-22T12:00:00Z");
  const rica = { ...createInitialGameState(agora), resources: { patacas: 9_000, madeira: 9_000, comida: 9_000 } };

  test("percebe obra e treino prontos, e nada quando só o tempo passa", () => {
    const comFila = startTraining(startBuilding(rica, "commandCenter", agora).state, "galinha", 1, agora).state;
    const logo = applyProduction(comFila, new Date(agora.getTime() + 1_000));
    expect(mudancas(comFila, logo)).toEqual({ prontos: [], chegou: [] });
    const depois = applyProduction(comFila, new Date(agora.getTime() + 3_600_000));
    expect(mudancas(comFila, depois)).toEqual({ prontos: ["commandCenter"], chegou: ["galinha"] });
  });

  test("bicho capturado não toca o som de treino", () => {
    const mais = { ...rica, troops: { ...rica.troops, lobo: { ...rica.troops.lobo, count: 5 } } };
    expect(mudancas(rica, mais).chegou).toEqual([]);
  });

  test("a rua não lota: tropa enorme vira só alguns por espécie, e reserva não monta guarda", () => {
    const g = { count: 500, working: 300, standbyMode: "reserve" as const };
    const lotada = { ...rica, troops: Object.fromEntries(SPECIES_IDS.map((id) => [id, g])) as typeof rica.troops };
    const m = moradores(lotada);
    expect(m.length).toBeLessThanOrEqual(24);
    expect(m.some((x) => x.tipo === "guarda")).toBe(false);
  });

  test("os seis prédios têm lote nas duas orientações, dentro da tela", () => {
    for (const lotes of [LOTES_DEITADO, LOTES_EM_PE]) {
      expect(Object.keys(lotes)).toHaveLength(6);
      for (const [x, y] of Object.values(lotes)) expect(x > 0.05 && x < 0.95 && y > 0.3 && y < 0.95).toBe(true);
    }
  });
});

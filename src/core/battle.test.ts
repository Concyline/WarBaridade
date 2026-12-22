import { describe, expect, test } from "bun:test";
import { BALANCE } from "./balance";
import {
  applyResult, armyHealth, createBattle, drainEvents, isGoodMoment, isOver, powerStatus, readyTroops, result,
  step, TICK_MS, triggerPower, unitPose, vantagemDoFregues,
  type BattleState, type Lado, type OpcoesBatalha, type Tropa, type Unidade,
} from "./battle";
import { createInitialGameState, parseTroopMap, SPECIES, SPECIES_IDS, type SpeciesId } from "./game";

const MISTA: Tropa = { galinha: 6, ovelha: 4, coruja: 3, javali: 2, lobo: 2, urso: 1 };

/** Luta de laboratório: ninguém usa poder sozinho, é noite e o mel não cai (a não ser que o teste peça). */
function lab(ataque: Tropa, defesa: Tropa, opcoes: Partial<OpcoesBatalha> = {}): BattleState {
  const s = createBattle(ataque, defesa, { diaOuNoite: "noite", ia: [], seed: 1, ...opcoes });
  s.proximoMelMs = Infinity;
  return s;
}
const bichos = (s: BattleState, lado: Lado, especie?: SpeciesId): Unidade[] =>
  s.unidades.filter((u) => u.lado === lado && (!especie || u.especie === especie));
const um = (s: BattleState, lado: Lado, especie?: SpeciesId): Unidade => bichos(s, lado, especie)[0]!;
function por(u: Unidade, x: number, y: number): void {
  u.x = x;
  u.y = y;
}
function poder(s: BattleState, lado: Lado, especie: SpeciesId): void {
  s.recargas[lado][especie] = 0;
  expect(triggerPower(s, lado, especie)).toBe(true);
}
function ateAcabar(s: BattleState): BattleState {
  step(s, BALANCE.batalha.limiteMs + TICK_MS);
  expect(isOver(s)).toBe(true);
  return s;
}
const total = (t: Tropa) => SPECIES_IDS.reduce((a, id) => a + (t[id] ?? 0), 0);

describe("balance", () => {
  test("mais forte = golpe mais lento, recarga maior, menos treino por turno e mais caro", () => {
    const preco = (id: SpeciesId) => {
      const c = BALANCE.especies[id].custo;
      return c.patacas + c.madeira + c.comida;
    };
    for (let i = 1; i < SPECIES_IDS.length; i++) {
      const fraco = SPECIES_IDS[i - 1]!;
      const forte = SPECIES_IDS[i]!;
      const a = BALANCE.especies[fraco];
      const b = BALANCE.especies[forte];
      expect(b.intervaloAtaqueMs).toBeGreaterThan(a.intervaloAtaqueMs);
      expect(b.recargaPoderMs).toBeGreaterThan(a.recargaPoderMs);
      expect(b.treinoLugares).toBeGreaterThanOrEqual(a.treinoLugares);
      expect(b.forca).toBeGreaterThan(a.forca);
      expect(preco(forte)).toBeGreaterThan(preco(fraco));
    }
  });

  test("mais estrelas = come mais, e a comida é a mesma de game.ts", () => {
    for (const a of SPECIES) {
      expect(BALANCE.especies[a.id].comidaPorMin).toBe(a.foodPerAnimal);
      for (const b of SPECIES) if (a.stars > b.stars) expect(a.foodPerAnimal).toBeGreaterThan(b.foodPerAnimal);
    }
  });
});

describe("determinismo", () => {
  const luta = (seed: number) => createBattle(MISTA, MISTA, { diaOuNoite: "dia", ia: ["ataque", "defesa"], seed });

  test("mesma seed dá exatamente a mesma batalha; outra seed dá outra", () => {
    const a = ateAcabar(luta(42));
    expect(a).toEqual(ateAcabar(luta(42)));
    expect(result(a)).toEqual(result(ateAcabar(luta(42))));
    expect(a.unidades).not.toEqual(ateAcabar(luta(43)).unidades);
  });

  test("o tamanho do dt não muda nada: 16 ms e 250 ms dão a mesma luta", () => {
    const a = luta(7);
    const b = luta(7);
    for (let t = 0; t < 20_000; t += 16) step(a, 16);
    for (let t = 0; t < 20_000; t += 250) step(b, 250);
    expect(a).toEqual(b);
  });

  test("dá para salvar no meio em JSON e continuar igual", () => {
    const a = step(luta(9), 12_000);
    const b = JSON.parse(JSON.stringify(a)) as BattleState;
    expect(result(ateAcabar(b))).toEqual(result(ateAcabar(a)));
  });

  test("ler os eventos da tela não muda a luta", () => {
    const a = luta(11);
    const b = luta(11);
    while (!isOver(a)) {
      step(a, 100);
      drainEvents(a);
      step(b, 100);
    }
    expect(result(a)).toEqual(result(b));
  });

  test("dt inválido é ignorado", () => {
    const s = lab({ galinha: 1 }, { galinha: 1 });
    for (const dt of [0, -50, NaN, Infinity]) step(s, dt);
    expect(s.tempoMs).toBe(0);
  });
});

describe("recarga dos poderes", () => {
  test("urso espera bem mais que galinha para usar de novo", () => {
    const s = lab({ galinha: 1, urso: 1 }, { urso: 3 });
    por(um(s, "ataque", "urso"), 400, 260);
    por(um(s, "defesa"), 460, 260);
    poder(s, "ataque", "galinha");
    poder(s, "ataque", "urso");
    expect(powerStatus(s, "ataque", "urso").faltaMs).toBeGreaterThan(2 * powerStatus(s, "ataque", "galinha").faltaMs);
    step(s, BALANCE.especies.galinha.recargaPoderMs);
    expect(powerStatus(s, "ataque", "galinha").faltaMs).toBe(0);
    expect(powerStatus(s, "ataque", "urso").pronto).toBe(false);
  });

  test("não dispara sem recarga pronta nem com espécie que não veio", () => {
    const s = lab({ galinha: 1 }, { ovelha: 1 });
    const antes = structuredClone(s);
    expect(triggerPower(s, "ataque", "galinha")).toBe(false);
    expect(triggerPower(s, "ataque", "urso")).toBe(false);
    expect(s).toEqual(antes);
  });

  test("não dispara se a espécie inteira já caiu", () => {
    const s = lab({ galinha: 1, urso: 1 }, { ovelha: 1 });
    um(s, "ataque", "galinha").caiu = true;
    s.recargas.ataque.galinha = 0;
    expect(triggerPower(s, "ataque", "galinha")).toBe(false);
  });
});

describe("galinha", () => {
  test("poder: cacarejo atordoa quem está perto", () => {
    const s = lab({ galinha: 1 }, { urso: 1 });
    por(um(s, "ataque"), 400, 260);
    por(um(s, "defesa"), 460, 260);
    poder(s, "ataque", "galinha");
    expect(um(s, "defesa").atordoadoMs).toBe(BALANCE.poderes.galinha.atordoaMs);
    expect(unitPose(um(s, "defesa"))).toBe("atordoado");
  });

  test("fraqueza: o cacarejo atrai quem está longe", () => {
    const s = lab({ galinha: 1, ovelha: 1 }, { javali: 1 });
    const galinha = um(s, "ataque", "galinha");
    const javali = um(s, "defesa");
    por(galinha, 300, 100);
    por(um(s, "ataque", "ovelha"), 450, 300);
    por(javali, 500, 200);
    step(s, TICK_MS);
    expect(javali.alvo).toBe(um(s, "ataque", "ovelha").id);
    poder(s, "ataque", "galinha");
    expect(javali.alvo).toBe(galinha.id);
    step(s, 1_000);
    expect(javali.alvo).toBe(galinha.id);
  });

  test("fraqueza: muito machucada, entra em pânico e foge sem atacar", () => {
    const s = lab({ galinha: 1 }, { ovelha: 1 });
    const g = um(s, "ataque");
    por(g, 400, 260);
    por(um(s, "defesa"), 430, 260);
    g.vida = g.vidaMax * 0.32;
    while (g.panicoMs === 0 && s.tempoMs < 2_000) step(s, TICK_MS);
    expect(unitPose(g)).toBe("panico");
    const x = g.x;
    step(s, 500);
    expect(g.x).toBeLessThan(x);
    expect(s.diario.some((r) => r.tipo === "panico")).toBe(true);
  });

  test("fraqueza: às vezes a coragem acaba logo depois do grito", () => {
    let assustadas = 0;
    for (let seed = 0; seed < 60; seed++) {
      const s = lab({ galinha: 1 }, { ovelha: 1 }, { seed });
      poder(s, "ataque", "galinha");
      if (um(s, "ataque").panicoEmMs > 0) assustadas++;
    }
    expect(assustadas).toBeGreaterThan(5);
    expect(assustadas).toBeLessThan(40);
  });
});

describe("ovelha", () => {
  test("poder: casulo bloqueia o golpe e arremessa quem bateu; fraqueza: fica tosquiada", () => {
    const s = lab({ ovelha: 1 }, { urso: 1 });
    const o = um(s, "ataque");
    const urso = um(s, "defesa");
    por(o, 400, 260);
    por(urso, 440, 260);
    urso.golpeMs = 0;
    poder(s, "ataque", "ovelha");
    step(s, TICK_MS);
    expect(o.vida).toBe(o.vidaMax);
    expect(urso.x).toBeGreaterThan(500);
    expect(urso.atordoadoMs).toBeGreaterThan(0);
    expect(unitPose(o)).toBe("tosquiada");
  });

  test("poder: protege o aliado que está pior, e quem fica tosquiada é a ovelha", () => {
    const s = lab({ ovelha: 1, lobo: 1 }, { urso: 1 });
    const o = um(s, "ataque", "ovelha");
    const lobo = um(s, "ataque", "lobo");
    por(o, 300, 260);
    por(lobo, 340, 260);
    lobo.vida /= 2;
    poder(s, "ataque", "ovelha");
    expect(lobo.casuloMs).toBeGreaterThan(0);
    expect(o.casuloMs).toBe(0);
    step(s, BALANCE.poderes.ovelha.casuloMs);
    expect(lobo.casuloMs).toBe(0);
    expect(o.tosquiadaMs).toBeGreaterThan(0);
  });

  test("fraqueza: tosquiada bate mais fraco e apanha mais", () => {
    const danoEm = (quem: "ataque" | "defesa") => {
      const s = lab({ ovelha: 1 }, { ovelha: 1 });
      const [a, d] = [um(s, "ataque"), um(s, "defesa")];
      por(a, 400, 260);
      por(d, 440, 260);
      a.golpeMs = 0;
      d.golpeMs = 9_999;
      if (quem === "ataque") a.tosquiadaMs = 5_000;
      if (quem === "defesa") d.tosquiadaMs = 5_000;
      step(s, TICK_MS);
      return d.vidaMax - d.vida;
    };
    const base = BALANCE.especies.ovelha.dano;
    expect(danoEm("ataque")).toBeLessThanOrEqual(base * 1.1 * BALANCE.poderes.ovelha.danoTosquiada);
    expect(danoEm("defesa")).toBeGreaterThanOrEqual(base * 0.9 * BALANCE.poderes.ovelha.levaTosquiada);
  });
});

describe("coruja", () => {
  test("poder: voo ataca a retaguarda por cima e ninguém do chão alcança", () => {
    const s = lab({ coruja: 1 }, { ovelha: 2, coruja: 1 });
    const c = um(s, "ataque");
    poder(s, "ataque", "coruja");
    expect(unitPose(c)).toBe("voo");
    step(s, 1_000);
    expect(c.alvo).toBe(um(s, "defesa", "coruja").id);
    for (const o of bichos(s, "defesa", "ovelha")) expect(o.alvo).not.toBe(c.id);
  });

  test("poder: revela a emboscada da floresta, que perde a surpresa", () => {
    const s = lab({ coruja: 1 }, { galinha: 8 }, { terreno: "floresta" });
    const moita = bichos(s, "defesa").filter((u) => u.oculto);
    expect(moita.length).toBe(2);
    poder(s, "ataque", "coruja");
    for (const u of moita) {
      expect(u.oculto).toBe(false);
      expect(u.surpresa).toBe(false);
      expect(u.atordoadoMs).toBeGreaterThan(0);
    }
  });

  test("sem coruja, a emboscada pula da moita com golpe surpresa", () => {
    const s = lab({ urso: 1 }, { galinha: 8 }, { terreno: "floresta" });
    step(s, BALANCE.batalha.emboscadaEmMs);
    expect(bichos(s, "defesa").some((u) => u.oculto)).toBe(false);
    expect(s.diario.some((r) => r.tipo === "surpresa")).toBe(true);
  });

  test("fraqueza: de dia cochila, ataca devagar e recarrega mais devagar; de noite não", () => {
    const contar = (diaOuNoite: "dia" | "noite") => {
      let sonos = 0;
      let golpes = 0;
      for (let seed = 0; seed < 10; seed++) {
        const s = lab({ coruja: 3 }, { urso: 1 }, { diaOuNoite, seed });
        for (const c of bichos(s, "ataque")) por(c, 300, 200 + c.id * 60);
        um(s, "defesa").atordoadoMs = Infinity;
        por(um(s, "defesa"), 450, 260);
        step(s, 10_000);
        sonos += s.diario.filter((r) => r.tipo === "sono").length;
        golpes += s.eventos.filter((e) => e.tipo === "flecha").length;
      }
      return { sonos, golpes };
    };
    const dia = contar("dia");
    const noite = contar("noite");
    expect(dia.sonos).toBeGreaterThan(0);
    expect(noite.sonos).toBe(0);
    expect(dia.golpes).toBeLessThan(noite.golpes * 0.75);
    const recarga = (diaOuNoite: "dia" | "noite") =>
      powerStatus(lab({ coruja: 1 }, { urso: 1 }, { diaOuNoite }), "ataque", "coruja").totalMs;
    expect(recarga("dia")).toBeGreaterThan(recarga("noite"));
  });
});

describe("javali", () => {
  test("poder: investida atropela a fila em linha reta e quebra casulo; quem está fora da reta escapa", () => {
    const s = lab({ javali: 1 }, { ovelha: 3 });
    const j = um(s, "ataque");
    const [a, b, fora] = bichos(s, "defesa") as [Unidade, Unidade, Unidade];
    por(j, 200, 260);
    por(a, 330, 260);
    por(b, 420, 265);
    por(fora, 380, 480);
    poder(s, "defesa", "ovelha");
    a.casuloMs = 5_000;
    a.donaDoCasulo = a.id;
    b.casuloMs = 0;
    fora.casuloMs = 0;
    poder(s, "ataque", "javali");
    step(s, 700);
    expect(a.casuloMs).toBe(0);
    expect(a.vida).toBeLessThan(a.vidaMax);
    expect(b.vida).toBeLessThan(b.vidaMax);
    expect(b.atordoadoMs).toBeGreaterThan(0);
    expect(fora.vida).toBe(fora.vidaMax);
    expect(j.y).toBe(260);
  });

  test("poder: derruba a paliçada", () => {
    const s = lab({ javali: 1 }, { urso: 1 }, { terreno: "forte" });
    por(um(s, "defesa"), 800, 60);
    expect(s.palicada).toBeGreaterThan(0);
    poder(s, "ataque", "javali");
    step(s, 1_000);
    expect(s.palicada).toBe(0);
  });

  test("fraqueza: só para na parede e fica tonto, sem lutar", () => {
    for (const lado of ["ataque", "defesa"] as const) {
      const s = lab({ javali: 1 }, { javali: 1 });
      const j = um(s, lado);
      por(j, 450, 100);
      poder(s, lado, "javali");
      while (j.investidaMs > 0) step(s, TICK_MS);
      expect(unitPose(j)).toBe("tonto");
      expect(j.tontoMs).toBe(BALANCE.poderes.javali.tontoMs);
      const x = j.x;
      expect(lado === "ataque" ? x > 850 : x < 50).toBe(true);
      step(s, 1_000);
      expect(j.x).toBe(x);
      expect(s.diario.some((r) => r.tipo === "parede" && r.lado === lado)).toBe(true);
    }
  });
});

describe("lobo", () => {
  test("poder: uivo fortalece aliados perto, acalma o pânico e não alcança quem está longe", () => {
    const s = lab({ lobo: 1, galinha: 2 }, { urso: 1 });
    const lobo = um(s, "ataque", "lobo");
    const [perto, longe] = bichos(s, "ataque", "galinha") as [Unidade, Unidade];
    por(lobo, 300, 100);
    por(perto, 350, 100);
    por(longe, 300, 480);
    perto.panicoMs = 2_000;
    poder(s, "ataque", "lobo");
    expect(perto.uivoMs).toBeGreaterThan(0);
    expect(perto.panicoMs).toBe(0);
    expect(longe.uivoMs).toBe(0);
    expect(lobo.uivoForca).toBeGreaterThan(perto.uivoForca);
  });

  test("poder: com o uivo a tropa bate mais", () => {
    const dano = (uiva: boolean) => {
      const s = lab({ lobo: 1 }, { urso: 1 });
      const urso = um(s, "defesa");
      por(um(s, "ataque"), 400, 260);
      por(urso, 455, 260);
      um(s, "ataque").golpeMs = 0;
      urso.atordoadoMs = Infinity;
      if (uiva) poder(s, "ataque", "lobo");
      step(s, 5_900);
      return urso.vidaMax - urso.vida;
    };
    expect(dano(true)).toBeGreaterThan(dano(false) * 1.3);
  });

  test("fraqueza: uivo atrai inimigos de longe", () => {
    const s = lab({ lobo: 1, ovelha: 1 }, { javali: 1 });
    por(um(s, "ataque", "lobo"), 300, 80);
    por(um(s, "ataque", "ovelha"), 500, 300);
    por(um(s, "defesa"), 550, 250);
    step(s, TICK_MS);
    poder(s, "ataque", "lobo");
    expect(um(s, "defesa").alvo).toBe(um(s, "ataque", "lobo").id);
  });

  test("fraqueza: do terceiro uivo em diante sai rouco, com metade do efeito", () => {
    const s = lab({ lobo: 1 }, { urso: 1 });
    const duracoes: number[] = [];
    for (let i = 0; i < 3; i++) {
      poder(s, "ataque", "lobo");
      duracoes.push(um(s, "ataque").uivoMs);
    }
    expect(duracoes[1]).toBe(duracoes[0]!);
    expect(duracoes[2]).toBe(duracoes[0]! / 2);
    expect(s.diario.some((r) => r.tipo === "rouco")).toBe(true);
  });
});

describe("urso", () => {
  test("poder: abraço dá dano pesado e atordoa um inimigo só", () => {
    const s = lab({ urso: 1 }, { javali: 2 });
    const [perto, outro] = bichos(s, "defesa") as [Unidade, Unidade];
    por(um(s, "ataque"), 400, 260);
    por(perto, 460, 260);
    por(outro, 480, 320);
    poder(s, "ataque", "urso");
    expect(perto.vida).toBe(perto.vidaMax - BALANCE.poderes.urso.dano);
    expect(perto.atordoadoMs).toBe(BALANCE.poderes.urso.atordoaMs);
    expect(outro.vida).toBe(outro.vidaMax);
  });

  test("casulo de lã salva do abraço e o urso é quem voa", () => {
    const s = lab({ urso: 1 }, { ovelha: 1 });
    por(um(s, "ataque"), 400, 260);
    por(um(s, "defesa"), 460, 260);
    poder(s, "defesa", "ovelha");
    poder(s, "ataque", "urso");
    expect(um(s, "defesa").vida).toBe(um(s, "defesa").vidaMax);
    expect(um(s, "ataque").x).toBeLessThan(400);
  });

  test("abraçar o vento só gasta parte da recarga", () => {
    const s = lab({ urso: 1 }, { ovelha: 1 });
    poder(s, "ataque", "urso");
    expect(powerStatus(s, "ataque", "urso").faltaMs).toBeLessThan(BALANCE.especies.urso.recargaPoderMs / 2);
    expect(s.diario.some((r) => r.tipo === "abracoVazio")).toBe(true);
  });

  test("fraqueza: larga a luta por um pote de mel, e o abraço faz lembrar da guerra", () => {
    const s = lab({ urso: 1 }, { javali: 1 });
    const urso = um(s, "ataque");
    por(urso, 400, 260);
    por(um(s, "defesa"), 460, 260);
    s.mel.push({ x: 380, y: 200, restaMs: 14_000 });
    step(s, 2_000);
    expect(unitPose(urso)).toBe("comendo");
    expect(um(s, "defesa").vida).toBe(um(s, "defesa").vidaMax);
    poder(s, "ataque", "urso");
    expect(urso.comendoMs).toBe(0);
    step(s, TICK_MS);
    expect(unitPose(urso)).not.toBe("comendo");
  });

  test("o mel cai sozinho quando há urso, e só quando há urso", () => {
    const cai = (tropa: Tropa) => {
      const s = createBattle(tropa, { ovelha: 8 }, { diaOuNoite: "dia", ia: [], seed: 5 });
      for (const u of s.unidades) u.atordoadoMs = Infinity;
      step(s, 20_000);
      return s.eventos.some((e) => e.tipo === "mel");
    };
    expect(cai({ urso: 1 })).toBe(true);
    expect(cai({ lobo: 1 })).toBe(false);
  });
});

describe("união dos fracos", () => {
  test("enxame de galinhas dá a volta, cerca o urso e o deixa mais lento", () => {
    const s = lab({ galinha: 8 }, { urso: 1 });
    const urso = um(s, "defesa");
    while (!urso.cercado && s.tempoMs < 20_000) step(s, TICK_MS);
    expect(urso.cercado).toBe(true);
    step(s, 3_000);
    const emVolta = bichos(s, "ataque").filter(
      (g) => !g.caiu && Math.abs(g.x - urso.x) < 60 && Math.abs(g.y - urso.y) < 60,
    );
    const lados = new Set(emVolta.map((g) => `${g.x > urso.x}${g.y > urso.y}`));
    expect(emVolta.length).toBeGreaterThanOrEqual(4);
    expect(lados.size).toBeGreaterThanOrEqual(3);
    expect(s.diario.some((r) => r.tipo === "cercado")).toBe(true);
  });

  test("pelo preço de um urso, as galinhas vencem; três galinhas, não", () => {
    const vitorias = (galinha: number) => {
      let n = 0;
      for (let seed = 0; seed < 20; seed++) {
        const s = createBattle({ galinha }, { urso: 1 }, { diaOuNoite: "dia", ia: ["ataque", "defesa"], seed });
        if (result(ateAcabar(s))!.vencedor === "ataque") n++;
      }
      return n;
    };
    const quantas = Math.floor(BALANCE.especies.urso.custo.patacas / BALANCE.especies.galinha.custo.patacas);
    expect(vitorias(quantas)).toBeGreaterThanOrEqual(18);
    expect(vitorias(3)).toBeLessThanOrEqual(2);
  });
});

describe("justiça e diversão", () => {
  const vitorias = (n: number, tropa: Tropa, ia: Lado[], jogar?: (s: BattleState) => void) => {
    let v = 0;
    for (let seed = 0; seed < n; seed++) {
      const s = createBattle(tropa, tropa, { diaOuNoite: "dia", ia, seed });
      while (!isOver(s)) {
        step(s, 250);
        jogar?.(s);
      }
      if (result(s)!.vencedor === "ataque") v++;
    }
    return v;
  };

  test("tropas iguais: nenhum lado leva vantagem de graça", () => {
    const v = vitorias(80, { lobo: 5 }, ["ataque", "defesa"]);
    expect(v).toBeGreaterThan(24);
    expect(v).toBeLessThan(56);
  });

  test("disparar poder na hora certa vira a luta; não disparar nada perde", () => {
    const naHora = vitorias(12, MISTA, ["defesa"], (s) => {
      for (const id of SPECIES_IDS) if (isGoodMoment(s, "ataque", id)) triggerPower(s, "ataque", id);
    });
    expect(naHora).toBeGreaterThanOrEqual(8);
    expect(vitorias(12, MISTA, ["defesa"])).toBeLessThanOrEqual(2);
  });
});

describe("relatório, derrota leve e captura", () => {
  const terminada = (vencedor: Lado, opcoes: Partial<OpcoesBatalha> = {}) => {
    const s = lab({ galinha: 10, urso: 1 }, { ovelha: 10, lobo: 2 }, { ia: ["defesa"], ...opcoes });
    const perdedor = vencedor === "ataque" ? "defesa" : "ataque";
    for (const u of bichos(s, perdedor)) u.caiu = true;
    bichos(s, vencedor)[0]!.caiu = true;
    step(s, TICK_MS);
    return result(s)!;
  };

  test("antes do fim não há relatório", () => {
    const s = lab({ galinha: 1 }, { galinha: 1 });
    expect(isOver(s)).toBe(false);
    expect(result(s)).toBeNull();
    expect(armyHealth(s, "ataque")).toBe(1);
  });

  test("mesmo com todo mundo no chão, o perdedor volta com parte da tropa", () => {
    const r = terminada("defesa");
    expect(total(r.ataque.caidos)).toBe(11);
    expect(total(r.ataque.perdas)).toBe(Math.round(11 * BALANCE.resultado.perdaPerdedor));
    expect(total(r.ataque.sobreviventes)).toBeGreaterThan(0);
    expect(r.vergonha).toEqual({
      lado: "ataque", forca: BALANCE.resultado.vergonhaForca, duracaoMin: BALANCE.resultado.vergonhaMin,
    });
  });

  test("um de cada espécie também não some por arredondamento", () => {
    const s = lab({ galinha: 1, ovelha: 1, coruja: 1, javali: 1, lobo: 1, urso: 1 }, { urso: 1 });
    for (const u of bichos(s, "ataque")) u.caiu = true;
    step(s, TICK_MS);
    expect(total(result(s)!.ataque.perdas)).toBe(4);
  });

  test("ataque vence: conquista, saque cheio e sobreviventes do vencido mudam de lado", () => {
    const saque = { patacas: 180, madeira: 126, comida: 108 };
    const r = terminada("ataque", { saque });
    expect(r.conquista).toBe(true);
    expect(r.saque).toEqual(saque);
    expect(r.capturados).toEqual(r.defesa.sobreviventes);
    expect(total(r.capturados)).toBeGreaterThan(0);
    for (const id of SPECIES_IDS) {
      expect(r.defesa.saldo[id] + r.defesa.enviados[id]).toBe(0);
      expect(r.ataque.saldo[id]).toBe(r.capturados[id] - r.ataque.perdas[id]);
    }
  });

  test("defesa vence: ninguém é capturado e o saque é só parte das Patacas", () => {
    const r = terminada("defesa", { saque: { patacas: 200, madeira: 100, comida: 100 } });
    expect(r.conquista).toBe(false);
    expect(total(r.capturados)).toBe(0);
    expect(r.saque).toEqual({ patacas: 100, madeira: 0, comida: 0 });
  });

  test("jogador defendendo não perde a tropa toda por captura, a não ser que a opção peça", () => {
    expect(total(terminada("ataque", { ia: ["ataque"] }).capturados)).toBe(0);
    expect(total(terminada("ataque", { ia: ["ataque"], captura: true }).capturados)).toBeGreaterThan(0);
  });

  test("tropa envergonhada entra mais fraca", () => {
    const s = lab({ urso: 1 }, { urso: 1 }, { envergonhados: ["ataque"] });
    expect(um(s, "ataque").vidaMax).toBeCloseTo(um(s, "defesa").vidaMax * BALANCE.resultado.vergonhaForca);
  });

  test("eventos cômicos saem como frases prontas, com o nome da vila", () => {
    const s = createBattle(MISTA, MISTA, {
      diaOuNoite: "dia", ia: ["ataque", "defesa"], seed: 3, nomes: { ataque: "Vila Cafuné" },
    });
    const { eventosComicos, resumo } = result(ateAcabar(s))!;
    expect(eventosComicos.length).toBeGreaterThan(3);
    expect(eventosComicos.length).toBeLessThanOrEqual(BALANCE.resultado.eventosNoRelatorio);
    for (const frase of eventosComicos) expect(frase).toMatch(/^(Vila Cafuné|Defesa): (Uma?|\d+) .+[.!]$/);
    expect(resumo).toContain("Vitória de");
  });

  test("toda batalha termina dentro do limite, em qualquer terreno", () => {
    for (const terreno of ["campo", "floresta", "forte", "mel"] as const) {
      const s = createBattle(MISTA, { ovelha: 8, urso: 2 }, { diaOuNoite: "dia", terreno, ia: [], seed: 8 });
      expect(ateAcabar(s).tempoMs).toBeLessThanOrEqual(BALANCE.batalha.limiteMs);
    }
  });
});

describe("ponte com game.ts", () => {
  test("só vai para a luta quem está pronto", () => {
    const { troops } = createInitialGameState();
    troops.ovelha.standbyMode = "reserve";
    expect(readyTroops(troops)).toEqual({ galinha: 4, ovelha: 0, coruja: 2, javali: 0, lobo: 0, urso: 0 });
  });

  test("aplicar o relatório gera uma tropa que o save aceita e não mexe na original", () => {
    const { troops } = createInitialGameState();
    troops.urso.count = 999;
    const antes = structuredClone(troops);
    const s = lab({ galinha: 6 }, { urso: 3 }, { ia: ["defesa"] });
    um(s, "ataque").caiu = true;
    for (const u of bichos(s, "defesa")) u.caiu = true;
    step(s, TICK_MS);
    const nova = applyResult(troops, result(s)!, "ataque");
    expect(parseTroopMap(nova)).toEqual(nova);
    expect(nova.urso.count).toBe(999);
    expect(troops).toEqual(antes);
  });

  test("tropa vazia, negativa, quebrada ou gigante é recusada", () => {
    for (const ruim of [{}, { galinha: -1 }, { galinha: 1.5 }, { galinha: 9_999 }]) {
      expect(() => lab(ruim, { galinha: 1 })).toThrow(RangeError);
    }
  });
});

describe("fregueses", () => {
  const { especies, batalha } = BALANCE;
  /** Dano do primeiro golpe comum de um bicho parado em cima do outro. */
  const golpe = (a: SpeciesId, d: SpeciesId) => {
    const s = lab({ [a]: 1 }, { [d]: 1 });
    por(um(s, "ataque"), 500, 200);
    por(um(s, "defesa"), 520, 200);
    const alvo = um(s, "defesa");
    for (let i = 0; i < 200 && alvo.vida === alvo.vidaMax; i++) step(s, TICK_MS);
    return alvo.vidaMax - alvo.vida;
  };
  test("ninguém é freguês de si mesmo, e os fortes ocupam 3, 3 e 4 vagas", () => {
    for (const id of SPECIES_IDS) expect(especies[id].fregues).not.toBe(id);
    expect([especies.javali.vagas, especies.lobo.vagas, especies.urso.vagas]).toEqual([3, 3, 4]);
  });
  test("contra o freguês o golpe vale mais", () => {
    // o dano sorteia 10% para cada lado: comparar com a faixa do dano comum
    const { dano } = especies.javali;
    expect(golpe("javali", "ovelha")).toBeGreaterThan(dano * 1.1);
    expect(golpe("javali", "ovelha")).toBeLessThanOrEqual(dano * 1.1 * batalha.freguesDano + 0.01);
    expect(golpe("javali", "lobo")).toBeLessThanOrEqual(dano * 1.1 + 0.01);
  });
  test("a previsão pesa quanto da tropa encontra freguês", () => {
    expect(vantagemDoFregues({ javali: 2 }, { ovelha: 5 })).toBeCloseTo(batalha.freguesDano);
    expect(vantagemDoFregues({ javali: 2 }, { lobo: 5 })).toBe(1);
    const meio = vantagemDoFregues({ javali: 2, galinha: 6 }, { ovelha: 5 });
    expect(meio).toBeCloseTo(1 + (batalha.freguesDano - 1) / 2);
  });
  test("tropa misturada vence tropa de uma espécie só na maioria das vezes", () => {
    const mista: Tropa = { galinha: 7, ovelha: 7, coruja: 6, javali: 2, lobo: 2, urso: 2 };
    let vitorias = 0;
    let lutas = 0;
    for (const id of SPECIES_IDS) {
      for (let seed = 1; seed <= 4; seed++) {
        const s = createBattle(mista, { [id]: Math.floor(40 / especies[id].vagas) }, { diaOuNoite: "dia", seed: seed * 31, ia: ["ataque", "defesa"] });
        step(s, batalha.limiteMs + TICK_MS);
        lutas++;
        if (result(s)!.vencedor === "ataque") vitorias++;
      }
    }
    expect(vitorias / lutas).toBeGreaterThan(0.65);
  });
});

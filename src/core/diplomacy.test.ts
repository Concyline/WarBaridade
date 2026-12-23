import { describe, expect, test } from "bun:test";
import { answerProposal, canAiAttack, ensureWorld, runWorldTurn } from "./ai";
import { BALANCE } from "./balance";
import {
  actionStatus, betrayalLoot, betrayAlly, declareWar, diplomacyContacts, fightsAshamed, fullStrength, giftEffect, giveGift,
  leaveAlliance, peacePrice, proposeAlliance, proposePeace, proposeTrade, tradePrice, wouldAlly, type GameWithWorld,
} from "./diplomacy";
import { FALAS } from "./diplomacy-text";
import { ATRIBUTOS, createInitialGameState, heroisNovos, parseGameState, SPECIES_IDS, type GameState, type Resources } from "./game";
import {
  alliesOf, betray, getAi, getTerritory, isBetrayed, JOGADOR, pactBetween, relation, setPact, territoriesOf,
  type Noticia,
} from "./world";
import { aplicarLuta, bandoSugerido, prepararBatalha, refazerLuta, terraDaLuta } from "./invasao";
import { vagasDoBando } from "./base";
import type { Tropa } from "./tropa";

const AGORA = new Date("2026-12-21T12:00:00.000Z");
const IDS = ["cafune", "jeitinho", "pataquinha", "encrenca"] as const;
const D = BALANCE.diplomacia;
const I = BALANCE.ia;

function novo(seed = 1): GameWithWorld {
  const g = ensureWorld(createInitialGameState(AGORA), { seed, now: AGORA });
  g.resources = { patacas: 2_000, madeira: 2_000, comida: 2_000 };
  return g;
}
const so = (r: Partial<Resources>): Resources => ({ patacas: 0, madeira: 0, comida: 0, ...r });
const reputacao = (g: GameWithWorld, id: string = JOGADOR) => g.world.reputacao[id]!;
const opiniao = (g: GameWithWorld, ia: string, sobre: string = JOGADOR) => getAi(g.world, ia).opiniao[sobre]!;
const salvar = (g: GameWithWorld) => parseGameState(JSON.parse(JSON.stringify(g))) as GameWithWorld;

function tropaDe(g: GameWithWorld, tropa: Tropa): void {
  for (const id of SPECIES_IDS) g.troops[id] = { count: tropa[id] ?? 0, working: 0, standbyMode: "ready" };
}
/** Heróis com este nível em cada treino: é o que os chefes enxergam como força do jogador. */
function comTreino<T extends GameState>(g: T, nivel: number): T {
  g.herois = heroisNovos();
  for (const id of SPECIES_IDS) for (const a of ATRIBUTOS) g.herois[id][a] = nivel;
  return g;
}
function tropaDaIa(g: GameWithWorld, ia: string, cada: number): void {
  for (const id of SPECIES_IDS) getAi(g.world, ia).tropa[id] = { count: cada, working: 0, standbyMode: "ready" };
}
function comTerras(g: GameWithWorld): GameWithWorld {
  for (const id of getTerritory(g.world, "capital").vizinhos) Object.assign(getTerritory(g.world, id), { dono: JOGADOR, guarnicao: {} });
  return g;
}
function aliado(ia: string, seed = 1): GameWithWorld {
  const g = novo(seed);
  setPact(g.world, ia, JOGADOR, "alianca");
  getAi(g.world, ia).opiniao[JOGADOR] = 50;
  return g;
}
const alvoLivre = (g: GameWithWorld) => getTerritory(g.world, "capital").vizinhos[0]!;

function rodar(g: GameWithWorld, turnos: number) {
  const eventos: Noticia[] = [];
  for (let i = 0; i < turnos; i++) {
    const r = runWorldTurn(g);
    g = r.state;
    eventos.push(...r.eventos);
  }
  return { g, eventos };
}

describe("presentes", () => {
  test("tira do cofre, chega na IA e sobe a opinião conforme o gosto dela", () => {
    const g = novo();
    const r = giveGift(g, "cafune", so({ comida: 100 }));
    expect(r.ok).toBe(true);
    expect(r.opiniao).toBe(giftEffect(g, "cafune", so({ comida: 100 })));
    expect(r.opiniao).toBeGreaterThan(0);
    expect(r.state.resources.comida).toBe(1_900);
    expect(getAi(r.state.world, "cafune").recursos.comida).toBe(getAi(g.world, "cafune").recursos.comida + 100);
    expect(giftEffect(g, "encrenca", so({ comida: 100 }))).toBeGreaterThan(giftEffect(g, "encrenca", so({ patacas: 100 })));
    expect(giftEffect(g, "pataquinha", so({ patacas: 100 }))).toBeGreaterThan(giftEffect(g, "pataquinha", so({ comida: 100 })));
  });

  test("presente demais enjoa, e a vontade volta com o tempo", () => {
    let g = novo();
    const ganhos: number[] = [];
    let ultimo = giveGift(g, "cafune", so({ comida: 100 }));
    for (let i = 0; i < 4; i++) {
      ganhos.push(ultimo.opiniao);
      g = ultimo.state;
      ultimo = giveGift(g, "cafune", so({ comida: 100 }));
    }
    expect(ganhos).toEqual([...ganhos].sort((a, b) => b - a));
    expect(ganhos[3]!).toBeLessThan(ganhos[0]! / 2);
    expect(ultimo.mensagem).toBe(FALAS.amistoso.mimoEnjoo);
    expect(ultimo.dica).toContain("tempo");
    g.world.turno += D.presente.enjooPassa * 10;
    expect(giftEffect(g, "cafune", so({ comida: 100 }))).toBe(ganhos[0]!);
  });

  test("nem um caminhão de ouro passa do teto; vazio, negativo ou sem saldo não vale", () => {
    const g = novo();
    expect(giftEffect(g, "cafune", so({ patacas: 900_000 }))).toBe(D.presente.maximo);
    for (const ruim of [so({}), so({ patacas: -50 }), so({ patacas: 1.5 }), so({ patacas: 5_000 })]) {
      const r = giveGift(g, "cafune", ruim);
      expect([r.ok, r.state]).toEqual([false, g]);
    }
  });
});

describe("aliança", () => {
  test("caminho completo: neutro, amizade com presentes, depois aliança", () => {
    let g = novo();
    expect(relation(g.world, "cafune")).toBe("neutro");
    const cedo = proposeAlliance(g, "cafune");
    expect([cedo.ok, cedo.mensagem]).toEqual([false, FALAS.amistoso.naoAmizade]);
    expect(cedo.dica).toContain("Faltam 15");
    for (let i = 0; i < 3 && relation(g.world, "cafune") !== "amizade"; i++) g = giveGift(g, "cafune", so({ comida: 100 })).state;
    expect(relation(g.world, "cafune")).toBe("amizade");
    expect(g.world.noticias.some((n) => n.tipo === "amizade" && n.alvo === JOGADOR)).toBe(true);
    const sim = proposeAlliance(g, "cafune");
    expect([sim.ok, sim.mensagem]).toEqual([true, FALAS.amistoso.aliancaSim]);
    expect(relation(sim.state.world, "cafune")).toBe("alianca");
    expect(sim.reputacao).toBe(D.reputacao.alianca);
    expect(actionStatus(sim.state, "cafune", "alianca")).not.toBeNull();
  });

  test("nenhuma IA se alia a quem ainda é neutro", () => {
    for (const ia of IDS) {
      const g = novo();
      tropaDe(g, { lobo: 20 });
      getAi(g.world, ia).opiniao[JOGADOR] = I.amizade - 1;
      expect(wouldAlly(g, ia, JOGADOR)).toBe(false);
    }
  });

  test("cada recusa tem fala e dica do motivo certo", () => {
    const amigo = (muda: (g: GameWithWorld) => void, ia = "jeitinho") => {
      const g = novo();
      tropaDe(g, { lobo: 15 });
      getAi(g.world, ia).opiniao[JOGADOR] = 80;
      muda(g);
      return proposeAlliance(g, ia);
    };
    const falas = FALAS.oportunista;
    expect(amigo(() => {}).ok).toBe(true);
    expect(amigo((g) => tropaDaIa(g, "jeitinho", 5))).toMatchObject({ ok: false, mensagem: falas.naoForca });
    expect(amigo((g) => { tropaDaIa(g, "jeitinho", 5); comTreino(g, 4); }).ok).toBe(true); // o treino dos heróis convence
    expect(amigo((g) => { g.world.reputacao[JOGADOR] = 10; })).toMatchObject({ ok: false, mensagem: falas.naoFama });
    expect(amigo((g) => setPact(g.world, "jeitinho", JOGADOR, "guerra"))).toMatchObject({ ok: false, mensagem: falas.naoGuerra });
    expect(amigo((g) => { getAi(g.world, "jeitinho").vinganca = { contra: JOGADOR, ateTurno: 9 }; })).toMatchObject({ ok: false, mensagem: falas.naoRaiva });
    const cheio = amigo((g) => { setPact(g.world, "jeitinho", "cafune", "alianca"); setPact(g.world, "jeitinho", "encrenca", "alianca"); });
    expect(cheio).toMatchObject({ ok: false, mensagem: falas.naoLotado });
    expect(cheio.dica).toBeTruthy();
    // O amistoso não liga para força.
    expect(amigo((g) => tropaDaIa(g, "cafune", 5), "cafune").ok).toBe(true);
  });

  test("depois do não, precisa esperar para insistir", () => {
    const nao = proposeAlliance(novo(), "encrenca").state;
    expect(actionStatus(nao, "encrenca", "alianca")).toContain("Espere 3 turnos");
    expect(proposeAlliance(nao, "encrenca").state).toBe(nao);
    nao.world.turno += D.esperaDepoisDoNao;
    expect(actionStatus(nao, "encrenca", "alianca")).toBeNull();
  });

  test("sair pela porta da frente vira trégua e custa muito menos que trair", () => {
    const g = aliado("cafune");
    const saiu = leaveAlliance(g, "cafune");
    const traiu = betrayAlly(g, "cafune");
    expect(pactBetween(saiu.state.world, "cafune", JOGADOR)!.tipo).toBe("tregua");
    expect(saiu.reputacao).toBe(D.romper.reputacao);
    expect(traiu.reputacao).toBeLessThan(saiu.reputacao * 4);
  });
});

describe("troca", () => {
  test("preço justo fecha; abaixo dele, o chefe diz quanto quer", () => {
    const g = novo();
    getAi(g.world, "pataquinha").recursos = so({ madeira: 400 });
    const preco = tradePrice(g, "pataquinha", 100);
    const pouco = proposeTrade(g, "pataquinha", { da: "patacas", quantoDa: preco - 1, quer: "madeira", quantoQuer: 100 });
    expect([pouco.ok, pouco.mensagem, pouco.state.resources]).toEqual([false, FALAS.comerciante.trocaCara, g.resources]);
    expect(pouco.dica).toContain(String(preco));
    const ok = proposeTrade(g, "pataquinha", { da: "patacas", quantoDa: preco, quer: "madeira", quantoQuer: 100 });
    expect(ok.ok).toBe(true);
    expect(ok.state.resources).toEqual({ patacas: 2_000 - preco, madeira: 2_100, comida: 2_000 });
    expect(getAi(ok.state.world, "pataquinha").recursos).toEqual(so({ patacas: preco, madeira: 300 }));
    expect([ok.opiniao, ok.reputacao]).toEqual([I.opiniaoTroca, D.reputacao.troca]);
  });

  test("ir e voltar nunca dá lucro, nem com o melhor amigo; trocar sem parar não compra amizade", () => {
    let g = novo();
    for (const ia of IDS) {
      getAi(g.world, ia).opiniao[JOGADOR] = 100;
      expect(tradePrice(g, ia, 100)).toBeGreaterThanOrEqual(100);
    }
    g = novo();
    getAi(g.world, "cafune").recursos = { patacas: 1_000, madeira: 1_000, comida: 1_000 };
    const antes = opiniao(g, "cafune");
    for (let i = 0; i < 5; i++) {
      const r = proposeTrade(g, "cafune", { da: "patacas", quantoDa: 100, quer: "madeira", quantoQuer: 50 });
      expect(r.ok).toBe(true);
      g = r.state;
    }
    expect(opiniao(g, "cafune")).toBe(antes + I.opiniaoTroca);
  });

  test("fama ruim encarece e, no fundo do poço, vira boicote", () => {
    const g = novo();
    const normal = tradePrice(g, "cafune", 100);
    g.world.reputacao[JOGADOR] = 20;
    expect(tradePrice(g, "cafune", 100)).toBeGreaterThan(normal);
    g.world.reputacao[JOGADOR] = D.troca.reputacaoMinima - 1;
    const r = proposeTrade(g, "cafune", { da: "patacas", quantoDa: 900, quer: "comida", quantoQuer: 10 });
    expect([r.ok, r.mensagem]).toEqual([false, FALAS.amistoso.trocaFama]);
  });

  test("sem estoque, em guerra ou com números tortos, nada muda de mãos", () => {
    const g = novo();
    getAi(g.world, "cafune").recursos = so({ comida: 100 });
    const pedir = (quantoQuer: number, quer: "comida" | "patacas" = "comida", quantoDa = 500) =>
      proposeTrade(g, "cafune", { da: "patacas", quantoDa, quer, quantoQuer });
    expect(pedir(60)).toMatchObject({ ok: false, mensagem: FALAS.amistoso.trocaSemEstoque, dica: "Dá para pedir até 50 de Comida." });
    for (const r of [pedir(-5), pedir(1.5), pedir(NaN), pedir(10, "patacas"), pedir(10, "comida", 9_999)]) expect([r.ok, r.state]).toEqual([false, g]);
    setPact(g.world, "cafune", JOGADOR, "guerra");
    expect(pedir(10).ok).toBe(false);
  });
});

describe("guerra e paz", () => {
  test("declarar guerra irrita o alvo e os aliados dele, e agrada os inimigos dele", () => {
    const g = novo();
    setPact(g.world, "cafune", "pataquinha", "alianca");
    setPact(g.world, "cafune", "encrenca", "guerra");
    const r = declareWar(g, "cafune");
    expect([r.ok, r.mensagem, r.opiniao, r.reputacao]).toEqual([true, FALAS.amistoso.guerraRecebida, I.opiniaoAtacado, D.guerra.reputacaoAvisou]);
    expect(relation(r.state.world, "cafune")).toBe("guerra");
    expect(opiniao(r.state, "pataquinha")).toBe(opiniao(g, "pataquinha") + D.guerra.aliadoDoAlvo);
    expect(opiniao(r.state, "encrenca")).toBe(opiniao(g, "encrenca") + D.guerra.inimigoDoAlvo);
    expect(opiniao(r.state, "jeitinho")).toBe(opiniao(g, "jeitinho"));
  });

  test("não dá para declarar contra aliado nem durante a trégua", () => {
    const g = aliado("cafune");
    expect(actionStatus(g, "cafune", "guerra")).toContain("aliado");
    setPact(g.world, "cafune", JOGADOR, "tregua", 5);
    expect(actionStatus(g, "cafune", "guerra")).toContain("5 turnos");
    expect(declareWar(g, "cafune").state).toBe(g);
  });

  test("atacar de surpresa mancha mais que declarar antes", () => {
    const g = novo();
    const id = alvoLivre(g);
    getTerritory(g.world, id).dono = "encrenca";
    const atacar = (antes: GameWithWorld) => {
      const s = structuredClone(antes);
      const onde = { territorio: id, marcha: null };
      const b = prepararBatalha(s, onde, bandoSugerido(s, terraDaLuta(s, onde), vagasDoBando(s)), AGORA.toISOString());
      if (typeof b === "string") throw new Error(b);
      aplicarLuta(s, onde, refazerLuta(s, b, [])!, AGORA.toISOString());
      return s;
    };
    const surpresa = reputacao(atacar(g)) - reputacao(g);
    const avisada = reputacao(atacar(declareWar(g, "encrenca").state)) - reputacao(g);
    expect([surpresa, avisada]).toEqual([D.guerra.reputacaoSurpresa, D.guerra.reputacaoAvisou]);
  });

  test("paz tem preço conforme a força; pagando, vira trégua e a marcha volta para casa", () => {
    const g = comTerras(novo());
    setPact(g.world, "encrenca", JOGADOR, "guerra");
    const lobos = getAi(g.world, "encrenca").tropa.lobo.count;
    g.world.marchas.push({ id: 900, ia: "encrenca", alvo: alvoLivre(g), tropa: { lobo: 2 }, chegaNoTurno: 3, motivo: "ambicao" });
    const preco = peacePrice(g, "encrenca");
    const barato = proposePeace(g, "encrenca", preco - 10);
    expect([barato.ok, barato.mensagem, barato.state.resources]).toEqual([false, FALAS.agressivo.pazCara, g.resources]);
    const paz = proposePeace(g, "encrenca");
    expect(paz.ok).toBe(true);
    expect(paz.state.resources.patacas).toBe(2_000 - preco);
    expect(pactBetween(paz.state.world, "encrenca", JOGADOR)!.tipo).toBe("tregua");
    expect(paz.state.world.marchas).toEqual([]);
    expect(getAi(paz.state.world, "encrenca").tropa.lobo.count).toBe(lobos + 2);

    const forte = novo();
    comTreino(forte, 5);
    expect(peacePrice(forte, "encrenca")).toBeLessThan(preco);
    expect(actionStatus(novo(), "encrenca", "paz")).not.toBeNull();
  });

  test("tirar gente da roça não barateia a paz", () => {
    const g = novo();
    setPact(g.world, "encrenca", JOGADOR, "guerra");
    const naRoca = structuredClone(g);
    for (const id of SPECIES_IDS) naRoca.troops[id].working = naRoca.troops[id].count;
    expect(fullStrength(naRoca, JOGADOR)).toBe(fullStrength(g, JOGADOR));
    expect(peacePrice(naRoca, "encrenca")).toBe(peacePrice(g, "encrenca"));
  });
});

describe("traição", () => {
  test("rouba parte do cofre, derruba a reputação com todos e vira guerra", () => {
    const g = aliado("pataquinha");
    getAi(g.world, "pataquinha").recursos = { patacas: 500, madeira: 5_000, comida: 0 };
    const roubo = betrayalLoot(g, "pataquinha");
    expect(roubo).toEqual({ patacas: 150, madeira: D.traicao.rouboMaximo, comida: 0 });
    const r = betrayAlly(g, "pataquinha");
    expect([r.ok, r.mensagem, r.reputacao]).toEqual([true, FALAS.comerciante.traido, I.traicao.reputacao]);
    expect(r.state.resources.patacas).toBe(2_150);
    expect(getAi(r.state.world, "pataquinha").recursos.patacas).toBe(350);
    expect(relation(r.state.world, "pataquinha")).toBe("guerra");
    for (const ia of IDS) expect(opiniao(r.state, ia)).toBeLessThan(opiniao(g, ia));
    expect(opiniao(r.state, "pataquinha")).toBeLessThan(opiniao(r.state, "cafune"));
  });

  test("com a fama no chão, ninguém fecha aliança e tudo fica mais caro", () => {
    const g = aliado("cafune");
    tropaDe(g, { lobo: 20 });
    const r = betrayAlly(g, "cafune").state;
    expect(tradePrice(r, "jeitinho", 100)).toBeGreaterThan(tradePrice(g, "jeitinho", 100));
    for (const ia of ["jeitinho", "pataquinha", "encrenca"]) {
      getAi(r.world, ia).opiniao[JOGADOR] = 100;
      expect(proposeAlliance(r, ia).mensagem).toBe(FALAS[getAi(r.world, ia).personalidade].naoFama);
    }
  });

  test("só dá para trair aliado", () => {
    const g = novo();
    expect([betrayAlly(g, "cafune").ok, betrayAlly(g, "cafune").state]).toEqual([false, g]);
  });

  test("o traído não vende a paz até a raiva passar", () => {
    const r = betrayAlly(aliado("cafune"), "cafune").state;
    const nao = proposePeace(r, "cafune", 1_000);
    expect([nao.ok, nao.mensagem, nao.state.resources]).toEqual([false, FALAS.amistoso.pazRaiva, r.resources]);
    r.world.turno += I.vingancaDura;
    expect(proposePeace(r, "cafune").ok).toBe(true);
  });

  test("vantagem do traído: o traidor luta com vergonha, só contra ele e só por um tempo", () => {
    const g = betrayAlly(aliado("cafune"), "cafune").state;
    expect(fightsAshamed(g.world, JOGADOR, "cafune")).toBe(true);
    expect(fightsAshamed(g.world, JOGADOR, "encrenca")).toBe(false);
    expect(fightsAshamed(g.world, JOGADOR, null)).toBe(false);
    g.world.turno += I.vingancaDura;
    expect(fightsAshamed(g.world, JOGADOR, "cafune")).toBe(false);
  });

  test("vale para os dois lados: se a IA trai, a vantagem é do jogador", () => {
    const g = aliado("jeitinho");
    betray(g.world, "jeitinho", JOGADOR);
    expect(isBetrayed(g.world, JOGADOR, "jeitinho")).toBe(true);
    expect(fightsAshamed(g.world, "jeitinho", JOGADOR)).toBe(true);
    expect(fightsAshamed(g.world, JOGADOR, "jeitinho")).toBe(false);
  });

  test("a vingança vem mesmo, até de vila longe e do vizinho mais calmo, mas nunca na capital", () => {
    for (const ia of IDS) {
      let vieram = 0;
      for (let seed = 0; seed < 8; seed++) {
        const g = comTerras(aliado(ia, seed));
        // Aliado não marcha contra o jogador. O oportunista pode trair um amigo fraco, e aí a briga é dele.
        const calmos = rodar(g, 6).eventos.filter((e) => e.quem === ia);
        const traiu = calmos.findIndex((e) => e.tipo === "traicao");
        expect(traiu === -1 || ia === "jeitinho").toBe(true);
        expect(calmos.slice(0, traiu === -1 ? undefined : traiu).filter((e) => e.tipo === "marcha")).toEqual([]);
        const { eventos } = rodar(betrayAlly(g, ia).state, 6);
        const marchas = eventos.filter((e) => e.tipo === "marcha" && e.quem === ia);
        if (marchas.length > 0) vieram++;
        for (const m of marchas) expect(getTerritory(g.world, m.territorio!).capital).toBe(false);
      }
      expect(vieram).toBeGreaterThanOrEqual(7);
    }
  });

  test("a raiva alcança terra longe, mas a capital continua proibida", () => {
    const g = comTerras(aliado("encrenca"));
    const terra = territoriesOf(g.world, JOGADOR).find((t) => !t.vizinhos.some((v) => getTerritory(g.world, v).dono === "encrenca"))!;
    setPact(g.world, "encrenca", JOGADOR, "guerra");
    expect(canAiAttack(g.world, "encrenca", terra)).toBe(false);
    setPact(g.world, "encrenca", JOGADOR, "alianca");
    const r = betrayAlly(g, "encrenca").state;
    expect(canAiAttack(r.world, "encrenca", getTerritory(r.world, terra.id))).toBe(true);
    expect(canAiAttack(r.world, "encrenca", getTerritory(r.world, "capital"))).toBe(false);
  });
});

describe("presentes dos aliados", () => {
  test("aliados de qualquer personalidade mandam presentes de vez em quando", () => {
    for (const ia of IDS) {
      let presentes = 0;
      for (let seed = 0; seed < 6; seed++) {
        const g = aliado(ia, seed);
        tropaDe(g, { lobo: 30 }); // forte, para ninguém pensar em trair
        presentes += rodar(g, 80).eventos.filter((e) => e.tipo === "presente" && e.quem === ia).length;
      }
      expect(presentes).toBeGreaterThan(0);
    }
  });
});

describe("IAs entre elas", () => {
  test("em mundos longos, viram amigas, aliadas, inimigas e se socorrem, sempre na ordem amizade, depois aliança", () => {
    const vistos: Record<string, number> = {};
    for (let seed = 0; seed < 10; seed++) {
      let g = novo(seed);
      for (let i = 0; i < 200; i++) {
        const antes = g.world;
        const r = runWorldTurn(g);
        for (const e of r.eventos) {
          if (e.quem === JOGADOR || e.alvo === JOGADOR) continue;
          vistos[e.tipo] = (vistos[e.tipo] ?? 0) + 1;
        }
        // A aliança nova sempre nasce entre quem já se gostava no turno anterior (ou virou amiga neste turno).
        for (const p of r.state.world.pactos) {
          if (p.tipo !== "alianca" || pactBetween(antes, p.a, p.b)?.tipo === "alianca") continue;
          expect(r.state.world.ias.find((x) => x.id === p.a)!.opiniao[p.b]!).toBeGreaterThanOrEqual(I.amizade);
          expect(r.state.world.ias.find((x) => x.id === p.b)!.opiniao[p.a]!).toBeGreaterThanOrEqual(I.amizade);
        }
        for (const ia of r.state.world.ias) expect(alliesOf(r.state.world, ia.id).length).toBeLessThanOrEqual(I.maxAliancas);
        g = r.state;
      }
      expect(salvar(g)).toEqual(g);
    }
    for (const tipo of ["amizade", "alianca", "guerra", "paz", "reforco"]) expect(vistos[tipo] ?? 0).toBeGreaterThan(0);
  });

  test("IA que trai IA também perde reputação com todos e ganha uma inimiga com vantagem", () => {
    const g = novo();
    setPact(g.world, "jeitinho", "cafune", "alianca");
    expect(betray(g.world, "jeitinho", "cafune")).toBe(true);
    expect(reputacao(g, "jeitinho")).toBe(BALANCE.mundo.reputacaoInicial + I.traicao.reputacao);
    expect(isBetrayed(g.world, "cafune", "jeitinho")).toBe(true);
    expect(opiniao(g, "encrenca", "jeitinho")).toBeLessThan(opiniao(novo(), "encrenca", "jeitinho"));
  });
});

describe("saves, tela e textos", () => {
  test("mundo salvo antes da diplomacia abre igual e funciona; com ela, vai e volta sem perder nada", () => {
    const antigo = novo();
    expect("traicoes" in antigo.world || "agenda" in antigo.world).toBe(false);
    expect(salvar(antigo)).toEqual(antigo);
    const g = betrayAlly(giveGift(aliado("cafune"), "encrenca", so({ comida: 50 })).state, "cafune").state;
    expect(salvar(g)).toEqual(g);
    expect(rodar(salvar(g), 5).g).toEqual(rodar(g, 5).g);
    const ruim = JSON.parse(JSON.stringify(g));
    ruim.world.traicoes[0].vitima = "ninguem";
    expect(parseGameState(ruim)!.world).toBeUndefined();
  });

  test("traição vencida some do save", () => {
    const g = betrayAlly(aliado("cafune"), "cafune").state;
    expect(rodar(g, I.vingancaDura + 1).g.world.traicoes!.some((t) => t.traidor === JOGADOR)).toBe(false);
  });

  test("nenhuma ação altera o estado recebido", () => {
    const g = aliado("cafune");
    setPact(g.world, "encrenca", JOGADOR, "guerra");
    const foto = structuredClone(g);
    giveGift(g, "cafune", so({ patacas: 50 }));
    proposeTrade(g, "cafune", { da: "patacas", quantoDa: 100, quer: "comida", quantoQuer: 20 });
    proposeAlliance(g, "jeitinho");
    declareWar(g, "jeitinho");
    proposePeace(g, "encrenca");
    leaveAlliance(g, "cafune");
    betrayAlly(g, "cafune");
    expect(g).toEqual(foto);
  });

  test("a proposta de aliança que a IA já tinha mandado caduca quando o jogador fecha primeiro", () => {
    const g = novo();
    getAi(g.world, "cafune").opiniao[JOGADOR] = 60;
    g.world.propostas.push({ id: 7, ia: "cafune", tipo: "alianca", oferece: so({}), pede: so({}), expiraNoTurno: 9, texto: "Oi" });
    const r = proposeAlliance(g, "cafune").state;
    expect(answerProposal(r, 7, true).ok).toBe(false);
    expect(r.world.pactos).toHaveLength(1);
  });

  test("a tela recebe um contato por IA, com os botões certos apagados", () => {
    const g = aliado("cafune");
    const c = diplomacyContacts(g).find((x) => x.ia === "cafune")!;
    expect(c).toMatchObject({ relacao: "alianca", opiniao: 50, tregua: null, raiva: 0 });
    expect(c.acoes).toMatchObject({ presentear: null, trocar: null, romper: null, trair: null });
    expect(c.acoes.alianca && c.acoes.guerra && c.acoes.paz).toBeTruthy();
    const depois = diplomacyContacts(betrayAlly(g, "cafune").state).find((x) => x.ia === "cafune")!;
    expect(depois).toMatchObject({ relacao: "guerra", raiva: I.vingancaDura });
    expect(depois.inimigos).toEqual([JOGADOR]);
  });

  test("falas curtas, e cada chefe responde do seu jeito", () => {
    const momentos = Object.keys(FALAS.amistoso) as Array<keyof typeof FALAS.amistoso>;
    for (const m of momentos) {
      const falas = Object.values(FALAS).map((f) => f[m]);
      expect(new Set(falas).size).toBe(4);
      for (const f of falas) {
        expect(f.length).toBeGreaterThan(0);
        expect(f.length).toBeLessThanOrEqual(60);
      }
    }
  });
});

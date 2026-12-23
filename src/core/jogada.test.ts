import { describe, expect, test } from "bun:test";
import { attackStatus } from "./ai";
import { BALANCE } from "./balance";
import { hasWorld, type GameWithWorld } from "./diplomacy";
import { calculateRates, createInitialGameState, parseGameState, SPECIES_IDS, type GameState, type SpeciesId } from "./game";
import { bandoSugerido, terraDaLuta, type OndeLutar } from "./invasao";
import { alvoDoTutorial, emDia, jogar, lutaEmAndamento, passoAtual, presentePronto, type Acao } from "./jogada";
import { gritar, proximoLance, type GritoDado, type Luta } from "./tabuleiro";
import { vagasDoBando } from "./base";
import { setPact, territoriesOf } from "./world";

const T0 = new Date("2026-12-22T12:00:00Z");
const depois = (min: number) => new Date(T0.getTime() + min * 60_000);

function mundo(g: GameState): GameWithWorld {
  if (!hasWorld(g)) throw new Error("sem mundo");
  return g;
}
function fazer(g: GameState, acao: Acao, agora = T0): GameState {
  const r = jogar(g, acao, agora);
  expect(r).toMatchObject({ ok: true });
  return r.state;
}
const vila = () => mundo(fazer(createInitialGameState(T0), { tipo: "renomear", nome: "Vila Pataca Feroz" }));
const comTrabalho = (g: GameState, galinhas: number, ovelhas: number) =>
  ({ ...g.troops, galinha: { ...g.troops.galinha, working: galinhas }, ovelha: { ...g.troops.ovelha, working: ovelhas } });
const bando = (g: GameWithWorld, onde: OndeLutar) => bandoSugerido(g, terraDaLuta(g, onde), vagasDoBando(g));
const ataque = (g: GameWithWorld, territorio = alvoDoTutorial(g)!.id): Acao =>
  ({ tipo: "atacar", territorio, bando: bando(g, { territorio, marcha: null }) });
const atacar = (g: GameWithWorld) => mundo(fazer(g, ataque(g)));

/** Luta como a tela luta: um lance por vez, com um grito na abertura da segunda, da terceira e da quarta rodada. */
function lutarNaTela(luta: Luta, ate = Infinity): GritoDado[] {
  const time = luta.pecas.filter((p) => p.time === "jogador").map((p) => p.especie);
  while (!luta.fim && luta.lances < ate) {
    const [evento] = proximoLance(luta);
    if (evento?.tipo === "rodada" && evento.rodada >= 2) gritar(luta, { tipo: "poder", heroi: time[evento.rodada - 2]! });
  }
  return luta.historico;
}

describe("primeira sessão de ponta a ponta", () => {
  test("nomear, trabalhar, construir, treinar, passar o turno, batalhar, saquear e conversar", () => {
    let g: GameState = vila();
    expect(passoAtual(g)).toBe("trabalhar");
    g = fazer(g, { tipo: "alocar", tropa: comTrabalho(g, 4, 2) });
    expect(passoAtual(g)).toBe("trabalhar"); // ainda são 7 no batente
    g = fazer(g, { tipo: "alocar", tropa: comTrabalho(g, 5, 4) });
    expect(passoAtual(g)).toBe("construir");

    g = fazer(g, { tipo: "construir", predio: "farm" });
    expect(passoAtual(g)).toBe("treinar");
    g = fazer(g, { tipo: "treinarHeroi", heroi: "galinha", atributo: "forca" }, depois(0.2));
    expect(g.herois!.galinha.forca).toBe(1);
    expect(passoAtual(g)).toBe("turno");
    expect(g.buildings.farm).toBe(1);
    const virou = jogar(g, { tipo: "passarTurno" }, depois(0.4));
    expect(virou.mensagem).toBe("Turno 1, de dia. Ficou pronto: Fazenda no nível 2.");
    g = virou.state;
    expect(passoAtual(g)).toBe("batalhar");
    expect(g.buildings.farm).toBe(2);

    const alvo = alvoDoTutorial(mundo(g))!;
    const antes = g.resources.patacas;
    g = fazer(g, ataque(mundo(g)), depois(0.5));
    const r = jogar(g, { tipo: "fecharBatalha", gritos: lutarNaTela(lutaEmAndamento(g)!) }, depois(1.5));
    expect(r.desfecho).toMatchObject({ lado: "ataque", territorio: alvo.id, venceu: true, premio: alvo.saque });
    expect(r.state.battle).toBeUndefined();
    expect(r.state.resources.patacas).toBeGreaterThanOrEqual(antes + alvo.saque.patacas);
    expect(territoriesOf(mundo(r.state).world, "jogador").map((t) => t.id)).toEqual([alvo.id]);
    expect(passoAtual(r.state)).toBe("diplomacia");

    const d = jogar(r.state, { tipo: "alianca", ia: "encrenca" }, depois(2));
    expect(d.ok).toBe(false); // o Capitão Rosnado não gosta de ninguém
    expect(d.mensagem).not.toBe("");
    expect(passoAtual(d.state)).toBe("fim");
  });

  test("mesmo gastando em outro prédio, dá para o primeiro treino de Força", () => {
    let g: GameState = {
      ...vila(), resources: { patacas: 90, madeira: 70, comida: 25 }, tutorial: { passo: "construir", revisao: false },
    };
    g = fazer(g, { tipo: "construir", predio: "commandCenter" });
    fazer(g, { tipo: "treinarHeroi", heroi: "urso", atributo: "forca" });
  });
  test("quem gasta tudo num ajudante passa o turno e treina o herói depois: ninguém trava", () => {
    let g: GameState = { ...vila(), tutorial: { passo: "treinar", revisao: false } };
    g = fazer(g, { tipo: "treinar", especie: "galinha", quantidade: 2 });
    expect(passoAtual(g)).toBe("treinar"); // recrutar pode, mas a lição é treinar um herói
    expect(jogar(g, { tipo: "treinarHeroi", heroi: "lobo", atributo: "forca" }, T0).ok).toBe(false);
    g = fazer(g, { tipo: "passarTurno" });
    g = fazer(g, { tipo: "treinarHeroi", heroi: "lobo", atributo: "forca" });
    expect(["turno", "batalhar"]).toContain(passoAtual(g));
  });
  test("refazer ensina, mas não dá recurso", () => {
    let g = fazer(vila(), { tipo: "tutorial", ir: "refazer" });
    g = fazer(g, { tipo: "tutorial", ir: "proximo" });
    expect(passoAtual(g)).toBe("construir");
    const patacas = g.resources.patacas;
    g = fazer(g, { tipo: "construir", predio: "farm" });
    expect(g.resources.patacas).toBeLessThan(patacas);
  });
  test("pular libera tudo; save antigo, sem tutorial, não começa um", () => {
    expect(passoAtual(fazer(vila(), { tipo: "tutorial", ir: "pular" }))).toBe("fim");
    const { tutorial: _, ...antigo } = vila();
    expect(passoAtual(parseGameState(antigo)!)).toBe("fim");
  });
});

describe("batalha gravada", () => {
  test("refazer com os gritos dá exatamente a luta que apareceu na tela", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const base = vila();
      const g = atacar(mundo({ ...base, world: { ...base.world, seed } }));
      const tela = lutaEmAndamento(g)!;
      const r = jogar(g, { tipo: "fecharBatalha", gritos: lutarNaTela(tela) }, T0);
      expect(r.desfecho).toMatchObject({ ...tela.fim!, rodadas: tela.rodada });
      expect(r.desfecho!.bando.filter((m) => m.caiu)).toHaveLength(tela.pecas.filter((p) => p.time === "jogador" && !p.vida).length);
    }
  });
  test("a batalha e o resultado sobrevivem a gravar e recarregar a página", () => {
    const relido = (x: GameState) => parseGameState(JSON.parse(JSON.stringify(x)));
    const g = atacar(vila());
    expect(relido(g)).toEqual(g);
    const fim = fazer(g, { tipo: "fecharBatalha", gritos: [] });
    expect(fim.ultimoDesfecho).toBeDefined();
    expect(relido(fim)).toEqual(fim);
    expect(fazer(fim, { tipo: "lerRelatorio" }).ultimoDesfecho).toBeUndefined();
  });
  test("a luta espera o tempo que for, e o turno não passa com ela aberta", () => {
    const g = atacar(vila());
    expect(emDia(g, depois(60 * 24 * 7))).toEqual({ state: g, mudou: false });
    expect(jogar(g, { tipo: "passarTurno" }, depois(1))).toMatchObject({ ok: false, mensagem: expect.stringContaining("batalha") });
    const fim = jogar(g, { tipo: "fecharBatalha", gritos: [] }, depois(60 * 24 * 7)).state;
    expect(fim.battle).toBeUndefined();
    expect(jogar(fim, { tipo: "fecharBatalha", gritos: [] }, depois(60 * 24 * 7)).ok).toBe(false);
  });
  test("no meio da luta não dá para conversar nem abrir outra, mas a vila trabalha", () => {
    const g = atacar(vila());
    for (const acao of [{ tipo: "alianca", ia: "cafune" }, { tipo: "atacar", territorio: "t1", bando: [] }]) {
      expect(jogar(g, acao, T0)).toMatchObject({ ok: false, mensagem: expect.stringContaining("batalha") });
    }
    expect(jogar(g, { tipo: "alocar", tropa: comTrabalho(g, 8, 5) }, T0).ok).toBe(true);
  });
  test("defender uma marcha: vencer guarda a terra e não gasta o ataque do turno", () => {
    const g = structuredClone(vila());
    const t = alvoDoTutorial(g)!;
    t.dono = "jogador";
    t.guarnicao = {};
    setPact(g.world, "encrenca", "jogador", "guerra");
    g.world.marchas.push({ id: 77, ia: "encrenca", alvo: t.id, tropa: { galinha: 2 }, chegaNoTurno: 3, motivo: "ambicao" });
    const lutando = fazer(g, { tipo: "defender", marcha: 77, bando: bando(g, { territorio: t.id, marcha: 77 }) });
    const r = jogar(lutando, { tipo: "fecharBatalha", gritos: [] }, T0);
    expect(r.desfecho).toMatchObject({ lado: "defesa", contra: "encrenca", venceu: true });
    const fim = mundo(r.state);
    expect(fim.world.marchas).toEqual([]);
    expect(territoriesOf(fim.world, "jogador")).toHaveLength(1);
    expect(jogar(fim, ataque(fim), T0).ok).toBe(true);
  });
});

describe("recarregar a página não ensaia a batalha", () => {
  const poder = (heroi: SpeciesId, lance: number): GritoDado => ({ tipo: "poder", heroi, lance });
  /** Parou no lance 14, com um grito dado no lance 9. */
  function marcada() {
    const g = atacar(vila());
    const { desde, bando: time } = g.battle!;
    const [a, b] = time.map((m) => m.heroi) as [SpeciesId, SpeciesId];
    return { a, b, g: fazer(g, { tipo: "luta", desde, gritos: [poder(a, 9)], lance: 14 }), desde };
  }
  test("a luta continua do lance e com os gritos já dados", () => {
    const { a, g } = marcada();
    expect(g.battle).toMatchObject({ visto: 14, gritos: [poder(a, 9)] });
    const volta = lutaEmAndamento(parseGameState(JSON.parse(JSON.stringify(g)))!)!;
    expect([volta.lances, volta.gritos, volta.historico]).toEqual([14, BALANCE.tabuleiro.gritos - 1, [poder(a, 9)]]);
  });
  test("não dá para apagar um grito nem mexer no passado", () => {
    const { a, b, g, desde } = marcada();
    const manda = (gritos: GritoDado[], lance: number) => jogar(g, { tipo: "luta", desde, gritos, lance }, T0).ok;
    expect(manda([], 16)).toBe(false);
    expect(manda([poder(a, 10)], 16)).toBe(false);
    expect(manda([poder(a, 9), poder(b, 12)], 16)).toBe(false); // antes do que já foi visto
    expect(manda([poder(a, 9), poder(a, 15)], 16)).toBe(false); // o mesmo herói não grita duas vezes
    expect(manda([poder(a, 9), poder(b, 15)], 16)).toBe(true);
    expect(jogar(g, { tipo: "luta", desde: "ontem", gritos: [poder(a, 9)], lance: 16 }, T0).ok).toBe(false);
  });
  test("aviso atrasado não faz a luta voltar", () => {
    const { a, g, desde } = marcada();
    expect(fazer(g, { tipo: "luta", desde, gritos: [poder(a, 9)], lance: 3 }).battle!.visto).toBe(14);
  });
  test("fechar com uma lista inventada vale a guardada", () => {
    const { a, b, g } = marcada();
    const certo = jogar(g, { tipo: "fecharBatalha", gritos: [poder(a, 9)] }, T0).desfecho;
    for (const gritos of [[], [poder(b, 2)], [poder(a, 9), poder(b, 10)], [poder(a, 9), poder(b, 14), poder(b, 14)]]) {
      expect(jogar(g, { tipo: "fecharBatalha", gritos }, T0).desfecho).toEqual(certo);
    }
  });
});

describe("cliente mal-educado", () => {
  test("pedido torto nunca passa nem quebra", () => {
    const g = vila();
    const alvo = alvoDoTutorial(g)!.id;
    const onde = { territorio: alvo, marcha: null };
    const bom = bando(g, onde);
    const muitos = bandoSugerido(g, terraDaLuta(g, onde), vagasDoBando(g) + 1);
    const tortos: unknown[] = [
      null, 3, {}, { tipo: "toString" }, { tipo: "constructor" }, { tipo: "alocar" }, { tipo: "alocar", tropa: { urso: { working: 99 } } },
      { tipo: "construir", predio: "castelo" }, { tipo: "treinar", especie: "dragao", quantidade: 1 },
      { tipo: "treinar", especie: "galinha", quantidade: -5 }, { tipo: "cancelar", id: "x" },
      { tipo: "atacar", territorio: "atlantida", bando: bom }, { tipo: "atacar", territorio: "capital", bando: bom },
      ...[undefined, [], "oi", [null], [...bom, ...bom], [bom[0], bom[0]], [{ ...bom[0], casa: 76 }], [{ ...bom[0], casa: 0.5 }], [{ ...bom[0], heroi: "dragao" }],
        [{ ...bom[0], plano: "fugir" }], [bom[0], { ...bom[1]!, casa: bom[0]!.casa }], muitos].map((bando) => ({ tipo: "atacar", territorio: alvo, bando })),
      { tipo: "atacar", territorio: alvo, tropa: { galinha: 1 } }, { tipo: "defender", marcha: 9, bando: bom }, { tipo: "defender", bando: bom },
      { tipo: "presentear", ia: "cafune", recursos: { patacas: -50 } }, { tipo: "presentear", ia: "ninguem", recursos: { patacas: 5 } },
      { tipo: "trocar", ia: "cafune", oferta: { da: "ouro", quer: "comida", quantoDa: 1, quantoQuer: 1 } }, { tipo: "trocar", ia: "cafune" },
      { tipo: "trair", ia: "cafune" }, { tipo: "responder", proposta: 5, aceita: true }, { tipo: "fecharBatalha", gritos: [] },
      { tipo: "renomear", nome: "x" }, { tipo: "renomear" }, { tipo: "tutorial", ir: "lua" },
    ];
    for (const acao of tortos) {
      const r = jogar(g, acao, T0);
      expect([acao, r.ok]).toEqual([acao, false]);
      expect(r.mensagem.length).toBeGreaterThan(5);
      expect(r.state.resources).toEqual(g.resources);
      expect(r.state.troops).toEqual(g.troops);
    }
  });
  test("treino e classe mandados junto com o bando não valem: o servidor usa os da vila", () => {
    const g = vila();
    const acao = ataque(g) as Extract<Acao, { tipo: "atacar" }>;
    const turbinado = acao.bando.map((m) => ({ ...m, reforco: { vida: 50, forca: 50, guarda: 1, classe: "lutador" } }));
    expect(fazer(g, { ...acao, bando: turbinado }).battle).toEqual(atacar(g).battle);
  });
  test("gritos inventados são recusados e a luta continua de pé", () => {
    const g = atacar(vila());
    for (const gritos of ["oi", [{ tipo: "poder", heroi: "dragao", lance: 1 }], [{ tipo: "poder", heroi: "urso", lance: -1 }],
      [{ tipo: "poder", heroi: "urso", lance: 1.5 }], [{ tipo: "plano", heroi: "urso", plano: "fugir", lance: 1 }], [{ tipo: "vencer", heroi: "urso", lance: 1 }], [null]]) {
      const r = jogar(g, { tipo: "fecharBatalha", gritos }, T0);
      expect(r.ok).toBe(false);
      expect(r.state.battle).toBeDefined();
    }
  });
});

test("o alvo do tutorial é uma terra fácil que já dá para atacar", () => {
  const g = vila();
  expect(attackStatus(g, alvoDoTutorial(g)!.id)).toBeNull();
  expect(alvoDoTutorial(g)!.nivel).toBe(1);
});

describe("presente do dia", () => {
  const { horas, recursos } = BALANCE.presenteDoDia;
  test("um por dia de verdade, e passar turno não traz outro", () => {
    const g = vila();
    const pegou = fazer(g, { tipo: "presenteDoDia" });
    expect(pegou.resources.patacas).toBe(g.resources.patacas + recursos.patacas);
    expect(presentePronto(pegou, depois(1))).toBe(false);
    const virou = fazer(pegou, { tipo: "passarTurno" });
    expect(jogar(virou, { tipo: "presenteDoDia" }, depois(horas * 60 - 1)).ok).toBe(false);
    expect(jogar(virou, { tipo: "presenteDoDia" }, depois(horas * 60)).ok).toBe(true);
    expect(jogar(virou, { tipo: "presenteDoDia" }, depois(-600)).ok).toBe(false); // relógio para trás não engana
    expect(parseGameState(JSON.parse(JSON.stringify(virou)))).toEqual(virou);
  });
});

describe("ajudante só trabalha ou descansa", () => {
  test("save antigo com bicho parado: todos passam a descansar, comem menos e ninguém some", () => {
    const antigo = vila();
    antigo.troops = Object.fromEntries(SPECIES_IDS.map((id) => [id, { ...antigo.troops[id], standbyMode: "ready" }])) as typeof antigo.troops;
    const { state, mudou } = emDia(antigo, T0);
    expect(mudou).toBe(true);
    for (const id of SPECIES_IDS) expect(state.troops[id]).toEqual({ ...antigo.troops[id], standbyMode: "reserve" });
    expect(calculateRates(state).comida).toBeGreaterThan(calculateRates(antigo).comida);
    expect(emDia(state, T0)).toEqual({ state, mudou: false });
  });
  test("cliente antigo não consegue deixar ninguém parado, e os chefes continuam com guerreiro de elmo", () => {
    const g = vila();
    const tropa = { ...g.troops, galinha: { count: 8, working: 2, standbyMode: "ready" as const } };
    expect(fazer(g, { tipo: "alocar", tropa }).troops.galinha).toEqual({ count: 8, working: 2, standbyMode: "reserve" });
    for (const ia of g.world.ias) for (const id of SPECIES_IDS) expect(ia.tropa[id].standbyMode).toBe("ready");
  });
});

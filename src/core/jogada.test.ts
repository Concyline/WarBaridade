import { describe, expect, test } from "bun:test";
import { attackStatus } from "./ai";
import { BALANCE } from "./balance";
import { isGoodMoment, isOver, powerStatus, readyTroops, step, triggerPower, type BattleState, type Lado } from "./battle";
import { hasWorld, type GameWithWorld } from "./diplomacy";
import { createInitialGameState, parseGameState, SPECIES_IDS, type GameState } from "./game";
import {
  alvoDoTutorial, emDia, jogar, lutaPendente, passoAtual, presentePronto, preverRisco, repetirLuta, type Acao, type ComandoDeBatalha,
} from "./jogada";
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
/** A vila com um de cada forte, como quem já evoluiu o Quartel. */
function comFortes(g: GameWithWorld): GameWithWorld {
  const um = () => ({ count: 1, working: 0, standbyMode: "ready" as const });
  return { ...g, troops: { ...g.troops, javali: um(), lobo: um(), urso: um() } };
}
const comTrabalho = (g: GameState, galinhas: number, ovelhas: number) =>
  ({ ...g.troops, galinha: { ...g.troops.galinha, working: galinhas }, ovelha: { ...g.troops.ovelha, working: ovelhas } });
const atacar = (g: GameWithWorld) =>
  mundo(fazer(g, { tipo: "atacar", territorio: alvoDoTutorial(g)!.id, tropa: readyTroops(g.troops) }));

/** Luta como a tela luta: quadros de tamanho torto e poderes na hora que dá. */
function lutarNaTela(luta: BattleState, lado: Lado): ComandoDeBatalha[] {
  const comandos: ComandoDeBatalha[] = [];
  for (let i = 0; !isOver(luta); i++) {
    step(luta, 7 + (i % 5) * 6.3);
    for (const id of SPECIES_IDS) {
      if (powerStatus(luta, lado, id).pronto && isGoodMoment(luta, lado, id) && triggerPower(luta, lado, id)) {
        comandos.push({ em: luta.tempoMs, especie: id });
      }
    }
  }
  return comandos;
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
    g = fazer(g, { tipo: "treinar", especie: "galinha", quantidade: 1 }, depois(0.2));
    expect(passoAtual(g)).toBe("turno");
    expect([g.buildings.farm, g.troops.galinha.count]).toEqual([1, 8]);
    const virou = jogar(g, { tipo: "passarTurno" }, depois(0.4));
    expect(virou.mensagem).toBe("Turno 1, de dia. Ficou pronto: Fazenda no nível 2, 1 Galinha Guerreira.");
    g = virou.state;
    expect(passoAtual(g)).toBe("batalhar");
    expect([g.buildings.farm, g.troops.galinha.count]).toEqual([2, 9]);

    g = fazer(g, { tipo: "alocar", tropa: comTrabalho(g, 0, 0) }, depois(0.5));
    const alvo = alvoDoTutorial(mundo(g))!;
    const antes = g.resources.patacas;
    g = fazer(g, { tipo: "atacar", territorio: alvo.id, tropa: readyTroops(g.troops) }, depois(0.5));
    const comandos = lutarNaTela(lutaPendente(g)!, "ataque");
    const r = jogar(g, { tipo: "fecharBatalha", comandos }, depois(1.5));
    expect(r.desfecho!.relatorio.conquista).toBe(true);
    expect(r.state.battle).toBeUndefined();
    expect(r.state.resources.patacas).toBeGreaterThanOrEqual(antes + alvo.saque.patacas);
    expect(territoriesOf(mundo(r.state).world, "jogador").map((t) => t.id)).toEqual([alvo.id]);
    expect(passoAtual(r.state)).toBe("diplomacia");

    const d = jogar(r.state, { tipo: "alianca", ia: "encrenca" }, depois(2));
    expect(d.ok).toBe(false); // o Capitão Rosnado não gosta de ninguém
    expect(d.mensagem).not.toBe("");
    expect(passoAtual(d.state)).toBe("fim");
  });

  test("mesmo gastando em outro prédio, sobra para a primeira galinha", () => {
    let g: GameState = {
      ...vila(), resources: { patacas: 90, madeira: 70, comida: 25 }, tutorial: { passo: "construir", revisao: false },
    };
    g = fazer(g, { tipo: "construir", predio: "commandCenter" });
    fazer(g, { tipo: "treinar", especie: "galinha", quantidade: 1 });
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
  test("repetir os comandos dá exatamente a luta que apareceu na tela", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const base = vila();
      const g = atacar(mundo({ ...base, world: { ...base.world, seed } }));
      const tela = lutaPendente(g)!;
      const comandos = lutarNaTela(tela, "ataque");
      const servidor = lutaPendente(g)!;
      repetirLuta(servidor, "ataque", comandos);
      expect(servidor.unidades).toEqual(tela.unidades);
      expect(servidor.fim).toEqual(tela.fim);
      expect(servidor.tempoMs).toBe(tela.tempoMs);
    }
  });
  test("a batalha sobrevive a gravar e recarregar a página", () => {
    const g = atacar(vila());
    expect(parseGameState(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });
  test("a luta espera o tempo que for, e o turno não passa com ela aberta", () => {
    const g = atacar(vila());
    expect(emDia(g, depois(60 * 24 * 7))).toEqual({ state: g, mudou: false });
    expect(jogar(g, { tipo: "passarTurno" }, depois(1))).toMatchObject({ ok: false, mensagem: expect.stringContaining("batalha") });
    const fim = jogar(g, { tipo: "fecharBatalha", comandos: [], auto: true }, depois(60 * 24 * 7)).state;
    expect(fim.battle).toBeUndefined();
    expect(jogar(fim, { tipo: "fecharBatalha", comandos: [] }, depois(60 * 24 * 7)).ok).toBe(false);
  });
  test("no meio da luta não dá para conversar nem abrir outra", () => {
    const g = atacar(vila());
    for (const acao of [{ tipo: "alianca", ia: "cafune" }, { tipo: "atacar", territorio: "t1", tropa: { galinha: 1 } }]) {
      expect(jogar(g, acao, T0)).toMatchObject({ ok: false, mensagem: expect.stringContaining("batalha") });
    }
  });
  test("defender uma marcha: vencer guarda a terra", () => {
    const g = structuredClone(comFortes(vila()));
    const t = alvoDoTutorial(g)!;
    t.dono = "jogador";
    t.guarnicao = {};
    setPact(g.world, "encrenca", "jogador", "guerra");
    g.world.marchas.push({ id: 77, ia: "encrenca", alvo: t.id, tropa: { galinha: 2 }, chegaNoTurno: 3, motivo: "ambicao" });
    const lutando = fazer(g, { tipo: "defender", marcha: 77, tropa: { urso: 1, lobo: 1 } });
    expect(lutaPendente(lutando)!.enviados.defesa.urso).toBe(1);
    const r = jogar(lutando, { tipo: "fecharBatalha", comandos: [] }, T0);
    expect(r.desfecho).toMatchObject({ lado: "defesa", relatorio: { vencedor: "defesa" } });
    expect(mundo(r.state).world.marchas).toEqual([]);
    expect(territoriesOf(mundo(r.state).world, "jogador")).toHaveLength(1);
  });
});

describe("cliente mal-educado", () => {
  test("pedido torto nunca passa nem quebra", () => {
    const g = vila();
    const alvo = alvoDoTutorial(g)!.id;
    const tortos: unknown[] = [
      null, 3, {}, { tipo: "toString" }, { tipo: "constructor" }, { tipo: "alocar" }, { tipo: "alocar", tropa: { urso: { working: 99 } } },
      { tipo: "construir", predio: "castelo" }, { tipo: "treinar", especie: "dragao", quantidade: 1 },
      { tipo: "treinar", especie: "galinha", quantidade: -5 }, { tipo: "cancelar", id: "x" },
      { tipo: "atacar", territorio: "atlantida", tropa: { galinha: 1 } }, { tipo: "atacar", territorio: "capital", tropa: { galinha: 1 } },
      { tipo: "atacar", territorio: alvo, tropa: { urso: 50 } }, { tipo: "atacar", territorio: alvo, tropa: { galinha: 0.5 } },
      { tipo: "atacar", territorio: alvo, tropa: {} }, { tipo: "defender", marcha: 9, tropa: { galinha: 1 } },
      { tipo: "presentear", ia: "cafune", recursos: { patacas: -50 } }, { tipo: "presentear", ia: "ninguem", recursos: { patacas: 5 } },
      { tipo: "trocar", ia: "cafune", oferta: { da: "ouro", quer: "comida", quantoDa: 1, quantoQuer: 1 } }, { tipo: "trocar", ia: "cafune" },
      { tipo: "trair", ia: "cafune" }, { tipo: "responder", proposta: 5, aceita: true }, { tipo: "fecharBatalha", comandos: [] },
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
  test("comandos de batalha inventados são recusados e a luta continua de pé", () => {
    const g = atacar(vila());
    for (const comandos of ["oi", [{ em: 51, especie: "galinha" }], [{ em: 100, especie: "dragao" }], [{ em: 200, especie: "urso" }, { em: 100, especie: "urso" }], [null]]) {
      const r = jogar(g, { tipo: "fecharBatalha", comandos }, T0);
      expect(r.ok).toBe(false);
      expect(r.state.battle).toBeDefined();
    }
  });
  test("apertar o poder sem recarga não adianta", () => {
    const g = atacar(vila());
    const spam = Array.from({ length: 200 }, (_, i) => ({ em: i * 50, especie: "galinha" as const }));
    const luta = lutaPendente(g)!;
    repetirLuta(luta, "ataque", spam);
    expect(luta.usos.ataque.galinha ?? 0).toBeLessThanOrEqual(2);
  });
});

test("a previsão de risco acompanha a força e o alvo do tutorial é fácil", () => {
  const opcoes = { diaOuNoite: "dia" } as const;
  expect(preverRisco({ ataque: { urso: 5 }, defesa: { galinha: 3 }, opcoes }, "ataque").risco).toBe("facil");
  expect(preverRisco({ ataque: { galinha: 3 }, defesa: { urso: 5 }, opcoes }, "ataque").risco).toBe("perigoso");
  expect(preverRisco({ ataque: { lobo: 3 }, defesa: { lobo: 3 }, opcoes }, "ataque").risco).toBe("equilibrado");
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

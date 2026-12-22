import { describe, expect, test } from "bun:test";
import { applyPlayerAttack, callGuard, comGuarda, prepareAttack, prepareDefense } from "./ai";
import { BALANCE } from "./balance";
import { createBattle, isOver, powerStatus, result, step, troopSlots, triggerPower, type Lado } from "./battle";
import { deFolga, prontosParaLutar } from "./descanso";
import { fullStrength, hasWorld, peacePrice, type GameWithWorld } from "./diplomacy";
import { containsBlockedTerm, createInitialGameState, parseGameState, SPECIES_IDS, validateVillageName, type GameState } from "./game";
import { alvoDoTutorial, emDia, jogar, lutaEmAndamento, lutaPendente, type Acao, type ComandoDeBatalha } from "./jogada";
import { housing } from "./village";
import { setPact } from "./world";

const T0 = new Date("2026-12-22T12:00:00Z");
const depois = (min: number) => new Date(T0.getTime() + min * 60_000);

function fazer(g: GameState, acao: Acao, agora = T0): GameWithWorld {
  const r = jogar(g, acao, agora);
  expect(r).toMatchObject({ ok: true });
  if (!hasWorld(r.state)) throw new Error("sem mundo");
  return r.state;
}
const passar = (g: GameState) => fazer(g, { tipo: "passarTurno" });
/** Vila fora do tutorial, onde as esperas valem. */
function vila(): GameWithWorld {
  const g = fazer(createInitialGameState(T0), { tipo: "renomear", nome: "Vila Pataca Feroz" });
  return comFortes(fazer(g, { tipo: "tutorial", ir: "pular" }));
}
/** A vila com um de cada forte, como quem já evoluiu o Quartel. */
function comFortes(g: GameWithWorld): GameWithWorld {
  const um = () => ({ count: 1, working: 0, standbyMode: "ready" as const });
  return { ...g, troops: { ...g.troops, javali: um(), lobo: um(), urso: um() } };
}
const trabalho = (g: GameState, n: number) => Object.fromEntries(SPECIES_IDS.map((id) =>
  [id, { ...g.troops[id], working: Math.min(n, g.troops[id].count) }])) as GameState["troops"];
const atacar = (g: GameWithWorld, agora = T0) =>
  fazer(g, { tipo: "atacar", territorio: alvoDoTutorial(g)!.id, tropa: prontosParaLutar(g) }, agora);
const comando = (em: number, especie: ComandoDeBatalha["especie"] = "galinha") => ({ em, especie });

describe("trabalhar ou lutar", () => {
  test("largar o trabalho leva um turno; voltar é na hora e desfaz a espera", () => {
    const g0 = vila();
    const g = fazer(g0, { tipo: "alocar", tropa: trabalho(g0, 0) });
    expect(prontosParaLutar(g).galinha).toBe(4); // 4 já estavam prontas; as outras 4 procuram o elmo
    expect(prontosParaLutar(emDia(g, depois(600)).state).galinha).toBe(4); // esperar de verdade não adianta
    expect(prontosParaLutar(passar(g)).galinha).toBe(8);
    const voltou = fazer(g, { tipo: "alocar", tropa: trabalho(g, 4) });
    expect(deFolga(voltou, "galinha", "trocou").quantos).toBe(0);
    expect(prontosParaLutar(voltou).galinha).toBe(4);
  });
  test("passar pela reserva não encurta a espera", () => {
    let g = vila();
    const tropa = trabalho(g, 0);
    g = fazer(g, { tipo: "alocar", tropa: { ...tropa, galinha: { ...tropa.galinha, standbyMode: "reserve" } } });
    g = fazer(g, { tipo: "alocar", tropa });
    expect(prontosParaLutar(g).galinha).toBe(4);
  });
  test("no tutorial da primeira vez ninguém espera", () => {
    const g0 = fazer(createInitialGameState(T0), { tipo: "renomear", nome: "Vila Mel" });
    expect(prontosParaLutar(fazer(g0, { tipo: "alocar", tropa: trabalho(g0, 0) })).galinha).toBe(8);
  });
  test("quem está na batalha não vai para a roça", () => {
    const g = atacar(vila());
    expect(jogar(g, { tipo: "alocar", tropa: trabalho(g, 99) }, T0).ok).toBe(false);
  });
  test("mexer muito na barra não enche o save", () => {
    let g = vila();
    for (let i = 0; i < 60; i++) g = fazer(g, { tipo: "alocar", tropa: trabalho(g, i % 2 ? 0 : 3) }, depois(i / 600));
    expect(g.folgas!.length).toBeLessThanOrEqual(2);
  });
});

describe("descanso depois do ataque", () => {
  test("cada bicho luta uma vez por turno, mas trabalha", () => {
    let g = fazer(atacar(vila()), { tipo: "fecharBatalha", comandos: [], auto: true }, depois(1));
    expect(troopSlots(prontosParaLutar(g))).toBe(0);
    expect(parseGameState(JSON.parse(JSON.stringify(g)))).toEqual(g);
    g = fazer(g, { tipo: "alocar", tropa: trabalho(g, 99) }, depois(2));
    expect(g.troops.urso.working).toBe(g.troops.urso.count);
    expect(passar(g).folgas).toEqual([]);
  });
});

describe("atacar ou defender", () => {
  /** Marcha do valentão contra a primeira terra do jogador, chegando na virada do turno. */
  function comMarcha(): GameWithWorld {
    const g = structuredClone(vila());
    const t = alvoDoTutorial(g)!;
    t.dono = "jogador";
    t.guarnicao = {};
    setPact(g.world, "encrenca", "jogador", "guerra");
    g.world.marchas.push({ id: 700, ia: "encrenca", alvo: t.id, tropa: { galinha: 2 }, chegaNoTurno: 1, motivo: "ambicao" });
    return g;
  }
  const dono = (g: GameWithWorld, de: GameWithWorld) => g.world.territorios.find((t) => t.id === de.world.marchas[0]!.alvo)!.dono;

  test("quem ficou em casa defende na virada; quem atacou no turno não defende", () => {
    const g = comMarcha();
    expect(dono(passar(g), g)).toBe("jogador");
    const atacou = fazer(atacar(g), { tipo: "fecharBatalha", comandos: [], auto: true }, depois(1));
    expect(dono(passar(atacou), g)).toBe("encrenca");
  });
  test("defender ao vivo também gasta a luta do turno", () => {
    const g = comMarcha();
    const luta = fazer(g, { tipo: "defender", marcha: 700, tropa: { urso: 1, lobo: 1, javali: 1 } });
    const fim = fazer(luta, { tipo: "fecharBatalha", comandos: [], auto: true }, depois(1));
    expect(dono(fim, g)).toBe("jogador");
    expect(prontosParaLutar(fim).urso).toBe(0);
    expect(prontosParaLutar(fim).ovelha).toBeGreaterThan(0);
    expect(prontosParaLutar(passar(fim)).urso).toBe(1);
  });
  test("duas marchas no mesmo turno: a tropa que segurou a primeira não segura a segunda", () => {
    const g = comMarcha();
    const outra = g.world.territorios.find((t) => !t.capital && t.dono === null)!;
    outra.dono = "jogador";
    outra.guarnicao = {};
    g.world.marchas.push({ id: 701, ia: "encrenca", alvo: outra.id, tropa: { galinha: 2 }, chegaNoTurno: 1, motivo: "ambicao" });
    const fim = passar(g);
    expect(dono(fim, g)).toBe("jogador");
    expect(fim.world.territorios.find((t) => t.id === outra.id)!.dono).toBe("encrenca");
  });
});

test("revezar o cansado com quem estava na roça não apaga o descanso", () => {
  let g = fazer(atacar(vila()), { tipo: "fecharBatalha", comandos: [], auto: true }, depois(1));
  const cansadas = deFolga(g, "galinha", "lutou").quantos;
  expect(cansadas).toBeGreaterThan(0);
  g = fazer(g, { tipo: "alocar", tropa: trabalho(g, 99) }, depois(2));
  g = fazer(g, { tipo: "alocar", tropa: trabalho(g, 0) }, depois(3));
  expect(deFolga(g, "galinha", "lutou").quantos).toBe(cansadas);
  expect(prontosParaLutar(g).galinha).toBe(0);
  g = passar(g);
  expect(prontosParaLutar(g).galinha).toBe(g.troops.galinha.count);
});

describe("capturados e camas", () => {
  test("todos mudam de lado: quem não tem cama fica de guarda e pode ser chamado", () => {
    const g = structuredClone(vila());
    const t = alvoDoTutorial(g)!;
    t.guarnicao = { galinha: 14 };
    for (const id of SPECIES_IDS) g.troops[id].working = 0;
    g.troops.urso.count = 7;
    const p = prepareAttack(g, t.id, { urso: 7, lobo: 1, javali: 1 });
    const luta = createBattle(p.ataque, p.defesa, p.opcoes);
    step(luta, BALANCE.batalha.limiteMs + 50);
    const r = result(luta)!;
    expect(r.conquista).toBe(true);
    const depoisDaLuta = applyPlayerAttack(g, t.id, r);
    const terra = depoisDaLuta.world.territorios.find((x) => x.id === t.id)!;
    const camas = housing(depoisDaLuta);
    expect(terra.guarnicao.galinha).toBeGreaterThan(0);
    // Ninguém some: vila + guarda = os que já moravam, menos as perdas, mais todos os capturados.
    expect(depoisDaLuta.troops.galinha.count + terra.guarnicao.galinha!).toBe(8 + r.capturados.galinha);

    expect(callGuard(depoisDaLuta, t.id).vieram).toEqual(camas.free > 0 ? { galinha: camas.free } : {});
    const maior = { ...depoisDaLuta, buildings: { ...depoisDaLuta.buildings, housing: 9 } };
    const chamou = fazer(maior, { tipo: "chamarGuarda", territorio: t.id });
    expect(chamou.world.territorios.find((x) => x.id === t.id)!.guarnicao).toEqual({});
    expect(housing(chamou).used).toBeLessThanOrEqual(housing(chamou).total);
  });
  test("a guarda luta na defesa e, se vencer, continua na terra", () => {
    const g = structuredClone(vila());
    const t = alvoDoTutorial(g)!;
    t.dono = "jogador";
    t.guarnicao = { ovelha: 8 };
    setPact(g.world, "encrenca", "jogador", "guerra");
    g.world.marchas.push({ id: 7, ia: "encrenca", alvo: t.id, tropa: { galinha: 3 }, chegaNoTurno: 3, motivo: "ambicao" });
    expect(prepareDefense(g, 7, { urso: 1 }).defesa).toEqual({ urso: 1, ovelha: 8 });
    expect(comGuarda(g, 7, [])).toEqual([{ ia: "jogador", tropa: { ovelha: 8 } }]);
    const r = jogar(fazer(g, { tipo: "defender", marcha: 7, tropa: { urso: 1 } }), { tipo: "fecharBatalha", comandos: [], auto: true }, T0);
    expect(r.desfecho!.relatorio.vencedor).toBe("defesa");
    const fim = r.state as GameWithWorld;
    expect(fim.world.territorios.find((x) => x.id === t.id)!.guarnicao.ovelha).toBeGreaterThan(0);
    expect(fim.troops.ovelha.count).toBe(g.troops.ovelha.count);
    expect(deFolga(fim, "urso", "lutou").quantos).toBe(1); // defender também gasta a luta do turno
  });
  test("marcha que chega sozinha deixa relatório guardado", () => {
    const g = structuredClone(vila());
    const t = alvoDoTutorial(g)!;
    t.dono = "jogador";
    t.guarnicao = {};
    setPact(g.world, "encrenca", "jogador", "guerra");
    g.world.marchas.push({ id: 7, ia: "encrenca", alvo: t.id, tropa: { galinha: 2 }, chegaNoTurno: g.world.turno + 1, motivo: "ambicao" });
    const fim = passar(g);
    expect(fim.ultimoDesfecho).toMatchObject({ lado: "defesa", territorio: t.id });
    expect(parseGameState(JSON.parse(JSON.stringify(fim)))!.ultimoDesfecho).toEqual(fim.ultimoDesfecho);
    expect(fazer(fim, { tipo: "lerRelatorio" }, depois(11)).ultimoDesfecho).toBeUndefined();
  });
});

describe("recarregar a página não ensaia a batalha", () => {
  test("a luta continua do ponto e com os poderes já usados", () => {
    const g = atacar(vila());
    const tela = lutaPendente(g)!;
    step(tela, 5_000);
    expect(triggerPower(tela, "ataque", "galinha")).toBe(true);
    step(tela, 2_000);
    const r = jogar(g, { tipo: "luta", desde: g.battle!.desde, comandos: [comando(5_000)], em: 7_000 }, depois(0.2));
    expect(r.ok).toBe(true);
    const volta = lutaEmAndamento(parseGameState(JSON.parse(JSON.stringify(r.state)))!)!;
    expect(volta.tempoMs).toBe(7_000);
    expect(volta.unidades).toEqual(tela.unidades);
    expect(volta.eventos).toEqual([]);
  });
  test("não dá para apagar um poder, mexer no passado nem correr na frente do relógio", () => {
    const g = atacar(vila());
    const desde = g.battle!.desde;
    const marcada = jogar(g, { tipo: "luta", desde, comandos: [comando(5_000)], em: 7_000 }, depois(0.2)).state;
    const manda = (comandos: ComandoDeBatalha[], em: number, min = 0.3) =>
      jogar(marcada, { tipo: "luta", desde, comandos, em }, depois(min));
    expect(manda([], 8_000).ok).toBe(false);
    expect(manda([comando(5_050)], 8_000).ok).toBe(false);
    expect(manda([comando(5_000), comando(6_000, "urso")], 8_000).ok).toBe(false);
    expect(manda([comando(5_000), comando(60_000, "urso")], 60_000).ok).toBe(false);
    expect(manda([comando(5_000), comando(8_000, "urso")], 8_000).ok).toBe(true);
  });
  test("fechar com uma lista inventada vale a guardada", () => {
    const g = atacar(vila());
    const marcada = jogar(g, { tipo: "luta", desde: g.battle!.desde, comandos: [comando(5_000)], em: 7_000 }, depois(0.2)).state;
    const certo = jogar(marcada, { tipo: "fecharBatalha", comandos: [comando(5_000)], em: 7_000, auto: true }, depois(1));
    const torto = jogar(marcada, { tipo: "fecharBatalha", comandos: [] }, depois(1));
    expect(torto.desfecho!.relatorio).toEqual(certo.desfecho!.relatorio);
  });
});

test("sozinha, a tropa usa os poderes: numa luta igual ela vence uma boa parte", () => {
  const tropa = { galinha: 5, ovelha: 4, javali: 2, lobo: 2, urso: 1 };
  const vitorias = (auto: boolean) => {
    let n = 0;
    for (let seed = 0; seed < 24; seed++) {
      const luta = createBattle(tropa, tropa, { diaOuNoite: "dia", seed: seed * 7919, ia: auto ? ["ataque", "defesa"] : ["defesa"] });
      step(luta, BALANCE.batalha.limiteMs + 50);
      if (result(luta)!.vencedor === "ataque") n++;
    }
    return n;
  };
  expect(vitorias(true)).toBeGreaterThan(vitorias(false) + 4);
  const g = atacar(vila());
  const parada = jogar(g, { tipo: "fecharBatalha", comandos: [], auto: true }, depois(1)).state;
  const semPoder = lutaPendente(g)!;
  step(semPoder, BALANCE.batalha.limiteMs + 50);
  expect(parada.ultimoDesfecho!.relatorio.duracaoMs).not.toBe(semPoder.tempoMs);
});

test("com a comida zerada a tropa luta mais fraca, e a tela sabe por quê", () => {
  const g = vila();
  const faminta: GameWithWorld = { ...g, resources: { ...g.resources, comida: 0 }, troops: { ...g.troops, urso: { ...g.troops.urso, count: 4 } } };
  const luta = lutaPendente(atacar(faminta))!;
  expect(luta.abatimento.ataque).toEqual(["fome"]);
  expect(luta.unidades.find((u) => u.especie === "urso" && u.lado === "ataque")!.forcaMult).toBeCloseTo(BALANCE.descanso.fomeForca);
  expect(lutaPendente(atacar(g))!.abatimento.ataque).toEqual([]);
});

test("a coruja chega a tempo de revelar a emboscada, sem mexer na recarga", () => {
  const revelou = (diaOuNoite: "dia" | "noite") => {
    let n = 0;
    for (let seed = 0; seed < 10; seed++) {
      const lado: Lado = "ataque";
      const s = createBattle({ coruja: 4, ovelha: 6, urso: 2 }, { ovelha: 12, lobo: 2 }, { diaOuNoite, terreno: "floresta", seed, ia: ["defesa"] });
      while (!isOver(s) && !powerStatus(s, lado, "coruja").pronto) step(s, 50);
      if (s.unidades.some((u) => u.oculto)) triggerPower(s, lado, "coruja");
      step(s, 6_000);
      if (s.diario.some((d) => d.tipo === "revelado")) n++;
    }
    return n;
  };
  expect(revelou("dia")).toBeGreaterThan(5);
  expect(revelou("noite")).toBeGreaterThan(5);
});

test("pôr a tropa de prontidão não barateia a paz", () => {
  const g = vila();
  setPact(g.world, "encrenca", "jogador", "guerra");
  const naRoca = { ...g, troops: trabalho(g, 99) };
  expect(fullStrength(naRoca, "jogador")).toBe(fullStrength(g, "jogador"));
  expect(peacePrice(naRoca, "encrenca")).toBe(peacePrice(g, "encrenca"));
});

describe("nome da vila", () => {
  test("barra palavrão, ódio e disfarces", () => {
    for (const nome of ["Putas do Vale", "p o r r a", "Vila Hitler", "Nazistas", "Caralhos", "Merdinha", "Pau no Cu", "Viado",
      "Porraa", "Arrombado", "Estupro", "PQP", "VilaHitler", "C4ralho", "P0rra", "Merda2"]) {
      expect([nome, containsBlockedTerm(nome)]).toEqual([nome, true]);
      expect(validateVillageName(nome)).toBeNull();
    }
  });
  test("nome inocente passa", () => {
    for (const nome of ["Computador", "Disputa", "Vila Pataca Feroz", "Porrada Fofa", "Vila do Veado", "Pinto Bravo", "Cuscuz da Serra",
      "Oficina do Urso", "Vila A B C", "Toca do Macaco", "Reputacao", "Curral", "Massa", "Cuca Legal"]) {
      expect([nome, containsBlockedTerm(nome)]).toEqual([nome, false]);
    }
  });
});

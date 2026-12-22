import { describe, expect, test } from "bun:test";
import {
  answerProposal, applyPlayerAttack, applyPlayerDefense, attackStatus, canAiAttack, createWorld,
  ensureWorld, prepareAttack, prepareDefense, readyStrength, runWorldTurn, wouldAlly, type GameWithWorld,
} from "./ai";
import { BALANCE } from "./balance";
import { createBattle, readyTroops, result, step, type BattleState, type Lado, type Tropa } from "./battle";
import {
  applyProduction, ATRIBUTOS, calculateRates, createInitialGameState, heroisNovos, parseGameState, SPECIES_IDS, type GameState, type Resources,
} from "./game";
import {
  getAi, getTerritory, JOGADOR, pactBetween, setPact, territoriesOf, type Marcha, type Noticia, type Personalidade,
  type Proposta,
} from "./world";

const AGORA = new Date("2026-12-21T12:00:00.000Z");
const TURNO = BALANCE.mundo.turnoMin * 60_000;
const depois = (turnos: number) => new Date(AGORA.getTime() + turnos * TURNO);
const novo = (seed = 1): GameWithWorld => ensureWorld(createInitialGameState(AGORA), { seed, now: AGORA });
const clonar = <T>(v: T): T => structuredClone(v);

/** Jogador com as terras em volta da vila e a tropa pedida, para as IAs terem o que cobiçar. */
function comTerras(seed: number, tropa: Tropa = { galinha: 5, ovelha: 6, lobo: 2 }): GameWithWorld {
  const g = novo(seed);
  for (const id of getTerritory(g.world, "capital").vizinhos) {
    const t = getTerritory(g.world, id);
    t.dono = JOGADOR;
    t.guarnicao = {};
  }
  for (const id of SPECIES_IDS) g.troops[id] = { count: tropa[id] ?? 0, working: 0, standbyMode: "ready" };
  return g;
}

/** Heróis com este nível em cada treino: é o que os chefes enxergam como força do jogador. */
function comTreino<T extends GameState>(g: T, nivel: number): T {
  g.herois = heroisNovos();
  for (const id of SPECIES_IDS) for (const a of ATRIBUTOS) g.herois[id][a] = nivel;
  return g;
}

function rodar(g: GameWithWorld, turnos: number, aCada?: (g: GameWithWorld, eventos: Noticia[]) => GameWithWorld | void) {
  const eventos: Noticia[] = [];
  for (let i = 0; i < turnos; i++) {
    const r = runWorldTurn(g);
    g = r.state;
    eventos.push(...r.eventos);
    g = aCada?.(g, r.eventos) ?? g;
  }
  return { g, eventos };
}

function lutar(p: { ataque: Tropa; defesa: Tropa; opcoes: Parameters<typeof createBattle>[2] }, vence?: Lado) {
  const luta: BattleState = createBattle(p.ataque, p.defesa, { ...p.opcoes, ia: ["ataque", "defesa"] });
  if (vence) for (const u of luta.unidades) if (u.lado !== vence) u.vida = 1;
  step(luta, BALANCE.batalha.limiteMs + 100);
  return result(luta)!;
}

function comMarcha(ia = "encrenca", tropa: Tropa = { lobo: 3 }): { g: GameWithWorld; marcha: Marcha } {
  const g = comTerras(3);
  const alvo = territoriesOf(g.world, JOGADOR)[0]!;
  setPact(g.world, ia, JOGADOR, "guerra");
  const marcha: Marcha = { id: 900, ia, alvo: alvo.id, tropa, chegaNoTurno: g.world.turno + 1, motivo: "ambicao" };
  g.world.marchas.push(marcha);
  return { g, marcha };
}

function comProposta(extra: Partial<Proposta>): GameWithWorld {
  const g = novo();
  const nada: Resources = { patacas: 0, madeira: 0, comida: 0 };
  g.world.propostas.push({
    id: 77, ia: "cafune", tipo: "alianca", oferece: { ...nada }, pede: { ...nada }, expiraNoTurno: 99, texto: "Oi", ...extra,
  });
  return g;
}

describe("determinismo", () => {
  test("mesma seed e mesmos turnos = mesmo mundo, inclusive salvando e carregando no meio", () => {
    const a = rodar(comTerras(11), 80);
    const b = rodar(comTerras(11), 80, (g, _) =>
      g.world.turno === 40 ? (parseGameState(JSON.parse(JSON.stringify(g))) as GameWithWorld) : undefined);
    expect(b.eventos).toEqual(a.eventos);
    expect(b.g).toEqual(a.g);
    expect(a.eventos.length).toBeGreaterThan(0);
  });

  test("seeds diferentes contam histórias diferentes", () => {
    expect(rodar(comTerras(1), 40).eventos).not.toEqual(rodar(comTerras(2), 40).eventos);
  });

  test("nenhuma função altera o estado recebido", () => {
    const g = comTerras(4);
    const foto = clonar(g);
    runWorldTurn(g);
    expect(g).toEqual(foto);
  });
});

describe("capital segura", () => {
  test("em 25 mundos com jogador fraco, nenhuma IA ataca capital e o dono dela nunca muda", () => {
    for (let seed = 0; seed < 25; seed++) {
      rodar(comTerras(seed, { galinha: 2 }), 80, (g, eventos) => {
        for (const t of g.world.territorios.filter((item) => item.capital)) {
          expect(t.dono).toBe(t.id === "capital" ? JOGADOR : t.id.replace("capital-", ""));
        }
        for (const m of g.world.marchas) expect(getTerritory(g.world, m.alvo).capital).toBe(false);
        for (const e of eventos) if (e.territorio) expect(getTerritory(g.world, e.territorio).capital).toBe(false);
      });
    }
  });

  test("canAiAttack recusa capital até colada na terra da IA e em plena guerra", () => {
    const g = novo();
    for (const v of getTerritory(g.world, "capital").vizinhos) getTerritory(g.world, v).dono = "encrenca";
    setPact(g.world, "encrenca", JOGADOR, "guerra");
    for (const t of g.world.territorios.filter((item) => item.capital)) expect(canAiAttack(g.world, "encrenca", t)).toBe(false);
  });

  test("sem territórios, o jogador não é alvo de ninguém: a vila nunca perde bicho", () => {
    const inicio = novo(8);
    const { g, eventos } = rodar(inicio, 120);
    expect(eventos.some((e) => e.tipo === "marcha")).toBe(false);
    // Pode até ganhar: vizinho amistoso manda ajuda para quem está fraco.
    for (const id of SPECIES_IDS) expect(g.troops[id].count).toBeGreaterThanOrEqual(inicio.troops[id].count);
    expect(g.buildings).toEqual(inicio.buildings);
  });

  test("terra livre colada na vila fica guardada para o jogador", () => {
    const g = novo();
    const quintal = getTerritory(g.world, getTerritory(g.world, "capital").vizinhos[0]!);
    for (const v of quintal.vizinhos) if (v !== "capital") getTerritory(g.world, v).dono = "encrenca";
    expect(canAiAttack(g.world, "encrenca", quintal)).toBe(false);
  });
});

describe("personalidades", () => {
  /** Mesmos mapas, mas todas as IAs com um só jeito: a diferença só pode vir da personalidade. */
  function medir(p: Personalidade) {
    const soma: Record<string, number> = { conquista: 0, ataqueFalhou: 0, marcha: 0, proposta: 0, presente: 0, alianca: 0 };
    const porTipo: Record<string, number> = { alianca: 0, paz: 0, troca: 0, cobranca: 0 };
    for (let seed = 0; seed < 8; seed++) {
      const inicio = comTerras(seed);
      for (const ia of inicio.world.ias) {
        ia.personalidade = p;
        for (const id of Object.keys(ia.opiniao)) ia.opiniao[id] = BALANCE.ia.personalidades[p].opiniaoBase;
      }
      const vistas = new Set<number>();
      const { eventos } = rodar(inicio, 70, (atual) => {
        for (const prop of atual.world.propostas) if (!vistas.has(prop.id)) { vistas.add(prop.id); porTipo[prop.tipo]!++; }
      });
      for (const e of eventos) if (e.tipo in soma) soma[e.tipo]!++;
    }
    return { ...soma, ataques: soma.conquista! + soma.ataqueFalhou! + soma.marcha!, porTipo } as
      Record<string, number> & { ataques: number; porTipo: Record<string, number> };
  }
  const m = {
    amistoso: medir("amistoso"), oportunista: medir("oportunista"), agressivo: medir("agressivo"), comerciante: medir("comerciante"),
  };

  test("o agressivo é quem mais briga; o amistoso nunca marcha contra quem não brigou com ele", () => {
    for (const outro of ["amistoso", "oportunista", "comerciante"] as const) {
      expect(m.agressivo.ataques).toBeGreaterThan(m[outro].ataques);
    }
    expect(m.agressivo.marcha).toBeGreaterThan(0);
    expect(m.amistoso.marcha).toBe(0);
  });

  test("o comerciante é quem mais negocia e mais põe a tropa para trabalhar", () => {
    for (const outro of ["amistoso", "oportunista", "agressivo"] as const) {
      expect(m.comerciante.porTipo.troca!).toBeGreaterThan(m[outro].porTipo.troca!);
    }
    // Quem trabalha mais se mede no jogo de verdade: um rival de cada jeito, na média de uma temporada.
    const parte = Object.fromEntries(Object.keys(m).map((p) => [p, { roca: 0, total: 0 }]));
    for (let seed = 0; seed < 8; seed++) {
      rodar(novo(seed), 42, (g) => {
        for (const ia of g.world.ias) for (const id of SPECIES_IDS) {
          parte[ia.personalidade]!.roca += ia.tropa[id].working;
          parte[ia.personalidade]!.total += ia.tropa[id].count;
        }
      });
    }
    const trabalho = (p: Personalidade) => parte[p]!.roca / parte[p]!.total;
    for (const outro of ["amistoso", "oportunista", "agressivo"] as const) expect(trabalho("comerciante")).toBeGreaterThan(trabalho(outro));
  });

  test("o amistoso é quem mais dá presente; só o agressivo cobra pedágio", () => {
    for (const outro of ["comerciante", "oportunista", "agressivo"] as const) {
      expect(m.amistoso.presente!).toBeGreaterThan(m[outro].presente!);
    }
    expect(m.agressivo.porTipo.cobranca!).toBeGreaterThan(0);
    expect(m.amistoso.porTipo.cobranca! + m.oportunista.porTipo.cobranca! + m.comerciante.porTipo.cobranca!).toBe(0);
  });

  /** Quantas IAs aliadas traem o jogador, com ele fraco ou forte. */
  function traicoes(p: Personalidade, treino: number): number {
    let total = 0;
    for (let seed = 0; seed < 12; seed++) {
      const g = comTreino(comTerras(seed), treino);
      const w = g.world;
      w.turno = 30;
      const ia = getAi(w, "jeitinho");
      ia.personalidade = p;
      ia.agirNoTurno = 31;
      for (const id of SPECIES_IDS) ia.tropa[id].count = 6;
      for (const t of territoriesOf(w, JOGADOR)) for (const v of t.vizinhos) if (v !== "capital") {
        const terra = getTerritory(w, v);
        if (!terra.capital && terra.dono !== JOGADOR) terra.dono = ia.id;
      }
      setPact(w, ia.id, JOGADOR, "alianca");
      if (rodar(g, 25).eventos.some((e) => e.tipo === "traicao" && e.quem === ia.id && e.alvo === JOGADOR)) total++;
    }
    return total;
  }

  test("o oportunista trai aliado fraco, respeita aliado forte; o amistoso nunca trai", () => {
    const fraco = 0;
    const forte = 5;
    expect(traicoes("oportunista", fraco)).toBeGreaterThanOrEqual(8);
    expect(traicoes("oportunista", forte)).toBe(0);
    expect(traicoes("amistoso", fraco)).toBe(0);
  });

  test("traição de IA também custa reputação e vem com marcha avisada", () => {
    for (let seed = 0; seed < 40; seed++) {
      const g = comTerras(seed, { galinha: 1 });
      g.world.turno = 30;
      const ia = getAi(g.world, "jeitinho");
      for (const id of SPECIES_IDS) ia.tropa[id].count = 6;
      const terra = territoriesOf(g.world, JOGADOR)[0]!;
      for (const v of terra.vizinhos) if (!getTerritory(g.world, v).capital) getTerritory(g.world, v).dono = ia.id;
      if (!terra.vizinhos.some((v) => getTerritory(g.world, v).dono === ia.id)) continue;
      ia.agirNoTurno = 31;
      setPact(g.world, ia.id, JOGADOR, "alianca");
      const { g: fim, eventos } = rodar(g, 1);
      if (!eventos.some((e) => e.tipo === "traicao")) continue;
      expect(fim.world.reputacao[ia.id]!).toBeLessThan(BALANCE.mundo.reputacaoInicial);
      expect(fim.world.marchas[0]).toMatchObject({ ia: ia.id, motivo: "traicao", chegaNoTurno: 31 + BALANCE.ia.contraJogador.aviso });
      return;
    }
    throw new Error("Nenhuma seed teve traição.");
  });
});

describe("economia das IAs", () => {
  test("elas trabalham, constroem e treinam, sem passar do limite de camas por treino", () => {
    const { g } = rodar(novo(2), 60);
    for (const ia of g.world.ias) {
      const total = SPECIES_IDS.reduce((a, id) => a + ia.tropa[id].count, 0);
      expect(SPECIES_IDS.some((id) => ia.tropa[id].working > 0)).toBe(true);
      expect(ia.predios.commandCenter).toBeGreaterThan(1);
      expect(total).toBeGreaterThan(10); // elas também perdem gente nas brigas
      for (const r of Object.values(ia.recursos)) expect(Number.isFinite(r) && r >= 0).toBe(true);
    }
  });

  test("mundo longo continua válido e com quatro rivais no mapa", () => {
    for (const seed of [5, 6]) {
      const { g } = rodar(comTerras(seed), 300);
      expect(parseGameState(JSON.parse(JSON.stringify(g)))).toEqual(g);
      for (const ia of g.world.ias) expect(territoriesOf(g.world, ia.id).length).toBeGreaterThan(0);
    }
  });
});

describe("relógio do mundo", () => {
  test("cada chamada é um turno, e a hora do mundo é a da ilha", () => {
    const g = applyProduction(novo(), depois(1));
    const r = runWorldTurn(g);
    expect(r.state.world.turno).toBe(g.world!.turno + 1);
    expect(r.state.world.ultimoTurnoEm).toBe(depois(1).toISOString());
  });
});

describe("saves e GameState", () => {
  const antigo = (): GameState => {
    const g = createInitialGameState(AGORA);
    return { ...g, villageName: "Vila do Teste" };
  };

  test("save antigo continua válido, não ganha campo sozinho e produz igual", () => {
    const lido = parseGameState(JSON.parse(JSON.stringify(antigo())))!;
    expect(lido).toEqual(antigo());
    expect("world" in lido).toBe(false);
    expect(calculateRates(lido).patacas).toBe(2 + 4 * 2 + 2 * 3 + 2);
  });

  test("ensureWorld migra sem tocar na vila, e abrir de novo dá o mesmo mapa", () => {
    const lido = antigo();
    const a = ensureWorld(lido, { now: AGORA });
    const { world, ...vila } = a;
    expect(vila).toEqual(lido);
    expect(ensureWorld(antigo(), { now: AGORA }).world).toEqual(world);
    expect(ensureWorld(a)).toBe(a);
  });

  test("mundo estragado não derruba a vila: some e pode ser criado de novo", () => {
    const g = JSON.parse(JSON.stringify(ensureWorld(antigo(), { now: AGORA })));
    g.world.territorios[3].vizinhos = ["narnia"];
    const lido = parseGameState(g)!;
    expect(lido).toEqual(antigo());
    expect(ensureWorld(lido, { now: AGORA }).world.territorios.length).toBeGreaterThan(0);
  });

  test("território conquistado entra na produção por minuto", () => {
    const g = novo();
    const t = getTerritory(g.world, getTerritory(g.world, "capital").vizinhos[0]!);
    const antes = calculateRates(g);
    t.dono = JOGADOR;
    const agora = calculateRates(g);
    expect(agora.patacas - antes.patacas).toBe(t.bonus.patacas);
    const depoisDe10 = applyProduction(g, new Date(AGORA.getTime() + 600_000));
    expect(depoisDe10.resources.patacas).toBeCloseTo(120 + agora.patacas * 10);
    expect(depoisDe10.world).toEqual(g.world);
  });

  test("sem mundo, as funções avisam em vez de inventar", () => {
    expect(() => runWorldTurn(antigo())).toThrow("ensureWorld");
  });
});

describe("jogador atacando", () => {
  test("só vizinhos, nunca capital, aliado ou trégua", () => {
    const g = novo();
    const w = g.world;
    const perto = getTerritory(w, getTerritory(w, "capital").vizinhos[0]!);
    const longe = w.territorios.find((t) => !t.capital && t.nivel >= 3)!;
    expect(attackStatus(g, perto.id)).toBeNull();
    expect(attackStatus(g, longe.id)).toContain("Longe");
    expect(attackStatus(g, "capital-cafune")).not.toBeNull();
    perto.dono = "cafune";
    setPact(w, "cafune", JOGADOR, "alianca");
    expect(attackStatus(g, perto.id)).toContain("aliado");
    setPact(w, "cafune", JOGADOR, "tregua", 5);
    expect(attackStatus(g, perto.id)).toContain("trégua");
    expect(() => prepareAttack(g, perto.id, { galinha: 1 })).toThrow();
  });

  test("vitória: território, saque e sobreviventes do vencido são do jogador", () => {
    const g = novo();
    const id = getTerritory(g.world, "capital").vizinhos[0]!;
    const rel = lutar(prepareAttack(g, id, readyTroops(g.troops)), "ataque");
    expect(rel.conquista).toBe(true);
    const fim = applyPlayerAttack(g, id, rel);
    expect(getTerritory(fim.world, id)).toMatchObject({ dono: JOGADOR, guarnicao: {} });
    expect(fim.resources.patacas).toBe(120 + getTerritory(g.world, id).saque.patacas);
    for (const e of SPECIES_IDS) expect(fim.troops[e].count).toBe(g.troops[e].count + rel.ataque.saldo[e]);
    expect(() => applyPlayerAttack(fim, id, rel)).toThrow(); // o mesmo relatório não vale duas vezes
    expect(parseGameState(JSON.parse(JSON.stringify(fim)))).toEqual(fim);
  });

  test("derrota: o dono fica, sobra guarda e o jogador luta com vergonha por um tempo", () => {
    const g = novo();
    const id = getTerritory(g.world, "capital").vizinhos[0]!;
    getTerritory(g.world, id).dono = "encrenca";
    const rel = lutar(prepareAttack(g, id, { galinha: 1 }), "defesa");
    const fim = applyPlayerAttack(g, id, rel);
    expect(getTerritory(fim.world, id).dono).toBe("encrenca");
    expect(Object.values(getTerritory(fim.world, id).guarnicao).some((n) => n! > 0)).toBe(true);
    expect(pactBetween(fim.world, "encrenca", JOGADOR)!.tipo).toBe("guerra");
    expect(prepareAttack(fim, id, { galinha: 1 }).opcoes.envergonhados).toContain("ataque");
    expect(prepareAttack(rodar(fim, 2).g, id, { galinha: 1 }).opcoes.envergonhados).not.toContain("ataque");
    expect(fim.buildings).toEqual(g.buildings);
  });
});

describe("jogador defendendo", () => {
  test("defesa ao vivo vencida: a terra fica, a marcha volta para casa", () => {
    const { g, marcha } = comMarcha();
    const rel = lutar(prepareDefense(g, marcha.id), "defesa");
    const fim = applyPlayerDefense(g, marcha.id, rel);
    expect(getTerritory(fim.world, marcha.alvo).dono).toBe(JOGADOR);
    expect(fim.world.marchas).toEqual([]);
    expect(getAi(fim.world, "encrenca").tropa.lobo.count)
      .toBe(getAi(g.world, "encrenca").tropa.lobo.count + rel.ataque.sobreviventes.lobo);
    expect(() => applyPlayerDefense(fim, marcha.id, rel)).toThrow();
  });

  test("defesa perdida: perde a terra e alguns bichos, mas ninguém é capturado", () => {
    const { g, marcha } = comMarcha();
    const rel = lutar(prepareDefense(g, marcha.id, { galinha: 2, ovelha: 1 }), "ataque");
    expect(rel.conquista).toBe(true);
    const fim = applyPlayerDefense(g, marcha.id, rel);
    expect(getTerritory(fim.world, marcha.alvo).dono).toBe("encrenca");
    for (const e of SPECIES_IDS) expect(fim.troops[e].count).toBe(g.troops[e].count - rel.defesa.perdas[e]);
    expect(fim.resources).toEqual(g.resources);
  });

  test("sem resposta, o bando se defende sozinho; sem treino contra marcha forte, a terra cai e a vila fica igual", () => {
    const forte = comMarcha("encrenca", { galinha: 1 });
    const a = runWorldTurn(comTreino(forte.g, 5));
    expect(a.eventos.some((e) => e.tipo === "defesa")).toBe(true);
    expect(getTerritory(a.state.world, forte.marcha.alvo).dono).toBe(JOGADOR);

    const vazio = comMarcha();
    getTerritory(vazio.g.world, vazio.marcha.alvo).nivel = 5;
    vazio.g.world.turno = 40;
    vazio.marcha.chegaNoTurno = 41;
    for (const ia of vazio.g.world.ias) ia.agirNoTurno = 99;
    const b = runWorldTurn(vazio.g);
    expect(b.eventos.some((e) => e.tipo === "perda")).toBe(true);
    // Ninguém sai da vila por causa da derrota (um vizinho com pena pode até mandar ajuda).
    for (const e of SPECIES_IDS) expect(b.state.troops[e].count).toBeGreaterThanOrEqual(vazio.g.troops[e].count);
  });

  test("bando treinado espanta ataque: ninguém marcha contra quem parece mais forte", () => {
    for (let seed = 0; seed < 6; seed++) {
      const g = comTreino(comTerras(seed), 5);
      // Acima do tolerado eles se unem mesmo contra quem é forte (leitura.test.ts).
      for (const t of territoriesOf(g.world, JOGADOR).slice(BALANCE.ia.reage.terrasLivres)) Object.assign(t, { dono: null, guarnicao: { galinha: 3 } });
      const { eventos } = rodar(g, 60);
      expect(eventos.some((e) => e.tipo === "marcha")).toBe(false);
    }
  });

  test("a IA manda uma força proporcional: dá para defender", () => {
    let marchas = 0;
    for (let seed = 0; seed < 12; seed++) {
      rodar(comTerras(seed), 90, (g, eventos) => {
        if (!eventos.some((e) => e.tipo === "marcha")) return;
        marchas++;
        const m = g.world.marchas.at(-1)!;
        const forca = SPECIES_IDS.reduce((a, id) => a + (m.tropa[id] ?? 0) * BALANCE.especies[id].forca, 0);
        expect(forca).toBeLessThanOrEqual(Math.max(BALANCE.ia.contraJogador.forcaMinima, readyStrength(g, JOGADOR) * BALANCE.ia.reage.forcaMaxima) + BALANCE.especies.urso.forca);
      });
    }
    expect(marchas).toBeGreaterThan(0);
  });
});

describe("propostas", () => {
  test("aceitar aliança cria o pacto e protege as terras dos dois", () => {
    const r = answerProposal(comProposta({}), 77, true);
    expect(r.ok).toBe(true);
    expect(pactBetween(r.state.world, "cafune", JOGADOR)!.tipo).toBe("alianca");
    const terra = territoriesOf(r.state.world, "cafune")[0]!;
    terra.dono = JOGADOR;
    expect(canAiAttack(r.state.world, "cafune", terra)).toBe(false);
  });

  test("troca move os recursos dos dois lados; sem dinheiro, a proposta continua lá", () => {
    const troca: Partial<Proposta> = {
      ia: "pataquinha", tipo: "troca", oferece: { patacas: 0, madeira: 50, comida: 0 }, pede: { patacas: 100, madeira: 0, comida: 0 },
    };
    const g = comProposta(troca);
    const r = answerProposal(g, 77, true);
    expect(r.state.resources).toEqual({ patacas: 20, madeira: 110, comida: 80 });
    expect(getAi(r.state.world, "pataquinha").recursos.patacas).toBe(getAi(g.world, "pataquinha").recursos.patacas + 100);
    g.resources.patacas = 5;
    const semGrana = answerProposal(g, 77, true);
    expect([semGrana.ok, semGrana.mensagem]).toEqual([false, "Falta Patacas."]);
    expect(semGrana.state.world.propostas).toHaveLength(1);
  });

  test("recusar ou deixar vencer devolve o que a IA tinha separado", () => {
    const g = comProposta({ tipo: "troca", oferece: { patacas: 0, madeira: 50, comida: 0 }, expiraNoTurno: 1 });
    const antes = getAi(g.world, "cafune").recursos.madeira;
    const r = answerProposal(g, 77, false);
    expect(getAi(r.state.world, "cafune").recursos.madeira).toBe(antes + 50);
    expect(runWorldTurn(g).state.world.propostas.some((p) => p.id === 77)).toBe(false);
  });

  test("pagar o pedágio do valentão compra uma trégua; negar irrita", () => {
    const g = comProposta({ ia: "encrenca", tipo: "cobranca", pede: { patacas: 100, madeira: 0, comida: 0 } });
    const pagou = answerProposal(g, 77, true).state;
    expect(pactBetween(pagou.world, "encrenca", JOGADOR)!.tipo).toBe("tregua");
    const negou = answerProposal(g, 77, false).state;
    expect(getAi(negou.world, "encrenca").opiniao[JOGADOR]!).toBeLessThan(getAi(g.world, "encrenca").opiniao[JOGADOR]!);
  });

  test("paz cancela a marcha que estava a caminho", () => {
    const { g } = comMarcha();
    g.world.propostas = comProposta({ ia: "encrenca", tipo: "paz" }).world.propostas;
    const r = answerProposal(g, 77, true);
    expect(r.state.world.marchas).toEqual([]);
    expect(getAi(r.state.world, "encrenca").tropa.lobo.count).toBe(getAi(g.world, "encrenca").tropa.lobo.count + 3);
  });

  test("ninguém se alia a quem está com fama de traidor", () => {
    const g = novo();
    getAi(g.world, "cafune").opiniao[JOGADOR] = 80;
    expect(wouldAlly(g, "cafune", JOGADOR)).toBe(true);
    g.world.reputacao[JOGADOR] = 10;
    expect(wouldAlly(g, "cafune", JOGADOR)).toBe(false);
  });
});

test("createWorld aceita qualquer número como seed", () => {
  for (const seed of [0, -1, 1e12, 3.7]) expect(createWorld(seed, AGORA).territorios.length).toBeGreaterThan(0);
});

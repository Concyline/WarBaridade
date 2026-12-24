import { describe, expect, test } from "bun:test";
import { ensureWorld } from "./ai";
import { BALANCE } from "./balance";
import { preparoDaLuta, vagasDoBando } from "./base";
import { copiar, type GameWithWorld } from "./diplomacy";
import { createInitialGameState, DUPLA_IDS, parseGameState, SPECIES_IDS, type SpeciesId } from "./game";
import { duplaDe, DUPLAS, HEROIS, parceiroDe, type ClasseId } from "./herois";
import { aplicarLuta, bandoSugerido, comecoDaLuta, prepararBatalha, terraDaLuta } from "./invasao";
import { alvoDoTutorial } from "./jogada";
import { amizadeDe, contarFeitos, feitosNovos, sonhoDe } from "./sonhos";
import {
  casaEm, criarLuta, distancia, gritar, proximoLance, repetirLuta,
  type EventoDoTabuleiro, type HeroiNoTabuleiro, type Luta, type Peca, type TerraDeLuta,
} from "./tabuleiro";
import { proximaTemporada } from "./temporada";

const T = BALANCE.tabuleiro;
const S = T.sonhos;
const T0 = new Date("2026-12-22T12:00:00Z");

const terra = (mudancas: Partial<TerraDeLuta> = {}): TerraDeLuta => ({
  nome: "Teste", dica: "", morro: [], mata: [], lama: [], pedra: [], mel: [], peso: { vida: 1, forca: 1 }, inimigos: [], ...mudancas,
});
/** Inimigo que aguenta muito e quase não bate, para olhar só o herói. */
const saco = (especie: SpeciesId, casa: number, vida = 50) =>
  ({ especie, nome: especie, casa, plano: "proteger" as const, peso: { vida, forca: 0.01 } });
const heroi = (id: SpeciesId, casa: number, reforco: Partial<HeroiNoTabuleiro["reforco"]> = {}, plano: HeroiNoTabuleiro["plano"] = "avancar"): HeroiNoTabuleiro =>
  ({ heroi: id, casa, plano, reforco: { vida: 1, forca: 1, guarda: 0, classe: null, ...reforco } });
const meu = (luta: Luta, id: SpeciesId): Peca => luta.pecas.find((p) => p.time === "jogador" && p.especie === id)!;
function ateAVezDe(luta: Luta, id: SpeciesId): EventoDoTabuleiro[] {
  while (!luta.fim) {
    const eventos = proximoLance(luta);
    if (eventos[0]?.tipo === "vez" && eventos[0].peca === meu(luta, id).id) return eventos;
  }
  throw new Error("A luta acabou antes da vez dele.");
}
function soltar(luta: Luta, id: SpeciesId): EventoDoTabuleiro[] {
  expect(gritar(luta, { tipo: "poder", heroi: id })).toBe(true);
  return ateAVezDe(luta, id);
}
const comSonho = (quem: Partial<Record<SpeciesId, number>>) => ({ feitos: { ...feitosNovos(), sonhos: { ...feitosNovos().sonhos, ...quem } } });
const acabada = (bando: HeroiNoTabuleiro[], venceu: boolean, mais: Partial<Luta> = {}): Luta =>
  ({ ...criarLuta(terra({ inimigos: [saco("urso", casaEm(3, 9))] }), bando), fim: { venceu, motivo: venceu ? "capitao" : "bandoCaiu" }, ...mais });
const mundo = (): GameWithWorld => ensureWorld({ ...createInitialGameState(T0), villageName: "Vila Mel" }, { seed: 7, now: T0 });

describe("prêmio do sonho na luta", () => {
  test("Dona Crista: o cacarejo alcança uma casa a mais, também com a Corneteira", () => {
    const raio = (sonho: boolean, classe: ClasseId | null) => {
      const casa = casaEm(3, 3);
      const luta = criarLuta(terra({ inimigos: [saco("urso", casaEm(3, 10))] }), [heroi("galinha", casa, { sonho, classe }, "proteger")]);
      const poder = soltar(luta, "galinha").find((e) => e.tipo === "poder")!;
      return Math.max(...poder.casas.map((c) => distancia(c, casa)));
    };
    for (const classe of [null, "corneteira"] as const) expect(raio(true, classe)).toBe(raio(false, classe) + S.galinha.raio);
  });

  test("Lãzinha: o casulo segura um golpe a mais", () => {
    for (const [classe, golpes] of [[null, T.poderes.ovelha.golpes], ["muralha", T.classes.muralha.golpes]] as const) {
      const luta = criarLuta(terra({ inimigos: [saco("urso", casaEm(3, 10))] }), [heroi("ovelha", casaEm(3, 1), { sonho: true, classe }, "proteger")]);
      soltar(luta, "ovelha");
      expect(meu(luta, "ovelha").casulo).toBe(golpes + S.ovelha.golpes);
    }
  });

  test("Pestana não cochila depois do voo, e a Assombração bate mais", () => {
    const voo = (sonho: boolean, classe: ClasseId | null) => {
      const luta = criarLuta(terra({ inimigos: [saco("urso", casaEm(3, 9))] }), [heroi("coruja", casaEm(3, 0), { sonho, classe })]);
      const golpe = soltar(luta, "coruja").find((e) => e.tipo === "golpe")!;
      return { dano: golpe.dano, pausa: meu(luta, "coruja").pausa };
    };
    expect(voo(false, null).pausa).toBe("sono");
    expect(voo(true, null).pausa).toBeNull();
    expect(voo(true, "assombracao").dano).toBeGreaterThan(voo(false, "assombracao").dano);
  });

  test("Tião atravessa e quebra a pedra do caminho, sem estragar a terra original", () => {
    const pedra = [casaEm(3, 3), casaEm(6, 0)];
    const t = terra({ pedra, inimigos: [saco("urso", casaEm(3, 5))] });
    const semSonho = criarLuta(t, [heroi("javali", casaEm(3, 1))]);
    expect(soltar(semSonho, "javali").some((e) => e.tipo === "golpe")).toBe(false);
    const luta = criarLuta(t, [heroi("javali", casaEm(3, 1), { sonho: true })]);
    const eventos = soltar(luta, "javali");
    expect(eventos.find((e) => e.tipo === "quebrou")).toMatchObject({ casas: [casaEm(3, 3)] });
    expect(eventos.find((e) => e.tipo === "golpe")).toMatchObject({ motivos: expect.arrayContaining(["investida"]) });
    expect(luta.terra.pedra).toEqual([casaEm(6, 0)]);
    expect(t.pedra).toEqual(pedra);
  });

  test("Uivaldo: o uivo cura quem ouve", () => {
    const luta = criarLuta(terra({ inimigos: [saco("urso", casaEm(3, 10))] }), [heroi("lobo", casaEm(3, 1), { sonho: true }, "proteger"), heroi("urso", casaEm(3, 2), {}, "proteger")]);
    meu(luta, "urso").vida -= 50;
    expect(soltar(luta, "lobo")).toContainEqual({ tipo: "cura", peca: meu(luta, "urso").id, pontos: S.lobo.cura, vida: meu(luta, "urso").vida });
  });

  test("Barão come sem perder a vez e se cura; o Glutão soma as duas curas", () => {
    for (const [classe, cura] of [[null, S.urso.cura], ["glutao", S.urso.cura + T.classes.glutao.cura]] as const) {
      const luta = criarLuta(terra({ mel: [casaEm(3, 3)], inimigos: [saco("ovelha", casaEm(3, 9))] }), [heroi("urso", casaEm(3, 2), { sonho: true, classe })]);
      meu(luta, "urso").vida = 10;
      const eventos = ateAVezDe(luta, "urso");
      expect(eventos.map((e) => e.tipo)).toEqual(["vez", "comeu", "cura", "anda"]);
      expect(meu(luta, "urso").vida).toBe(10 + cura);
      expect(luta.mel).toEqual([]);
    }
  });
});

describe("golpe em dupla", () => {
  const alvo = casaEm(3, 5);
  const dupla = (a: SpeciesId, b: SpeciesId, golpe: number = T.duplas.golpe[0]) => {
    const luta = criarLuta(terra({ inimigos: [{ ...saco("urso", alvo), plano: "avancar" }] }), [heroi(a, casaEm(3, 4), { dupla: golpe }), heroi(b, casaEm(2, 4), { dupla: golpe })]);
    ateAVezDe(luta, a);
    return ateAVezDe(luta, b).find((e) => e.tipo === "golpe")!;
  };
  test("quem bate depois, no mesmo inimigo e na mesma rodada, bate mais", () => {
    for (const { herois } of Object.values(DUPLAS)) {
      const [a, b] = [...herois].sort((x, y) => T.fichas[y].ordem - T.fichas[x].ordem) as [SpeciesId, SpeciesId];
      const golpe = dupla(a, b);
      expect(golpe.motivos).toContain("dupla");
      expect(golpe.dano).toBeGreaterThan(dupla(a, b, 1).dano);
    }
  });
  test("não vale para quem não é da dupla nem de uma rodada para outra", () => {
    expect(dupla("lobo", "javali").motivos).not.toContain("dupla");
    const luta = criarLuta(terra({ inimigos: [saco("urso", alvo)] }), [heroi("galinha", casaEm(3, 4), { dupla: 1.25 }), heroi("coruja", casaEm(2, 4), { dupla: 1.25 })]);
    ateAVezDe(luta, "coruja");
    // Na rodada seguinte ela age antes dele: o golpe dele da rodada passada não conta.
    expect(ateAVezDe(luta, "galinha").find((e) => e.tipo === "golpe")!.motivos).not.toContain("dupla");
  });
  test("todo herói tem um par, e o par é recíproco", () => {
    for (const id of SPECIES_IDS) expect(parceiroDe(parceiroDe(id))).toBe(id);
    expect(new Set(SPECIES_IDS.map((id) => duplaDe(id).id)).size).toBe(DUPLA_IDS.length);
  });
});

describe("o sonho anda com a luta", () => {
  const correr = (luta: Luta, lances = 60) => { for (let i = 0; i < lances && !luta.fim; i++) proximoLance(luta); return luta.feitos; };
  test("cada um no seu jeito", () => {
    const cerco = (id: SpeciesId, mais: Partial<TerraDeLuta> = {}, vida = 50) =>
      criarLuta(terra({ inimigos: [saco("urso", casaEm(3, 5), vida)], ...mais }), [heroi(id, casaEm(3, 4))]);
    expect(correr(cerco("ovelha")).ovelha).toBeGreaterThan(3);
    expect(correr(cerco("coruja")).coruja).toBeGreaterThan(3);
    expect(correr(cerco("javali", {}, 0.1)).javali).toBe(1);
    const mel = criarLuta(terra({ mel: [casaEm(3, 3)], inimigos: [saco("ovelha", casaEm(3, 10))] }), [heroi("urso", casaEm(3, 2))]);
    expect(correr(mel, 5).urso).toBe(1);
    const coral = criarLuta(terra({ inimigos: [saco("urso", casaEm(3, 10))] }), [heroi("lobo", casaEm(3, 1), {}, "proteger"), heroi("urso", casaEm(3, 2)), heroi("ovelha", casaEm(6, 2))]);
    soltar(coral, "lobo");
    expect(coral.feitos.lobo).toBe(1);
  });
  test("bicho inimigo não anda o sonho do herói da mesma espécie", () => {
    const luta = criarLuta(terra({ inimigos: [saco("coruja", casaEm(3, 5)), saco("ovelha", casaEm(3, 6))] }), [heroi("urso", casaEm(3, 4))]);
    expect(correr(luta)).toEqual({});
  });
  test("é a mesma conta quando o servidor repete a luta", () => {
    const t = terra({ mel: [casaEm(3, 4)], inimigos: [{ especie: "lobo", nome: "l", casa: casaEm(3, 8), plano: "avancar", capitao: true }, { especie: "galinha", nome: "g", casa: casaEm(2, 8), plano: "avancar" }] });
    const bando = [heroi("ovelha", casaEm(3, 2)), heroi("coruja", casaEm(3, 0)), heroi("urso", casaEm(2, 2))];
    const luta = criarLuta(t, bando);
    gritar(luta, { tipo: "poder", heroi: "ovelha" });
    while (!luta.fim) proximoLance(luta);
    expect(repetirLuta(t, bando, luta.historico)!.feitos).toEqual(luta.feitos);
  });
});

describe("progresso guardado", () => {
  const trio = [heroi("galinha", casaEm(2, 2)), heroi("coruja", casaEm(3, 2)), heroi("ovelha", casaEm(4, 2))];
  test("vencer vale ovo, mesmo se ela caiu; perder não vale, mas ainda soma o que andou na luta", () => {
    expect(contarFeitos({}, acabada(trio, true)).novidades.sonhos).toEqual({ galinha: 1 });
    expect(contarFeitos({}, acabada(trio, false, { feitos: { ovelha: 4 } })).novidades.sonhos).toEqual({ ovelha: 4 });
    const caida = acabada(trio, true);
    meu(caida, "galinha").vida = 0;
    expect(contarFeitos({}, caida).novidades.sonhos).toEqual({ galinha: 1 });
  });
  test("o sonho para na meta e só se realiza uma vez", () => {
    const quase = comSonho({ ovelha: S.ovelha.meta - 1 });
    const fez = contarFeitos(quase, acabada(trio, false, { feitos: { ovelha: 9 } }));
    expect(fez.novidades).toMatchObject({ sonhos: { ovelha: 1 }, realizados: ["ovelha"] });
    expect(sonhoDe(fez, "ovelha")).toEqual({ feito: S.ovelha.meta, meta: S.ovelha.meta, realizado: true });
    expect(contarFeitos(fez, acabada(trio, false, { feitos: { ovelha: 9 } })).novidades.realizados).toEqual([]);
  });
  test("a dupla só cresce quando os dois vão, e sobe de nível", () => {
    let g: { feitos: ReturnType<typeof feitosNovos> } = { feitos: feitosNovos() };
    const subiu: number[] = [];
    for (let luta = 1; luta <= T.duplas.lutas[2]!; luta++) {
      const { feitos, novidades } = contarFeitos(g, acabada(trio, false));
      g = { feitos };
      if (novidades.duplas.length) subiu.push(luta);
    }
    expect(subiu).toEqual(T.duplas.lutas.slice(1));
    expect(amizadeDe(g, "cincoDaManha")).toMatchObject({ nivel: 3, proximo: null, golpe: T.duplas.golpe[2] });
    expect(amizadeDe(g, "loboECordeira")).toMatchObject({ nivel: 1, lutas: 0 });
  });

  test("a luta do jogo soma os feitos, e o prêmio entra na luta seguinte", () => {
    const g = copiar({ ...mundo(), ...comSonho({ urso: S.urso.meta - 1 }) });
    const onde = { territorio: alvoDoTutorial(g)!.id, marcha: null };
    expect(preparoDaLuta(g, null).reforcos.urso.sonho).toBe(false);
    const b = prepararBatalha(g, onde, bandoSugerido(g, terraDaLuta(g, onde), vagasDoBando(g)), T0.toISOString());
    if (typeof b === "string") throw new Error(b);
    const d = aplicarLuta(g, onde, { ...comecoDaLuta(g, b), rodada: 3, fim: { venceu: true, motivo: "capitao" } }, T0.toISOString());
    expect(d.novidades).toMatchObject({ sonhos: { urso: 1 }, realizados: ["urso"] });
    expect(preparoDaLuta(g, null).reforcos.urso.sonho).toBe(true);
    const lido = parseGameState(JSON.parse(JSON.stringify({ ...g, ultimoDesfecho: d })))!;
    expect(lido.feitos).toEqual(g.feitos);
    expect(lido.ultimoDesfecho).toEqual(d);
    // Outra temporada não apaga o que eles viveram.
    expect(proximaTemporada(g).feitos).toEqual(g.feitos);
  });
  test("save antigo começa do zero, e número estragado não derruba a vila", () => {
    const { feitos: _, ...antigo } = createInitialGameState(T0);
    expect(sonhoDe(parseGameState(antigo)!, "lobo")).toMatchObject({ feito: 0, realizado: false });
    const ruim = parseGameState({ ...antigo, feitos: { sonhos: { lobo: -4, urso: "oi", galinha: 3 }, duplas: null } })!;
    expect(ruim.feitos).toEqual({ ...feitosNovos(), sonhos: { ...feitosNovos().sonhos, galinha: 3 } });
  });
  test("cada herói diz como o sonho anda, o prêmio e o final", () => {
    for (const id of SPECIES_IDS) for (const campo of ["conta", "premio", "final"] as const) expect(HEROIS[id][campo].length).toBeGreaterThan(10);
  });
});

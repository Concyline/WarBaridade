import { describe, expect, test } from "bun:test";
import { createWorld } from "./ai";
import { BALANCE } from "./balance";
import { SPECIES, SPECIES_IDS, type SpeciesId } from "./game";
import { HEROIS } from "./herois";
import {
  casaEm, criarLuta, distancia, pecaDe, preverGolpe, proximoLance, repetirLuta,
  type EventoDoTabuleiro, type HeroiNoTabuleiro, type InimigoNoTabuleiro, type Luta, type Peca, type TerraDeLuta,
} from "./tabuleiro";
import { classeDoCorpo, listarServos, nomeDoCorpo, SERVO_IDS, SERVOS, servosDaTropa, VILAO_IDS, vilaoDaTerra, vilaoDoChefe, VILOES, type CorpoId } from "./viloes";
import { JOGADOR } from "./world";

const V = BALANCE.tabuleiro.viloes;

describe("quem são", () => {
  test("cada chefe rival é um vilão, com dois servos que ninguém mais tem", () => {
    const mundo = createWorld(7, new Date(1_700_000_000_000));
    expect(new Set(mundo.ias.map((ia) => vilaoDoChefe(ia.id)))).toEqual(new Set(VILAO_IDS));
    expect(new Set(VILAO_IDS.flatMap((id) => VILOES[id].servos)).size).toBe(SERVO_IDS.length);
  });
  test("jeito, habilidade e truque são únicos, e ninguém tem nome de herói nem de espécie nossa", () => {
    const truques = [...VILAO_IDS.flatMap((id) => [VILOES[id].jeito, VILOES[id].poder]), ...SERVO_IDS.map((id) => SERVOS[id].truque)];
    expect(new Set(truques.map((t) => t.nome)).size).toBe(16);
    const nossos = [...SPECIES.map((s) => s.name), ...SPECIES_IDS.map((id) => HEROIS[id].nome)];
    for (const id of [...VILAO_IDS, ...SERVO_IDS]) expect(nossos).not.toContain(nomeDoCorpo(id));
  });
  test("a guarda é contada com o nome dos servos, e ninguém some na conta", () => {
    expect(listarServos("ganso", { galinha: 3, coruja: 1 })).toBe("3 marrecos e 1 pombo");
    expect(listarServos("tamandua", { urso: 2 })).toBe("2 cupins");
    expect(listarServos("tatu", {})).toBe("");
    const tropa = { galinha: 1, ovelha: 2, coruja: 3, javali: 4, lobo: 5, urso: 6 };
    for (const id of VILAO_IDS) expect(servosDaTropa(id, tropa).reduce((n, s) => n + s.n, 0)).toBe(21);
  });
  test("terra de rival tem os servos dele; terra livre ou do jogador, os do vizinho mais perto", () => {
    const w = createWorld(3, new Date(1_700_000_000_000));
    for (const t of w.territorios.filter((x) => !x.capital)) {
      if (t.dono) expect(vilaoDaTerra(w, t)).toBe(vilaoDoChefe(t.dono));
      else expect(vilaoDaTerra(w, { ...t, dono: JOGADOR })).toBe(vilaoDaTerra(w, t));
    }
  });
});

// ───────────────────────────── Na luta ─────────────────────────────

const terra = (inimigos: InimigoNoTabuleiro[], mais: Partial<TerraDeLuta> = {}): TerraDeLuta => ({
  nome: "Teste", dica: "", morro: [], mata: [], lama: [], pedra: [], mel: [], peso: { vida: 1, forca: 1 }, inimigos, ...mais,
});
const corpo = (id: CorpoId, casa: number, vida = 8): InimigoNoTabuleiro =>
  ({ corpo: id, especie: classeDoCorpo(id), nome: id, casa, plano: "avancar", peso: { vida, forca: 1 } });
/** Heróis duros de cair e que quase não batem, para a luta chegar às rodadas do vilão. */
const heroi = (id: SpeciesId, casa: number, vida = 9, forca = 0.1): HeroiNoTabuleiro =>
  ({ heroi: id, casa, plano: "avancar", reforco: { vida, forca, guarda: 0, classe: null } });
const de = (luta: Luta, id: CorpoId): Peca => luta.pecas.find((p) => p.corpo === id)!;
const meu = (luta: Luta, id: SpeciesId): Peca => luta.pecas.find((p) => p.time === "jogador" && p.especie === id)!;

type Anotado = EventoDoTabuleiro & { rodada: number };
function ate(luta: Luta, rodada: number): Anotado[] {
  const eventos: Anotado[] = [];
  while (!luta.fim && luta.rodada <= rodada) for (const e of proximoLance(luta)) eventos.push({ ...e, rodada: luta.rodada } as Anotado);
  return eventos;
}
const bando = () => [heroi("galinha", casaEm(1, 2)), heroi("lobo", casaEm(3, 2)), heroi("coruja", casaEm(5, 0)), heroi("urso", casaEm(4, 2))];

describe("habilidade do vilão", () => {
  test("sai nas rodadas 3, 7 e 11, e ele avisa uma rodada antes", () => {
    for (const id of ["ganso", "urubu"] as const) {
      const luta = criarLuta(terra([corpo(id, casaEm(3, 8), 40), corpo(VILOES[id].servos[0], casaEm(2, 8), 40)]), bando());
      const eventos = ate(luta, 11);
      const quando = (tipo: string) => eventos.filter((e) => e.tipo === tipo && "peca" in e && e.peca === de(luta, id).id).map((e) => e.rodada);
      expect([id, quando("poder")]).toEqual([id, [3, 7, 11]]);
      expect([id, quando("avisou")]).toEqual([id, [2, 6, 10]]);
    }
  });
  test("Grasnado de Comando: os servos do ganso agem duas vezes na rodada 3", () => {
    const luta = criarLuta(terra([corpo("ganso", casaEm(3, 8)), corpo("marreco", casaEm(2, 8)), corpo("pombo", casaEm(5, 9))]), bando());
    const eventos = ate(luta, 3).filter((e) => e.rodada === 3 && e.tipo === "vez");
    const vezes = (id: CorpoId) => eventos.filter((e) => "peca" in e && e.peca === de(luta, id).id).length;
    expect([vezes("ganso"), vezes("marreco"), vezes("pombo")]).toEqual([1, 2, 2]);
  });
  test("Bola de Casco: o tatu rola em linha e acerta todos no caminho", () => {
    const luta = criarLuta(terra([corpo("tatu", casaEm(3, 8))]), [heroi("lobo", casaEm(3, 2)), heroi("ovelha", casaEm(3, 1)), heroi("urso", casaEm(3, 0))]);
    const golpes = ate(luta, 3).filter((e) => e.tipo === "golpe" && e.motivos.includes("bola"));
    expect(golpes.length).toBeGreaterThanOrEqual(1);
    expect(golpes.every((e) => e.rodada === 3)).toBe(true);
  });
  test("Rapina: o urubu pega o mais fraco e leva um grito", () => {
    const luta = criarLuta(terra([corpo("urubu", casaEm(3, 9))]), bando());
    ate(luta, 2);
    const fraco = meu(luta, "coruja");
    fraco.vida = 30;
    const antes = luta.gritos;
    const eventos = ate(luta, 3);
    expect(eventos.some((e) => e.tipo === "golpe" && e.motivos.includes("rapina") && e.alvo === fraco.id)).toBe(true);
    expect(luta.gritos).toBe(antes - 1);
  });
  test("Linguada: o tamanduá traz o mais distante para o lado dele", () => {
    const luta = criarLuta(terra([corpo("tamandua", casaEm(3, 9))]), [heroi("lobo", casaEm(3, 2)), heroi("coruja", casaEm(6, 0))]);
    const puxado = ate(luta, 3).find((e) => e.tipo === "empurrado" && e.rodada === 3);
    expect(puxado).toBeDefined();
  });
});

describe("jeito do vilão e truque dos servos", () => {
  const LADO = [casaEm(3, 5), casaEm(3, 6)] as const;
  function encostados(id: CorpoId, quem: SpeciesId = "lobo") {
    const luta = criarLuta(terra([corpo(id, LADO[1])]), [heroi(quem, casaEm(3, 2))]);
    const p = meu(luta, quem);
    p.casa = LADO[0];
    return { luta, eu: p, ele: de(luta, id) };
  }
  test("o casco do tatu corta só o primeiro golpe da rodada", () => {
    const { luta, eu, ele } = encostados("tatu");
    const primeiro = preverGolpe(luta, eu, ele);
    ele.cascoNaRodada = luta.rodada;
    const segundo = preverGolpe(luta, eu, ele);
    expect(primeiro.motivos).toContain("casco");
    expect(segundo.dano).toBeGreaterThan(primeiro.dano);
  });
  test("quem bate no ganso de perto leva bicada", () => {
    const { luta, eu } = encostados("ganso");
    eu.forca = 30;
    const bicadas = ate(luta, 1).filter((e) => e.tipo === "golpe" && e.motivos.includes("bicada"));
    expect(bicadas.length).toBeGreaterThan(0);
    expect(bicadas.every((e) => e.tipo === "golpe" && e.alvo === eu.id)).toBe(true);
  });
  test("o mau-olhado do urubu pesa em quem está com menos da metade da vida", () => {
    const { luta, eu, ele } = encostados("urubu");
    const cheio = preverGolpe(luta, ele, eu).dano;
    eu.vida = eu.vidaMax * 0.4;
    expect(preverGolpe(luta, ele, eu).dano).toBeGreaterThan(cheio);
  });
  test("formiga nova entra nas rodadas 3 e 6, só com o tamanduá em pé", () => {
    const com = criarLuta(terra([corpo("tamandua", casaEm(3, 9), 40)]), bando());
    expect(ate(com, 7).filter((e) => e.tipo === "chegou").map((e) => e.rodada)).toEqual([3, 6]);
    expect(com.pecas.filter((p) => p.corpo === "formiga")).toHaveLength(2);
    const sem = criarLuta(terra([corpo("cupim", casaEm(3, 9), 40)]), bando());
    expect(ate(sem, 7).some((e) => e.tipo === "chegou")).toBe(false);
  });
  test("o rinoceronte leva metade do que vem de longe", () => {
    const luta = criarLuta(terra([corpo("rinoceronte", casaEm(3, 6)), corpo("cupim", casaEm(3, 7))]), [heroi("coruja", casaEm(3, 2), 9, 3)]);
    const tiro = preverGolpe(luta, meu(luta, "coruja"), de(luta, "rinoceronte"), casaEm(3, 3));
    expect([tiro.deLonge, tiro.motivos.includes("escudo")]).toEqual([true, true]);
  });
  test("marreco em fila e formiga em equipe batem mais forte", () => {
    for (const id of ["marreco", "formiga"] as const) {
      const luta = criarLuta(terra([corpo(id, LADO[1]), corpo(id, casaEm(2, 6))]), [heroi("urso", casaEm(3, 2))]);
      const [a, b] = luta.pecas.filter((p) => p.corpo === id) as [Peca, Peca];
      const eu = meu(luta, "urso");
      eu.casa = LADO[0];
      const juntos = [a, b].sort((x, y) => distancia(x.casa, eu.casa) - distancia(y.casa, eu.casa))[0]!;
      const amigo = juntos === a ? b : a;
      amigo.casa = [casaEm(2, 5), casaEm(2, 6), casaEm(4, 5)].find((c) => distancia(c, eu.casa) === 1 && distancia(c, juntos.casa) === 1)!;
      const comAmigo = preverGolpe(luta, juntos, eu);
      expect([id, comAmigo.motivos.includes("fila")]).toEqual([id, true]);
    }
  });
  test("recado do pombo, frasco do gambá, mordida do cupim e do morcego", () => {
    const golpe = (id: CorpoId) => {
      const { luta, eu, ele } = encostados(id);
      ele.vida = 20;
      const forca = eu.forca;
      return { luta, eu, ele, forca, eventos: ate(luta, 1) };
    };
    const pombo = golpe("pombo");
    expect(pombo.eventos.some((e) => e.tipo === "efeito" && e.efeito === "recado" && e.peca === pombo.eu.id)).toBe(true);
    const gamba = golpe("gamba");
    expect(gamba.eventos.some((e) => e.tipo === "efeito" && e.efeito === "tonto" && e.peca === gamba.eu.id)).toBe(true);
    const cupim = golpe("cupim");
    expect(cupim.eu.forca).toBeCloseTo(cupim.forca * V.cupim.forca);
    expect(golpe("morcego").eventos.some((e) => e.tipo === "cura")).toBe(true);
  });
  test("a toupeira cava na rodada 2 e sai do lado de quem ficou lá atrás", () => {
    const luta = criarLuta(terra([corpo("toupeira", casaEm(3, 9))]), [heroi("urso", casaEm(3, 2)), heroi("coruja", casaEm(6, 0))]);
    const saiu = ate(luta, 2).find((e) => e.tipo === "anda" && e.cavando);
    expect(saiu).toMatchObject({ rodada: 2, peca: de(luta, "toupeira").id });
  });
});

test("luta com vilão refeita com os mesmos gritos dá a mesma luta", () => {
  for (const id of VILAO_IDS) {
    const [a, b] = VILOES[id].servos;
    const t = terra([{ ...corpo(id, casaEm(3, 8), 1), capitao: true }, corpo(a, casaEm(2, 8), 1), corpo(b, casaEm(5, 9), 1)]);
    const time = (["galinha", "lobo", "coruja", "urso"] as const).map((h, i) => heroi(h, casaEm(i + 1, 2), 1, 1));
    const luta = criarLuta(t, time);
    while (!luta.fim) proximoLance(luta);
    const outra = repetirLuta(t, time)!;
    expect([outra.fim, outra.pecas]).toEqual([luta.fim, luta.pecas]);
    for (const p of luta.pecas) expect(pecaDe(luta, p.id)).toBe(p);
  }
});

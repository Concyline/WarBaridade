import { describe, expect, test } from "bun:test";
import { BALANCE } from "./balance";
import { SPECIES_IDS, type SpeciesId } from "./game";
import { CLASSES, classesDe, HEROIS, type ClasseId } from "./herois";
import {
  casaDoJogador, casaEm, casasAoAlcance, CASAS, COLUNAS, criarLuta, distancia, emPe, escolherJogada, gritar,
  ordemDaRodada, pecaDe, preverGolpe, problemaDaArrumacao, problemaDoGrito, proximoLance, repetirLuta, RODADAS, vizinhas,
  type Estado, type EventoDoTabuleiro, type HeroiNoTabuleiro, type InimigoNoTabuleiro, type Luta, type Peca, type TerraDeLuta,
} from "./tabuleiro";
import { SOLTAS_DE, type HabilidadeId } from "./habilidades";
import { TERRAS_DE_TREINO } from "./terras-de-treino";
import { classeDoCorpo, VILAO_IDS, type VilaoId } from "./viloes";

const T = BALANCE.tabuleiro;
const MEIO = casaEm(3, 5);
/** Ao lado e à direita do MEIO: quem está aqui tem o MEIO pela frente. */
const FRENTE = casaEm(3, 6);

const terra = (mudancas: Partial<TerraDeLuta> = {}): TerraDeLuta => ({
  nome: "Teste", dica: "", morro: [], mata: [], lama: [], pedra: [], mel: [], peso: { vida: 1, forca: 1 }, inimigos: [], ...mudancas,
});
const inimigo = (especie: SpeciesId, casa: number, mais: Partial<InimigoNoTabuleiro> = {}): InimigoNoTabuleiro =>
  ({ especie, nome: especie, casa, plano: "avancar", ...mais });
const heroi = (id: SpeciesId, casa: number, plano: HeroiNoTabuleiro["plano"] = "avancar", classe: ClasseId | null = null): HeroiNoTabuleiro =>
  ({ heroi: id, casa, plano, reforco: { vida: 1, forca: 1, guarda: 0, classe } });

const meu = (luta: Luta, id: SpeciesId): Peca => luta.pecas.find((p) => p.time === "jogador" && p.especie === id)!;
const deles = (luta: Luta): Peca[] => luta.pecas.filter((p) => p.time === "inimigo");

/** Anda até acabar a vez da peça e devolve o que aconteceu nela. */
function ateAVezDe(luta: Luta, peca: Peca): EventoDoTabuleiro[] {
  while (!luta.fim) {
    const eventos = proximoLance(luta);
    if (eventos[0]?.tipo === "vez" && eventos[0].peca === peca.id) return eventos;
  }
  throw new Error("A luta acabou antes da vez dela.");
}
/** Solta o poder do herói já na primeira vez dele. */
function soltar(luta: Luta, id: SpeciesId): EventoDoTabuleiro[] {
  expect(gritar(luta, { tipo: "poder", heroi: id })).toBe(true);
  return ateAVezDe(luta, meu(luta, id));
}
const tipos = (eventos: EventoDoTabuleiro[]) => eventos.map((e) => e.tipo);
const golpes = (eventos: EventoDoTabuleiro[]) => eventos.filter((e) => e.tipo === "golpe");
function jogarTudo(luta: Luta): EventoDoTabuleiro[] {
  const eventos: EventoDoTabuleiro[] = [];
  while (!luta.fim) eventos.push(...proximoLance(luta));
  return eventos;
}

describe("casas", () => {
  test("no meio há 6 vizinhas; na quina, menos; e a vizinhança vale para os dois lados", () => {
    expect(vizinhas(MEIO)).toHaveLength(6);
    expect(vizinhas(0)).toHaveLength(2);
    for (let casa = 0; casa < CASAS; casa++) {
      for (const outra of vizinhas(casa)) {
        expect(distancia(casa, outra)).toBe(1);
        expect(vizinhas(outra)).toContain(casa);
      }
    }
  });

  test("a distância é o número de passos", () => {
    expect(distancia(casaEm(3, 0), casaEm(3, 10))).toBe(10);
    expect(distancia(casaEm(0, 0), casaEm(6, 3))).toBe(6);
  });
});

describe("arrumação", () => {
  const t = terra({ pedra: [casaEm(0, 0)], inimigos: [inimigo("galinha", casaEm(3, 9))] });
  test("aceita um bando certo", () => {
    expect(problemaDaArrumacao(t, [heroi("lobo", casaEm(1, 0)), heroi("urso", casaEm(2, 2))], 4)).toBeNull();
  });
  test("recusa bando vazio, grande demais, herói ou casa repetida, pedra e casa do outro lado", () => {
    const recusa = (bando: HeroiNoTabuleiro[], vagas = 4) => expect(problemaDaArrumacao(t, bando, vagas)).toBeString();
    recusa([]);
    recusa([heroi("lobo", 11), heroi("urso", 12)], 1);
    recusa([heroi("lobo", 11), heroi("lobo", 12)]);
    recusa([heroi("lobo", 11), heroi("urso", 11)]);
    recusa([heroi("lobo", casaEm(0, 0))]);
    recusa([heroi("lobo", casaEm(0, 3))]);
    recusa([heroi("lobo", -1)]);
    recusa([heroi("lobo", 1.5)]);
    recusa([heroi("dragao" as SpeciesId, 11)]);
    recusa([heroi("lobo", 11, "fugir" as never)]);
  });
});

describe("andar", () => {
  const casas = (t: TerraDeLuta, h: HeroiNoTabuleiro) => {
    const luta = criarLuta(t, [h]);
    return casasAoAlcance(luta, luta.pecas[0]!);
  };
  test("anda até o limite de passos; flanquear dá um a mais e proteger, só um", () => {
    const longe = (plano: HeroiNoTabuleiro["plano"]) => Math.max(...[...casas(terra(), heroi("urso", MEIO, plano)).values()].map((c) => c.length));
    expect(longe("avancar")).toBe(T.fichas.urso.passos);
    expect(longe("flanquear")).toBe(T.fichas.urso.passos + 1);
    expect(longe("proteger")).toBe(1);
  });
  test("pedra e outra peça barram o caminho", () => {
    const cercado = casas(terra({ pedra: vizinhas(MEIO).slice(1), inimigos: [inimigo("ovelha", vizinhas(MEIO)[0]!)] }), heroi("lobo", MEIO));
    expect([...cercado.keys()]).toEqual([MEIO]);
  });
  test("a lama encerra o passo, mas quem começa nela consegue sair", () => {
    const lama = vizinhas(MEIO);
    expect(casas(terra({ lama }), heroi("lobo", MEIO)).size).toBe(7);
    expect(casas(terra({ lama: [MEIO] }), heroi("urso", MEIO)).size).toBeGreaterThan(7);
  });
});

describe("conta do golpe", () => {
  const golpe = (t: TerraDeLuta, bando: HeroiNoTabuleiro[]) => {
    const luta = criarLuta(t, bando);
    return preverGolpe(luta, luta.pecas[0]!, deles(luta)[0]!);
  };
  const forca = T.fichas.urso.forca;
  test("de frente, sem nada por perto, vale a força", () => {
    expect(golpe(terra({ inimigos: [inimigo("urso", FRENTE)] }), [heroi("urso", MEIO)])).toEqual({ dano: forca, motivos: [], lado: 0, deLonge: false });
  });
  test("freguês apanha mais, com os mesmos pares da tabela de espécies", () => {
    for (const id of SPECIES_IDS) {
      const g = golpe(terra({ inimigos: [inimigo(BALANCE.especies[id].fregues, FRENTE)] }), [heroi(id, MEIO)]);
      expect(g.motivos).toEqual(["fregues"]);
      expect(g.dano).toBe(Math.round(T.fichas[id].forca * T.dano.vantagem));
    }
  });
  test("cercado é ter um amigo do outro lado do alvo; mais amigos em volta não somam", () => {
    const alvo = terra({ inimigos: [inimigo("urso", FRENTE)] });
    const doOutroLado = casaEm(3, 7);
    const doMesmoLado = vizinhas(MEIO).find((casa) => distancia(casa, FRENTE) === 1)!;
    const com = (...casas: number[]) => golpe(alvo, [heroi("urso", MEIO), ...casas.map((casa, i) => heroi((["lobo", "javali", "ovelha"] as const)[i]!, casa))]);
    expect(com(doMesmoLado)).toMatchObject({ dano: forca, motivos: [], lado: 0 });
    expect(com(doOutroLado)).toMatchObject({ dano: Math.round(forca * T.dano.vantagem), motivos: ["cerco"], lado: 1 });
    expect(com(doOutroLado, ...vizinhas(FRENTE).filter((c) => c !== MEIO && c !== doOutroLado).slice(0, 2)).dano).toBe(Math.round(forca * T.dano.vantagem));
  });
  test("de que lado o golpe vem não importa: ninguém tem costas", () => {
    expect(golpe(terra({ inimigos: [inimigo("urso", MEIO)] }), [heroi("urso", FRENTE)])).toMatchObject({ dano: forca, motivos: [] });
  });
  test("vantagens não somam, e uma desvantagem cancela todas", () => {
    // Coruja é freguesa do lobo, está caída e cercada: ainda é uma vantagem só.
    const luta = criarLuta(terra({ inimigos: [inimigo("coruja", FRENTE)] }), [heroi("lobo", MEIO), heroi("urso", casaEm(3, 7))]);
    const [lobo, coruja] = [meu(luta, "lobo"), deles(luta)[0]!];
    coruja.estados = ["caido"];
    const bom = preverGolpe(luta, lobo, coruja);
    expect(bom).toMatchObject({ dano: Math.round(T.fichas.lobo.forca * T.dano.vantagem), lado: 1 });
    expect([...bom.motivos].sort()).toEqual(["caido", "cerco", "fregues"]);
    lobo.estados = ["acuado"];
    expect(preverGolpe(luta, lobo, coruja)).toMatchObject({ dano: T.fichas.lobo.forca, lado: 0 });
    // O uivo é a exceção: nada tira.
    lobo.uivo = true;
    expect(preverGolpe(luta, lobo, coruja)).toMatchObject({ dano: Math.round(T.fichas.lobo.forca * T.dano.uivo), lado: 1 });
  });
  test("cada condição de quem apanha dá vantagem; caído é o contrário para quem atira", () => {
    const com = (estado: "caido" | "preso" | "tosquiada", quem: "urso" | "coruja", casa: number) => {
      const luta = criarLuta(terra({ inimigos: [inimigo("urso", casa)] }), [heroi(quem, MEIO)]);
      deles(luta)[0]!.estados = [estado];
      return preverGolpe(luta, luta.pecas[0]!, deles(luta)[0]!);
    };
    for (const estado of ["caido", "preso", "tosquiada"] as const) expect(com(estado, "urso", FRENTE)).toMatchObject({ lado: 1, motivos: [estado] });
    expect(com("caido", "coruja", casaEm(3, 7))).toMatchObject({ lado: -1, motivos: ["deitado"], dano: Math.round(T.fichas.coruja.forca * T.dano.desvantagem) });
  });
  test("atirar com inimigo colado e bater em quem está no morro dão desvantagem", () => {
    const luta = criarLuta(terra({ inimigos: [inimigo("urso", casaEm(3, 7)), inimigo("lobo", casaEm(3, 4))] }), [heroi("coruja", MEIO)]);
    expect(preverGolpe(luta, luta.pecas[0]!, deles(luta)[0]!)).toMatchObject({ lado: -1, motivos: ["encostado"] });
    expect(golpe(terra({ morro: [FRENTE], inimigos: [inimigo("urso", FRENTE)] }), [heroi("urso", MEIO)])).toMatchObject({ lado: -1, motivos: ["subida"] });
  });
  test("morro aumenta o dano e o alcance de quem atira", () => {
    expect(golpe(terra({ morro: [MEIO], inimigos: [inimigo("urso", FRENTE)] }), [heroi("urso", MEIO)]).dano).toBe(Math.round(forca * T.dano.vantagem));
    const alvo = inimigo("urso", casaEm(3, 5 + T.fichas.coruja.alcance + 1));
    const bate = (morro: number[]) => {
      const cerca = vizinhas(MEIO);
      const luta = criarLuta(terra({ morro, pedra: cerca, inimigos: [alvo] }), [heroi("coruja", MEIO)]);
      return escolherJogada(luta, luta.pecas[0]!)!.bate;
    };
    expect(bate([])).toBe(false);
    expect(bate([MEIO])).toBe(true);
  });
  test("mata protege de flecha, mas não de quem está ao lado", () => {
    const longe = casaEm(3, 8);
    expect(golpe(terra({ mata: [longe], inimigos: [inimigo("urso", longe)] }), [heroi("coruja", MEIO)])).toMatchObject({ dano: Math.round(T.fichas.coruja.forca * T.dano.desvantagem), motivos: ["mata"], deLonge: true });
    expect(golpe(terra({ mata: [FRENTE], inimigos: [inimigo("urso", FRENTE)] }), [heroi("urso", MEIO)]).motivos).toEqual([]);
  });
  test("quem protege e quem tem guarda apanham menos", () => {
    expect(golpe(terra({ inimigos: [inimigo("urso", FRENTE, { plano: "proteger" })] }), [heroi("urso", MEIO)]).dano).toBe(Math.round(forca * T.dano.desvantagem));
    const luta = criarLuta(terra({ inimigos: [inimigo("urso", FRENTE)] }), [{ ...heroi("urso", MEIO), reforco: { vida: 1, forca: 1, guarda: 0.25, classe: null } }]);
    expect(preverGolpe(luta, luta.pecas[1]!, luta.pecas[0]!).dano).toBe(Math.round(forca * 0.75));
  });
});

describe("planos", () => {
  test("avançar chega mais perto quando ninguém está ao alcance", () => {
    const luta = criarLuta(terra({ inimigos: [inimigo("urso", casaEm(3, 10))] }), [heroi("urso", casaEm(3, 0))]);
    const jogada = escolherJogada(luta, luta.pecas[0]!)!;
    expect(jogada.bate).toBe(false);
    expect(distancia(jogada.caminho.at(-1)!, casaEm(3, 10))).toBe(8);
  });
  test("proteger não sai de perto do posto e volta para ele", () => {
    const luta = criarLuta(terra({ inimigos: [inimigo("ovelha", casaEm(3, 9), { plano: "proteger" })] }), [heroi("lobo", casaEm(3, 1), "proteger")]);
    const lobo = meu(luta, "lobo");
    expect(escolherJogada(luta, lobo)).toBeNull();
    lobo.casa = casaEm(3, 2);
    expect(escolherJogada(luta, lobo)!.caminho).toEqual([lobo.posto]);
  });
  test("flanquear prefere o arqueiro", () => {
    const t = terra({ inimigos: [inimigo("urso", casaEm(2, 5)), inimigo("coruja", casaEm(4, 5))] });
    const alvoDe = (plano: HeroiNoTabuleiro["plano"]) => {
      const luta = criarLuta(t, [heroi("galinha", casaEm(3, 3), plano)]);
      return escolherJogada(luta, luta.pecas[0]!)!.alvo.especie;
    };
    expect(alvoDe("avancar")).toBe("urso");
    expect(alvoDe("flanquear")).toBe("coruja");
  });
});

describe("superpoderes e fraquezas", () => {
  const parado = (especie: SpeciesId, casa: number, mais: Partial<InimigoNoTabuleiro> = {}) => inimigo(especie, casa, { plano: "proteger", ...mais });

  test("Cacarejo: quem está por perto perde a próxima vez, e a galinha ainda age", () => {
    const luta = criarLuta(terra({ inimigos: [parado("urso", casaEm(3, 7)), parado("urso", casaEm(3, 10))] }), [heroi("galinha", MEIO)]);
    const eventos = soltar(luta, "galinha");
    expect(deles(luta).map((p) => p.pausa)).toEqual(["medo", null]);
    expect(golpes(eventos)).toHaveLength(1);
    expect(ateAVezDe(luta, deles(luta)[0]!)[1]).toMatchObject({ tipo: "perdeuVez", motivo: "medo" });
    expect(deles(luta)[0]!.pausa).toBeNull();
  });

  test("Casulo: segura o golpe e devolve metade a quem está encostado; flecha só é bloqueada", () => {
    const luta = criarLuta(terra({ inimigos: [parado("urso", FRENTE), parado("coruja", casaEm(3, 8))] }), [heroi("ovelha", MEIO, "proteger")]);
    const ovelha = meu(luta, "ovelha");
    const [urso, coruja] = deles(luta) as [Peca, Peca];
    ovelha.casulo = 2;
    expect(golpes(ateAVezDe(luta, coruja))).toMatchObject([{ dano: 0, motivos: ["casulo"], deLonge: true }]);
    const antes = urso.vida;
    luta.fila = [urso.id];
    const eventos = golpes(proximoLance(luta));
    const devolvido = Math.round(T.fichas.urso.forca * T.poderes.ovelha.devolve);
    expect(eventos).toMatchObject([{ dano: 0, motivos: ["casulo"] }, { alvo: urso.id, dano: devolvido, motivos: ["devolvido"] }]);
    expect(urso.vida).toBe(antes - devolvido);
    expect(ovelha).toMatchObject({ casulo: 0, vida: ovelha.vidaMax, estados: ["tosquiada"] });
  });

  test("Casulo cobre a ovelha e os vizinhos, e mais ninguém", () => {
    const luta = criarLuta(terra({ inimigos: [parado("urso", casaEm(0, 10))] }), [heroi("ovelha", 24, "proteger"), heroi("urso", 25, "proteger"), heroi("javali", 27, "proteger")]);
    soltar(luta, "ovelha");
    expect([meu(luta, "ovelha"), meu(luta, "urso"), meu(luta, "javali")].map((p) => p.casulo)).toEqual([1, 1, 0]);
  });

  test("Uivo: o próximo golpe de quem está perto bate mais, uma vez só", () => {
    // Pedras em volta do urso: o javali só tem a casa da frente para bater.
    const pedra = vizinhas(casaEm(3, 4)).filter((casa) => casa !== casaEm(3, 3));
    const luta = criarLuta(terra({ pedra, inimigos: [parado("urso", casaEm(3, 4))] }), [heroi("lobo", casaEm(2, 2), "proteger"), heroi("javali", casaEm(3, 3))]);
    soltar(luta, "lobo");
    const javali = meu(luta, "javali");
    expect(golpes(ateAVezDe(luta, javali))[0]).toMatchObject({ dano: Math.round(T.fichas.javali.forca * T.dano.uivo), motivos: ["uivo"] });
    expect(javali.uivo).toBe(false);
  });

  test("Voo: passa por cima, ataca o arqueiro lá atrás e depois cochila", () => {
    const luta = criarLuta(terra({ inimigos: [parado("urso", casaEm(3, 6)), parado("coruja", casaEm(3, 9), { peso: { vida: 5 } })] }), [heroi("coruja", casaEm(3, 0))]);
    const eventos = soltar(luta, "coruja");
    const [, alvo] = deles(luta) as [Peca, Peca];
    expect(eventos.find((e) => e.tipo === "anda")).toMatchObject({ voando: true });
    expect(golpes(eventos)[0]).toMatchObject({ alvo: alvo.id, motivos: ["voo", "guarda"] });
    expect(ateAVezDe(luta, meu(luta, "coruja"))[1]).toMatchObject({ tipo: "perdeuVez", motivo: "sono" });
  });

  test("Investida: corre em linha reta, bate mais por casa corrida e empurra", () => {
    const luta = criarLuta(terra({ inimigos: [parado("urso", casaEm(3, 5))] }), [heroi("javali", casaEm(3, 1))]);
    const eventos = soltar(luta, "javali");
    const p = T.poderes.javali;
    expect(tipos(eventos)).toEqual(["vez", "poder", "anda", "golpe", "empurrado"]);
    expect(golpes(eventos)[0]!.dano).toBe(Math.round(Math.round(T.fichas.javali.forca * T.dano.desvantagem) * (p.dano + 3 * p.porCasa)));
    expect(meu(luta, "javali").casa).toBe(casaEm(3, 4));
    expect(deles(luta)[0]!.casa).toBe(casaEm(3, 6));
  });
  test("Investida contra a parede deixa o alvo tonto; sem ninguém na reta, o tonto é o javali", () => {
    const comPedra = criarLuta(terra({ pedra: [casaEm(3, 6)], inimigos: [parado("urso", casaEm(3, 5))] }), [heroi("javali", casaEm(3, 1))]);
    soltar(comPedra, "javali");
    expect(deles(comPedra)[0]).toMatchObject({ casa: casaEm(3, 5), pausa: "tonto" });
    const semReta = criarLuta(terra({ pedra: vizinhas(casaEm(3, 1)), inimigos: [parado("urso", casaEm(3, 5))] }), [heroi("javali", casaEm(3, 1))]);
    soltar(semReta, "javali");
    expect(meu(semReta, "javali").pausa).toBe("tonto");
  });
  test("Investida não atropela amigo", () => {
    const luta = criarLuta(terra({ inimigos: [parado("urso", casaEm(3, 5))] }), [heroi("javali", casaEm(3, 1)), heroi("ovelha", casaEm(3, 2), "proteger")]);
    expect(soltar(luta, "javali").find((e) => e.tipo === "poder")).toMatchObject({ casas: [] });
  });

  test("Abraço: bate forte e deixa tonto; sem ninguém ao lado, o grito fica guardado", () => {
    const luta = criarLuta(terra({ inimigos: [parado("urso", casaEm(3, 5))] }), [heroi("urso", casaEm(3, 2))]);
    const urso = meu(luta, "urso");
    expect(tipos(soltar(luta, "urso"))).not.toContain("poder");
    expect(urso).toMatchObject({ chamado: true, usouPoder: false });
    const eventos = ateAVezDe(luta, urso);
    expect(golpes(eventos)[0]!.motivos).toContain("abraco");
    expect(deles(luta)[0]!.pausa).toBe("tonto");
    expect(urso).toMatchObject({ chamado: false, usouPoder: true });
  });
  test("Mel a uma casa: o urso para e come, uma vez por pote", () => {
    const pote = casaEm(3, 3);
    const luta = criarLuta(terra({ mel: [pote], inimigos: [parado("ovelha", casaEm(0, 10))] }), [heroi("urso", casaEm(3, 2), "proteger"), heroi("lobo", casaEm(4, 2), "proteger")]);
    expect(tipos(ateAVezDe(luta, meu(luta, "lobo")))).not.toContain("perdeuVez");
    expect(ateAVezDe(luta, meu(luta, "urso"))[1]).toMatchObject({ tipo: "perdeuVez", motivo: "mel" });
    expect(luta.mel).toEqual([]);
    expect(luta.terra.mel).toEqual([pote]);
    expect(tipos(ateAVezDe(luta, meu(luta, "urso")))).not.toContain("perdeuVez");
  });

  test("o capitão solta o poder sozinho a partir da rodada marcada, uma vez só", () => {
    const luta = criarLuta(terra({ inimigos: [parado("galinha", casaEm(3, 10), { capitao: true })] }), [heroi("ovelha", casaEm(3, 0), "proteger")]);
    let rodada = 0;
    const poderes: number[] = [];
    for (const e of jogarTudo(luta)) {
      if (e.tipo === "rodada") rodada = e.rodada;
      if (e.tipo === "poder") poderes.push(rodada);
    }
    expect(poderes).toEqual([T.capitaoGritaNaRodada]);
  });
});

describe("classes", () => {
  const longe = [inimigo("ovelha", casaEm(0, 10), { plano: "proteger" })];
  const sozinho = (id: SpeciesId, classe: ClasseId | null, t = terra({ inimigos: longe })) => {
    const luta = criarLuta(t, [heroi(id, casaEm(3, 2), "proteger", classe)]);
    return { luta, peca: luta.pecas[0]! };
  };
  test("cada herói tem duas, e só as dele", () => {
    for (const id of SPECIES_IDS) expect(classesDe(id)).toHaveLength(2);
    for (const [id, classe] of Object.entries(CLASSES)) expect(classe.id).toBe(id as ClasseId);
  });
  test("Espadachim e Lutador batem mais; Espadachim anda mais", () => {
    expect(sozinho("galinha", "espadachim").peca).toMatchObject({ passos: T.fichas.galinha.passos + 1, forca: T.fichas.galinha.forca * 1.15 });
    expect(sozinho("urso", "lutador").peca.forca).toBe(T.fichas.urso.forca * 1.2);
  });
  test("Olho de Águia alcança mais e Couraçado apanha menos", () => {
    expect(sozinho("coruja", "olho").peca.alcance).toBe(T.fichas.coruja.alcance + 1);
    expect(sozinho("javali", "couracado").peca.guarda).toBe(0.15);
  });
  test("Corneteira e Maestro alcançam uma casa a mais", () => {
    for (const [id, classe] of [["galinha", "corneteira"], ["lobo", "maestro"]] as const) {
      const area = (c: ClasseId | null) => {
        const poder = soltar(sozinho(id, c).luta, id).find((e) => e.tipo === "poder")!;
        return Math.max(...poder.casas.map((casa) => distancia(casa, casaEm(3, 2))));
      };
      expect(area(classe)).toBe(area(null) + 1);
    }
  });
  test("Muralha segura 2 golpes e Tricoteira remenda os vizinhos", () => {
    const { luta, peca } = sozinho("ovelha", "muralha");
    soltar(luta, "ovelha");
    expect(peca.casulo).toBe(2);
    const outra = criarLuta(terra({ inimigos: longe }), [heroi("ovelha", 24, "proteger", "tricoteira"), heroi("urso", 25, "proteger")]);
    const urso = meu(outra, "urso");
    urso.vida = urso.vidaMax - 12;
    ateAVezDe(outra, meu(outra, "ovelha"));
    expect(urso.vida).toBe(urso.vidaMax - 3);
    ateAVezDe(outra, meu(outra, "ovelha"));
    expect(urso.vida).toBe(urso.vidaMax);
  });
  test("Assombração não cochila e o voo bate mais", () => {
    const voo = (classe: ClasseId | null) => {
      const { luta, peca } = sozinho("coruja", classe, terra({ inimigos: [inimigo("urso", casaEm(3, 9), { plano: "proteger" })] }));
      return { dano: golpes(soltar(luta, "coruja"))[0]!.dano, pausa: peca.pausa };
    };
    expect(voo(null).pausa).toBe("sono");
    expect(voo("assombracao").pausa).toBeNull();
    expect(voo("assombracao").dano).toBeGreaterThan(voo(null).dano);
  });
  test("Aríete investe mais forte e Caçador aproveita mais o cerco", () => {
    const investida = (classe: ClasseId | null) => golpes(soltar(sozinho("javali", classe, terra({ inimigos: [inimigo("urso", casaEm(3, 5), { plano: "proteger" })] })).luta, "javali"))[0]!.dano;
    expect(investida("ariete")).toBeGreaterThan(investida(null));
    const cerco = (classe: ClasseId | null) => {
      const luta = criarLuta(terra({ inimigos: [inimigo("urso", MEIO)] }), [heroi("lobo", FRENTE, "avancar", classe), heroi("galinha", casaEm(3, 4))]);
      return preverGolpe(luta, meu(luta, "lobo"), deles(luta)[0]!).dano;
    };
    expect(cerco("cacador")).toBe(Math.round(T.fichas.lobo.forca * T.classes.cacador.cerco));
    expect(cerco(null)).toBe(Math.round(T.fichas.lobo.forca * T.dano.vantagem));
  });
  test("Glutão se cura com o mel", () => {
    const { luta, peca } = sozinho("urso", "glutao", terra({ mel: [casaEm(3, 3)], inimigos: longe }));
    peca.vida = 50;
    ateAVezDe(luta, peca);
    expect(peca.vida).toBe(50 + T.classes.glutao.cura);
  });
});

describe("condições", () => {
  const luta = (id: SpeciesId, ...estados: Estado[]) => {
    const l = criarLuta(terra({ inimigos: [inimigo("urso", casaEm(0, 10), { plano: "proteger", peso: { vida: 9 } })] }), [heroi(id, MEIO)]);
    l.pecas[0]!.estados = estados;
    return l;
  };
  const longe = (l: Luta) => Math.max(...[...casasAoAlcance(l, l.pecas[0]!).values()].map((c) => c.length));
  test("preso não anda, lento anda uma casa e caído anda metade", () => {
    expect(longe(luta("lobo", "preso"))).toBe(0);
    expect(longe(luta("lobo", "lento"))).toBe(T.estados.lento);
    expect(longe(luta("lobo", "caido"))).toBe(Math.ceil(T.fichas.lobo.passos * T.estados.caido));
    expect(longe(luta("lobo", "acuado"))).toBe(T.fichas.lobo.passos);
  });
  test("passam no fim da próxima vez de quem foi atingido", () => {
    const l = luta("lobo", "preso", "acuado");
    ateAVezDe(l, l.pecas[0]!);
    expect(l.pecas[0]!.estados ?? []).toEqual([]);
  });
  test("a galinha fica acuada com uma pancada grande, e só ela", () => {
    const depois = (id: SpeciesId) => {
      const l = criarLuta(terra({ inimigos: [inimigo("urso", FRENTE, { peso: { forca: 1.4 } })] }), [heroi(id, MEIO, "proteger")]);
      l.fila = [deles(l)[0]!.id];
      proximoLance(l);
      return l.pecas[0]!.estados ?? [];
    };
    expect(depois("galinha")).toEqual(["acuado"]);
    expect(depois("coruja")).toEqual([]);
  });
});

describe("habilidades que saem sozinhas", () => {
  /** A primeira semente em que esta habilidade sai no primeiro golpe, e o que aconteceu naquela vez. */
  function achar(id: HabilidadeId, monta: (semente: number) => Luta, quem: (l: Luta) => Peca): { luta: Luta; eventos: EventoDoTabuleiro[] } {
    for (let semente = 1; semente < 400; semente++) {
      const luta = monta(semente);
      luta.fila = [quem(luta).id];
      const eventos = proximoLance(luta);
      if (eventos.some((e) => e.tipo === "habilidade" && e.habilidade === id)) return { luta, eventos };
    }
    throw new Error(`${id} nunca saiu`);
  }
  const FORTE = { peso: { vida: 9 } };
  /** Um herói no meio, com um saco de pancada à frente, outro encostado e um amigo machucado do lado. */
  const doHeroi = (id: SpeciesId, hab: HabilidadeId) => achar(hab, (semente) => {
    const l = criarLuta(terra({ inimigos: [inimigo("urso", FRENTE, FORTE), inimigo("urso", vizinhas(MEIO).find((c) => distancia(c, FRENTE) === 1)!, FORTE)] }),
      [heroi(id, MEIO, "proteger"), heroi(id === "javali" ? "ovelha" : "javali", casaEm(3, 4), "proteger")], { semente });
    l.pecas[1]!.vida = 20;
    return l;
  }, (l) => l.pecas[0]!);
  const doVilao = (corpo: VilaoId, hab: HabilidadeId) => achar(hab, (semente) => {
    const l = criarLuta(terra({ inimigos: [inimigo(classeDoCorpo(corpo), FRENTE, { corpo, ...FORTE })] }), [heroi("urso", MEIO, "proteger")], { semente });
    l.pecas[0]!.vida = l.pecas[0]!.vidaMax = 500;
    return l;
  }, (l) => l.pecas.find((p) => p.corpo === corpo)!);
  const usado = (r: { luta: Luta; eventos: EventoDoTabuleiro[] }) => {
    const e = r.eventos.find((x) => x.tipo === "habilidade")!;
    return { ...r, em: pecaDe(r.luta, e.alvo)! };
  };

  test("todo herói tem duas e todo vilão tem uma, cada uma de um dono só", () => {
    for (const id of SPECIES_IDS) expect(SOLTAS_DE[id]).toHaveLength(2);
    for (const id of VILAO_IDS) expect(SOLTAS_DE[id]).toHaveLength(1);
    expect(Object.values(SOLTAS_DE).flat().sort()).toEqual((Object.keys(T.habilidades.chance) as HabilidadeId[]).sort());
  });
  test("as que deixam uma condição", () => {
    const casos = [["galinha", "ovoNaCara", "acuado"], ["ovelha", "noDeTrico", "preso"], ["coruja", "flechaNoPe", "preso"], ["javali", "pisao", "lento"], ["lobo", "rasteiraDoLobo", "caido"], ["urso", "lambuzada", "lento"]] as const;
    for (const [id, hab, estado] of casos) expect([hab, usado(doHeroi(id, hab)).em.estados]).toEqual([hab, [estado]]);
    const viloes = [["ganso", "asaNaCara", "acuado"], ["tatu", "rasteiraDeRabo", "caido"], ["tamandua", "abracoApertado", "preso"]] as const;
    for (const [id, hab, estado] of viloes) expect([hab, usado(doVilao(id, hab)).em.estados]).toEqual([hab, [estado]]);
    expect(usado(doVilao("urubu", "agouro")).em.marcado).toBe(true);
  });
  test("Escudada deixa tonto, e Cobertorzinho cura o amigo mais machucado", () => {
    expect(usado(doHeroi("galinha", "escudada")).em.pausa).toBe("tonto");
    expect(usado(doHeroi("ovelha", "cobertorzinho")).em).toMatchObject({ time: "jogador", vida: 20 + T.habilidades.cobertorzinho });
  });
  test("Duas Flechas bate outra vez no mesmo, e Patada Larga pega o outro encostado", () => {
    const flechas = golpes(doHeroi("coruja", "duasFlechas").eventos);
    expect(flechas).toHaveLength(2);
    expect(flechas[1]!.alvo).toBe(flechas[0]!.alvo);
    expect(flechas[1]!.dano).toBe(Math.round(flechas[0]!.dano * T.habilidades.segundoGolpe));
    const patada = golpes(doHeroi("urso", "patadaLarga").eventos);
    expect(patada).toHaveLength(2);
    expect(patada[1]!.alvo).not.toBe(patada[0]!.alvo);
  });
  test("Cabeçada empurra, e Desafinada acua todo mundo encostado", () => {
    expect(tipos(doHeroi("javali", "cabecada").eventos)).toContain("empurrado");
    expect(deles(doHeroi("lobo", "desafinada").luta).map((p) => p.estados)).toEqual([["acuado"], ["acuado"]]);
  });
  test("a mesma semente repete a luta inteira; sem semente, nenhuma sai", () => {
    const bando = [heroi("lobo", 11), heroi("urso", 24), heroi("ovelha", 35)];
    const joga = (semente?: number) => jogarTudo(criarLuta(TERRAS_DE_TREINO.media, bando, { semente }));
    const soltas = (eventos: EventoDoTabuleiro[]) => eventos.filter((e) => e.tipo === "habilidade").length;
    expect(joga(5)).toEqual(joga(5));
    expect(soltas(Array.from({ length: 8 }, (_, i) => joga(i + 1)).flat())).toBeGreaterThan(5);
    expect(soltas(joga())).toBe(0);
  });
});

describe("inimigos mais espertos", () => {
  test("guarda que não achou ninguém larga o posto na rodada marcada", () => {
    const l = criarLuta(terra({ inimigos: [inimigo("lobo", casaEm(3, 10), { corpo: "marreco", plano: "proteger" })] }), [heroi("ovelha", casaEm(3, 0), "proteger")]);
    const guarda = deles(l)[0]!;
    while (l.rodada < T.guardaAcordaNaRodada - 1) ateAVezDe(l, guarda);
    expect(guarda.casa).toBe(casaEm(3, 10));
    ateAVezDe(l, guarda);
    expect(distancia(guarda.casa, casaEm(3, 0))).toBeLessThan(9);
  });
  test("entre dois alvos iguais, procuram o que já está machucado, e fogem do casulo", () => {
    const l = criarLuta(terra({ inimigos: [inimigo("lobo", MEIO, { corpo: "marreco" })] }), [heroi("javali", casaEm(2, 2), "proteger"), heroi("urso", casaEm(4, 2), "proteger")]);
    const [javali, urso] = [meu(l, "javali"), meu(l, "urso")];
    for (const p of [javali, urso]) p.vidaMax = p.vida = 100;
    urso.vida = 40;
    expect(escolherJogada(l, deles(l)[0]!)!.alvo).toBe(urso);
    urso.casulo = 1;
    expect(escolherJogada(l, deles(l)[0]!)!.alvo).toBe(javali);
  });
});

describe("gritos do chefe", () => {
  const luta = () => criarLuta(TERRAS_DE_TREINO.facil, [heroi("lobo", 11), heroi("urso", 24), heroi("ovelha", 35)]);
  test("poder sai uma vez por luta e gasta um grito", () => {
    const l = luta();
    expect(gritar(l, { tipo: "poder", heroi: "lobo" })).toBe(true);
    expect(gritar(l, { tipo: "poder", heroi: "lobo" })).toBe(false);
    expect(l.gritos).toBe(T.gritos - 1);
    ateAVezDe(l, meu(l, "lobo"));
    expect(problemaDoGrito(l, { tipo: "poder", heroi: "lobo" })).toContain("já usou");
  });
  test("trocar o plano vale na hora, gasta um grito e muda o posto; repetir o plano não gasta", () => {
    const l = luta();
    const lobo = meu(l, "lobo");
    ateAVezDe(l, lobo);
    expect(gritar(l, { tipo: "plano", heroi: "lobo", plano: "proteger" })).toBe(true);
    expect(lobo).toMatchObject({ plano: "proteger", posto: lobo.casa });
    expect(gritar(l, { tipo: "plano", heroi: "lobo", plano: "proteger" })).toBe(false);
    expect(l.gritos).toBe(T.gritos - 1);
  });
  test("sem voz, herói caído ou fora da luta: nada acontece", () => {
    const l = luta();
    expect(gritar(l, { tipo: "poder", heroi: "galinha" })).toBe(false);
    meu(l, "urso").vida = 0;
    expect(gritar(l, { tipo: "poder", heroi: "urso" })).toBe(false);
    l.gritos = 0;
    expect(gritar(l, { tipo: "poder", heroi: "lobo" })).toBe(false);
    expect(l.historico).toEqual([]);
  });
});

describe("andamento", () => {
  test("todos agem uma vez por rodada, na ordem fixa", () => {
    const l = criarLuta(TERRAS_DE_TREINO.media, [heroi("urso", 11), heroi("lobo", 24), heroi("coruja", 35)]);
    expect(ordemDaRodada(l).map((p) => `${p.time[0]}-${p.especie}`)).toEqual(["j-lobo", "i-lobo", "i-galinha", "j-coruja", "i-coruja", "i-ovelha", "i-javali", "j-urso"]);
  });
  test("sem o capitão a luta continua até o último, e os outros batem mais fraco", () => {
    const l = criarLuta(terra({ inimigos: [inimigo("ovelha", FRENTE, { capitao: true }), inimigo("urso", casaEm(0, 10))] }), [heroi("lobo", MEIO)]);
    const [capitao, urso] = deles(l) as [Peca, Peca];
    const lobo = meu(l, "lobo");
    capitao.vida = 1;
    const antes = preverGolpe(l, urso, lobo).dano;
    expect(ateAVezDe(l, lobo).at(-1)).toEqual({ tipo: "caiu", peca: capitao.id });
    expect(l.fim).toBeNull();
    expect(preverGolpe(l, urso, lobo).dano).toBe(Math.round(antes * T.semCapitao));
    urso.vida = 1;
    expect(jogarTudo(l).at(-1)).toEqual({ tipo: "fim", fim: { venceu: true, motivo: "inimigosCairam" } });
    expect(proximoLance(l)).toEqual([]);
  });
  test("anoiteceu com o capitão no chão: a terra é do bando", () => {
    const l = criarLuta(terra({ inimigos: [inimigo("galinha", casaEm(0, 9), { capitao: true }), inimigo("ovelha", casaEm(3, 10), { plano: "proteger" })] }), [heroi("ovelha", casaEm(3, 0), "proteger")]);
    deles(l)[0]!.vida = 0;
    jogarTudo(l);
    expect(l).toMatchObject({ rodada: RODADAS, fim: { venceu: true, motivo: "capitao" } });
  });
  test("sem capitão, vence quem derruba todos; e o bando caído perde", () => {
    const ganha = criarLuta(terra({ inimigos: [inimigo("ovelha", FRENTE, { peso: { vida: 0.05 } })] }), [heroi("lobo", MEIO)]);
    jogarTudo(ganha);
    expect(ganha.fim).toEqual({ venceu: true, motivo: "inimigosCairam" });
    const perde = criarLuta(terra({ inimigos: [inimigo("urso", FRENTE, { peso: { vida: 50 } })] }), [heroi("coruja", MEIO)]);
    jogarTudo(perde);
    expect(perde.fim).toEqual({ venceu: false, motivo: "bandoCaiu" });
  });
  test("acabaram as rodadas: o capitão ficou em pé", () => {
    const l = criarLuta(terra({ inimigos: [inimigo("ovelha", casaEm(3, 10), { plano: "proteger", capitao: true })] }), [heroi("ovelha", casaEm(3, 0), "proteger")]);
    jogarTudo(l);
    expect(l).toMatchObject({ rodada: RODADAS, fim: { venceu: false, motivo: "tempo" } });
  });
});

/** Lutas variadas, com números sorteados por uma conta fixa: o teste é sempre o mesmo. */
function* lutasVariadas(quantas: number) {
  let semente = 9;
  const sorteio = () => (semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const terras = Object.values(TERRAS_DE_TREINO);
  for (let i = 0; i < quantas; i++) {
    const t = terras[i % 3]!;
    const casas = Array.from({ length: CASAS }, (_, c) => c).filter((c) => casaDoJogador(t, c));
    const bando = [...SPECIES_IDS].filter(() => sorteio() < 0.75).map((id) => {
      const classe = [null, ...classesDe(id).map((c) => c.id)][Math.floor(sorteio() * 3)]!;
      const casa = casas.splice(Math.floor(sorteio() * casas.length), 1)[0]!;
      return heroi(id, casa, (["avancar", "proteger", "flanquear"] as const)[Math.floor(sorteio() * 3)], classe);
    });
    if (bando.length) yield { t, bando, sorteio };
  }
}

describe("luta inteira", () => {
  test("nunca há duas peças na mesma casa nem peça na pedra, e a vida fica entre 0 e o máximo", () => {
    for (const { t, bando, sorteio } of lutasVariadas(150)) {
      const l = criarLuta(t, bando);
      while (!l.fim) {
        proximoLance(l);
        if (sorteio() < 0.1) gritar(l, { tipo: "poder", heroi: bando[0]!.heroi });
        const casas = emPe(l).map((p) => p.casa);
        expect(new Set(casas).size).toBe(casas.length);
        expect(casas.some((c) => t.pedra.includes(c))).toBe(false);
        expect(l.pecas.every((p) => p.vida >= 0 && p.vida <= p.vidaMax)).toBe(true);
      }
    }
  });
  test("o servidor repete a luta e chega no mesmo resultado", () => {
    let comGritos = 0;
    for (const { t, bando, sorteio } of lutasVariadas(100)) {
      const l = criarLuta(t, bando);
      while (!l.fim) {
        if (sorteio() < 0.15) gritar(l, { tipo: "poder", heroi: bando[Math.floor(sorteio() * bando.length)]!.heroi });
        if (sorteio() < 0.05) gritar(l, { tipo: "plano", heroi: bando[0]!.heroi, plano: "avancar" });
        proximoLance(l);
      }
      comGritos += l.historico.length;
      const viagem = JSON.parse(JSON.stringify(l.historico)) as typeof l.historico;
      expect(repetirLuta(t, bando, viagem)).toEqual(l);
    }
    expect(comGritos).toBeGreaterThan(100);
  });
  test("o servidor recusa grito que não valia", () => {
    const bando = [heroi("lobo", 11), heroi("urso", 24)];
    const t = TERRAS_DE_TREINO.facil;
    const grito = { tipo: "poder", heroi: "lobo" } as const;
    expect(repetirLuta(t, bando, [{ ...grito, lance: 1 }, { ...grito, lance: 1 }])).toBeNull();
    expect(repetirLuta(t, bando, [{ ...grito, lance: 9999 }])).toBeNull();
    expect(repetirLuta(t, bando, [{ ...grito, heroi: "urso", lance: 5 }, { ...grito, lance: 1 }])).toBeNull();
    expect(repetirLuta(t, bando, Array.from({ length: 4 }, (_, i) => ({ tipo: "plano", heroi: "lobo", plano: i % 2 ? "avancar" : "proteger", lance: 1 } as const)))).toBeNull();
  });
  test("a luta é JSON puro: dá para salvar no meio e continuar", () => {
    const l = criarLuta(TERRAS_DE_TREINO.dificil, [heroi("urso", 24), heroi("galinha", 35)]);
    for (let i = 0; i < 12; i++) proximoLance(l);
    const copia = JSON.parse(JSON.stringify(l)) as Luta;
    jogarTudo(l);
    jogarTudo(copia);
    expect(copia).toEqual(l);
    expect(pecaDe(copia, copia.pecas[0]!.id)).toBeDefined();
  });
});

describe("terras de treino", () => {
  test("têm um capitão, ninguém na pedra e caminho livre até ele", () => {
    for (const t of Object.values(TERRAS_DE_TREINO)) {
      expect(t.inimigos.filter((i) => i.capitao)).toHaveLength(1);
      expect(new Set(t.inimigos.map((i) => i.casa)).size).toBe(t.inimigos.length);
      expect(t.inimigos.some((i) => t.pedra.includes(i.casa) || i.casa % COLUNAS < 4)).toBe(false);
      const capitao = t.inimigos.find((i) => i.capitao)!.casa;
      const visitadas = new Set([casaEm(3, 0)]);
      for (const casa of visitadas) for (const v of vizinhas(casa)) if (!t.pedra.includes(v)) visitadas.add(v);
      expect(visitadas.has(capitao)).toBe(true);
    }
  });
  test("a fácil quase sempre se vence, a difícil quase nunca sem treino e sem plano, e todo herói ajuda", () => {
    const taxa = Object.values(TERRAS_DE_TREINO).map((t) => {
      let vitorias = 0, lutas = 0;
      const com = Object.fromEntries(SPECIES_IDS.map((id) => [id, 0])) as Record<SpeciesId, number>;
      const livres = Array.from({ length: CASAS }, (_, c) => c).filter((c) => casaDoJogador(t, c));
      for (let mapa = 0; mapa < 64; mapa++) {
        const bando = SPECIES_IDS.filter((_, i) => (mapa >> i) & 1);
        if (bando.length !== 4) continue;
        for (let jeito = 0; jeito < 12; jeito++) {
          // Passo 7 numa lista de 19 ou mais casas nunca repete casa em 4 heróis.
          const l = criarLuta(t, bando.map((id, i) => heroi(id, livres[(jeito * 5 + i * 7 + mapa) % livres.length]!)));
          jogarTudo(l);
          lutas++;
          if (!l.fim!.venceu) continue;
          vitorias++;
          for (const id of bando) com[id]++;
        }
      }
      return { geral: vitorias / lutas, com };
    });
    expect(taxa[0]!.geral).toBeGreaterThan(0.85);
    expect(taxa[1]!.geral).toBeGreaterThan(0.35);
    expect(taxa[1]!.geral).toBeLessThan(0.75);
    expect(taxa[2]!.geral).toBeLessThan(0.3);
    for (const { com } of taxa) for (const id of SPECIES_IDS) expect(com[id]).toBeGreaterThan(0);
  });
  test("os textos dos heróis falam os mesmos números da luta", () => {
    expect(HEROIS.lobo.papel).toContain(`anda ${T.fichas.lobo.passos} casas`);
    expect(HEROIS.lobo.poderFaz).toContain("50% a mais");
    expect(CLASSES.espadachim.faz).toBe("Anda 1 casa a mais e bate 15% mais forte");
  });
});

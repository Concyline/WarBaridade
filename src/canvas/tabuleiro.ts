/**
 * Cena do tabuleiro: o campo, os heróis, as setas da arrumação e a luta contada evento por evento.
 *
 *   const cena = criarCenaTabuleiro(canvas, luta, { terreno, aoTocar: (casa) => ... });
 *   cena.mostrar(luta, { setas, escolhida, alcance });      // preparação: põe todo mundo no lugar
 *   await cena.contar(proximoLance(luta), luta);            // luta: anima o lance e avisa quando terminou
 *
 * Só desenha: quem faz a luta andar é a tela. O pai do canvas deve ter a proporção de CENARIO. No celular ele fica mais
 * largo que a tela, dentro de uma caixa que rola (`rolagem`), e a vista acompanha quem está agindo.
 */
import type { Terreno } from "../core/tropa";
import { SOLTAS } from "../core/habilidades";
import { HEROIS } from "../core/herois";
import {
  casaDoJogador, distancia, RODADAS, TODAS_AS_CASAS,
  type Estado, type EventoDoTabuleiro, type Luta, type MotivoDoGolpe, type Pausa, type Peca, type TerraDeLuta,
} from "../core/tabuleiro";
import { arDoCampo, bandeirasDosLados, casaNoPonto, CENARIO, centroDaCasa, enfeitesDoCampo, hexagono, peao, pintarCampo, RAIO } from "./campo";
import { bandeirinha, carrossel, DERROTA, galo, nuvemDeSaida } from "./derrota";
import { letreiro } from "./desenho";
import { carregarHabilidades, CONTATO_DA_FOLHA, desenharFolha, DURA_A_FOLHA, FOLHA, quadroDaFolha, temFolha } from "./folhas";
import {
  ALTURA, alturaDaBatida, avancoDoGolpe, cabecaDoTonto, carregarMovimentos, contatoMs, desenharMovimento, distanciaDoGolpe, duraMovimento,
  meioCorpo, quadroEm, type Lutador, type Movendo,
} from "./movimentos";
import { criarPalco, type Tique } from "./palco";
import { sombra } from "./pintura";
import { carregarSprites, desenharBicho, type QuadroId } from "./sprites";
import type { Ponto } from "./vista";
import { VISUAL } from "./visual";
import { eVilao, VILOES } from "../core/viloes";

const { largura: W, altura: H } = CENARIO;

export interface Seta { de: number; para: number; bate: boolean }

export interface Arrumando {
  /** Quem cada inimigo vai procurar primeiro. */
  setas?: readonly Seta[];
  /** Casa de quem está escolhido. */
  escolhida?: number | null;
  /** Casas que ele alcança no primeiro passo. */
  alcance?: readonly number[];
  /** Acende as casas azuis: tem um herói esperando lugar. */
  porNoCampo?: boolean;
}

export interface CenaTabuleiro {
  /** Põe as peças onde a luta diz, sem animação. */
  mostrar(luta: Luta, arrumando?: Arrumando): void;
  /** Anima os eventos de um lance. A promessa termina junto com a animação (ou quando a cena é destruída). */
  contar(eventos: readonly EventoDoTabuleiro[], luta: Luta): Promise<void>;
  velocidade(vezes: number): void;
  destruir(): void;
}

export interface OpcoesDaCena {
  terreno?: Terreno;
  /** Caixa que rola para o lado quando o campo não cabe na tela. */
  rolagem?: HTMLElement | null;
  aoTocar?(casa: number): void;
  /** Cada evento, na hora em que aparece. O golpe avisa no contato: para o som e as barras de vida. */
  aoContar?(evento: EventoDoTabuleiro): void;
}

const NOME_DA_PAUSA: Record<Pausa | "mel", string> = { tonto: "tonto!", sono: "zzz…", medo: "socorro!", mel: "mel!" };
const PERDEU_A_VEZ: Record<Pausa | "mel", string> = { tonto: "perdeu a vez: tonto", sono: "cochilou…", medo: "em pânico!", mel: "parou para comer mel" };
export const NOME_DO_ESTADO: Record<Estado, string> = { caido: "caiu!", preso: "preso!", acuado: "acuado!", lento: "lento!", tosquiada: "tosquiada!" };
/** O que dá vantagem ou desvantagem: sai depois de "Vantagem:" ou "Desvantagem:". */
const NOME_DO_LADO: Partial<Record<MotivoDoGolpe, string>> = {
  uivo: "ouviu o uivo", dupla: "em dupla", cerco: "alvo cercado", fregues: "freguês", fila: "em bando", mauOlhado: "mau-olhado", recado: "alvo marcado",
  caido: "alvo caído", preso: "alvo preso", tosquiada: "sem a lã", morro: "do morro",
  acuado: "acuado", encostado: "inimigo colado", subida: "contra o morro", mata: "na mata", deitado: "alvo deitado", guarda: "alvo na defesa",
};
const DE_DESVANTAGEM: readonly MotivoDoGolpe[] = ["acuado", "encostado", "subida", "mata", "deitado", "guarda"];
const NOME_DO_MOTIVO: Partial<Record<MotivoDoGolpe, string>> = {
  desanimo: "sem coragem", escudo: "no escudão", casco: "no casco", bicada: "bicada de volta", bola: "atropelado", rapina: "rapina", lingua: "linguada",
  segunda: "a segunda flecha", respingo: "pegou de raspão",
};

/** As linhas em cima do golpe: primeiro a vantagem ou a desvantagem, com o motivo que mais pesou, e depois o resto. */
export function porqueDoGolpe(e: Pick<Extract<EventoDoTabuleiro, { tipo: "golpe" }>, "motivos" | "lado">): Array<{ texto: string; cor: string }> {
  const linhas: Array<{ texto: string; cor: string }> = [];
  const bom = e.motivos.find((m) => NOME_DO_LADO[m] && !DE_DESVANTAGEM.includes(m));
  const ruim = e.motivos.find((m) => DE_DESVANTAGEM.includes(m));
  if (e.lado === 1 && bom) linhas.push({ texto: `Vantagem: ${NOME_DO_LADO[bom]}`, cor: "#b8ff8a" });
  else if (e.lado === -1 && ruim) linhas.push({ texto: `Desvantagem: ${NOME_DO_LADO[ruim]}`, cor: "#ffb0a0" });
  else if (bom && ruim) linhas.push({ texto: `Empatou: ${NOME_DO_LADO[bom]} e ${NOME_DO_LADO[ruim]}`, cor: "#ffe9b0" });
  const resto = e.motivos.flatMap((m) => NOME_DO_MOTIVO[m] ?? [])[0];
  if (resto) linhas.push({ texto: `${resto}!`, cor: "#ffe9b0" });
  return linhas;
}
/** Golpe que treme a tela e mostra o número grande. */
const PANCADA = 30;
/** Quanto demora andar uma casa. */
const PASSO_MS = 350;
/** Os inimigos pensam e andam mais depressa: a espera da pessoa é pela vez dos heróis dela. */
const PRESSA_DO_INIMIGO = 0.65;

/** O corpo de cada peça: herói do lado do jogador, vilão ou servo do lado de lá. */
export const corpoDe = (p: Pick<Peca, "especie" | "corpo">): Lutador => p.corpo ?? p.especie;

/** O que a tela sabe de cada peça. A luta já está um lance à frente da animação. */
interface Boneco {
  peca: Peca;
  x: number;
  y: number;
  de: Ponto;
  /** Casas que falta percorrer. */
  caminho: number[];
  partiu: number;
  viagem: number;
  voa: boolean;
  /** Some no chão e sai do outro lado (toupeira) ou vai rolando (tatu). */
  vai: "cavando" | "rolando" | null;
  faz: Movendo;
  desde: number;
  virado: boolean;
  vida: number;
  /** Quando caiu, no relógio da cena. */
  caiu: number | null;
  /** Quem já tinha caído quando a cena abriu não aparece. */
  sumiu: boolean;
  pausa: Pausa | null;
  estados: readonly Estado[];
  casulo: boolean;
  uivo: boolean;
  marcado: boolean;
  /** O vilão está preparando a habilidade. */
  avisou: boolean;
  alvo: string | null;
  /** Quanto o golpe leva o corpo até o alvo. */
  investe: Ponto;
  /** A habilidade que ele está soltando, com os quadros pintados dela (folhas.ts). */
  folha: { id: string; desde: number; avanca: boolean } | null;
}

interface Texto { texto: string; x: number; y: number; desde: number; cor: string; tamanho: number }

/** Quem se pinta por cima de todo mundo ao fim da fila: placa de vida ou, se caiu, o galo/carrossel/nuvem do tombo. */
interface PorCima {
  b: Boneco;
  x: number;
  y: number;
  eTombo: boolean;
  cx: number;
  cy: number;
  giro: number;
  alfa: number;
  t: number;
}

/** Ordem da fila de profundidade, reutilizada nos dois lados da mistura (sem closure nova por quadro). */
const porY = (a: { y: number }, b: { y: number }): number => a.y - b.y;
/** Pontos da coroa do capitão e os traços repetidos de seta/flecha/língua/terra: os mesmos a cada quadro. */
const COROA = [[-15, 8], [-17, -9], [-7, -1], [0, -13], [7, -1], [17, -9], [15, 8]] as const;
const TRACOS_DA_SETA = [[VISUAL.tinta, 11], ["#ff6a52", 6]] as const;
const TRACOS_DA_FLECHA = [[VISUAL.tinta, 8], ["#e9d3a4", 4]] as const;
const TRACOS_DA_LINGUA = [[VISUAL.tinta, 11], ["#e87f8c", 7]] as const;
const TRACOS_DA_TERRA = [["#7a5230", 1], ["#9a6b40", 0.66]] as const;
const PONTOS_DA_PEDRA = [[-10, -4], [-4, -11], [6, -9], [11, 1], [5, 10], [-7, 8]] as const;
/**
 * Opções de pintura reutilizadas quadro a quadro: `desenharMovimento`/`desenharFolha` leem tudo na
 * mesma chamada e não guardam a referência, então o mesmo objeto pode ser preenchido de novo.
 */
const OPC_DO_HEROI: { virado?: boolean; alfa?: number; clarao?: number; densidade?: number; giro?: number } = {};
const OPC_DA_FOLHA: { virado?: boolean; clarao?: number; giro?: number } = {};
/** Fora da parte que a rolagem mostra, não pinta: folga para o corpo, o peão, a placa e o avanço do golpe. */
const MARGEM_BONECO = 240;
/** Folga dos enfeites de pedra/mata/mel em volta do meio da casa (árvore mais larga passa de 60). */
const MARGEM_DO_ENFEITE = 140;

/** Herói desenhado com os movimentos novos ou, enquanto eles não chegam, com o sprite comum. */
const RESERVA: Partial<Record<Movendo, QuadroId>> = {
  andar: "correndo", chega: "correndo", bater: "golpe", poder: "poder", guarda: "defesa", defesa: "defesa", apanhar: "defesa", cair: "tonto", tonto: "tonto", festa: "festa",
};
export function pintarHeroi(
  g: CanvasRenderingContext2D, id: Lutador, faz: Movendo, quadro: number, x: number, y: number, altura: number,
  o: { virado?: boolean; alfa?: number; clarao?: number; densidade?: number; giro?: number } = {},
): void {
  if (desenharMovimento(g, id, faz, quadro, x, y, altura, o)) return;
  desenharBicho(g, id, RESERVA[faz] ?? "parado", x, y, { altura, densidade: o.densidade ?? 1, virado: o.virado, alfa: o.alfa });
}

export function criarCenaTabuleiro(canvas: HTMLCanvasElement, inicial: Luta, o: OpcoesDaCena = {}): CenaTabuleiro {
  const terreno = o.terreno ?? "campo";
  let terra: TerraDeLuta = inicial.terra;
  let arrumando: Arrumando | null = {};
  let bonecos = new Map<string, Boneco>();
  let mel: number[] = [];
  let textos: Texto[] = [];
  let estouros: Array<{ x: number; y: number; desde: number; tamanho: number }> = [];
  let flechas: Array<{ de: Ponto; ate: Ponto; desde: number; dura: number; leva: "flecha" | "pedra" | "frasco" }> = [];
  /** A língua do tamanduá, esticada até quem ela pegou. */
  let lingua: { de: string; ate: string; desde: number } | null = null;
  let faixa: { texto: string; desde: number; cor: string } | null = null;
  let area: { casas: readonly number[]; desde: number } | null = null;
  let vez: string | null = null;
  let acabou = false;
  let relogio = 0;
  let vel = 1;
  let treme = 0;
  /** Pixels reais por unidade do cenário, e quanto a letra cresce em tela pequena. */
  let escala = 1;
  let letra = 1;
  let chao: { imagem: HTMLCanvasElement; chave: number } | null = null;
  /** Casas do jogador na arrumação: só mudam com a terra, não precisam ser filtradas a cada quadro. */
  let casasDoJogador: { terra: TerraDeLuta; lista: number[] } | null = null;
  /** Enfeites de pedra/mata/mel já montados: só mudam quando a terra, o mel ou o contexto mudam. */
  let enfeites: { terra: TerraDeLuta; mel: readonly number[]; g: CanvasRenderingContext2D; lista: ReturnType<typeof enfeitesDoCampo> } | null = null;
  /** Parte visível do cenário (unidades), dada pela rolagem do celular; sem rolagem, o campo inteiro. */
  let visX0 = 0;
  let visX1 = W;
  const naVista = (x: number, margem: number): boolean => x >= visX0 - margem && x <= visX1 + margem;
  /** Arranjos reutilizados a cada quadro para a fila e para quem se pinta por cima. */
  const visiveis: Boneco[] = [];
  const porCima: PorCima[] = [];
  let nPorCima = 0;
  const proximoPorCima = (b: Boneco): PorCima => {
    const s = porCima[nPorCima] ?? (porCima[nPorCima] = { b, x: 0, y: 0, eTombo: false, cx: 0, cy: 0, giro: 0, alfa: 1, t: 0 });
    s.b = b;
    nPorCima++;
    return s;
  };
  let fila: EventoDoTabuleiro[] = [];
  let livreEm = 0;
  let agenda: Array<{ em: number; fazer(): void }> = [];
  /** Quem acabou de soltar a bola de casco ou a língua: o próximo evento é dela. */
  let rolando: string | null = null;
  let puxando: string | null = null;
  let avisar: (() => void) | null = null;
  let mexeu = -Infinity;

  void carregarSprites(inicial.pecas.map(corpoDe));

  const lugar = (casa: number) => centroDaCasa(terra, casa);
  const daqui = (ms: number, fazer: () => void) => agenda.push({ em: relogio + ms, fazer });

  function mostrar(luta: Luta, novo: Arrumando | null = null): void {
    if (luta.terra !== terra) chao = null;
    terra = luta.terra;
    arrumando = novo;
    mel = [...luta.mel];
    void carregarSprites(luta.pecas.map(corpoDe));
    void carregarMovimentos(luta.pecas.map(corpoDe));
    carregarHabilidades(luta.pecas.map(corpoDe));
    bonecos = new Map(luta.pecas.map((p) => [p.id, novoBoneco(p, bonecos.get(p.id)?.desde)]));
  }

  function novoBoneco(p: Peca, desde = relogio - p.casa * 97): Boneco {
    const { x, y } = lugar(p.casa);
    return {
      peca: p, x, y, de: { x, y }, caminho: [], partiu: 0, viagem: 0, voa: false, vai: null,
      faz: "parado", desde, virado: p.time === "inimigo", vida: p.vida, caiu: null, sumiu: p.vida <= 0,
      pausa: p.pausa, estados: p.estados ?? [], casulo: p.casulo > 0, uivo: p.uivo, marcado: p.marcado === true, avisou: false, alvo: null, investe: { x: 0, y: 0 }, folha: null,
    };
  }

  /** No fim do lance, os sinais em cima de cada um são os da luta (um casulo pode segurar mais de um golpe). */
  function acertar(luta: Luta): void {
    for (const p of luta.pecas) {
      const b = bonecos.get(p.id);
      if (b) Object.assign(b, { peca: p, pausa: p.pausa, estados: p.estados ?? [], casulo: p.casulo > 0, uivo: p.uivo, marcado: p.marcado === true });
    }
  }

  const comecarMovimento = (b: Boneco, faz: Movendo) => {
    b.faz = faz;
    b.desde = relogio;
    b.folha = null;
  };
  /** Toca a folha da habilidade. Diz se ela existe: sem folha, quem chama usa o movimento comum. `jaAcerta` pula o preparo. */
  const soltar = (b: Boneco, id: string, jaAcerta = false): boolean => {
    if (!temFolha(id)) return false;
    descansar(b);
    b.folha = { id, desde: relogio - (jaAcerta ? CONTATO_DA_FOLHA : 0), avanca: false };
    return true;
  };
  /** O truque do servo, quando é ele que está valendo neste golpe. */
  const truqueNoGolpe = (e: Extract<EventoDoTabuleiro, { tipo: "golpe" }>, b: Boneco): string | null => {
    const efeito = (qual: string) => fila.slice(0, 3).some((f) => f.tipo === "efeito" && f.peca === e.alvo && f.efeito === qual);
    const vale: Partial<Record<Lutador, boolean>> = {
      marreco: e.motivos.includes("fila"), formiga: e.motivos.includes("fila"), pombo: e.deLonge, morcego: true,
      gamba: e.deLonge, cupim: efeito("roido"),
    };
    const id = corpoDe(b.peca);
    return vale[id] && temFolha(`truque-${id}`) ? `truque-${id}` : null;
  };
  const guarda = (b: Boneco) => b.peca.plano === "proteger" && !arrumando && !acabou;
  const descansar = (b: Boneco) => {
    b.faz = guarda(b) ? "guarda" : "parado";
    b.desde = guarda(b) ? relogio : relogio - b.peca.casa * 97;
  };
  /** Fecha uma caminhada que não terminou na tela (aparelho lento). */
  const chegar = (b: Boneco) => {
    const fim = b.caminho.at(-1);
    if (fim === undefined) return;
    Object.assign(b, lugar(fim));
    b.caminho = [];
  };
  const flutuar = (b: Boneco, texto: string, acima: number, tamanho: number, cor = "#fff", espera = 0) =>
    textos.push({ texto, x: b.x, y: b.y - acima, tamanho, cor, desde: relogio + espera });

  /** Bicada de volta e atropelo acertam na hora: quem bate não precisa ir até o alvo. */
  const naHora = (e: Extract<EventoDoTabuleiro, { tipo: "golpe" }>) => (["bicada", "bola", "respingo"] as const).some((m) => e.motivos.includes(m));
  function acertarNaHora(e: Extract<EventoDoTabuleiro, { tipo: "golpe" }>): number {
    const b = bonecos.get(e.peca)!;
    const alvo = bonecos.get(e.alvo)!;
    if (e.motivos.includes("bicada") && !soltar(b, "jeito-ganso", true)) comecarMovimento(b, "apanhar");
    levar(e, b, alvo, alvo.x < b.x ? -1 : 1);
    return e.motivos.includes("bicada") ? 420 : 320;
  }

  function golpear(e: Extract<EventoDoTabuleiro, { tipo: "golpe" }>): number {
    if (naHora(e)) return acertarNaHora(e);
    const b = bonecos.get(e.peca)!;
    const alvo = bonecos.get(e.alvo)!;
    const quem = corpoDe(b.peca);
    const levou = corpoDe(alvo.peca);
    chegar(b);
    chegar(alvo);
    if (Math.abs(alvo.x - b.x) > 1) b.virado = alvo.x < b.x;
    alvo.virado = !b.virado;
    b.alvo = e.alvo;
    const truque = truqueNoGolpe(e, b);
    comecarMovimento(b, "bater");
    if (truque && soltar(b, truque)) b.folha!.avanca = true;
    const lado = b.virado ? -1 : 1;
    // Para onde ir para a ponta da arma parar no corpo do alvo. Quem vem de cima ou de baixo entra na mesma linha dele.
    b.investe = e.deLonge ? { x: 0, y: 0 } : {
      x: lado * Math.max(-34, Math.abs(alvo.x - b.x) - distanciaDoGolpe(quem, levou)),
      y: (alvo.y - b.y) * 0.8 + (alvo.y < b.y ? 0 : -2),
    };
    let acerta = truque ? CONTATO_DA_FOLHA : contatoMs(quem);
    if (e.deLonge) {
      const de = { x: b.x + lado * 58, y: b.y - 52 };
      const ate = { x: alvo.x - lado * 8, y: alvo.y - ALTURA[levou] * 0.45 };
      const dura = 130 + Math.hypot(ate.x - de.x, ate.y - de.y) * 0.45;
      flechas.push({ de, ate, desde: relogio + acerta, dura, leva: b.peca.time === "jogador" ? "flecha" : b.peca.corpo === "gamba" ? "frasco" : "pedra" });
      acerta += dura;
    }
    daqui(acerta, () => levar(e, b, alvo, lado));
    return b.peca.time === "inimigo" ? acerta + 300 : Math.max(acerta + 400, duraMovimento(quem, "bater") + 60);
  }

  /** O instante do contato: número, faísca, clarão e som. */
  function levar(e: Extract<EventoDoTabuleiro, { tipo: "golpe" }>, b: Boneco, alvo: Boneco, lado: number): void {
    const levou = corpoDe(alvo.peca);
    const forte = e.dano >= PANCADA;
    b.uivo = false;
    alvo.vida = e.vida;
    alvo.marcado = false;
    if (e.motivos.includes("casulo")) alvo.casulo = false;
    comecarMovimento(alvo, "apanhar");
    // Quem se defende com o corpo mostra como: o casco da Cafuné e o escudão do rinoceronte.
    if (e.motivos.includes("casco")) soltar(alvo, "jeito-tatu", true);
    if (e.motivos.includes("escudo")) soltar(alvo, "truque-rinoceronte", true);
    estouros.push({
      x: alvo.x - lado * meioCorpo(levou) * 0.55, y: alvo.y - (e.deLonge ? ALTURA[levou] * 0.45 : alturaDaBatida(corpoDe(b.peca))),
      desde: relogio, tamanho: forte ? 1.35 : 1,
    });
    if (forte) treme = relogio + 160;
    flutuar(alvo, e.dano ? `-${e.dano}` : "fofo!", 98, forte ? 40 : 30, forte ? "#ffd34d" : "#fff");
    if (e.dano) porqueDoGolpe(e).forEach(({ texto, cor }, i) => flutuar(alvo, texto, 134 + i * 22, 19, cor, 60));
    o.aoContar?.(e);
  }

  /** Começa a mostrar o evento e diz quanto ele demora, em ms. */
  function comecar(e: EventoDoTabuleiro): number {
    if (e.tipo === "golpe") return golpear(e);
    o.aoContar?.(e);
    if (e.tipo === "rodada") {
      faixa = { texto: `Rodada ${e.rodada} de ${RODADAS}`, desde: relogio, cor: "#fff3d6" };
      return 700;
    }
    if (e.tipo === "fim") {
      vez = null;
      acabou = true;
      for (const b of bonecos.values()) if (b.caiu === null && !b.sumiu) comecarMovimento(b, (b.peca.time === "jogador") === e.fim.venceu ? "festa" : "tonto");
      faixa = { texto: e.fim.venceu ? "Vitória!" : "Ai, ai, ai…", desde: relogio, cor: "#ffd34d" };
      return 2_200;
    }
    if (e.tipo === "chegou") {
      const novo = novoBoneco(e.quem, relogio);
      const { x, y } = novo;
      Object.assign(novo, { x: W + 90, de: { x: W + 90, y }, caminho: [e.quem.casa], partiu: relogio, viagem: 700, faz: "andar" });
      void carregarMovimentos([corpoDe(e.quem)]);
      bonecos.set(e.peca, novo);
      const chamou = [...bonecos.values()].find((p) => p.peca.corpo === "tamandua" && p.caiu === null && !p.sumiu);
      if (chamou) soltar(chamou, "jeito-tamandua");
      faixa = { texto: `Chegou mais ${VILOES.tamandua.servos[0]}!`, desde: relogio, cor: "#ff9b88" };
      textos.push({ texto: "mais uma!", x, y: y - 100, tamanho: 22, cor: "#ffb0a0", desde: relogio + 600 });
      return 760;
    }
    const b = bonecos.get(e.peca)!;
    const nosso = b.peca.time === "jogador";
    const vilao = eVilao(b.peca.corpo) ? VILOES[b.peca.corpo] : null;
    switch (e.tipo) {
      case "vez":
        rolando = null;
        vez = e.peca;
        b.alvo = null;
        return nosso ? 170 : 60;
      case "anda":
        chegar(b);
        Object.assign(b, { de: { x: b.x, y: b.y }, caminho: e.caminho, partiu: relogio, voa: e.voando,
          vai: e.cavando ? "cavando" : rolando === e.peca ? "rolando" : null,
          viagem: e.voando ? 780 : e.cavando ? 1_100 : 60 + e.caminho.length * (rolando === e.peca ? 130 : PASSO_MS * (nosso ? 1 : PRESSA_DO_INIMIGO)),
        });
        rolando = null;
        if (e.cavando) flutuar(b, "tchau!", 70, 24, "#e9dcc2");
        comecarMovimento(b, "andar");
        return b.viagem + 60;
      case "caiu":
        b.caiu = relogio;
        flutuar(b, nosso ? "ai, ai, ai…" : "nocaute!", 80, 24);
        if (b.peca.capitao) faixa = { texto: `${vilao ? `O ${vilao.bicho.toLowerCase()}` : "O chefe deles"} caiu! Falta a turma dele`, desde: relogio, cor: "#ffd34d" };
        return DERROTA.espera;
      case "cura":
        b.vida = e.vida;
        flutuar(b, `+${e.pontos}`, 98, 28, "#b8ff8a");
        return 260;
      case "poder": {
        const pintada = soltar(b, `poder-${corpoDe(b.peca)}`);
        if (!pintada) comecarMovimento(b, "poder");
        b.avisou = false;
        if (b.peca.corpo === "tatu") rolando = b.peca.id;
        if (b.peca.corpo === "tamandua") puxando = b.peca.id;
        faixa = { texto: `${vilao ? vilao.poder.nome : HEROIS[b.peca.especie].poder}!`, desde: relogio, cor: nosso ? "#ffd34d" : "#ff9b88" };
        area = { casas: e.casas, desde: relogio + (pintada ? CONTATO_DA_FOLHA : 100) };
        daqui(pintada ? CONTATO_DA_FOLHA : 0, () => { treme = relogio + 200; });
        return 850;
      }
      case "habilidade": {
        const { nome } = SOLTAS[e.habilidade];
        faixa = { texto: `${nome}!`, desde: relogio, cor: nosso ? "#ffd34d" : "#ff9b88" };
        const pintada = soltar(b, e.habilidade);
        area = { casas: [bonecos.get(e.alvo)!.peca.casa], desde: relogio + (pintada ? CONTATO_DA_FOLHA : 0) };
        return pintada ? CONTATO_DA_FOLHA + 60 : 520;
      }
      case "empurrado":
        chegar(b);
        // Empurrão é seco; a língua traz de longe.
        if (puxando) lingua = { de: puxando, ate: e.peca, desde: relogio };
        Object.assign(b, { de: { x: b.x, y: b.y }, caminho: [e.casa], partiu: relogio + (puxando ? 260 : 0), viagem: puxando ? 480 : 220, voa: false, vai: null });
        if (puxando) {
          puxando = null;
          comecarMovimento(b, "tonto");
          return 800;
        }
        comecarMovimento(b, "apanhar");
        return 280;
      case "quebrou":
        // Cada pedra cai quando ele chega nela, correndo.
        for (const casa of e.casas) daqui((distancia(casaNoPonto(b, terra) ?? casa, casa) - 0.6) * PASSO_MS, () => {
          const { x, y } = lugar(casa);
          terra = { ...terra, pedra: terra.pedra.filter((c) => c !== casa) };
          estouros.push({ x, y: y - 24, desde: relogio, tamanho: 1.7 });
          textos.push({ texto: "crac!", x, y: y - 70, tamanho: 30, cor: "#e9dcc2", desde: relogio });
          treme = relogio + 200;
        });
        return 0;
      case "comeu":
        mel = mel.filter((casa) => casa !== e.casa);
        flutuar(b, "nota dez!", 130, 24, "#ffd34d");
        comecarMovimento(b, "festa");
        daqui(700, () => { if (b.faz === "festa") descansar(b); });
        return 720;
      case "efeito":
        if (e.efeito === "casulo") b.casulo = true;
        else if (e.efeito === "uivo") b.uivo = true;
        else if (e.efeito === "recado") b.marcado = true;
        else if (e.efeito === "roido") flutuar(b, "arma roída!", 134, 20, "#ffb0a0", 260);
        else if (e.efeito === "tonto" || e.efeito === "sono" || e.efeito === "medo") b.pausa = e.efeito;
        else {
          b.estados = [...b.estados, e.efeito];
          flutuar(b, NOME_DO_ESTADO[e.efeito], 112, 22, nosso ? "#ffb0a0" : "#ffe27a", 120);
          return 260;
        }
        return 90;
      case "avisou":
        b.avisou = true;
        return 420;
      case "roubou":
        flutuar(b, "peguei um grito!", 172, 24, "#ffb0a0");
        faixa = { texto: "O urubu roubou um grito seu!", desde: relogio, cor: "#ff9b88" };
        return 700;
      case "perdeuVez":
        b.pausa = null;
        flutuar(b, PERDEU_A_VEZ[e.motivo], 90, 21, "#ffe27a");
        comecarMovimento(b, e.motivo === "mel" ? "festa" : "tonto");
        daqui(1_080, () => descansar(b));
        if (e.motivo === "mel") {
          const longeDele = (casa: number) => Math.hypot(lugar(casa).x - b.x, lugar(casa).y - b.y);
          const pote = [...mel].sort((a, c) => longeDele(a) - longeDele(c))[0];
          mel = mel.filter((casa) => casa !== pote);
        }
        return 1_140;
    }
  }

  function passarTempo(dt: number): void {
    relogio += dt * vel;
    // Sem nada pronto (o comum), nem toca na agenda; com algo pronto, separa no lugar e só então roda.
    let haPronto = false;
    for (const a of agenda) if (a.em <= relogio) { haPronto = true; break; }
    if (haPronto) {
      let ficam = 0;
      const prontos: typeof agenda = [];
      for (let r = 0; r < agenda.length; r++) {
        const a = agenda[r]!;
        if (a.em <= relogio) prontos.push(a);
        else agenda[ficam++] = a;
      }
      agenda.length = ficam;
      for (const a of prontos) a.fazer();
    }
    if (relogio < livreEm) return;
    const proximo = fila.shift();
    if (proximo) livreEm = relogio + comecar(proximo);
    else if (avisar) {
      const pronto = avisar;
      avisar = null;
      pronto();
    }
  }

  // ── Bichos ──

  function pintarBoneco(q: Tique, b: Boneco): void {
    const g = q.ctx;
    const id = corpoDe(b.peca);
    const nosso = b.peca.time === "jogador";
    const altura = ALTURA[id];
    const passou = relogio - b.desde;
    let { x, y } = b;
    let pulo = 0;
    /** 0 = em pé no chão, 1 = todo dentro do buraco. */
    let fundo = 0;
    let giro = 0;
    if (b.caminho.length) {
      const k = Math.min(1, Math.max(0, (relogio - b.partiu) / b.viagem));
      const i = Math.min(b.caminho.length - 1, Math.floor(k * b.caminho.length));
      const f = k * b.caminho.length - i;
      const antes = i ? lugar(b.caminho[i - 1]!) : b.de;
      const depois = lugar(b.caminho[i]!);
      x = b.x = antes.x + (depois.x - antes.x) * f;
      y = b.y = antes.y + (depois.y - antes.y) * f;
      if (b.voa) pulo = Math.sin(f * Math.PI) * 150;
      if (b.vai === "rolando") giro = k * Math.PI * 2 * Math.max(1, Math.round(b.caminho.length / 2));
      if (b.vai === "cavando") { // desce onde estava, some e brota do outro lado
        fundo = k < 0.35 ? k / 0.35 : k > 0.65 ? (1 - k) / 0.35 : 1;
        if (k < 0.5) { x = b.de.x; y = b.de.y; } else { x = depois.x; y = depois.y; }
        b.x = x;
        b.y = y;
      }
      if (Math.abs(depois.x - antes.x) > 4 && b.faz === "andar") b.virado = depois.x < antes.x;
      if (k >= 1) {
        b.caminho = [];
        b.vai = null;
        b.virado = !nosso;
        if (b.faz === "andar") descansar(b);
      }
    }

    if (b.caiu !== null) return pintarTombo(q, b);

    if (b.folha && relogio - b.folha.desde >= DURA_A_FOLHA) b.folha = null;
    let faz = b.faz;
    let t = relogio - b.desde;
    if (faz !== "parado" && faz !== "andar" && faz !== "festa" && faz !== "tonto" && faz !== "defesa" && passou > duraMovimento(id, faz)) {
      if (faz === "guarda") comecarMovimento(b, "defesa");
      else descansar(b);
      faz = b.faz;
      t = relogio - b.desde;
    }
    if (faz === "defesa" && !guarda(b)) descansar(b);
    if (faz === "parado" && b.pausa === "tonto") faz = "tonto";
    let quadro = q.calmo && faz !== "bater" ? 0 : quadroEm(id, faz, t);
    let clarao = 0;
    if (faz === "bater" || b.folha?.avanca) {
      // Com o truque pintado, o corpo chega junto com o quadro que acerta.
      const k = avancoDoGolpe(id, b.folha ? relogio - b.folha.desde - CONTATO_DA_FOLHA + contatoMs(id) : t);
      x += b.investe.x * k;
      y += b.investe.y * k;
    }
    if (faz === "apanhar") {
      clarao = Math.max(0, 0.5 - t / 200);
      x += (b.virado ? 1 : -1) * 9 * Math.sin(Math.min(1, t / 240) * Math.PI);
      if (guarda(b)) [faz, quadro] = ["defesa", 0];
    }
    // Primeiro passo e parada: quadros de passagem entre ficar em pé e correr.
    if (faz === "andar" && !b.voa && !q.calmo) {
      const falta = b.viagem - (relogio - b.partiu);
      const beira = Math.min(t, falta);
      if (beira < 80) [faz, quadro] = ["chega", quadroEm(id, "chega", Math.max(0, beira))];
    }

    // Daqui em diante é só desenho: fora da parte visível, pula peão, corpo, casulo e placa.
    // O estado (caminho, folha vencida, virado, descansar) já foi resolvido acima neste quadro.
    if (!naVista(x, MARGEM_BONECO)) return;

    peao(g, b.x, b.y, nosso, b.peca.capitao, vez === b.peca.id && !arrumando ? relogio : null);
    if (fundo > 0) {
      g.save();
      g.beginPath();
      g.rect(x - altura, y - altura * 1.6, altura * 2, altura * 1.6 + 6);
      g.clip();
      // A toupeira mergulha de cabeça e sai pulando do outro lado.
      const mergulha = (relogio - b.partiu) / b.viagem < 0.5;
      OPC_DA_FOLHA.virado = b.virado;
      OPC_DA_FOLHA.clarao = 0;
      OPC_DA_FOLHA.giro = 0;
      if (!desenharFolha(g, "truque-toupeira", mergulha ? 2 : 3, x, y + 4 + fundo * altura * 1.1, altura, OPC_DA_FOLHA)) {
        OPC_DO_HEROI.virado = b.virado;
        OPC_DO_HEROI.alfa = 1;
        OPC_DO_HEROI.clarao = 0;
        OPC_DO_HEROI.densidade = escala;
        OPC_DO_HEROI.giro = 0;
        pintarHeroi(g, id, "parado", 0, x, y + 4 + fundo * altura * 1.1, altura, OPC_DO_HEROI);
      }
      g.restore();
      monteDeTerra(g, x, y + 4, altura * 0.42, q.calmo ? 0 : relogio);
      return;
    }
    // Rolando, ela é a bola de casco da folha. Soltando habilidade, vale a folha dela. No resto, o movimento comum.
    const folha = b.vai === "rolando" ? "poder-tatu" : b.folha?.id;
    const naFolha = b.vai === "rolando" || q.calmo || !b.folha ? FOLHA.contato : quadroDaFolha(relogio - b.folha.desde);
    OPC_DA_FOLHA.virado = b.virado;
    OPC_DA_FOLHA.clarao = clarao;
    OPC_DA_FOLHA.giro = giro;
    const pintouNaFolha = folha ? desenharFolha(g, folha, naFolha, x, y + 4 - pulo, altura, OPC_DA_FOLHA) : false;
    if (!pintouNaFolha) {
      OPC_DO_HEROI.virado = b.virado;
      OPC_DO_HEROI.alfa = 1;
      OPC_DO_HEROI.clarao = clarao;
      OPC_DO_HEROI.densidade = escala;
      OPC_DO_HEROI.giro = giro;
      pintarHeroi(g, id, faz, quadro, x, y + 4 - pulo, altura, OPC_DO_HEROI);
    }
    if (b.casulo) {
      g.beginPath();
      g.ellipse(x, y - altura * 0.42, altura * 0.56, altura * 0.6, 0, 0, Math.PI * 2);
      g.fillStyle = "#ffffff55";
      g.fill();
      g.strokeStyle = "#fffdf4";
      g.lineWidth = 5;
      g.setLineDash([14, 8]);
      g.stroke();
      g.setLineDash([]);
    }
    if (!acabou) {
      const s = proximoPorCima(b);
      s.x = x;
      s.eTombo = false;
    }
  }

  /** Barra de vida, coroa do capitão e o que está acontecendo com ele. */
  function pintarPlaca(g: CanvasRenderingContext2D, b: Boneco, x: number): void {
    const id = corpoDe(b.peca);
    const largo = 62 * Math.min(1.25, letra);
    const alto = 11 * letra;
    const topo = b.y - ALTURA[id] - 18 - (id === "lobo" ? 14 : 0);
    g.beginPath();
    g.roundRect(x - largo / 2, topo, largo, alto, 5);
    g.fillStyle = VISUAL.tinta;
    g.fill();
    const parte = b.vida / b.peca.vidaMax;
    if (parte > 0) {
      g.beginPath();
      g.roundRect(x - largo / 2 + 2, topo + 2, (largo - 4) * Math.min(1, parte), alto - 4, 4);
      g.fillStyle = b.peca.time === "jogador" ? "#7bcf46" : "#ef6a54";
      g.fill();
    }
    if (b.peca.capitao) {
      g.save();
      g.translate(x, topo - 12);
      g.beginPath();
      for (const [px, py] of COROA) g.lineTo(px, py);
      g.closePath();
      g.fillStyle = "#ffd34d";
      g.fill();
      g.strokeStyle = VISUAL.tinta;
      g.lineWidth = 3;
      g.stroke();
      g.restore();
    }
    const recado = b.pausa ? NOME_DA_PAUSA[b.pausa] : b.estados[0] ? NOME_DO_ESTADO[b.estados[0]] : b.uivo ? "auu!" : b.avisou && eVilao(b.peca.corpo) ? VILOES[b.peca.corpo].aviso : b.marcado ? "marcado!" : null;
    if (recado) letreiro(g, recado, x, topo - (b.peca.capitao ? 38 : 14), 19 * letra, b.pausa ? "#ffe27a" : "#ffb0a0");
  }

  /** Os efeitos ficam por cima de todo mundo, para nunca sumirem no aperto. */
  function pintarTombo(q: Tique, b: Boneco): void {
    const g = q.ctx;
    const id = corpoDe(b.peca);
    const { x, y } = b;
    const passou = relogio - b.caiu!;
    // Quem está no chão quando a luta acaba fica para a foto.
    if (!acabou && passou >= DERROTA.fim) b.sumiu = true;
    if (b.sumiu) return;
    if (!naVista(x, MARGEM_BONECO)) return;
    const t = acabou ? Math.min(passou, DERROTA.some - 100) : passou;
    const girando = q.calmo ? 1_400 : passou;
    const alfa = Math.max(0, 1 - Math.max(0, t - DERROTA.some) / 260);
    const caindo = duraMovimento(id, "cair") - 90;
    const cabeca = cabecaDoTonto(id);
    const cx = x + cabeca.x * (b.virado ? -1 : 1);
    const cy = y + 4 + cabeca.y;
    if (alfa > 0) {
      sombra(g, x, y + 4, 44, 14, 0.3 * alfa);
      g.save();
      g.globalAlpha = alfa;
      carrossel(g, b.peca.especie, cx, cy, girando, false, 1.2);
      bandeirinha(g, x, y + 4, girando, b.virado, 1.1);
      g.restore();
      const cai = passou < caindo;
      OPC_DO_HEROI.virado = b.virado;
      OPC_DO_HEROI.alfa = alfa;
      OPC_DO_HEROI.clarao = 0;
      OPC_DO_HEROI.densidade = escala;
      OPC_DO_HEROI.giro = 0;
      pintarHeroi(g, id, cai ? "cair" : "tonto", cai ? quadroEm(id, "cair", passou + 90) : q.calmo ? 0 : quadroEm(id, "tonto", passou - caindo), x, y + 4, ALTURA[id], OPC_DO_HEROI);
    }
    const s = proximoPorCima(b);
    s.x = x;
    s.y = y;
    s.eTombo = true;
    s.cx = cx;
    s.cy = cy;
    s.giro = girando;
    s.alfa = alfa;
    s.t = t;
  }

  // ── Por cima do campo ──

  function pintarSeta(g: CanvasRenderingContext2D, s: Seta, sozinha: boolean): void {
    const a = lugar(s.de);
    const b = lugar(s.para);
    const deX = a.x - 8;
    const deY = a.y - 56;
    const ateX = b.x + 14;
    const ateY = b.y - 62;
    const mx = (deX + ateX) / 2;
    const my = Math.min(deY, ateY) - 46;
    const giro = Math.atan2(ateY - my, ateX - mx);
    const forca = sozinha ? 1 : s.bate ? 0.85 : 0.6;
    g.save();
    g.lineCap = "round";
    for (const [cor, l] of TRACOS_DA_SETA) {
      const contorno = l === 11;
      g.setLineDash(contorno ? [] : [12, 11]);
      g.lineDashOffset = -relogio / 30;
      g.globalAlpha = contorno ? forca * 0.55 : forca;
      g.strokeStyle = cor;
      g.lineWidth = l;
      g.beginPath();
      g.moveTo(deX, deY);
      g.quadraticCurveTo(mx, my, ateX - Math.cos(giro) * 26, ateY - Math.sin(giro) * 26);
      g.stroke();
    }
    g.setLineDash([]);
    g.translate(ateX, ateY);
    g.rotate(giro);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-30, -15);
    g.lineTo(-30, 15);
    g.closePath();
    g.fillStyle = "#ff6a52";
    g.fill();
    g.strokeStyle = VISUAL.tinta;
    g.lineWidth = 3;
    g.stroke();
    g.restore();
  }

  function pintarFlechas(g: CanvasRenderingContext2D): void {
    let ficam = 0;
    for (let r = 0; r < flechas.length; r++) {
      const f = flechas[r]!;
      if (relogio < f.desde + f.dura) flechas[ficam++] = f;
    }
    flechas.length = ficam;
    for (const f of flechas) {
      const k = (relogio - f.desde) / f.dura;
      if (k < 0) continue;
      g.save();
      g.translate(f.de.x + (f.ate.x - f.de.x) * k, f.de.y + (f.ate.y - f.de.y) * k - Math.sin(k * Math.PI) * 50);
      g.rotate(Math.atan2(f.ate.y - f.de.y - Math.cos(k * Math.PI) * 150, f.ate.x - f.de.x));
      if (f.leva === "frasco") { // o perfume do gambá
        g.rotate(relogio / 90);
        g.strokeStyle = VISUAL.tinta;
        g.lineWidth = 3;
        g.fillStyle = "#a9cf5b";
        g.beginPath();
        g.arc(0, 4, 11, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = "#b98a52";
        g.fillRect(-4, -15, 8, 9);
        g.strokeRect(-4, -15, 8, 9);
        g.restore();
        continue;
      }
      if (f.leva === "pedra") { // estilingue do urubu e do pombo
        g.rotate(relogio / 70);
        g.beginPath();
        for (const [px, py] of PONTOS_DA_PEDRA) g.lineTo(px, py);
        g.closePath();
        g.fillStyle = "#a49c90";
        g.fill();
        g.strokeStyle = VISUAL.tinta;
        g.lineWidth = 3.5;
        g.stroke();
        g.restore();
        continue;
      }
      g.lineCap = "round";
      for (const [cor, l] of TRACOS_DA_FLECHA) {
        g.strokeStyle = cor;
        g.lineWidth = l;
        g.beginPath();
        g.moveTo(-26, 0);
        g.lineTo(12, 0);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(22, 0);
      g.lineTo(6, -8);
      g.lineTo(6, 8);
      g.closePath();
      g.fillStyle = "#dfe6ee";
      g.fill();
      g.strokeStyle = VISUAL.tinta;
      g.lineWidth = 2.5;
      g.stroke();
      g.restore();
    }
  }

  /** A língua sai da boca do tamanduá, gruda no herói e volta com ele. */
  function pintarLingua(g: CanvasRenderingContext2D): void {
    const k = lingua ? (relogio - lingua.desde) / 760 : 1;
    const dele = lingua ? bonecos.get(lingua.de) : undefined;
    const pego = lingua ? bonecos.get(lingua.ate) : undefined;
    if (k >= 1 || !dele || !pego) return void (lingua = null);
    const lado = dele.virado ? -1 : 1;
    const altura = ALTURA[corpoDe(dele.peca)];
    const bocaX = dele.x + lado * altura * 0.52;
    const bocaY = dele.y - altura * 0.74;
    const vai = Math.min(1, k / 0.32);
    const pontaX = bocaX + (pego.x - bocaX) * vai;
    const pontaY = bocaY + (pego.y - 50 - bocaY) * vai;
    g.save();
    g.lineCap = "round";
    for (const [cor, l] of TRACOS_DA_LINGUA) {
      g.strokeStyle = cor;
      g.lineWidth = l;
      g.beginPath();
      g.moveTo(bocaX, bocaY);
      g.quadraticCurveTo((bocaX + pontaX) / 2, Math.max(bocaY, pontaY) + 22 * Math.sin(k * 9), pontaX, pontaY);
      g.stroke();
    }
    g.restore();
  }

  function pintarCasas(g: CanvasRenderingContext2D, casas: readonly number[], cor: string, traco = 0): void {
    for (const casa of casas) {
      const { x, y } = lugar(casa);
      hexagono(g, x, y, RAIO - 5);
      if (traco) {
        g.strokeStyle = cor;
        g.lineWidth = traco;
        g.stroke();
      } else {
        g.fillStyle = cor;
        g.fill();
      }
    }
  }

  /** No celular o campo é mais largo que a tela: a vista acompanha quem está agindo. */
  function seguir(calmo: boolean): void {
    const caixa = o.rolagem;
    if (!caixa || arrumando || performance.now() - mexeu < 2_500) return;
    const sobra = caixa.scrollWidth - caixa.clientWidth;
    const b = vez ? bonecos.get(vez) : undefined;
    if (sobra < 4 || !b) return;
    const alvo = b.alvo ? bonecos.get(b.alvo) : undefined;
    const meio = alvo ? (b.x + alvo.x) / 2 : b.x;
    const quer = Math.min(sobra, Math.max(0, (meio / W) * caixa.scrollWidth - caixa.clientWidth / 2));
    const falta = quer - caixa.scrollLeft;
    if (Math.abs(falta) > 2) caixa.scrollLeft += calmo ? falta : falta > 0 ? Math.ceil(falta * 0.12) : Math.floor(falta * 0.12);
  }
  const segurou = () => { mexeu = performance.now(); };
  o.rolagem?.addEventListener("pointerdown", segurou);
  o.rolagem?.addEventListener("wheel", segurou, { passive: true });

  function desenhar(q: Tique): void {
    passarTempo(q.dt);
    // A câmera anda antes de pintar: assim o recorte abaixo já é o lugar que este quadro vai mostrar.
    seguir(q.calmo);
    const caixaDaRolagem = o.rolagem;
    if (caixaDaRolagem && caixaDaRolagem.scrollWidth > caixaDaRolagem.clientWidth + 4) {
      visX0 = (caixaDaRolagem.scrollLeft / caixaDaRolagem.scrollWidth) * W;
      visX1 = visX0 + (caixaDaRolagem.clientWidth / caixaDaRolagem.scrollWidth) * W;
    } else {
      visX0 = 0;
      visX1 = W;
    }
    const g = q.ctx;
    escala = canvas.width / W;
    letra = Math.max(1, Math.min(1.7, 860 / q.largura));
    if (chao?.chave !== canvas.width) chao = { imagem: pintarCampo(terra, terreno, canvas.width), chave: canvas.width };
    g.setTransform(escala, 0, 0, escala, 0, 0);
    if (treme > relogio && !q.calmo) g.translate(Math.sin(relogio) * 4, Math.cos(relogio * 1.3) * 3);
    g.drawImage(chao.imagem, 0, 0, W, H);
    bandeirasDosLados(g, q.calmo ? 0 : q.t, visX0, visX1);

    if (arrumando) {
      if (arrumando.porNoCampo) {
        const brilho = q.calmo ? 0.26 : 0.22 + Math.sin(q.t / 260) * 0.1;
        if (!casasDoJogador || casasDoJogador.terra !== terra) {
          casasDoJogador = { terra, lista: TODAS_AS_CASAS.filter((c) => casaDoJogador(terra, c)) };
        }
        pintarCasas(g, casasDoJogador.lista, `rgba(255, 243, 160, ${brilho})`);
      }
      if (arrumando.alcance) pintarCasas(g, arrumando.alcance, "#ffffff3a");
      if (arrumando.escolhida != null) pintarCasas(g, [arrumando.escolhida], "#fff3a0", 6);
    } else {
      const k = area ? (relogio - area.desde) / 900 : 1;
      if (area && k >= 0 && k < 1) pintarCasas(g, area.casas, `rgba(255, 214, 77, ${0.55 * (1 - k)})`);
      const alvo = vez ? bonecos.get(vez)?.alvo : null;
      const mira = alvo ? bonecos.get(alvo) : undefined;
      if (mira && mira.vida > 0) {
        hexagono(g, mira.x, mira.y, RAIO - 5);
        g.strokeStyle = "#ff5a43";
        g.lineWidth = 5;
        g.stroke();
      }
    }

    // Fila de profundidade sem montar lista nova por quadro: enfeites (já ordenados uma vez só) e
    // bonecos (ordenados no arranjo reutilizado) se misturam pelo y, enfeite primeiro no empate —
    // a mesma ordem de antes. Quem está fora da vista não é pintado (o estado dele já foi resolvido).
    nPorCima = 0;
    if (!enfeites || enfeites.terra !== terra || enfeites.mel !== mel || enfeites.g !== g) {
      enfeites = { terra, mel, g, lista: enfeitesDoCampo(g, terra, terreno, mel).sort(porY) };
    }
    const listaDeEnfeites = enfeites.lista;
    visiveis.length = 0;
    for (const b of bonecos.values()) if (!b.sumiu) visiveis.push(b);
    visiveis.sort(porY);
    let iEnfeite = 0;
    let iVisivel = 0;
    while (iEnfeite < listaDeEnfeites.length || iVisivel < visiveis.length) {
      const enfeite = iEnfeite < listaDeEnfeites.length ? listaDeEnfeites[iEnfeite] : null;
      const visivel = iVisivel < visiveis.length ? visiveis[iVisivel] : null;
      if (enfeite && (!visivel || enfeite.y <= visivel.y)) {
        iEnfeite++;
        if (enfeite.x === undefined || naVista(enfeite.x, MARGEM_DO_ENFEITE)) enfeite.pintar();
      } else if (visivel) {
        iVisivel++;
        pintarBoneco(q, visivel);
      }
    }
    for (let i = 0; i < nPorCima; i++) {
      const s = porCima[i]!;
      if (s.eTombo) {
        g.save();
        g.globalAlpha = s.alfa;
        galo(g, s.cx, s.cy, s.giro, s.b.virado, 1.15);
        carrossel(g, s.b.peca.especie, s.cx, s.cy, s.giro, true, 1.2);
        g.restore();
        nuvemDeSaida(g, s.x, s.y, s.t);
      } else {
        pintarPlaca(g, s.b, s.x);
      }
    }
    if (!q.calmo) arDoCampo(g, terreno, q.t, visX0, visX1);
    const setas = arrumando?.setas ?? [];
    for (const s of setas) pintarSeta(g, s, setas.length === 1);
    pintarFlechas(g);
    pintarLingua(g);

    let ficamEstouros = 0;
    for (let r = 0; r < estouros.length; r++) {
      const e = estouros[r]!;
      if (relogio - e.desde < 260) estouros[ficamEstouros++] = e;
    }
    estouros.length = ficamEstouros;
    for (const e of estouros) estouro(g, e.x, e.y, e.tamanho, (relogio - e.desde) / 260);
    let ficamTextos = 0;
    for (let r = 0; r < textos.length; r++) {
      const n = textos[r]!;
      if (relogio - n.desde < 1_100) textos[ficamTextos++] = n;
    }
    textos.length = ficamTextos;
    for (const n of textos) {
      const k = (relogio - n.desde) / 1_100;
      if (k < 0) continue;
      g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      letreiro(g, n.texto, n.x, n.y - k * 40, n.tamanho * letra * (k < 0.12 ? 0.7 + k * 4 : 1.15), n.cor);
      g.globalAlpha = 1;
    }
    if (faixa) {
      const k = (relogio - faixa.desde) / 1_300;
      if (k < 1) {
        const alto = Math.min(76, 58 * letra);
        // No celular só um pedaço do campo aparece: o nome fica no meio do que se vê.
        const caixa = o.rolagem;
        const meio = caixa && caixa.scrollWidth > caixa.clientWidth + 4 ? ((caixa.scrollLeft + caixa.clientWidth / 2) / caixa.scrollWidth) * W : W / 2;
        g.globalAlpha = Math.min(1, k * 8, (1 - k) * 5);
        g.fillStyle = "#2a180dcc";
        g.fillRect(0, H - alto - 8, W, alto);
        letreiro(g, faixa.texto, meio, H - 8 - alto / 2, 30 * letra, faixa.cor);
        g.globalAlpha = 1;
      }
    }
  }

  const noCenario = (x: number, y: number) => casaNoPonto({ x: (x / canvas.clientWidth) * W, y: (y / canvas.clientHeight) * H }, terra);
  const palco = criarPalco(canvas, {
    aoTocar(x, y) {
      const casa = noCenario(x, y);
      if (casa !== null) o.aoTocar?.(casa);
    },
    temAlgo: (x, y) => Boolean(o.aoTocar) && noCenario(x, y) !== null,
    desenhar,
  });

  mostrar(inicial);
  return {
    mostrar,
    contar(eventos, luta) {
      fila.push(...eventos);
      return new Promise((pronto) => {
        const antes = avisar;
        avisar = () => { antes?.(); acertar(luta); pronto(); };
      });
    },
    velocidade(vezes) { vel = vezes; },
    destruir() {
      palco.destruir();
      o.rolagem?.removeEventListener("pointerdown", segurou);
      o.rolagem?.removeEventListener("wheel", segurou);
      fila = [];
      avisar?.();
      avisar = null;
    },
  };
}

/** Terra revirada onde a toupeira entra ou sai. */
function monteDeTerra(g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number): void {
  g.save();
  g.strokeStyle = VISUAL.tinta;
  g.lineWidth = 3;
  for (const [cor, k] of TRACOS_DA_TERRA) {
    g.beginPath();
    g.ellipse(x, y, r * k, r * 0.34 * k, 0, Math.PI, 0);
    g.quadraticCurveTo(x, y + r * 0.3 * k, x - r * k, y);
    g.fillStyle = cor;
    g.fill();
    if (k === 1) g.stroke();
  }
  g.fillStyle = "#7a5230";
  for (let i = 0; i < 6; i++) {
    const k = (t / 420 + i / 6) % 1;
    g.beginPath();
    g.arc(x + (i - 2.5) * r * 0.34 * (0.5 + k), y - Math.sin(k * Math.PI) * r * 0.9, 4 * (1 - k * 0.5), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** Estrela do impacto: abre rápido e some. */
function estouro(g: CanvasRenderingContext2D, x: number, y: number, tamanho: number, k: number): void {
  const r = (16 + 22 * Math.sqrt(k)) * tamanho;
  g.save();
  g.translate(x, y);
  g.rotate(0.3);
  g.globalAlpha = 1 - k * k;
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const m = i % 2 ? 0.45 : i % 4 ? 0.8 : 1.1;
    g.lineTo(Math.cos(a) * r * m, Math.sin(a) * r * m);
  }
  g.closePath();
  g.fillStyle = "#fff6c9";
  g.fill();
  g.lineJoin = "round";
  g.lineWidth = 3;
  g.strokeStyle = "#ff9d2e";
  g.stroke();
  g.lineCap = "round";
  g.strokeStyle = "#fffdf0";
  g.lineWidth = 4 * (1 - k);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + 0.4;
    g.beginPath();
    g.moveTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2);
    g.lineTo(Math.cos(a) * r * (1.35 + k * 0.5), Math.sin(a) * r * (1.35 + k * 0.5));
    g.stroke();
  }
  g.restore();
}

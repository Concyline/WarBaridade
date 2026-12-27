/**
 * Tabuleiro dos heróis: a luta que joga sozinha. TypeScript puro: sem DOM, Canvas ou React.
 *
 * O jogador escolhe quem luta, a casa e o plano de cada um; na luta, só dá gritos.
 *
 *   const luta = criarLuta(terra, bando);
 *   while (!luta.fim) {
 *     for (const evento of proximoLance(luta)) ...            // animação e som
 *     gritar(luta, { tipo: "poder", heroi: "galinha" });      // clique do jogador, entre dois lances
 *   }
 *
 * Determinismo: golpe e habilidade nunca erram. A única sorte é QUANDO uma habilidade solta sai (habilidades.ts), e ela vem da
 * semente da luta, da rodada e da peça. A mesma terra, o mesmo bando, a mesma semente e os mesmos gritos dão sempre a mesma luta. `luta.historico` guarda os gritos, e `repetirLuta` refaz tudo no servidor.
 *
 * O jogador luta com os seis heróis. Do outro lado vêm os vilões e os servos (viloes.ts): a peça deles traz `corpo`, com
 * ficha e truques próprios, e `especie` só diz de quem ela é freguesa. Peça inimiga sem `corpo` luta como a espécie.
 *
 * A luta é JSON puro (dá para salvar com JSON.stringify) e é ALTERADA por proximoLance e gritar.
 */
import { BALANCE } from "./balance.ts";
import { SPECIES_IDS, type SpeciesId } from "./game.ts";
import { SOLTAS_DE, type HabilidadeId } from "./habilidades.ts";
import { HEROIS, parceiroDe, type ClasseId } from "./herois.ts";
import { classeDoCorpo, eVilao, SERVOS, type CorpoId, type VilaoId } from "./viloes.ts";

const T = BALANCE.tabuleiro;
const V = T.viloes;
export const COLUNAS: number = T.colunas;
export const LINHAS: number = T.linhas;
export const CASAS = COLUNAS * LINHAS;
export const RODADAS: number = T.rodadas;

// ───────────────────────────── Tipos públicos ─────────────────────────────

export type Time = "jogador" | "inimigo";
export type Plano = "avancar" | "proteger" | "flanquear";
export const PLANOS: readonly Plano[] = ["avancar", "proteger", "flanquear"];

/** Multiplicadores de vida e força. */
export interface Peso {
  vida: number;
  forca: number;
}

/** O que a vila dá ao herói. `guarda` é a parte do dano que ele deixa de levar, de 0 a 1. */
export interface Reforco extends Peso {
  guarda: number;
  classe: ClasseId | null;
  /** O sonho se realizou: vale o prêmio dele. */
  sonho?: boolean;
  /** Quanto multiplica o golpe em dupla. Ausente = sem dupla. */
  dupla?: number;
}

export interface HeroiNoTabuleiro {
  heroi: SpeciesId;
  casa: number;
  plano: Plano;
  reforco?: Reforco;
}

export interface InimigoNoTabuleiro {
  especie: SpeciesId;
  /** Vilão ou servo. Ausente = luta com a ficha e o poder da espécie. */
  corpo?: CorpoId;
  nome: string;
  casa: number;
  plano: Plano;
  /** Cada terra tem um capitão: se ele cair, os outros perdem a coragem. */
  capitao?: boolean;
  peso?: Partial<Peso>;
}

/** Terra pronta para a luta. Casas numeradas da esquerda para a direita, de cima para baixo. */
export interface TerraDeLuta {
  nome: string;
  dica: string;
  morro: number[];
  mata: number[];
  lama: number[];
  pedra: number[];
  mel: number[];
  /** Dificuldade da terra, aplicada a todos os inimigos. */
  peso: Peso;
  inimigos: InimigoNoTabuleiro[];
}

export interface OpcoesDaLuta {
  /** Gritos do chefe. Sem isto, BALANCE.tabuleiro.gritos. */
  gritos?: number;
  /** Ajuste a mais nos inimigos (terra já vencida, ajuda de aliado). */
  inimigo?: Peso;
  /** De onde sai a sorte das habilidades soltas. Sem ela, nenhuma sai: é a luta de treino e a prévia da arrumação. */
  semente?: number;
}

/** O que a vila e a diplomacia decidem, antes de a luta ganhar a semente dela. */
export type AjustesDaLuta = Required<Omit<OpcoesDaLuta, "semente">>;

/** Por que a peça vai perder a próxima vez. */
export type Pausa = "tonto" | "sono" | "medo";

/**
 * Condições. Duram até o fim da próxima vez de quem está com elas.
 *   caido: levanta devagar; de perto, quem bate nele tem vantagem, e de longe, desvantagem
 *   preso: não anda, e quem bate nele tem vantagem          acuado: bate com desvantagem
 *   lento: só anda uma casa                                 tosquiada: sem a lã, quem bate nela tem vantagem
 */
export type Estado = "caido" | "preso" | "acuado" | "lento" | "tosquiada";

export interface Peca {
  id: string;
  especie: SpeciesId;
  corpo?: CorpoId;
  nome: string;
  time: Time;
  capitao: boolean;
  classe: ClasseId | null;
  vida: number;
  vidaMax: number;
  forca: number;
  guarda: number;
  passos: number;
  alcance: number;
  ordem: number;
  plano: Plano;
  casa: number;
  /** Casa que ele toma conta no plano Proteger. */
  posto: number;
  pausa: Pausa | null;
  /** Golpes que o casulo ainda segura. */
  casulo: number;
  /** Ouviu o uivo: o próximo golpe bate mais. */
  uivo: boolean;
  /** Já ouviu o grito e solta o poder na próxima vez dele. */
  chamado: boolean;
  usouPoder: boolean;
  sonho: boolean;
  dupla: number;
  /** Em quem bateu por último, e quando: é o que o amigo da dupla aproveita. */
  bateuEm: { alvo: string; rodada: number } | null;
  estados?: Estado[];
  /** Levou recado do pombo ou agouro do urubu: o próximo golpe nele tem vantagem. */
  marcado?: boolean;
  /** Quantas mordidas de cupim a arma dele já levou. */
  roido?: number;
  /** Rodada em que o casco do tatu já amorteceu um golpe. */
  cascoNaRodada?: number;
  /** O truque de uma vez só (frasco do gambá, túnel da toupeira) já foi. */
  gastou?: boolean;
}

export type Grito =
  | { tipo: "poder"; heroi: SpeciesId }
  | { tipo: "plano"; heroi: SpeciesId; plano: Plano };

/** Grito e quantos lances já tinham passado quando ele saiu. */
export type GritoDado = Grito & { lance: number };

export type MotivoDoFim = "capitao" | "inimigosCairam" | "bandoCaiu" | "tempo";

export interface FimDaLuta {
  venceu: boolean;
  motivo: MotivoDoFim;
}

/** O que entrou na conta de um golpe, para a tela explicar. */
export type MotivoDoGolpe =
  // Dão vantagem
  | "fregues" | "dupla" | "cerco" | "morro" | "uivo" | "caido" | "preso" | "tosquiada" | "fila" | "recado" | "mauOlhado"
  // Dão desvantagem
  | "acuado" | "encostado" | "subida" | "mata" | "guarda" | "deitado"
  | "desanimo" | "casulo" | "devolvido" | "voo" | "investida" | "abraco"
  // Dos vilões e dos servos
  | "escudo" | "casco" | "bicada" | "bola" | "rapina" | "lingua"
  // Habilidades soltas que batem de novo
  | "segunda" | "respingo";

/** 1 = com vantagem, -1 = com desvantagem, 0 = normal (ou um lado cancelou o outro). */
export type Lado = 1 | 0 | -1;

export type EventoDoTabuleiro =
  | { tipo: "rodada"; rodada: number }
  | { tipo: "vez"; peca: string }
  | { tipo: "anda"; peca: string; caminho: number[]; voando: boolean; cavando?: true }
  | { tipo: "golpe"; peca: string; alvo: string; dano: number; motivos: MotivoDoGolpe[]; lado: Lado; deLonge: boolean; vida: number }
  | { tipo: "caiu"; peca: string }
  | { tipo: "cura"; peca: string; pontos: number; vida: number }
  | { tipo: "poder"; peca: string; casas: number[] }
  /** Uma habilidade solta saiu. Os efeitos dela vêm logo depois. */
  | { tipo: "habilidade"; peca: string; habilidade: HabilidadeId; alvo: string }
  | { tipo: "empurrado"; peca: string; casa: number }
  /** Pedras que a investida quebrou, e pote que o urso comeu sem perder a vez. */
  | { tipo: "quebrou"; peca: string; casas: number[] }
  | { tipo: "comeu"; peca: string; casa: number }
  | { tipo: "efeito"; peca: string; efeito: Pausa | Estado | "casulo" | "uivo" | "recado" | "roido" }
  /** Um servo novo entra no meio da luta. A peça vai inteira, porque a tela ainda não a conhece. */
  | { tipo: "chegou"; peca: string; quem: Peca }
  /** O urubu levou um grito do chefe. */
  | { tipo: "roubou"; peca: string }
  /** O vilão vai soltar a habilidade na próxima rodada. */
  | { tipo: "avisou"; peca: string }
  | { tipo: "perdeuVez"; peca: string; motivo: Pausa | "mel" }
  | { tipo: "fim"; fim: FimDaLuta };

export interface Luta {
  terra: TerraDeLuta;
  pecas: Peca[];
  rodada: number;
  /** Quantas vezes proximoLance já andou. */
  lances: number;
  /** Quem ainda age nesta rodada, na ordem. */
  fila: string[];
  /** Potes de mel que ninguém comeu ainda. */
  mel: number[];
  gritos: number;
  /** Vida e força dos inimigos nesta luta, para o reforço chegar do mesmo tamanho. */
  pesoDosInimigos: Peso;
  historico: GritoDado[];
  /** Quanto o sonho de cada herói do jogador andou dentro da luta. */
  feitos: Partial<Record<SpeciesId, number>>;
  /** De onde sai a sorte das habilidades soltas. null = nenhuma sai. */
  semente: number | null;
  fim: FimDaLuta | null;
}

// ───────────────────────────── Casas ─────────────────────────────
// Hexágonos em linhas; as linhas ímpares ficam meia casa para a direita.

const DIRECOES = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const;
const [DIREITA, BAIXO_DIREITA, BAIXO_ESQUERDA, ESQUERDA, CIMA_ESQUERDA, CIMA_DIREITA] = [0, 1, 2, 3, 4, 5];

export const colunaDe = (casa: number): number => casa % COLUNAS;
export const linhaDe = (casa: number): number => Math.floor(casa / COLUNAS);
export const casaEm = (linha: number, coluna: number): number => linha * COLUNAS + coluna;

function eixos(casa: number): [number, number] {
  const linha = linhaDe(casa);
  return [colunaDe(casa) - (linha - (linha & 1)) / 2, linha];
}

/** Quantos passos separam duas casas, sem contar obstáculos. */
export function distancia(a: number, b: number): number {
  const [qa, ra] = eixos(a);
  const [qb, rb] = eixos(b);
  return Math.max(Math.abs(qa - qb), Math.abs(ra - rb), Math.abs(qa + ra - qb - rb));
}

/** Casa vizinha numa das 6 direções (0 = direita, em sentido horário), ou null fora do tabuleiro. */
export function vizinhaEm(casa: number, direcao: number): number | null {
  const [q, r] = eixos(casa);
  const [dq, dr] = DIRECOES[direcao]!;
  const linha = r + dr;
  const coluna = q + dq + (linha - (linha & 1)) / 2;
  return linha < 0 || linha >= LINHAS || coluna < 0 || coluna >= COLUNAS ? null : casaEm(linha, coluna);
}

export function vizinhas(casa: number): number[] {
  return DIRECOES.map((_, direcao) => vizinhaEm(casa, direcao)).filter((c) => c !== null);
}

export const TODAS_AS_CASAS: readonly number[] = Array.from({ length: CASAS }, (_, casa) => casa);
const casasAte = (centro: number, raio: number) => TODAS_AS_CASAS.filter((casa) => distancia(casa, centro) <= raio);

// ───────────────────────────── Arrumação ─────────────────────────────

/** Casa onde o jogador pode pôr um herói antes da luta. */
export function casaDoJogador(terra: TerraDeLuta, casa: number): boolean {
  return Number.isInteger(casa) && casa >= 0 && casa < CASAS
    && colunaDe(casa) < T.colunasDoJogador && !terra.pedra.includes(casa);
}

/** Diz por que a arrumação não vale, ou null se está tudo certo. O servidor usa isto no pedido do jogador. */
export function problemaDaArrumacao(terra: TerraDeLuta, bando: readonly HeroiNoTabuleiro[], vagas: number): string | null {
  if (!bando.length) return "Escolha pelo menos um herói.";
  if (bando.length > vagas) return `Só cabem ${vagas} heróis nesta luta.`;
  if (bando.some((m) => !SPECIES_IDS.includes(m.heroi))) return "Esse herói não existe.";
  if (bando.some((m) => !PLANOS.includes(m.plano))) return "Esse plano não existe.";
  if (new Set(bando.map((m) => m.heroi)).size < bando.length) return "Cada herói é único: não dá para levar dois iguais.";
  if (new Set(bando.map((m) => m.casa)).size < bando.length) return "Cada casa só cabe um herói.";
  if (bando.some((m) => !casaDoJogador(terra, m.casa))) return "Ponha os heróis nas casas do seu lado, fora das pedras.";
  return null;
}

function novaPeca(
  dados: { especie: SpeciesId; corpo?: CorpoId; nome: string; casa: number; plano: Plano },
  time: Time, peso: Peso, extra: Partial<Pick<Reforco, "guarda" | "classe" | "sonho" | "dupla">> & { capitao?: boolean } = {},
): Peca {
  const ficha = dados.corpo ? V.fichas[dados.corpo] : T.fichas[dados.especie];
  const classe = extra.classe ?? null;
  const vida = Math.round(ficha.vida * peso.vida);
  const forcaDaClasse = classe === "espadachim" || classe === "lutador" ? T.classes[classe].forca : 1;
  return {
    id: `${time}-${dados.corpo ?? dados.especie}-${dados.casa}`,
    especie: dados.especie, ...(dados.corpo ? { corpo: dados.corpo } : {}), nome: dados.nome, time, capitao: extra.capitao ?? false, classe,
    vida, vidaMax: vida,
    forca: ficha.forca * peso.forca * forcaDaClasse,
    guarda: (extra.guarda ?? 0) + (classe === "couracado" ? T.classes.couracado.guarda : 0),
    passos: ficha.passos + (classe === "espadachim" ? T.classes.espadachim.passos : 0),
    alcance: ficha.alcance + (classe === "olho" ? T.classes.olho.alcance : 0),
    ordem: ficha.ordem, plano: dados.plano, casa: dados.casa, posto: dados.casa,
    pausa: null, casulo: 0, uivo: false, chamado: false, usouPoder: false,
    sonho: extra.sonho ?? false, dupla: extra.dupla ?? 1, bateuEm: null,
  };
}

/** Monta a luta. Confira antes com problemaDaArrumacao o que veio do jogador. */
export function criarLuta(terra: TerraDeLuta, bando: readonly HeroiNoTabuleiro[], opcoes: OpcoesDaLuta = {}): Luta {
  const ajuste = opcoes.inimigo ?? { vida: 1, forca: 1 };
  const herois = bando.map((m) => novaPeca(
    { especie: m.heroi, nome: HEROIS[m.heroi].nome, casa: m.casa, plano: m.plano },
    "jogador", m.reforco ?? { vida: 1, forca: 1 }, m.reforco,
  ));
  const pesoDosInimigos = { vida: ajuste.vida * terra.peso.vida, forca: ajuste.forca * terra.peso.forca };
  const inimigos = terra.inimigos.map((i) => novaPeca(i, "inimigo", {
    vida: (i.peso?.vida ?? 1) * pesoDosInimigos.vida,
    forca: (i.peso?.forca ?? 1) * pesoDosInimigos.forca,
  }, { capitao: i.capitao }));
  return {
    terra, pecas: [...herois, ...inimigos], rodada: 0, lances: 0, fila: [], mel: [...terra.mel],
    gritos: opcoes.gritos ?? T.gritos, pesoDosInimigos, historico: [], feitos: {}, semente: opcoes.semente ?? null, fim: null,
  };
}

// ───────────────────────────── Consultas ─────────────────────────────

export const emPe = (luta: Luta, time?: Time): Peca[] =>
  luta.pecas.filter((p) => p.vida > 0 && (!time || p.time === time));
export const pecaEm = (luta: Luta, casa: number): Peca | undefined => luta.pecas.find((p) => p.vida > 0 && p.casa === casa);
export const pecaDe = (luta: Luta, id: string): Peca | undefined => luta.pecas.find((p) => p.id === id);
export const outroTime = (time: Time): Time => (time === "jogador" ? "inimigo" : "jogador");
const livre = (luta: Luta, casa: number) => !luta.terra.pedra.includes(casa) && !pecaEm(luta, casa);
const encostado = (a: Peca, b: Peca) => distancia(a.casa, b.casa) === 1;
export const temEstado = (peca: Peca, estado: Estado): boolean => peca.estados?.includes(estado) ?? false;

/** Ordem fixa da rodada: maior `ordem` primeiro; no empate, o jogador age antes. */
export function ordemDaRodada(luta: Luta): Peca[] {
  const doInimigo = (p: Peca) => (p.time === "inimigo" ? 1 : 0);
  return emPe(luta).sort((a, b) => b.ordem - a.ordem || doInimigo(a) - doInimigo(b) || a.casa - b.casa);
}

function passosDe(peca: Peca): number {
  if (temEstado(peca, "preso")) return 0;
  const inteiro = peca.plano === "proteger" ? T.planos.proteger.passos
    : peca.passos + (peca.plano === "flanquear" ? T.planos.flanquear.passosAMais : 0);
  const dePe = temEstado(peca, "caido") ? Math.ceil(inteiro * T.estados.caido) : inteiro;
  return temEstado(peca, "lento") ? Math.min(T.estados.lento, dePe) : dePe;
}

/** Casas que a peça alcança neste lance e o caminho até cada uma. A lama encerra o passo. */
export function casasAoAlcance(luta: Luta, peca: Peca): Map<number, number[]> {
  const passos = passosDe(peca);
  const caminhos = new Map<number, number[]>([[peca.casa, []]]);
  let borda = [peca.casa];
  for (let i = 0; i < passos; i++) {
    const proxima: number[] = [];
    for (const casa of borda) {
      if (casa !== peca.casa && luta.terra.lama.includes(casa)) continue;
      for (const vizinha of vizinhas(casa)) {
        if (caminhos.has(vizinha) || !livre(luta, vizinha)) continue;
        caminhos.set(vizinha, [...caminhos.get(casa)!, vizinha]);
        proxima.push(vizinha);
      }
    }
    borda = proxima;
  }
  return caminhos;
}

/** O bando olha para a direita e os inimigos, para a esquerda: quem bate por trás do alvo bate nas costas. */
export function pelasCostas(casa: number, alvo: Peca): boolean {
  const atras = alvo.time === "inimigo"
    ? [DIREITA, BAIXO_DIREITA, CIMA_DIREITA]
    : [ESQUERDA, BAIXO_ESQUERDA, CIMA_ESQUERDA];
  return atras.some((direcao) => vizinhaEm(alvo.casa, direcao!) === casa);
}

const alcanceNa = (luta: Luta, peca: Peca, casa: number) =>
  peca.alcance + (peca.alcance > 1 && luta.terra.morro.includes(casa) ? T.morroAlcance : 0);

/** O capitão inimigo já caiu? Daí em diante os outros batem mais fraco, e o tempo joga a favor do bando. */
export const semCapitao = (luta: Luta): boolean => luta.pecas.some((p) => p.capitao && !p.vida);

/** Um amigo do outro lado do alvo: os dois o deixam sem ter para onde olhar. */
const cercado = (luta: Luta, peca: Peca, alvo: Peca, casa: number): boolean =>
  luta.pecas.some((p) => p !== peca && p.vida > 0 && p.time === peca.time && encostado(p, alvo) && distancia(p.casa, casa) === 2);

function vantagens(luta: Luta, peca: Peca, alvo: Peca, casa: number, deLonge: boolean): Array<[MotivoDoGolpe, number]> {
  const lista: Array<[MotivoDoGolpe, number]> = [];
  const conta = (motivo: MotivoDoGolpe, vale: number = T.dano.vantagem) => lista.push([motivo, vale]);
  const amigos = luta.pecas.filter((p) => p !== peca && p.vida > 0 && p.time === peca.time);
  if (peca.uivo) conta("uivo", T.dano.uivo);
  if (peca.dupla > 1) {
    const amigo = luta.pecas.find((p) => p.time === peca.time && p.especie === parceiroDe(peca.especie));
    if (amigo?.bateuEm?.alvo === alvo.id && amigo.bateuEm.rodada === luta.rodada) conta("dupla", peca.dupla);
  }
  if (!deLonge && cercado(luta, peca, alvo, casa)) conta("cerco", peca.classe === "cacador" ? T.classes.cacador.cerco : undefined);
  if (BALANCE.especies[peca.especie].fregues === alvo.especie) conta("fregues");
  if (peca.corpo === "formiga" && amigos.some((p) => p.corpo === "formiga" && encostado(p, alvo))) conta("fila");
  if (peca.corpo === "marreco" && amigos.some((p) => p.corpo === "marreco" && distancia(p.casa, casa) === 1)) conta("fila");
  if (peca.corpo === "urubu" && alvo.vida < alvo.vidaMax * V.urubu.fraco) conta("mauOlhado");
  if (alvo.marcado && peca.time === "inimigo") conta("recado");
  if (temEstado(alvo, "caido") && !deLonge) conta("caido");
  if (temEstado(alvo, "preso")) conta("preso");
  if (temEstado(alvo, "tosquiada")) conta("tosquiada");
  if (luta.terra.morro.includes(casa) && !luta.terra.morro.includes(alvo.casa)) conta("morro");
  return lista.sort((a, b) => b[1] - a[1]);
}

function desvantagens(luta: Luta, peca: Peca, alvo: Peca, casa: number, deLonge: boolean): MotivoDoGolpe[] {
  const { morro, mata } = luta.terra;
  const lista: MotivoDoGolpe[] = [];
  if (temEstado(peca, "acuado")) lista.push("acuado");
  if (deLonge && luta.pecas.some((p) => p.vida > 0 && p.time !== peca.time && distancia(p.casa, casa) === 1)) lista.push("encostado");
  if (morro.includes(alvo.casa) && !morro.includes(casa)) lista.push("subida");
  if (deLonge && mata.includes(alvo.casa)) lista.push("mata");
  if (deLonge && temEstado(alvo, "caido")) lista.push("deitado");
  if (alvo.plano === "proteger") lista.push("guarda");
  return lista;
}

/**
 * Dano que a peça faria no alvo, batendo da casa dada, e o que entrou na conta. Vantagens não somam: vale a maior. Vantagem e
 * desvantagem juntas se cancelam, e aí os motivos trazem as duas, para a tela mostrar o empate.
 */
export function preverGolpe(luta: Luta, peca: Peca, alvo: Peca, casa = peca.casa): { dano: number; motivos: MotivoDoGolpe[]; lado: Lado; deLonge: boolean } {
  const deLonge = distancia(casa, alvo.casa) > 1;
  const aFavor = vantagens(luta, peca, alvo, casa, deLonge);
  const contra = peca.uivo ? [] : desvantagens(luta, peca, alvo, casa, deLonge);
  const lado: Lado = aFavor.length && contra.length ? 0 : aFavor.length ? 1 : contra.length ? -1 : 0;
  const motivos: MotivoDoGolpe[] = [...aFavor.map(([m]) => m), ...contra];
  let dano = peca.forca * (lado === 1 ? aFavor[0]![1] : lado === -1 ? T.dano.desvantagem : 1);
  const conta = (motivo: MotivoDoGolpe, vezes: number) => {
    dano *= vezes;
    motivos.push(motivo);
  };
  if (alvo.corpo === "rinoceronte" && deLonge) conta("escudo", T.dano.resistencia);
  if (alvo.corpo === "tatu" && alvo.cascoNaRodada !== luta.rodada) conta("casco", T.dano.resistencia);
  if (peca.time === "inimigo" && semCapitao(luta)) conta("desanimo", T.semCapitao);
  return { dano: Math.round(dano * (1 - alvo.guarda)), motivos, lado, deLonge };
}

/** Passos de cada casa até o alvo, por caminho livre. Sem caminho, vale a distância reta com um castigo grande. */
function passosAte(luta: Luta, alvo: number): number[] {
  const SEM_CAMINHO = 50;
  const passos: number[] = TODAS_AS_CASAS.map((casa) => SEM_CAMINHO + distancia(casa, alvo));
  passos[alvo] = 0;
  let borda = [alvo];
  while (borda.length) {
    const proxima: number[] = [];
    for (const casa of borda) {
      for (const vizinha of vizinhas(casa)) {
        if (passos[vizinha]! < SEM_CAMINHO || !livre(luta, vizinha)) continue;
        passos[vizinha] = passos[casa]! + 1;
        proxima.push(vizinha);
      }
    }
    borda = proxima;
  }
  return passos;
}

export interface Jogada {
  alvo: Peca;
  caminho: number[];
  /** Falso quando a peça só chega mais perto. */
  bate: boolean;
}

/** O que a peça faria agora. A tela de preparação usa isto para as setas dos inimigos. */
export function escolherJogada(luta: Luta, peca: Peca): Jogada | null {
  const rivais = emPe(luta, outroTime(peca.time));
  if (!rivais.length) return null;
  const { terra } = luta;
  const m = T.mira;
  const protege = peca.plano === "proteger";
  const flanqueia = peca.plano === "flanquear";
  const atira = peca.alcance > 1;
  const casas = casasAoAlcance(luta, peca);

  let melhor: (Jogada & { pontos: number }) | null = null;
  for (const [casa, caminho] of casas) {
    if (protege && distancia(casa, peca.posto) > T.planos.proteger.longeDoPosto) continue;
    for (const alvo of rivais) {
      const longe = distancia(casa, alvo.casa);
      if (longe > alcanceNa(luta, peca, casa)) continue;
      const { dano } = preverGolpe(luta, peca, alvo, casa);
      let pontos = dano * m.dano + (dano >= alvo.vida ? m.derruba : 0) + caminho.length * m.porPasso + alvo.vida * m.vidaDoAlvo;
      if (terra.morro.includes(casa)) pontos += m.morro;
      if (terra.mata.includes(casa)) pontos += m.mata;
      if (terra.lama.includes(casa)) pontos += m.lama;
      if (atira) pontos += longe * m.arqueiroDistancia + rivais.filter((r) => distancia(r.casa, casa) === 1).length * m.arqueiroEncostado;
      if (flanqueia && (alvo.alcance > 1 || alvo.capitao)) pontos += m.flanquearPreferido;
      if (alvo.capitao) pontos += m.capitao;
      if (peca.time === "inimigo") pontos += (1 - alvo.vida / alvo.vidaMax) * m.foco + (alvo.casulo ? m.casulo : 0);
      // A folga evita que um arredondamento mude a escolha.
      if (!melhor || pontos > melhor.pontos + 1e-6) melhor = { alvo, caminho, bate: true, pontos };
    }
  }
  if (melhor) return { alvo: melhor.alvo, caminho: melhor.caminho, bate: true };

  if (protege) {
    const volta = casas.get(peca.posto);
    return volta?.length ? { alvo: rivais[0]!, caminho: volta, bate: false } : null;
  }

  const arqueiroAntes = (p: Peca) => (flanqueia && p.alcance > 1 ? 0 : 1);
  const alvo = [...rivais].sort((a, b) => arqueiroAntes(a) - arqueiroAntes(b)
    || distancia(peca.casa, a.casa) - distancia(peca.casa, b.casa) || a.vida - b.vida)[0]!;
  const falta = passosAte(luta, alvo.casa);
  let caminho: number[] = [];
  let menor = falta[peca.casa]!;
  for (const [casa, ida] of casas) {
    if (falta[casa]! < menor) {
      menor = falta[casa]!;
      caminho = ida;
    }
  }
  return { alvo, caminho, bate: false };
}

// ───────────────────────────── Golpes e superpoderes ─────────────────────────────

type Eventos = EventoDoTabuleiro[];

function tirarVida(alvo: Peca, dano: number, eventos: Eventos, golpe: Omit<Extract<EventoDoTabuleiro, { tipo: "golpe" }>, "tipo" | "alvo" | "dano" | "vida">) {
  alvo.vida = Math.max(0, alvo.vida - dano);
  eventos.push({ tipo: "golpe", ...golpe, alvo: alvo.id, dano, vida: alvo.vida });
  if (!alvo.vida) eventos.push({ tipo: "caiu", peca: alvo.id });
  // Dona Crista se assusta com pancada grande.
  else if (!alvo.corpo && alvo.especie === "galinha" && dano >= alvo.vidaMax * T.estados.sustoDaGalinha) porEstado(alvo, "acuado", eventos);
}

function porEstado(peca: Peca, estado: Estado, eventos: Eventos) {
  if (!temEstado(peca, estado)) peca.estados = [...(peca.estados ?? []), estado];
  eventos.push({ tipo: "efeito", peca: peca.id, efeito: estado });
}

/** Devolve o dano que entrou: 0 quando o casulo segurou. */
function bater(luta: Luta, peca: Peca, alvo: Peca, eventos: Eventos, vezes = 1, motivo?: MotivoDoGolpe): number {
  const golpe = preverGolpe(luta, peca, alvo);
  if (motivo === "bola") golpe.deLonge = false; // atropelou e já passou adiante
  const dano = Math.round(golpe.dano * vezes);
  peca.uivo = false;
  peca.bateuEm = { alvo: alvo.id, rodada: luta.rodada };
  if (alvo.casulo) {
    alvo.casulo--;
    eventos.push({ tipo: "golpe", peca: peca.id, alvo: alvo.id, dano: 0, motivos: ["casulo"], lado: 0, deLonge: golpe.deLonge, vida: alvo.vida });
    // A lã só devolve o golpe de quem está encostado.
    if (!golpe.deLonge) {
      tirarVida(peca, Math.round(dano * T.poderes.ovelha.devolve), eventos, { peca: alvo.id, motivos: ["devolvido"], lado: 0, deLonge: false });
    }
    // Acabou a lã: a ovelha fica tosquiada até o fim da próxima vez dela.
    if (!alvo.casulo && !alvo.corpo && alvo.especie === "ovelha") porEstado(alvo, "tosquiada", eventos);
    return 0;
  }
  tirarVida(alvo, dano, eventos, { peca: peca.id, motivos: motivo ? [motivo, ...golpe.motivos] : golpe.motivos, lado: golpe.lado, deLonge: golpe.deLonge });
  alvo.marcado = false;
  if (alvo.corpo === "tatu") alvo.cascoNaRodada = luta.rodada;
  if (alvo.corpo === "ganso" && alvo.vida && !golpe.deLonge) {
    tirarVida(peca, Math.round(dano * V.ganso.bicada), eventos, { peca: alvo.id, motivos: ["bicada"], lado: 0, deLonge: false });
  }
  if (peca.vida) truqueDoServo(peca, alvo, dano, eventos);
  return dano;
}

// ───────────────────────────── Habilidades soltas ─────────────────────────────

/** De 0 a 1, sempre igual para a mesma luta, o mesmo lance e a mesma peça. */
function sorteio(luta: Luta, peca: Peca): number {
  let h = 2166136261;
  for (const c of `${luta.semente}|${luta.lances}|${peca.id}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

interface Solta {
  /** Em quem ela pega agora, ou undefined se não serviria para nada. */
  em(luta: Luta, peca: Peca, alvo: Peca): Peca | undefined;
  faz(luta: Luta, peca: Peca, em: Peca, eventos: Eventos): void;
}

const vivo = (alvo: Peca) => (alvo.vida ? alvo : undefined);
const poe = (estado: Estado): Solta => ({
  em: (_, __, alvo) => (temEstado(alvo, estado) ? undefined : vivo(alvo)),
  faz: (_, __, alvo, eventos) => porEstado(alvo, estado, eventos),
});
const maisFraco = (lista: Peca[]) => lista.sort((a, b) => a.vida / a.vidaMax - b.vida / b.vidaMax || a.casa - b.casa)[0];

const SOLTAS: Record<HabilidadeId, Solta> = {
  escudada: { em: (_, __, alvo) => (alvo.pausa ? undefined : vivo(alvo)), faz: (_, __, alvo, eventos) => pausar(alvo, "tonto", eventos) },
  ovoNaCara: poe("acuado"),
  noDeTrico: poe("preso"),
  cobertorzinho: {
    em: (luta, peca) => maisFraco(emPe(luta, peca.time).filter((p) => distancia(p.casa, peca.casa) <= 1 && p.vida < p.vidaMax)),
    faz: (_, __, amigo, eventos) => curar(amigo, T.habilidades.cobertorzinho, eventos),
  },
  flechaNoPe: poe("preso"),
  duasFlechas: { em: (_, __, alvo) => vivo(alvo), faz: (luta, peca, alvo, eventos) => void bater(luta, peca, alvo, eventos, T.habilidades.segundoGolpe, "segunda") },
  cabecada: {
    em: (_, peca, alvo) => (encostado(peca, alvo) ? vivo(alvo) : undefined),
    faz(luta, peca, alvo, eventos) {
      const direcao = DIRECOES.findIndex((_, d) => vizinhaEm(peca.casa, d) === alvo.casa);
      const atras = vizinhaEm(alvo.casa, direcao);
      if (atras === null || !livre(luta, atras)) return porEstado(alvo, "caido", eventos);
      alvo.casa = atras;
      eventos.push({ tipo: "empurrado", peca: alvo.id, casa: atras });
    },
  },
  pisao: poe("lento"),
  rasteiraDoLobo: poe("caido"),
  desafinada: {
    em: (luta, peca) => emPe(luta, outroTime(peca.time)).find((p) => encostado(p, peca) && !temEstado(p, "acuado")),
    faz: (luta, peca, _, eventos) => { for (const p of emPe(luta, outroTime(peca.time))) if (encostado(p, peca)) porEstado(p, "acuado", eventos); },
  },
  patadaLarga: {
    em: (luta, peca, alvo) => maisFraco(emPe(luta, outroTime(peca.time)).filter((p) => p !== alvo && encostado(p, peca))),
    faz: (luta, peca, outro, eventos) => void bater(luta, peca, outro, eventos, T.habilidades.segundoGolpe, "respingo"),
  },
  lambuzada: poe("lento"),
  asaNaCara: poe("acuado"),
  rasteiraDeRabo: poe("caido"),
  agouro: {
    em: (_, __, alvo) => (alvo.marcado ? undefined : vivo(alvo)),
    faz(_, __, alvo, eventos) {
      alvo.marcado = true;
      eventos.push({ tipo: "efeito", peca: alvo.id, efeito: "recado" });
    },
  },
  abracoApertado: poe("preso"),
};

/** Depois de um golpe comum que entrou, uma das habilidades do bicho pode sair sozinha. Saiu, acertou. */
function soltarHabilidade(luta: Luta, peca: Peca, alvo: Peca, eventos: Eventos) {
  const minhas = peca.corpo ? (eVilao(peca.corpo) ? SOLTAS_DE[peca.corpo] : []) : SOLTAS_DE[peca.especie];
  if (luta.semente === null || !minhas.length || !peca.vida) return;
  let sorte = sorteio(luta, peca);
  for (const id of minhas) {
    const chance: number = T.habilidades.chance[id];
    if (sorte >= chance) {
      sorte -= chance;
      continue;
    }
    const em = SOLTAS[id].em(luta, peca, alvo);
    if (!em) return;
    eventos.push({ tipo: "habilidade", peca: peca.id, habilidade: id, alvo: em.id });
    return SOLTAS[id].faz(luta, peca, em, eventos);
  }
}

/** O que cada servo faz quando acerta um golpe. */
function truqueDoServo(peca: Peca, alvo: Peca, dano: number, eventos: Eventos) {
  if (peca.corpo === "morcego") curar(peca, Math.round(dano * V.morcego.cura), eventos);
  if (!alvo.vida) return;
  if (peca.corpo === "pombo") {
    alvo.marcado = true;
    eventos.push({ tipo: "efeito", peca: alvo.id, efeito: "recado" });
  }
  if (peca.corpo === "gamba" && !peca.gastou) {
    peca.gastou = true;
    pausar(alvo, "tonto", eventos);
  }
  if (peca.corpo === "cupim" && (alvo.roido ?? 0) < V.cupim.maximo) {
    alvo.roido = (alvo.roido ?? 0) + 1;
    alvo.forca *= V.cupim.forca;
    eventos.push({ tipo: "efeito", peca: alvo.id, efeito: "roido" });
  }
}

function curar(peca: Peca, pontos: number, eventos: Eventos) {
  const ganho = Math.min(pontos, peca.vidaMax - peca.vida);
  if (ganho <= 0) return;
  peca.vida += ganho;
  eventos.push({ tipo: "cura", peca: peca.id, pontos: ganho, vida: peca.vida });
}

function pausar(peca: Peca, pausa: Pausa, eventos: Eventos) {
  peca.pausa = pausa;
  eventos.push({ tipo: "efeito", peca: peca.id, efeito: pausa });
}

/** Melhor reta para a investida: quem está nela e as casas até lá. Quem venceu a Pedra do Lajedo passa por cima de pedra. */
function retaDaInvestida(luta: Luta, peca: Peca) {
  let melhor: { pontos: number; direcao: number; alvo: Peca; caminho: number[] } | null = null;
  for (let direcao = 0; direcao < DIRECOES.length; direcao++) {
    const caminho: number[] = [];
    let casa: number | null = peca.casa;
    for (let i = 0; i < T.poderes.javali.casas; i++) {
      casa = vizinhaEm(casa, direcao);
      if (casa === null || (!peca.sonho && luta.terra.pedra.includes(casa))) break;
      const alvo = pecaEm(luta, casa);
      if (!alvo) {
        caminho.push(casa);
        continue;
      }
      const pontos = caminho.length + (alvo.capitao ? T.mira.investidaCapitao : 0);
      if (alvo.time !== peca.time && (!melhor || pontos > melhor.pontos)) melhor = { pontos, direcao, alvo, caminho };
      break;
    }
  }
  return melhor;
}

type Poder = (luta: Luta, peca: Peca, eventos: Eventos) => void;

const PODERES: Record<SpeciesId, Poder> = {
  galinha(luta, peca, eventos) {
    const raio = (peca.classe === "corneteira" ? T.classes.corneteira.raio : T.poderes.galinha.raio) + (peca.sonho ? T.sonhos.galinha.raio : 0);
    eventos.push({ tipo: "poder", peca: peca.id, casas: casasAte(peca.casa, raio) });
    for (const rival of emPe(luta, outroTime(peca.time))) {
      if (distancia(rival.casa, peca.casa) <= raio) pausar(rival, "medo", eventos);
    }
  },
  ovelha(luta, peca, eventos) {
    const casas = [peca.casa, ...vizinhas(peca.casa)];
    eventos.push({ tipo: "poder", peca: peca.id, casas });
    for (const amigo of emPe(luta, peca.time)) {
      if (!casas.includes(amigo.casa)) continue;
      amigo.casulo = (peca.classe === "muralha" ? T.classes.muralha.golpes : T.poderes.ovelha.golpes) + (peca.sonho ? T.sonhos.ovelha.golpes : 0);
      eventos.push({ tipo: "efeito", peca: amigo.id, efeito: "casulo" });
    }
  },
  lobo(luta, peca, eventos) {
    const raio = peca.classe === "maestro" ? T.classes.maestro.raio : T.poderes.lobo.raio;
    eventos.push({ tipo: "poder", peca: peca.id, casas: casasAte(peca.casa, raio) });
    for (const amigo of emPe(luta, peca.time)) {
      if (distancia(amigo.casa, peca.casa) > raio) continue;
      amigo.uivo = true;
      eventos.push({ tipo: "efeito", peca: amigo.id, efeito: "uivo" });
      if (peca.sonho) curar(amigo, T.sonhos.lobo.cura, eventos);
    }
  },
  coruja(luta, peca, eventos) {
    const pontos = (p: Peca) => (p.alcance > 1 ? 2 : 0) + (p.capitao ? 1 : 0);
    const alvo = emPe(luta, outroTime(peca.time)).sort((a, b) => pontos(b) - pontos(a) || a.vida - b.vida)[0]!;
    const costas = (casa: number) => (pelasCostas(casa, alvo) ? 1 : 0);
    const pouso = vizinhas(alvo.casa).filter((casa) => livre(luta, casa)).sort((a, b) => costas(b) - costas(a))[0];
    eventos.push({ tipo: "poder", peca: peca.id, casas: [alvo.casa] });
    if (pouso !== undefined) {
      peca.casa = pouso;
      eventos.push({ tipo: "anda", peca: peca.id, caminho: [pouso], voando: true });
    }
    const assombra = peca.classe === "assombracao";
    bater(luta, peca, alvo, eventos, assombra ? T.classes.assombracao.dano + (peca.sonho ? T.sonhos.coruja.assombracao : 0) : T.poderes.coruja.dano, "voo");
    if (peca.vida && !assombra && !peca.sonho) pausar(peca, "sono", eventos);
  },
  javali(luta, peca, eventos) {
    const reta = retaDaInvestida(luta, peca);
    eventos.push({ tipo: "poder", peca: peca.id, casas: reta ? [...reta.caminho, reta.alvo.casa] : [] });
    if (!reta) return pausar(peca, "tonto", eventos);
    const { alvo, caminho, direcao } = reta;
    const quebradas = caminho.filter((casa) => luta.terra.pedra.includes(casa));
    if (quebradas.length) {
      luta.terra = { ...luta.terra, pedra: luta.terra.pedra.filter((casa) => !quebradas.includes(casa)) };
      eventos.push({ tipo: "quebrou", peca: peca.id, casas: quebradas });
    }
    if (caminho.length) {
      peca.casa = caminho.at(-1)!;
      eventos.push({ tipo: "anda", peca: peca.id, caminho, voando: false });
    }
    const p = T.poderes.javali;
    bater(luta, peca, alvo, eventos, (p.dano + caminho.length * p.porCasa) * (peca.classe === "ariete" ? T.classes.ariete.investida : 1), "investida");
    if (!alvo.vida || !peca.vida) return;
    const atras = vizinhaEm(alvo.casa, direcao);
    if (atras === null || !livre(luta, atras)) return pausar(alvo, "tonto", eventos);
    alvo.casa = atras;
    eventos.push({ tipo: "empurrado", peca: alvo.id, casa: atras });
  },
  urso(luta, peca, eventos) {
    const alvo = emPe(luta, outroTime(peca.time)).filter((p) => encostado(p, peca))
      .sort((a, b) => Number(b.capitao) - Number(a.capitao) || b.vida - a.vida)[0]!;
    eventos.push({ tipo: "poder", peca: peca.id, casas: [alvo.casa] });
    bater(luta, peca, alvo, eventos, T.poderes.urso.dano, "abraco");
    if (alvo.vida) pausar(alvo, "tonto", eventos);
  },
};

/** A reta em que o tatu atropela mais gente, até bater na pedra ou na beira. Termina na última casa livre. */
function retaDaBola(luta: Luta, peca: Peca) {
  let melhor: { alvos: Peca[]; casas: number[]; fim: number } | null = null;
  for (let direcao = 0; direcao < DIRECOES.length; direcao++) {
    const casas: number[] = [];
    const alvos: Peca[] = [];
    let ultimo = 0; // quantas casas ele anda: passa por cima de quem atropelou e para na última livre
    for (let casa = vizinhaEm(peca.casa, direcao); casa !== null && casas.length < V.tatu.casas; casa = vizinhaEm(casa, direcao)) {
      if (luta.terra.pedra.includes(casa)) break;
      casas.push(casa);
      const quem = pecaEm(luta, casa);
      if (quem && quem.time !== peca.time) alvos.push(quem);
      if (!quem) ultimo = casas.length;
    }
    if (alvos.length > (melhor?.alvos.length ?? 0)) melhor = { alvos, casas, fim: ultimo ? casas[ultimo - 1]! : peca.casa };
  }
  return melhor;
}

/** Quem a língua alcança: o herói mais distante, se houver uma casa livre do lado do tamanduá. */
function presaDaLingua(luta: Luta, peca: Peca) {
  const alvo = emPe(luta, outroTime(peca.time)).filter((p) => distancia(p.casa, peca.casa) > 1 && distancia(p.casa, peca.casa) <= V.tamandua.lingua)
    .sort((a, b) => distancia(b.casa, peca.casa) - distancia(a.casa, peca.casa) || a.vida - b.vida)[0];
  const casa = alvo && vizinhas(peca.casa).filter((c) => livre(luta, c)).sort((a, b) => distancia(a, alvo.casa) - distancia(b, alvo.casa) || a - b)[0];
  return alvo && casa !== undefined ? { alvo, casa } : null;
}

const HABILIDADES: Record<VilaoId, Poder> = {
  ganso(luta, peca, eventos) {
    const servos = emPe(luta, peca.time).filter((p) => p !== peca);
    eventos.push({ tipo: "poder", peca: peca.id, casas: servos.map((p) => p.casa) });
    for (const p of servos) p.pausa = null; // o grasnado acorda até quem estava tonto
    luta.fila = [...servos.sort((a, b) => b.ordem - a.ordem || a.casa - b.casa).map((p) => p.id), ...luta.fila];
  },
  tatu(luta, peca, eventos) {
    const { alvos, casas, fim } = retaDaBola(luta, peca)!;
    eventos.push({ tipo: "poder", peca: peca.id, casas });
    if (fim !== peca.casa) {
      peca.casa = fim;
      peca.posto = fim;
      eventos.push({ tipo: "anda", peca: peca.id, caminho: casas.slice(0, casas.indexOf(fim) + 1), voando: false });
    }
    for (const alvo of alvos) if (peca.vida) bater(luta, peca, alvo, eventos, V.tatu.dano, "bola");
  },
  urubu(luta, peca, eventos) {
    const alvo = emPe(luta, outroTime(peca.time)).sort((a, b) => a.vida / a.vidaMax - b.vida / b.vidaMax || a.vida - b.vida)[0]!;
    const pouso = vizinhas(alvo.casa).filter((casa) => livre(luta, casa)).sort((a, b) => distancia(b, colado(luta, alvo)) - distancia(a, colado(luta, alvo)) || a - b)[0];
    eventos.push({ tipo: "poder", peca: peca.id, casas: [alvo.casa] });
    if (pouso !== undefined && !encostado(peca, alvo)) {
      peca.casa = pouso;
      eventos.push({ tipo: "anda", peca: peca.id, caminho: [pouso], voando: true });
    }
    bater(luta, peca, alvo, eventos, V.urubu.dano, "rapina");
    if (luta.gritos < 1) return;
    luta.gritos--;
    eventos.push({ tipo: "roubou", peca: peca.id });
  },
  tamandua(luta, peca, eventos) {
    const { alvo, casa } = presaDaLingua(luta, peca)!;
    eventos.push({ tipo: "poder", peca: peca.id, casas: [alvo.casa, casa] });
    alvo.casa = casa;
    eventos.push({ tipo: "empurrado", peca: alvo.id, casa });
    bater(luta, peca, alvo, eventos, V.tamandua.dano, "lingua");
  },
};

/** O herói mais perto deste, para o urubu pousar longe do socorro. Sozinho, vale a própria casa. */
const colado = (luta: Luta, alvo: Peca): number =>
  emPe(luta, alvo.time).filter((p) => p !== alvo).sort((a, b) => distancia(a.casa, alvo.casa) - distancia(b.casa, alvo.casa) || a.casa - b.casa)[0]?.casa ?? alvo.casa;

/** Estes três soltam o poder e ainda andam e batem no mesmo lance. O ganso também, depois de grasnar. */
const PODER_E_GOLPE: readonly SpeciesId[] = ["galinha", "ovelha", "lobo"];
const aindaBate = (peca: Peca) => (peca.corpo ? peca.corpo === "ganso" : PODER_E_GOLPE.includes(peca.especie));

/** O abraço precisa de alguém ao lado, a bola precisa de alguém na reta e a língua, de alguém longe: até lá, fica guardado. */
function podeSoltar(luta: Luta, peca: Peca): boolean {
  if (peca.corpo === "tatu") return retaDaBola(luta, peca) !== null;
  if (peca.corpo === "tamandua") return presaDaLingua(luta, peca) !== null;
  return peca.corpo !== undefined || peca.especie !== "urso" || emPe(luta, outroTime(peca.time)).some((p) => encostado(p, peca));
}

/** O tamanduá também não resiste a mel. */
const gostaDeMel = (peca: Peca) => (peca.corpo ? peca.corpo === "tamandua" : peca.especie === "urso");

/** A toupeira some no chão e aparece encostada em quem ficou mais longe da briga. */
function cavar(luta: Luta, peca: Peca, eventos: Eventos) {
  peca.gastou = true;
  const alvo = emPe(luta, "jogador").sort((a, b) => colunaDe(a.casa) - colunaDe(b.casa) || a.vida - b.vida || a.casa - b.casa)[0]!;
  const saida = vizinhas(alvo.casa).filter((casa) => livre(luta, casa)).sort((a, b) => Number(pelasCostas(b, alvo)) - Number(pelasCostas(a, alvo)) || a - b)[0];
  if (saida === undefined || encostado(peca, alvo)) return;
  peca.casa = saida;
  eventos.push({ tipo: "anda", peca: peca.id, caminho: [saida], voando: false, cavando: true });
}

/** O formigueiro não acaba: com o tamanduá em pé, entra uma formiga nova pela direita. */
function chamarFormiga(luta: Luta, eventos: Eventos) {
  const dono = emPe(luta, "inimigo").find((p) => p.corpo === "tamandua");
  if (!dono || !(V.tamandua.reforcos as readonly number[]).includes(luta.rodada)) return;
  const casa = TODAS_AS_CASAS.filter((c) => colunaDe(c) >= COLUNAS - 2 && livre(luta, c)).sort((a, b) => colunaDe(b) - colunaDe(a) || distancia(a, dono.casa) - distancia(b, dono.casa) || a - b)[0];
  if (casa === undefined) return;
  const quem = novaPeca({ especie: classeDoCorpo("formiga"), corpo: "formiga", nome: SERVOS.formiga.nome, casa, plano: "avancar" }, "inimigo", luta.pesoDosInimigos);
  quem.id = `inimigo-formiga-r${luta.rodada}`;
  luta.pecas.push(quem);
  eventos.push({ tipo: "chegou", peca: quem.id, quem: { ...quem } });
}

/** Rodadas em que o vilão solta a habilidade: a primeira e depois de tantas em tantas. */
const rodadaDaHabilidade = (rodada: number) => rodada >= T.capitaoGritaNaRodada && (rodada - T.capitaoGritaNaRodada) % V.habilidadeCada === 0;

// ───────────────────────────── Andamento da luta ─────────────────────────────

/** A vez inteira de uma peça. As condições que ela já trazia acabam junto com a vez. */
function vezDe(luta: Luta, peca: Peca, eventos: Eventos) {
  const trazia = peca.estados ?? [];
  agir(luta, peca, eventos);
  if (trazia.length) peca.estados = peca.estados!.filter((e) => !trazia.includes(e));
}

function agir(luta: Luta, peca: Peca, eventos: Eventos) {
  if (eVilao(peca.corpo)) {
    if (rodadaDaHabilidade(luta.rodada)) peca.chamado = true;
    else if (rodadaDaHabilidade(luta.rodada + 1) && luta.rodada < RODADAS) eventos.push({ tipo: "avisou", peca: peca.id });
  } else if (!peca.corpo && peca.capitao && luta.rodada >= T.capitaoGritaNaRodada && !peca.usouPoder) peca.chamado = true;

  if (peca.pausa) {
    eventos.push({ tipo: "perdeuVez", peca: peca.id, motivo: peca.pausa });
    peca.pausa = null;
    return;
  }

  if (gostaDeMel(peca)) {
    const pote = [peca.casa, ...vizinhas(peca.casa)].find((casa) => luta.mel.includes(casa));
    if (pote !== undefined) {
      luta.mel = luta.mel.filter((casa) => casa !== pote);
      const cura = (peca.classe === "glutao" ? T.classes.glutao.cura : 0) + (peca.sonho ? T.sonhos.urso.cura : 0);
      if (peca.sonho) eventos.push({ tipo: "comeu", peca: peca.id, casa: pote });
      curar(peca, cura, eventos);
      if (!peca.sonho) {
        eventos.push({ tipo: "perdeuVez", peca: peca.id, motivo: "mel" });
        return;
      }
    }
  }

  if (peca.classe === "tricoteira") {
    for (const amigo of emPe(luta, peca.time)) if (encostado(amigo, peca)) curar(amigo, T.classes.tricoteira.cura, eventos);
  }

  if (peca.chamado && podeSoltar(luta, peca)) {
    peca.chamado = false;
    peca.usouPoder = true;
    if (eVilao(peca.corpo)) HABILIDADES[peca.corpo](luta, peca, eventos);
    else PODERES[peca.especie](luta, peca, eventos);
    if (!aindaBate(peca)) return;
  }
  if (peca.corpo === "toupeira" && !peca.gastou && luta.rodada >= V.toupeira.rodada) cavar(luta, peca, eventos);

  let jogada = escolherJogada(luta, peca);
  if (peca.corpo && peca.plano === "proteger" && !jogada?.bate && luta.rodada >= T.guardaAcordaNaRodada) {
    peca.plano = "avancar";
    jogada = escolherJogada(luta, peca);
  }
  if (!jogada) return;
  if (jogada.caminho.length) {
    peca.casa = jogada.caminho.at(-1)!;
    eventos.push({ tipo: "anda", peca: peca.id, caminho: jogada.caminho, voando: false });
  }
  if (jogada.bate && bater(luta, peca, jogada.alvo, eventos)) soltarHabilidade(luta, peca, jogada.alvo, eventos);
}

/** Faz o sonho dos heróis do jogador andar com o que acabou de acontecer (herois.ts diz a regra de cada um). */
function anotarFeitos(luta: Luta, eventos: readonly EventoDoTabuleiro[]): void {
  const nosso = (id: string, especie: SpeciesId) => {
    const p = pecaDe(luta, id)!;
    return p.time === "jogador" && p.especie === especie;
  };
  const mais = (heroi: SpeciesId) => { luta.feitos[heroi] = (luta.feitos[heroi] ?? 0) + 1; };
  for (const e of eventos) {
    if (e.tipo === "golpe") {
      if (nosso(e.alvo, "ovelha")) mais("ovelha");
      if (nosso(e.peca, "coruja")) mais("coruja");
      if (nosso(e.peca, "javali")) {
        if (e.motivos.includes("investida")) mais("javali");
        if (!e.vida) mais("javali");
      }
    } else if (e.tipo === "efeito" && e.efeito === "uivo") {
      const p = pecaDe(luta, e.peca)!;
      if (p.time === "jogador" && p.especie !== "lobo") mais("lobo");
    } else if ((e.tipo === "comeu" || (e.tipo === "perdeuVez" && e.motivo === "mel")) && nosso(e.peca, "urso")) mais("urso");
  }
}

function conferirFim(luta: Luta): FimDaLuta | null {
  if (!emPe(luta, "inimigo").length) return { venceu: true, motivo: "inimigosCairam" };
  if (!emPe(luta, "jogador").length) return { venceu: false, motivo: "bandoCaiu" };
  return null;
}

/**
 * Anda um lance: abre a rodada ou dá a vez a uma peça. Devolve o que aconteceu, na ordem.
 * Os gritos entram entre um lance e outro. Depois do fim, devolve lista vazia.
 */
export function proximoLance(luta: Luta): EventoDoTabuleiro[] {
  if (luta.fim) return [];
  luta.lances++;
  const eventos: Eventos = [];
  luta.fila = luta.fila.filter((id) => pecaDe(luta, id)!.vida > 0);

  if (!luta.fila.length) {
    if (luta.rodada >= RODADAS) {
      luta.fim = semCapitao(luta) ? { venceu: true, motivo: "capitao" } : { venceu: false, motivo: "tempo" };
    } else {
      luta.rodada++;
      eventos.push({ tipo: "rodada", rodada: luta.rodada });
      chamarFormiga(luta, eventos);
      luta.fila = ordemDaRodada(luta).map((p) => p.id);
    }
  } else {
    const peca = pecaDe(luta, luta.fila.shift()!)!;
    eventos.push({ tipo: "vez", peca: peca.id });
    vezDe(luta, peca, eventos);
    anotarFeitos(luta, eventos);
    luta.fim = conferirFim(luta);
  }
  if (luta.fim) eventos.push({ tipo: "fim", fim: luta.fim });
  return eventos;
}

/** Por que este grito não pode sair agora, ou null se pode. */
export function problemaDoGrito(luta: Luta, grito: Grito): string | null {
  if (luta.fim) return "A luta já acabou.";
  if (luta.gritos < 1) return "O chefe ficou sem voz.";
  const peca = luta.pecas.find((p) => p.time === "jogador" && p.especie === grito.heroi);
  if (!peca) return "Esse herói não está na luta.";
  if (!peca.vida) return `${peca.nome} está vendo estrelas.`;
  if (grito.tipo === "plano") {
    if (!PLANOS.includes(grito.plano)) return "Esse plano não existe.";
    return peca.plano === grito.plano ? `${peca.nome} já está nesse plano.` : null;
  }
  if (peca.usouPoder) return `${peca.nome} já usou o superpoder nesta luta.`;
  return peca.chamado ? `${peca.nome} já ouviu.` : null;
}

/** Grito do chefe. O poder sai na próxima vez do herói; o plano muda na hora, e a casa atual vira o posto. */
export function gritar(luta: Luta, grito: Grito): boolean {
  if (problemaDoGrito(luta, grito)) return false;
  const peca = luta.pecas.find((p) => p.time === "jogador" && p.especie === grito.heroi)!;
  luta.gritos--;
  if (grito.tipo === "poder") {
    peca.chamado = true;
    luta.historico.push({ tipo: "poder", heroi: grito.heroi, lance: luta.lances });
  } else {
    peca.plano = grito.plano;
    peca.posto = peca.casa;
    luta.historico.push({ tipo: "plano", heroi: grito.heroi, plano: grito.plano, lance: luta.lances });
  }
  return true;
}

/**
 * Leva a luta até o lance `ate` (ou até o fim) com os gritos nos lances em que saíram. Altera a luta recebida.
 * Devolve false se algum grito não valia (fora de ordem, sem voz, herói caído, depois de `ate`...).
 */
export function avancarLuta(luta: Luta, gritos: readonly GritoDado[], ate = Infinity): boolean {
  let proximo = 0;
  for (;;) {
    while (gritos[proximo]?.lance === luta.lances) if (!gritar(luta, gritos[proximo++]!)) return false;
    if (luta.fim || luta.lances >= ate) return proximo === gritos.length;
    proximoLance(luta);
  }
}

/** Joga a luta inteira. É assim que o servidor confere o resultado. Devolve null se algum grito não valia. */
export function repetirLuta(terra: TerraDeLuta, bando: readonly HeroiNoTabuleiro[], gritos: readonly GritoDado[] = [], opcoes: OpcoesDaLuta = {}): Luta | null {
  const luta = criarLuta(terra, bando, opcoes);
  return avancarLuta(luta, gritos) ? luta : null;
}

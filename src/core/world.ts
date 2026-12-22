/**
 * Mapa de territórios do WarBaridade (GDD §6.4 e §6.5). TypeScript puro: sem DOM, Canvas ou React.
 *
 * Aqui moram os tipos do mundo, a geração do mapa por seed, a vizinhança e as regras de posse e
 * diplomacia que valem para todos. Quem decide as jogadas dos rivais é ai.ts.
 *
 * O jogador é a string JOGADOR ("jogador"); cada player de IA tem o próprio id.
 * O estado é JSON puro. Funções que recebem WorldState ALTERAM o mundo recebido (como em battle.ts);
 * as que recebem GameState (em ai.ts) devolvem um estado novo (como em game.ts).
 *
 * Determinismo: o sorteio mora em `world.rng` e só se usam contas iguais em qualquer motor JS.
 */
import { BALANCE } from "./balance";
import { troopStrength, type DiaOuNoite, type Terreno, type Tropa } from "./battle";
import { SPECIES_IDS, type Buildings, type Resources, type SpeciesId, type TroopMap } from "./game";

// ───────────────────────────── Tipos públicos ─────────────────────────────

export const JOGADOR = "jogador";
/** "jogador" ou o id de um player de IA. */
export type PlayerId = string;
export type Personalidade = "amistoso" | "oportunista" | "agressivo" | "comerciante";
export type Relacao = "neutro" | "amizade" | "alianca" | "hostil" | "guerra";

export interface Territorio {
  id: string;
  nome: string;
  /** Posição em um mapa de MAPA.largura x MAPA.altura. */
  x: number;
  y: number;
  /** Capital é segura: nunca muda de dono nem pode ser atacada. */
  capital: boolean;
  /** 1 (perto da vila do jogador, fácil) a 5 (longe de todas as capitais, difícil). Capital = 0. */
  nivel: number;
  terreno: Terreno;
  /** null = terra sem dono, defendida por bichos da região. */
  dono: PlayerId | null;
  /** Bichos de guarda. Nas terras do jogador fica vazia: quem defende é a tropa pronta da vila. */
  guarnicao: Tropa;
  /** Produção extra por minuto para o dono. */
  bonus: Resources;
  /** O que o atacante leva se vencer. */
  saque: Resources;
  /** Ids dos territórios que fazem fronteira. */
  vizinhos: string[];
  /** Passagem: fica no caminho mais curto entre a vila do jogador e os rivais. Quem manda nela vê a marcha antes. */
  passagem?: boolean;
}

export interface PlayerIA {
  id: PlayerId;
  vila: string;
  chefe: string;
  cor: string;
  personalidade: Personalidade;
  especieFavorita: SpeciesId;
  recursos: Resources;
  /** Mesmos tipos da vila do jogador: a IA joga com as mesmas regras de produção. */
  tropa: TroopMap;
  predios: Buildings;
  /** O que esta IA acha de cada player, de -100 a 100. */
  opiniao: Record<PlayerId, number>;
  /** Antes deste turno ela não ataca nem trai: a tropa está se ajeitando do último ataque. */
  agirNoTurno: number;
  /** A vila está em obra até este turno. */
  obraAteTurno: number;
  /** Quem a traiu ou tomou terra dela, e até quando ela quer o troco. */
  vinganca: { contra: PlayerId; ateTurno: number } | null;
  /** Última fala do chefe, para a tela de diplomacia. */
  fala: string;
}

export interface Pacto {
  tipo: "alianca" | "guerra" | "tregua";
  a: PlayerId;
  b: PlayerId;
  desdeTurno: number;
  /** null = sem prazo. */
  ateTurno: number | null;
}

/** Ataque de uma IA a um território do jogador, já a caminho. */
export interface Marcha {
  id: number;
  ia: PlayerId;
  alvo: string;
  tropa: Tropa;
  chegaNoTurno: number;
  motivo: "ambicao" | "vinganca" | "traicao";
  /** Sócios da união que mandaram bichos junto. Já estão somados em `tropa`. */
  socios?: Array<{ ia: PlayerId; tropa: Tropa }>;
}

/** Acordo que uma IA ofereceu ao jogador. `oferece` já saiu do cofre da IA e volta se não der certo. */
export interface Proposta {
  id: number;
  ia: PlayerId;
  tipo: "alianca" | "paz" | "troca" | "cobranca" | "divisao";
  oferece: Resources;
  pede: Resources;
  expiraNoTurno: number;
  texto: string;
  /** Só na divisão: a terra que o aliado pede. */
  terra?: string;
}

export type TipoNoticia =
  | "conquista" | "ataqueFalhou" | "marcha" | "defesa" | "perda" | "alianca" | "fimAlianca" | "guerra"
  | "paz" | "traicao" | "presente" | "proposta" | "troca" | "amizade" | "reforco"
  | "uniao" | "acordo" | "rotina";

export interface Noticia {
  turno: number;
  tipo: TipoNoticia;
  texto: string;
  /** Quem fez e contra quem, para ícones e filtros. */
  quem: PlayerId;
  alvo: PlayerId | null;
  territorio: string | null;
  /** Por que o chefe fez isso, em frase pronta. */
  porque?: string;
}

/** Traição ainda fresca: enquanto durar, a vítima luta com vantagem contra o traidor e não aceita paz. */
export interface Traicao {
  traidor: PlayerId;
  vitima: PlayerId;
  ateTurno: number;
}

/** O que cada IA lembra das últimas conversas com o jogador. */
export interface AgendaDiplomatica {
  /** Presentes recentes e quando chegou o último: muitos seguidos enjoam. */
  mimos: number;
  mimoTurno: number;
  /** Até quando ela não quer ouvir outra proposta de aliança. */
  recusaAteTurno: number;
  /** Até quando novas trocas não melhoram a opinião. */
  trocaAteTurno: number;
  /** Até quando a tropa dela descansa do último reforço. */
  ajudaAteTurno: number;
  /** Até quando ela não puxa conversa de novo (proposta ou presente). */
  conversaAteTurno?: number;
}

export interface WorldState {
  versao: 1;
  seed: number;
  /** Estado interno do sorteio. */
  rng: number;
  turno: number;
  /** Hora da ilha no último turno (ISO). */
  ultimoTurnoEm: string;
  territorios: Territorio[];
  ias: PlayerIA[];
  pactos: Pacto[];
  /** Fama pública de cada player, de 0 a 100. Trair derruba. */
  reputacao: Record<PlayerId, number>;
  marchas: Marcha[];
  propostas: Proposta[];
  /** Mais nova primeiro. */
  noticias: Noticia[];
  /** Turno até o qual a tropa do player luta com vergonha da última derrota. */
  vergonhaAte: Record<PlayerId, number>;
  /** Antes deste turno nenhuma IA marcha contra o jogador (menos por vingança). */
  sossegoAteTurno: number;
  proximoId: number;
  /** Ausentes em mundos salvos antes da diplomacia; nascem no primeiro uso. */
  traicoes?: Traicao[];
  agenda?: Record<PlayerId, AgendaDiplomatica>;
  /** Última união dos rivais contra o jogador. Vale até `ateTurno`. */
  uniao?: { membros: PlayerId[]; ateTurno: number };
  /** Ausente = primeira temporada, sem luta contada. Leia com temporadaDe (temporada.ts). */
  temporada?: Temporada;
}

export interface Temporada {
  /** 1 = a primeira. */
  numero: number;
  /** Lutas do jogador nesta temporada, no ataque e na defesa. */
  vitorias: number;
  derrotas: number;
}

export interface Ponto {
  x: number;
  y: number;
}

export const MAPA = { largura: 1_000, altura: 700 } as const;

/** Contorno da ilha (convexo, para toda célula ser um pedaço só). */
export const ILHA: readonly Ponto[] = [
  [30, 270], [130, 110], [320, 30], [560, 12], [780, 35], [920, 130], [975, 290],
  [965, 450], [880, 600], [700, 675], [450, 690], [240, 645], [95, 530], [35, 400],
].map(([x, y]) => ({ x: x!, y: y! }));

const NOMES = [
  "Campo das Penas", "Brejo do Ronco", "Ponte Bamba", "Vale do Cochilo", "Mata do Susto", "Colina do Espirro",
  "Morro do Mel", "Porto Furado", "Pedra Rachada", "Pico do Rosnado", "Lagoa do Soluço", "Bosque da Coceira",
  "Ladeira do Tombo", "Poço do Eco", "Campina do Bocejo", "Barranco da Vergonha", "Gruta do Pum",
  "Curva do Tropeço", "Planície da Lã", "Moinho Torto", "Serra do Arrepio", "Charco do Tamanco",
  "Vau da Canela Fria", "Horta do Ronronado", "Beco do Cochicho", "Lajedo do Escorregão", "Toca da Meia Perdida",
  "Mirante do Bico", "Várzea do Chulé", "Trilha do Resmungo", "Clareira do Pijama", "Penhasco do Ai Ai Ai",
  "Riacho da Risada", "Campo do Pé Trocado", "Morro da Preguiça", "Mata do Cafuné", "Pântano do Tchibum",
  "Colina da Fofoca",
] as const;

// ───────────────────────────── Sorteio ─────────────────────────────

type ComRng = { rng: number };

/** mulberry32, igual ao da batalha: de 0 (inclusive) a 1 (exclusive). */
export function roll(w: ComRng): number {
  w.rng = (w.rng + 0x6d2b79f5) >>> 0;
  let t = w.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
}

export const rollInt = (w: ComRng, min: number, max: number): number =>
  min + Math.floor(roll(w) * (max - min + 1));

export function shuffle<T>(w: ComRng, lista: readonly T[]): T[] {
  const nova = [...lista];
  for (let i = nova.length - 1; i > 0; i--) {
    const j = rollInt(w, 0, i);
    [nova[i], nova[j]] = [nova[j]!, nova[i]!];
  }
  return nova;
}

// ───────────────────────────── Geometria ─────────────────────────────

const dist = (a: Ponto, b: Ponto) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));

function naIlha(p: Ponto): boolean {
  return ILHA.every((a, i) => {
    const b = ILHA[(i + 1) % ILHA.length]!;
    return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= 0;
  });
}

type Vertice = Ponto & { vizinho: number | null };

/** Voronoi por corte: cada ponto fica com o pedaço da ilha que está mais perto dele. */
function celulas(pontos: readonly Ponto[]): Vertice[][] {
  return pontos.map((a, ia) => {
    let poly: Vertice[] = ILHA.map((p) => ({ ...p, vizinho: null }));
    pontos.forEach((b, ib) => {
      if (ia === ib) return;
      const lado = (p: Ponto) => (p.x - (a.x + b.x) / 2) * (b.x - a.x) + (p.y - (a.y + b.y) / 2) * (b.y - a.y);
      const corte: Vertice[] = [];
      poly.forEach((p, i) => {
        const q = poly[(i + 1) % poly.length]!;
        const dp = lado(p);
        const dq = lado(q);
        if (dp <= 0) corte.push(p);
        if ((dp <= 0 && dq > 0) || (dp > 0 && dq <= 0)) {
          const t = dp / (dp - dq);
          corte.push({
            x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t,
            vizinho: dp <= 0 ? ib : p.vizinho,
          });
        }
      });
      poly = corte;
    });
    return poly;
  });
}

/** Contorno de cada território, para desenhar o mapa no Canvas ou em SVG. */
export function mapCells(w: WorldState): Record<string, Ponto[]> {
  const formas = celulas(w.territorios);
  return Object.fromEntries(w.territorios.map((t, i) => [t.id, formas[i]!.map(({ x, y }) => ({ x, y }))]));
}

function fronteiras(pontos: readonly Ponto[]): number[][] {
  const listas = pontos.map(() => new Set<number>());
  celulas(pontos).forEach((poly, i) => {
    poly.forEach((p, k) => {
      const q = poly[(k + 1) % poly.length]!;
      if (p.vizinho === null || dist(p, q) < BALANCE.mundo.mapa.fronteiraMin) return;
      listas[i]!.add(p.vizinho);
      listas[p.vizinho]!.add(i);
    });
  });
  return listas.map((s) => [...s].sort((a, b) => a - b));
}

/** Passos de `origem` até cada ponto (Infinity = isolado). */
function passos(viz: readonly number[][], origem: number): number[] {
  const d = viz.map(() => Infinity);
  d[origem] = 0;
  const fila = [origem];
  for (const i of fila) for (const j of viz[i]!) if (d[j] === Infinity) { d[j] = d[i]! + 1; fila.push(j); }
  return d;
}

// ───────────────────────────── Geração ─────────────────────────────

export interface VagaDeIA {
  id: PlayerId;
  nomeDaVila: string;
  especieFavorita: SpeciesId;
  terreno: Terreno;
}

/** Cantos das IAs, do mais perto ao mais longe do jogador. */
const CANTOS: readonly Ponto[] = [{ x: 420, y: 110 }, { x: 420, y: 590 }, { x: 840, y: 180 }, { x: 830, y: 530 }];

/**
 * Gera o mapa: capital do jogador a oeste, uma capital por IA e os territórios entre elas.
 * Garante: tudo ligado, o jogador começa com 2 ou mais vizinhos sem dono, capitais nunca se encostam
 * e cada IA começa com a mesma quantidade de terras.
 */
/** `nivelAMais` sobe a dificuldade de toda terra (temporadas seguintes). */
export function generateMap(w: ComRng, vagas: readonly VagaDeIA[], nivelAMais = 0): Territorio[] {
  const M = BALANCE.mundo.mapa;
  if (vagas.length > CANTOS.length) throw new RangeError(`O mapa aceita até ${CANTOS.length} players de IA.`);
  for (let tentativa = 0; tentativa < M.tentativas; tentativa++) {
    const mapa = tentarMapa(w, vagas, nivelAMais);
    if (mapa) return mapa;
  }
  throw new Error("Não consegui gerar um mapa válido. Confira BALANCE.mundo.mapa.");
}

function tentarMapa(w: ComRng, vagas: readonly VagaDeIA[], nivelAMais: number): Territorio[] | null {
  const M = BALANCE.mundo.mapa;
  const perto = (p: Ponto, folga: number): Ponto => ({
    x: Math.round(p.x + (roll(w) - 0.5) * folga), y: Math.round(p.y + (roll(w) - 0.5) * folga),
  });
  const pontos: Ponto[] = [perto({ x: 135, y: 340 }, 50), ...vagas.map((_, i) => perto(CANTOS[i]!, 70))];
  const capitais = pontos.length;

  // Cada território novo cai, entre alguns sorteios, no lugar mais vazio.
  for (let n = 0; n < M.territorios; n++) {
    let melhor: Ponto | null = null;
    let folga = -1;
    for (let k = 0; k < M.sorteiosPorPonto; k++) {
      const p = { x: rollInt(w, 60, MAPA.largura - 60), y: rollInt(w, 50, MAPA.altura - 50) };
      if (!naIlha(p)) continue;
      // Perto de castelo pede mais espaço: o desenho dele é grande e cobriria o nome da terra.
      const d = Math.min(...pontos.map((o, i) => dist(o, p) * (i < capitais ? M.folgaDaCapital : 1)));
      if (d > folga) { melhor = p; folga = d; }
    }
    if (!melhor) return null;
    pontos.push(melhor);
  }

  const viz = fronteiras(pontos);
  const longe = passos(viz, 0);
  if (longe.includes(Infinity)) return null;
  for (let i = 0; i < capitais; i++) if (viz[i]!.some((j) => j < capitais)) return null;
  if (viz[0]!.length < 2) return null;

  // Terras iniciais das IAs: sempre ligadas à capital e nunca coladas na vila do jogador.
  const donoDe = new Map<number, number>();
  for (let rodada = 0; rodada < M.territoriosPorIa; rodada++) {
    for (let c = 1; c < capitais; c++) {
      const base = [c, ...[...donoDe].filter(([, d]) => d === c).map(([t]) => t)];
      const livres = [...new Set(base.flatMap((i) => viz[i]!))]
        .filter((j) => j >= capitais && !donoDe.has(j) && longe[j]! > 1)
        .sort((a, b) => dist(pontos[a]!, pontos[c]!) - dist(pontos[b]!, pontos[c]!) || a - b);
      if (livres[0] === undefined) return null;
      donoDe.set(livres[0], c);
    }
  }

  // Mais de um caminho até todo lugar: nenhuma terra sozinha pode separar o mapa em dois.
  if (viz.some((_, i) => i >= capitais && !ligadoSem(viz, i))) return null;
  const passagens = acharPassagens(viz, capitais, longe, (i) => donoDe.has(i));
  if (passagens.size < 2) return null;
  const livres = shuffle(w, pontos.map((_, i) => i).filter((i) => i >= capitais && !donoDe.has(i) && longe[i]! > 1));
  // Os tipos de terra vão em rodízio pelas livres, da mais perto à mais longe, para nenhum canto ficar sem nada.
  const tipos = (Object.entries(M.terrenos) as Array<[Terreno, number]>).flatMap(([tipo, n]) =>
    Array.from({ length: n }, (_, k) => ({ tipo, ordem: (k + 0.5) / n }))).sort((a, b) => a.ordem - b.ordem);
  livres.sort((a, b) => longe[a]! - longe[b]!);
  const terrenoDe = new Map(tipos.slice(0, livres.length).map(({ tipo }, k) => [livres[k]!, tipo]));

  const voltas = vagas.map((_, c) => passos(viz, c + 1));
  const dosRivais = viz.map((_, i) => Math.min(...voltas.map((v) => v[i]!)));

  const nomes = shuffle(w, NOMES);
  const id = (i: number) => (i === 0 ? "capital" : i < capitais ? `capital-${vagas[i - 1]!.id}` : `t${i - capitais + 1}`);
  return pontos.map((p, i) => {
    const vizinhos = viz[i]!.map(id);
    if (i < capitais) {
      const vaga = vagas[i - 1];
      return {
        id: id(i), nome: vaga?.nomeDaVila ?? "Sua vila", ...p, capital: true, nivel: 0,
        terreno: vaga?.terreno ?? "campo", dono: vaga?.id ?? JOGADOR, guarnicao: {},
        bonus: { patacas: 0, madeira: 0, comida: 0 }, saque: { patacas: 0, madeira: 0, comida: 0 }, vizinhos,
      };
    }
    const vaga = vagas[(donoDe.get(i) ?? 0) - 1];
    // Terra livre perto de um rival é mais fácil, para ele ter para onde crescer. O miolo do mapa é o mais disputado.
    const nivel = Math.min(5, nivelAMais + Math.min(longe[i]!, vaga ? Infinity : dosRivais[i]! + 1));
    const terreno = vaga?.terreno ?? terrenoDe.get(i) ?? "campo"; // colada na vila é campo: a primeira batalha é sem surpresa
    const favorita = vaga?.especieFavorita ?? SPECIES_IDS[rollInt(w, 0, SPECIES_IDS.length - 1)]!;
    return {
      id: id(i), nome: nomes[(i - capitais) % nomes.length]!, ...p, capital: false, nivel, terreno,
      dono: vaga?.id ?? null,
      guarnicao: randomTroop(w, BALANCE.mundo.forcaPorNivel[nivel]!, favorita),
      bonus: bonusDe(nivel, terreno), saque: saqueDe(nivel), vizinhos,
      ...(passagens.has(i) ? { passagem: true } : {}),
    };
  });
}

/** O mapa continua ligado se esta terra sumir? */
function ligadoSem(viz: readonly number[][], fora: number): boolean {
  const vistos = new Set([0]);
  for (const i of vistos) for (const j of viz[i]!) if (j !== fora) vistos.add(j);
  return vistos.size === viz.length - 1;
}

/** As terras livres por onde passam mais caminhos curtos entre a vila do jogador e as capitais rivais. */
function acharPassagens(viz: readonly number[][], capitais: number, longe: readonly number[], temDono: (i: number) => boolean): Set<number> {
  const uso = viz.map(() => 0);
  for (let c = 1; c < capitais; c++) {
    const volta = passos(viz, c);
    const total = longe[c]!;
    // Quantas terras dividem cada passo do caminho: quanto menos, mais estreita a passagem.
    const noPasso = Array.from({ length: total + 1 }, (_, d) => viz.map((_, i) => i).filter((i) => longe[i] === d && volta[i] === total - d));
    for (const grupo of noPasso) for (const i of grupo) uso[i]! += 1 / grupo.length;
  }
  return new Set(viz.map((_, i) => i)
    .filter((i) => i >= capitais && longe[i]! > 1 && !temDono(i) && uso[i]! > 0)
    .sort((a, b) => uso[b]! - uso[a]! || a - b).slice(0, BALANCE.mundo.mapa.passagens));
}

function bonusDe(nivel: number, terreno: Terreno): Resources {
  const total = BALANCE.mundo.bonusPorNivel[nivel]!;
  const parte = BALANCE.mundo.bonusPorTerreno[terreno];
  return {
    patacas: Math.round(total * parte.patacas),
    madeira: Math.round(total * parte.madeira),
    comida: Math.round(total * parte.comida),
  };
}

function saqueDe(nivel: number): Resources {
  const base = BALANCE.mundo.saquePorNivel[nivel]!;
  return {
    patacas: base,
    madeira: Math.round(base * BALANCE.mundo.saqueMadeira),
    comida: Math.round(base * BALANCE.mundo.saqueComida),
  };
}

/** Tropa sorteada com mais ou menos a força pedida, puxando para a espécie favorita. Nunca vazia. */
export function randomTroop(w: ComRng, forca: number, favorita: SpeciesId): Tropa {
  const tropa: Tropa = { galinha: 1 };
  let falta = forca - BALANCE.especies.galinha.forca;
  while (falta >= BALANCE.especies.galinha.forca / 2) {
    const cabem = SPECIES_IDS.filter((id) => BALANCE.especies[id].forca <= falta * 0.6 + 5);
    const opcoes = cabem.length > 0 ? cabem : (["galinha"] as SpeciesId[]);
    const id = opcoes.includes(favorita) && roll(w) < 0.35 ? favorita : opcoes[rollInt(w, 0, opcoes.length - 1)]!;
    tropa[id] = (tropa[id] ?? 0) + 1;
    falta -= BALANCE.especies[id].forca;
  }
  return tropa;
}

// ───────────────────────────── Consultas ─────────────────────────────

export function getTerritory(w: WorldState, id: string): Territorio {
  const t = w.territorios.find((item) => item.id === id);
  if (!t) throw new RangeError(`Território desconhecido: ${id}`);
  return t;
}

export function getAi(w: WorldState, id: PlayerId): PlayerIA {
  const ia = w.ias.find((item) => item.id === id);
  if (!ia) throw new RangeError(`Player de IA desconhecido: ${id}`);
  return ia;
}

/** Territórios conquistados (a capital não entra na conta). */
export const territoriesOf = (w: WorldState, dono: PlayerId): Territorio[] =>
  w.territorios.filter((t) => t.dono === dono && !t.capital);

export const playerName = (w: WorldState, id: PlayerId): string =>
  id === JOGADOR ? "sua vila" : getAi(w, id).vila;

/** O território encosta na capital ou em alguma terra deste player? */
export const canReach = (w: WorldState, quem: PlayerId, t: Territorio): boolean =>
  t.vizinhos.some((v) => getTerritory(w, v).dono === quem);

export function dayOrNight(w: WorldState): DiaOuNoite {
  const dia = BALANCE.mundo.turnosPorDia;
  return w.turno % dia < dia / 2 ? "dia" : "noite";
}

/** Bônus de produção por minuto de todas as terras de um player. */
export function territoryBonus(w: WorldState, dono: PlayerId): Resources {
  const total: Resources = { patacas: 0, madeira: 0, comida: 0 };
  for (const t of territoriesOf(w, dono)) {
    total.patacas += t.bonus.patacas;
    total.madeira += t.bonus.madeira;
    total.comida += t.bonus.comida;
  }
  return total;
}

export const garrisonStrength = (w: WorldState, t: Territorio): number => troopStrength(t.guarnicao, dayOrNight(w));

export const isAshamed = (w: WorldState, quem: PlayerId): boolean => (w.vergonhaAte[quem] ?? 0) > w.turno;

// ───────────────────────────── Diplomacia ─────────────────────────────

export function pactBetween(w: WorldState, a: PlayerId, b: PlayerId): Pacto | null {
  return w.pactos.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a)) ?? null;
}

export const alliesOf = (w: WorldState, quem: PlayerId): PlayerId[] =>
  w.pactos.filter((p) => p.tipo === "alianca" && (p.a === quem || p.b === quem)).map((p) => (p.a === quem ? p.b : p.a));

/** Relação do ponto de vista de uma IA. Trégua é um pacto à parte: veja pactBetween. */
export function relation(w: WorldState, iaId: PlayerId, com: PlayerId = JOGADOR): Relacao {
  const pacto = pactBetween(w, iaId, com);
  if (pacto && pacto.tipo !== "tregua") return pacto.tipo;
  const opiniao = getAi(w, iaId).opiniao[com] ?? 0;
  return opiniao >= BALANCE.ia.amizade ? "amizade" : opiniao <= BALANCE.ia.hostil ? "hostil" : "neutro";
}

/** Troca o pacto entre dois players. `null` só desfaz o que havia. */
export function setPact(
  w: WorldState, a: PlayerId, b: PlayerId, tipo: Pacto["tipo"] | null, duraTurnos: number | null = null,
): void {
  if (a === b) throw new RangeError("Ninguém faz pacto com o espelho.");
  const antigo = pactBetween(w, a, b);
  w.pactos = w.pactos.filter((p) => p !== antigo);
  if (tipo) w.pactos.push({ tipo, a, b, desdeTurno: w.turno, ateTurno: duraTurnos === null ? null : w.turno + duraTurnos });
}

/** Opinião só existe do lado da IA; chamar com o jogador não faz nada. */
export function changeOpinion(w: WorldState, quem: PlayerId, sobre: PlayerId, pontos: number): void {
  const ia = w.ias.find((item) => item.id === quem);
  if (!ia || quem === sobre) return;
  ia.opiniao[sobre] = Math.min(100, Math.max(-100, (ia.opiniao[sobre] ?? 0) + pontos));
}

export function changeReputation(w: WorldState, quem: PlayerId, pontos: number): void {
  w.reputacao[quem] = Math.min(100, Math.max(0, (w.reputacao[quem] ?? BALANCE.mundo.reputacaoInicial) + pontos));
}

/**
 * Traição (GDD §6.5): custa reputação, estraga a opinião de todos e o traído quer vingança.
 * Vale para IA e jogador. Devolve false se não havia aliança para trair.
 */
export function betray(w: WorldState, traidor: PlayerId, vitima: PlayerId): boolean {
  if (pactBetween(w, traidor, vitima)?.tipo !== "alianca") return false;
  const T = BALANCE.ia.traicao;
  setPact(w, traidor, vitima, "guerra");
  w.traicoes = [
    ...(w.traicoes ?? []).filter((t) => t.traidor !== traidor || t.vitima !== vitima),
    { traidor, vitima, ateTurno: w.turno + BALANCE.ia.vingancaDura },
  ];
  changeReputation(w, traidor, T.reputacao);
  for (const ia of w.ias) changeOpinion(w, ia.id, traidor, ia.id === vitima ? T.vitima : T.outros);
  const ferido = w.ias.find((ia) => ia.id === vitima);
  if (ferido) {
    ferido.vinganca = { contra: traidor, ateTurno: w.turno + BALANCE.ia.vingancaDura };
    ferido.agirNoTurno = w.turno + 1;
  }
  addNews(w, "traicao", `${maiuscula(playerName(w, traidor))} traiu ${playerName(w, vitima)}! Até as galinhas ficaram de bico aberto.`, traidor, vitima);
  return true;
}

/** `traidor` traiu `vitima` há pouco tempo? */
export const isBetrayed = (w: WorldState, vitima: PlayerId, traidor: PlayerId): boolean =>
  (w.traicoes ?? []).some((t) => t.vitima === vitima && t.traidor === traidor && t.ateTurno > w.turno);

export function addNews(
  w: WorldState, tipo: TipoNoticia, texto: string, quem: PlayerId, alvo: PlayerId | null = null, territorio: string | null = null,
  porque?: string,
): void {
  w.noticias.unshift({ turno: w.turno, tipo, texto, quem, alvo, territorio, ...(porque ? { porque } : {}) });
  w.noticias.length = Math.min(w.noticias.length, BALANCE.mundo.noticiasGuardadas);
}

export const maiuscula = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1);

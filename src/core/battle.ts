/**
 * Batalha híbrida do WarBaridade (GDD §6.3 e §6.4). TypeScript puro: sem DOM, Canvas ou React.
 *
 * O jogador monta a tropa antes; durante a luta só dispara superpoderes.
 *
 *   const luta = createBattle({ galinha: 8 }, { urso: 1 }, { diaOuNoite: "dia", seed: 42 });
 *   step(luta, dtMs);                          // a cada quadro
 *   triggerPower(luta, "ataque", "galinha");   // clique do jogador
 *   for (const ev of drainEvents(luta)) ...    // sons, balões, números de dano
 *   if (isOver(luta)) mostrar(result(luta));
 *
 * Determinismo: a luta anda em passos fixos de TICK_MS, o sorteio mora no estado e só se usam
 * operações que dão o mesmo resultado em qualquer motor JS (nada de Math.sin ou Math.hypot).
 * Mesma seed + mesmos poderes nos mesmos ticks = mesma batalha, no browser ou na API.
 *
 * O estado é JSON puro (dá para salvar com JSON.stringify) e é ALTERADO por step/triggerPower.
 */
import { BALANCE } from "./balance";
import { SPECIES, SPECIES_IDS, type Resources, type SpeciesId, type TroopMap } from "./game";

// ───────────────────────────── Tipos públicos ─────────────────────────────

export type Lado = "ataque" | "defesa";
export type DiaOuNoite = "dia" | "noite";
/** floresta = emboscada; forte = paliçada da defesa; mel = cai mel mais vezes. */
export type Terreno = "campo" | "floresta" | "forte" | "mel";
export type Tropa = Partial<Record<SpeciesId, number>>;
export type TropaCompleta = Record<SpeciesId, number>;

export interface OpcoesBatalha {
  diaOuNoite: DiaOuNoite;
  /** Sem seed, uma é sorteada e fica em `state.seed` para repetir a luta. */
  seed?: number;
  terreno?: Terreno;
  /** Lados que disparam poderes sozinhos. Padrão: ["defesa"]. Use [] para controlar os dois. */
  ia?: Lado[];
  /** Lados que ainda sofrem a fraqueza temporária da última derrota. */
  envergonhados?: Lado[];
  /** Saque do território. Sem isto, é calculado pela força do vencido. */
  saque?: Resources;
  /**
   * Se o ataque vencer, os sobreviventes da defesa mudam de lado (GDD §6.3)?
   * Padrão: sim quando a IA defende; não quando o jogador defende, para a derrota dele ser leve.
   */
  captura?: boolean;
  /** Lados que lutam com a comida zerada: batem e aguentam menos. */
  famintos?: Lado[];
  /** Nomes usados nos eventos cômicos, ex.: { ataque: "Vila Cafuné" }. */
  nomes?: Partial<Record<Lado, string>>;
}

export interface Unidade {
  /** Também é a posição em `state.unidades`. */
  id: number;
  especie: SpeciesId;
  lado: Lado;
  x: number;
  y: number;
  vida: number;
  vidaMax: number;
  caiu: boolean;
  /** Escondida na floresta: não desenhe para o adversário. */
  oculto: boolean;
  alvo: number | null;
  /** Multiplicador de dano (menor que 1 se a tropa está envergonhada). */
  forcaMult: number;
  // Contadores em ms: maior que zero = efeito ativo.
  golpeMs: number;
  miraMs: number;
  atordoadoMs: number;
  cochiloMs: number;
  panicoMs: number;
  panicoEmMs: number;
  atraidoMs: number;
  casuloMs: number;
  tosquiadaMs: number;
  vooMs: number;
  investidaMs: number;
  tontoMs: number;
  uivoMs: number;
  comendoMs: number;
  enjoadoDeMelMs: number;
  /** Força do uivo recebido: 1 = normal, 0.5 = rouco. */
  uivoForca: number;
  /** Ovelha que teceu o casulo desta unidade. */
  donaDoCasulo: number | null;
  /** Inimigos já derrubados na investida atual. */
  atingidos: number[];
  cercado: boolean;
  jaPanicou: boolean;
  viuMel: boolean;
  surpresa: boolean;
}

export type Abatimento = "vergonha" | "fome";

export interface PoteDeMel {
  x: number;
  y: number;
  restaMs: number;
}

/** O que acontece na tela. Só efeito visual e sonoro: ignorar não muda a luta. */
export type EventoBatalha =
  | { tipo: "poder"; lado: Lado; especie: SpeciesId }
  | { tipo: "onda"; x: number; y: number; raio: number; especie: SpeciesId }
  | { tipo: "dano"; unidade: number; x: number; y: number; valor: number }
  | { tipo: "flecha"; de: number; para: number }
  | { tipo: "casulo"; unidade: number; x: number; y: number; bloqueou: boolean }
  | { tipo: "abraco"; unidade: number; x: number; y: number }
  | { tipo: "parede"; unidade: number; x: number; y: number }
  | { tipo: "caiu"; unidade: number; especie: SpeciesId; lado: Lado; x: number; y: number }
  | { tipo: "revelado"; unidade: number; x: number; y: number }
  | { tipo: "mel"; x: number; y: number }
  | { tipo: "palicada" }
  | { tipo: "fala"; unidade: number; texto: string }
  | { tipo: "fim"; vencedor: Lado };

export type TipoComico =
  | "panico" | "cacarejoAtraiu" | "ricochete" | "tosquiada" | "revelado" | "sono" | "parede"
  | "uivoAtraiu" | "rouco" | "mel" | "abracoVazio" | "surpresa" | "cercado";

export interface RegistroComico {
  tMs: number;
  tipo: TipoComico;
  lado: Lado;
  especie: SpeciesId;
  /** Ids das unidades envolvidas, sem repetir. */
  quem: number[];
}

export type MotivoFim = "todosCairam" | "rendicao" | "tempo";

export interface BattleState {
  seed: number;
  /** Estado interno do sorteio. */
  rng: number;
  tempoMs: number;
  /** Tempo recebido em step() que ainda não completou um tick. */
  sobraMs: number;
  diaOuNoite: DiaOuNoite;
  terreno: Terreno;
  ia: Lado[];
  captura: boolean;
  nomes: Record<Lado, string>;
  /** Por que um lado inteiro começou mais fraco, para a tela explicar. */
  abatimento: Record<Lado, Abatimento[]>;
  saqueBase: Resources | null;
  enviados: Record<Lado, TropaCompleta>;
  unidades: Unidade[];
  /** Recarga restante por lado e espécie, em ms. Só existe para espécies que vieram à luta. */
  recargas: Record<Lado, Partial<Record<SpeciesId, number>>>;
  usos: Record<Lado, Partial<Record<SpeciesId, number>>>;
  mel: PoteDeMel[];
  proximoMelMs: number;
  iaPensaMs: number;
  /** Vida da paliçada da defesa (0 = não há ou já caiu). */
  palicada: number;
  eventos: EventoBatalha[];
  diario: RegistroComico[];
  fim: { vencedor: Lado; motivo: MotivoFim } | null;
}

export interface RelatorioLado {
  enviados: TropaCompleta;
  /** Caíram na luta (tontos, sem gore). */
  caidos: TropaCompleta;
  /** Dos caídos, os que fugiram de vez. */
  perdas: TropaCompleta;
  /** Enviados menos perdas. Se o lado foi capturado, estes mudam de dono. */
  sobreviventes: TropaCompleta;
  /** Variação final da tropa do lado: já soma perdas e captura. */
  saldo: TropaCompleta;
}

export interface RelatorioBatalha {
  vencedor: Lado;
  perdedor: Lado;
  motivo: MotivoFim;
  duracaoMs: number;
  /** O ataque venceu e tomou o território. */
  conquista: boolean;
  ataque: RelatorioLado;
  defesa: RelatorioLado;
  /** Sobreviventes do vencido que entram para a tropa do vencedor. */
  capturados: TropaCompleta;
  /** Vai para o vencedor. */
  saque: Resources;
  /** Fraqueza temporária do perdedor. Nunca mexe em prédio. */
  vergonha: { lado: Lado; forca: number; duracaoMin: number };
  resumo: string;
  /** Frases prontas para a tela, em ordem de acontecimento. */
  eventosComicos: string[];
}

export interface EstadoPoder {
  /** A espécie veio à luta e ainda tem alguém de pé. */
  disponivel: boolean;
  pronto: boolean;
  faltaMs: number;
  totalMs: number;
}

/** Pose principal de uma unidade, para escolher o sprite. */
export type Pose =
  | "caiu" | "oculto" | "investida" | "tonto" | "cochilo" | "atordoado" | "panico" | "comendo"
  | "voo" | "tosquiada" | "normal";

export const TICK_MS = 50;
export const CAMPO = { largura: 900, altura: 520 } as const;

// ───────────────────────────── Utilidades ─────────────────────────────

const LADOS: readonly Lado[] = ["ataque", "defesa"];
const DT = TICK_MS / 1000;
const MAX_EVENTOS = 500;
const ESTRELAS = Object.fromEntries(SPECIES.map((s) => [s.id, s.stars])) as TropaCompleta;

const oposto = (lado: Lado): Lado => (lado === "ataque" ? "defesa" : "ataque");
const frente = (lado: Lado): number => (lado === "ataque" ? 1 : -1);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const tropaVazia = (): TropaCompleta =>
  ({ galinha: 0, ovelha: 0, coruja: 0, javali: 0, lobo: 0, urso: 0 });
const somaTropa = (t: TropaCompleta) => SPECIES_IDS.reduce((a, id) => a + t[id], 0);

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/** mulberry32: sorteio pequeno e determinístico, com o estado guardado em `s.rng`. */
function sortear(s: BattleState): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
}

function emitir(s: BattleState, evento: EventoBatalha): void {
  if (s.eventos.length >= MAX_EVENTOS) s.eventos.shift();
  s.eventos.push(evento);
}

/** Falas não gastam sorteio, para que textos novos nunca mudem uma batalha. */
function falar(s: BattleState, u: Unidade, opcoes: readonly string[]): void {
  const texto = opcoes[(s.tempoMs / TICK_MS + u.id) % opcoes.length];
  if (texto) emitir(s, { tipo: "fala", unidade: u.id, texto });
}

/** Junta repetições próximas ("3 galinhas entraram em pânico") em vez de encher o relatório. */
function anotar(s: BattleState, tipo: TipoComico, u: Unidade): void {
  const iguais = s.diario.filter((r) => r.tipo === tipo && r.lado === u.lado && r.especie === u.especie);
  const igual = iguais[iguais.length - 1];
  if (!igual || s.tempoMs - igual.tMs > 1_500) {
    s.diario.push({ tMs: s.tempoMs, tipo, lado: u.lado, especie: u.especie, quem: [u.id] });
  } else if (!igual.quem.includes(u.id)) {
    igual.quem.push(u.id);
  }
}

const dePe = (s: BattleState, lado: Lado, especie?: SpeciesId): Unidade[] =>
  s.unidades.filter((u) => u.lado === lado && !u.caiu && (!especie || u.especie === especie));
const visiveis = (s: BattleState, lado: Lado, especie?: SpeciesId): Unidade[] =>
  dePe(s, lado, especie).filter((u) => !u.oculto);

/** Força de uma tropa, para prever risco. Coruja vale mais à noite e menos de dia. */
export function troopStrength(tropa: Tropa, diaOuNoite: DiaOuNoite): number {
  const c = BALANCE.poderes.coruja;
  const total = SPECIES_IDS.reduce((soma, id) => {
    const ajuste = id !== "coruja" ? 1 : diaOuNoite === "noite" ? c.danoNoite : 1 / c.recargaDia;
    return soma + (tropa[id] ?? 0) * BALANCE.especies[id].forca * ajuste;
  }, 0);
  return Math.round(total);
}

/**
 * Quanto a tropa rende a mais por encontrar fregueses do outro lado: 1 = nenhum, `freguesDano` = só fregueses.
 * Pesa a parte de cada espécie na força das duas tropas.
 */
export function vantagemDoFregues(tropa: Tropa, rival: Tropa): number {
  const peso = (t: Tropa, id: SpeciesId) => (t[id] ?? 0) * BALANCE.especies[id].forca;
  const total = (t: Tropa) => Math.max(1, SPECIES_IDS.reduce((soma, id) => soma + peso(t, id), 0));
  const encontro = SPECIES_IDS.reduce((soma, id) => soma + peso(tropa, id) * peso(rival, BALANCE.especies[id].fregues), 0);
  return 1 + (BALANCE.batalha.freguesDano - 1) * (encontro / total(tropa) / total(rival));
}

/** Vagas que a tropa ocupa na marcha (compare com BALANCE.batalha.vagasDaMarcha). */
export function troopSlots(tropa: Tropa): number {
  return SPECIES_IDS.reduce((soma, id) => soma + (tropa[id] ?? 0) * BALANCE.especies[id].vagas, 0);
}

// ───────────────────────────── Criação ─────────────────────────────

function lerTropa(tropa: Tropa, lado: Lado): TropaCompleta {
  const lida = tropaVazia();
  for (const id of SPECIES_IDS) {
    const n = tropa[id] ?? 0;
    if (!Number.isInteger(n) || n < 0) throw new RangeError(`Quantidade inválida de ${id} (${lado}): ${n}`);
    lida[id] = n;
  }
  const total = somaTropa(lida);
  if (total === 0) throw new RangeError(`A tropa de ${lado} está vazia.`);
  if (total > BALANCE.batalha.maxBichosPorLado) throw new RangeError(`Bicho demais em ${lado}: ${total}`);
  return lida;
}

function novaUnidade(s: BattleState, especie: SpeciesId, lado: Lado, x: number, y: number, forcaMult: number): void {
  const b = BALANCE.especies[especie];
  s.unidades.push({
    id: s.unidades.length, especie, lado,
    x: lado === "ataque" ? x : CAMPO.largura - x,
    y: clamp(y, 25, CAMPO.altura - 25),
    vida: b.vida * forcaMult, vidaMax: b.vida * forcaMult, forcaMult,
    caiu: false, oculto: false, alvo: null,
    golpeMs: sortear(s) * b.intervaloAtaqueMs,
    miraMs: 0, atordoadoMs: 0, cochiloMs: 0, panicoMs: 0, panicoEmMs: 0, atraidoMs: 0, casuloMs: 0,
    tosquiadaMs: 0, vooMs: 0, investidaMs: 0, tontoMs: 0, uivoMs: 0, comendoMs: 0, enjoadoDeMelMs: 0,
    uivoForca: 0, donaDoCasulo: null, atingidos: [], cercado: false, jaPanicou: false, viuMel: false,
    surpresa: false,
  });
}

/** Formação medieval: fortes e escudos na frente, lobos nos flancos, corujas atrás. */
function posicionar(s: BattleState, lado: Lado, forcaMult: number): void {
  const tropa = s.enviados[lado];
  const fileiras = (ids: SpeciesId[], xInicial: number, passo: number) => {
    const bichos = ids.flatMap((id) => Array.from({ length: tropa[id] }, () => id));
    const porFila = 8;
    bichos.forEach((id, i) => {
      const fila = Math.floor(i / porFila);
      const naFila = Math.min(porFila, bichos.length - fila * porFila);
      const y = CAMPO.altura / 2 + ((i % porFila) - (naFila - 1) / 2) * 58 + (sortear(s) - 0.5) * 10;
      novaUnidade(s, id, lado, Math.max(20, xInicial - fila * passo), y, forcaMult);
    });
  };
  fileiras(["javali", "urso", "ovelha", "galinha"], 235, 52);
  fileiras(["coruja"], 62, 32);
  for (let i = 0; i < tropa.lobo; i++) {
    const beirada = 40 + (i % 4) * 14;
    novaUnidade(s, "lobo", lado, Math.max(20, 215 - Math.floor(i / 4) * 50), i % 2 ? beirada : CAMPO.altura - beirada, forcaMult);
  }
}

const abatimentoDe = (o: Pick<OpcoesBatalha, "envergonhados" | "famintos">, lado: Lado): Abatimento[] => [
  ...(o.envergonhados?.includes(lado) ? ["vergonha" as const] : []),
  ...(o.famintos?.includes(lado) ? ["fome" as const] : []),
];
const FORCA_ABATIDA: Record<Abatimento, number> = { vergonha: BALANCE.resultado.vergonhaForca, fome: BALANCE.descanso.fomeForca };

/** Multiplicador de vida e dano de um lado: vergonha e fome se somam na desgraça. */
export const forcaDoAbatimento = (o: Pick<OpcoesBatalha, "envergonhados" | "famintos">, lado: Lado): number =>
  abatimentoDe(o, lado).reduce((forca, a) => forca * FORCA_ABATIDA[a], 1);

export function createBattle(ataque: Tropa, defesa: Tropa, opcoes: OpcoesBatalha): BattleState {
  const seed = (opcoes.seed ?? Math.floor(Math.random() * 4_294_967_296)) >>> 0;
  const ia = [...(opcoes.ia ?? (["defesa"] as Lado[]))];
  const s: BattleState = {
    seed, rng: seed, tempoMs: 0, sobraMs: 0,
    diaOuNoite: opcoes.diaOuNoite,
    terreno: opcoes.terreno ?? "campo",
    ia,
    captura: opcoes.captura ?? ia.includes("defesa"),
    nomes: { ataque: opcoes.nomes?.ataque ?? "Ataque", defesa: opcoes.nomes?.defesa ?? "Defesa" },
    abatimento: { ataque: abatimentoDe(opcoes, "ataque"), defesa: abatimentoDe(opcoes, "defesa") },
    saqueBase: opcoes.saque ? { ...opcoes.saque } : null,
    enviados: { ataque: lerTropa(ataque, "ataque"), defesa: lerTropa(defesa, "defesa") },
    unidades: [], recargas: { ataque: {}, defesa: {} }, usos: { ataque: {}, defesa: {} },
    mel: [], proximoMelMs: 0, iaPensaMs: BALANCE.batalha.iaPensaMs, palicada: 0,
    eventos: [], diario: [], fim: null,
  };

  for (const lado of LADOS) {
    posicionar(s, lado, forcaDoAbatimento(opcoes, lado));
    for (const id of SPECIES_IDS) {
      if (s.enviados[lado][id] === 0) continue;
      s.recargas[lado][id] = recargaTotal(s, lado, id) * BALANCE.batalha.recargaInicial;
      s.usos[lado][id] = 0;
    }
  }

  s.proximoMelMs = BALANCE.poderes.urso.melPrimeiroMs * (1 + sortear(s) * 0.4) * fatorMel(s);
  if (s.terreno === "forte") s.palicada = BALANCE.batalha.palicadaVida;
  if (s.terreno === "floresta") {
    const podem = dePe(s, "defesa").filter((u) => u.especie !== "coruja");
    const quantos = podem.length < 2 ? 0 : Math.max(1, Math.round(podem.length * BALANCE.batalha.emboscadaFracao));
    podem.slice(podem.length - quantos).forEach((u, i) => {
      u.oculto = true;
      u.x = 330 + (i % 3) * 60;
      u.y = i % 2 ? 34 : CAMPO.altura - 34;
    });
  }
  return s;
}

const fatorMel = (s: BattleState) => (s.terreno === "mel" ? BALANCE.poderes.urso.melTerrenoMel : 1);

function recargaTotal(s: BattleState, lado: Lado, especie: SpeciesId): number {
  return (
    BALANCE.especies[especie].recargaPoderMs *
    (s.ia.includes(lado) ? BALANCE.batalha.recargaIa : 1) *
    (especie === "coruja" && s.diaOuNoite === "dia" ? BALANCE.poderes.coruja.recargaDia : 1)
  );
}

// ───────────────────────────── Dano e efeitos ─────────────────────────────

interface TipoGolpe {
  /** Investida: atravessa casulo e paliçada. */
  quebra?: boolean;
  /** Ataque de coruja: passa por cima da paliçada e não é arremessado pela lã. */
  aereo?: boolean;
}

/** Aplica um golpe. Devolve false se o casulo bloqueou. */
function ferir(s: BattleState, autor: Unidade, alvo: Unidade, danoBase: number, golpe: TipoGolpe = {}): boolean {
  if (alvo.caiu || alvo.investidaMs > 0) return false;
  const po = BALANCE.poderes.ovelha;

  if (alvo.casuloMs > 0) {
    emitir(s, { tipo: "casulo", unidade: alvo.id, x: alvo.x, y: alvo.y, bloqueou: !golpe.quebra });
    desfazerCasulo(s, alvo, po.tosquiadaMs);
    if (!golpe.quebra) {
      if (!golpe.aereo) {
        arremessar(autor, alvo, po.empurra);
        autor.atordoadoMs = Math.max(autor.atordoadoMs, po.atordoaMs);
        falar(s, autor, ["BOING!", "Que lã é essa?!", "Tô voandooo!"]);
        anotar(s, "ricochete", autor);
      }
      return false;
    }
  }

  let dano = danoBase * (BALANCE.especies[autor.especie].fregues === alvo.especie ? BALANCE.batalha.freguesDano : 1);
  if (alvo.lado === "defesa" && s.palicada > 0 && !golpe.aereo && !golpe.quebra) {
    const absorvido = dano * BALANCE.batalha.palicadaReduz;
    dano -= absorvido;
    s.palicada -= absorvido;
    if (s.palicada <= 0) derrubarPalicada(s);
  }
  if (alvo.tosquiadaMs > 0) dano *= po.levaTosquiada;
  if (alvo.cercado) dano *= BALANCE.batalha.cercoDano;
  const furia = s.tempoMs - BALANCE.batalha.furiaEmMs;
  if (furia > 0) dano *= 1 + furia / BALANCE.batalha.furiaDobraEmMs;

  alvo.vida -= dano;
  emitir(s, { tipo: "dano", unidade: alvo.id, x: alvo.x, y: alvo.y, valor: Math.round(dano) });

  const pg = BALANCE.poderes.galinha;
  if (alvo.vida <= 0) {
    alvo.vida = 0;
    alvo.caiu = true;
    emitir(s, { tipo: "caiu", unidade: alvo.id, especie: alvo.especie, lado: alvo.lado, x: alvo.x, y: alvo.y });
    falar(s, alvo, ["Fui!", "Chama a mamãe!", "Desisto!", "Tô fora!", "Deixa pra próxima!"]);
    for (const g of visiveis(s, alvo.lado, "galinha")) {
      if (g.panicoMs <= 0 && dist(g, alvo) < pg.panicoAoVerQuedaRaio && sortear(s) < pg.panicoAoVerQuedaChance) panicar(s, g);
    }
  } else if (alvo.especie === "galinha" && !alvo.jaPanicou && alvo.vida < alvo.vidaMax * pg.panicoVida) {
    alvo.jaPanicou = true;
    panicar(s, alvo);
  }
  return true;
}

function panicar(s: BattleState, g: Unidade): void {
  g.panicoMs = BALANCE.poderes.galinha.panicoMs;
  g.panicoEmMs = 0;
  falar(s, g, ["SOCORRO!!", "EU QUERO MINHA MÃE!", "FOGE! FOGE!"]);
  anotar(s, "panico", g);
}

function desfazerCasulo(s: BattleState, u: Unidade, tosquiadaMs: number): void {
  u.casuloMs = 0;
  const dona = u.donaDoCasulo === null ? undefined : s.unidades[u.donaDoCasulo];
  u.donaDoCasulo = null;
  if (!dona || dona.caiu) return;
  dona.tosquiadaMs = tosquiadaMs;
  falar(s, dona, ["Não olha, tô pelada!", "Que friozinho...", "Minha lãzinha!"]);
  anotar(s, "tosquiada", dona);
}

function arremessar(u: Unidade, de: Unidade, forca: number): void {
  const d = dist(u, de);
  const nx = d > 0 ? (u.x - de.x) / d : -frente(u.lado);
  const ny = d > 0 ? (u.y - de.y) / d : 0;
  u.x += nx * forca;
  u.y += ny * forca;
  manterNoCampo(u);
}

function manterNoCampo(u: Unidade): void {
  u.x = clamp(u.x, 15, CAMPO.largura - 15);
  u.y = clamp(u.y, 18, CAMPO.altura - 18);
}

function derrubarPalicada(s: BattleState): void {
  s.palicada = 0;
  emitir(s, { tipo: "palicada" });
}

function acordar(u: Unidade): void {
  u.atordoadoMs = 0;
  u.cochiloMs = 0;
  u.comendoMs = 0;
}

function revelar(s: BattleState, u: Unidade): void {
  u.oculto = false;
  emitir(s, { tipo: "revelado", unidade: u.id, x: u.x, y: u.y });
}

// ───────────────────────────── Superpoderes ─────────────────────────────

export function powerStatus(s: BattleState, lado: Lado, especie: SpeciesId): EstadoPoder {
  const faltaMs = s.recargas[lado][especie];
  const disponivel = !s.fim && faltaMs !== undefined && visiveis(s, lado, especie).length > 0;
  return {
    disponivel,
    pronto: disponivel && faltaMs === 0,
    faltaMs: faltaMs ?? 0,
    totalMs: recargaTotal(s, lado, especie),
  };
}

/** Dispara o superpoder da espécie. Devolve false (e não muda nada) se não estiver pronto. */
export function triggerPower(s: BattleState, lado: Lado, especie: SpeciesId): boolean {
  if (!powerStatus(s, lado, especie).pronto) return false;
  s.recargas[lado][especie] = recargaTotal(s, lado, especie);
  s.usos[lado][especie] = (s.usos[lado][especie] ?? 0) + 1;
  emitir(s, { tipo: "poder", lado, especie });
  const meus = visiveis(s, lado, especie);
  const rivais = visiveis(s, oposto(lado));
  PODERES[especie](s, lado, meus, rivais);
  return true;
}

type Poder = (s: BattleState, lado: Lado, meus: Unidade[], rivais: Unidade[]) => void;

const PODERES: Record<SpeciesId, Poder> = {
  /** Cacarejo do Pânico: atordoa perto, atrai longe e às vezes assusta a própria galinha. */
  galinha(s, _lado, meus, rivais) {
    const p = BALANCE.poderes.galinha;
    const perto = new Set<Unidade>();
    for (const g of meus) {
      emitir(s, { tipo: "onda", x: g.x, y: g.y, raio: p.raio, especie: "galinha" });
      for (const r of rivais) {
        if (r.vooMs <= 0 && r.investidaMs <= 0 && dist(g, r) < p.raio) perto.add(r);
      }
      if (sortear(s) < p.panicoChance) g.panicoEmMs = p.panicoDepoisMs;
    }
    if (meus[0]) falar(s, meus[0], ["CÓ-CÓ-CÓÓÓ!", "CÓÓÓÓ!!", "PÓ PARAR!"]);
    for (const r of perto) {
      r.atordoadoMs = Math.max(r.atordoadoMs, p.atordoaMs);
      r.comendoMs = 0;
    }
    for (const r of rivais) {
      if (!perto.has(r)) atrair(s, r, meus, p.atraiRaio, p.atraiMs, "cacarejoAtraiu");
    }
  },

  /** Casulo de Lã: cada ovelha protege quem está pior, ela mesma ou um aliado perto. */
  ovelha(s, lado, meus) {
    const p = BALANCE.poderes.ovelha;
    for (const o of meus) {
      const candidatos = visiveis(s, lado).filter(
        (u) => u.casuloMs <= 0 && u.investidaMs <= 0 && dist(u, o) <= p.alcance,
      );
      const saude = (u: Unidade) => u.vida / u.vidaMax;
      const protegido = candidatos.reduce<Unidade | null>(
        (pior, u) =>
          !pior || saude(u) < saude(pior) || (saude(u) === saude(pior) && u.x * frente(lado) > pior.x * frente(lado))
            ? u : pior,
        null,
      );
      if (!protegido) continue;
      protegido.casuloMs = p.casuloMs;
      protegido.donaDoCasulo = o.id;
    }
    if (meus[0]) falar(s, meus[0], ["Béééé! Casulo!", "Lã neles!", "Modo novelo!"]);
  },

  /** Voo Silencioso: ataca a retaguarda por cima e revela emboscadas. */
  coruja(s, lado, meus) {
    const p = BALANCE.poderes.coruja;
    for (const c of meus) {
      acordar(c);
      c.vooMs = p.vooMs;
      c.alvo = null;
      c.golpeMs = Math.min(c.golpeMs, 400);
    }
    if (meus[0]) falar(s, meus[0], ["Hu-huuu...", "Olha pra cima!", "Fiu!"]);
    for (const r of dePe(s, oposto(lado))) {
      if (!r.oculto) continue;
      revelar(s, r);
      r.atordoadoMs = p.reveladoAtordoaMs;
      falar(s, r, ["Droga, me acharam!"]);
      anotar(s, "revelado", r);
    }
  },

  /** Investida de Presas: corre reto até a parede (o resto acontece em `investir`). */
  javali(s, _lado, meus) {
    for (const j of meus) {
      acordar(j);
      j.investidaMs = 3_000;
      j.atingidos = [];
      if (j.casuloMs > 0) desfazerCasulo(s, j, BALANCE.poderes.ovelha.tosquiadaMs);
    }
    if (meus[0]) falar(s, meus[0], ["SAI DA FRENTE!", "RETO E AVANTE!", "RONC!"]);
  },

  /** Uivo da Matilha: fortalece e acalma aliados perto; do terceiro em diante sai rouco. */
  lobo(s, lado, meus, rivais) {
    const p = BALANCE.poderes.lobo;
    const rouco = (s.usos[lado].lobo ?? 0) > p.uivosLimpos;
    const efeito = rouco ? p.efeitoRouco : 1;
    const solista = meus[0];
    if (solista) {
      falar(s, solista, rouco ? ["Au... cof, cof!"] : ["AUUUUUUU!", "Matilhaaaa!", "AUUU!"]);
      if (rouco) anotar(s, "rouco", solista);
    }
    for (const w of meus) emitir(s, { tipo: "onda", x: w.x, y: w.y, raio: p.raio, especie: "lobo" });
    for (const u of visiveis(s, lado)) {
      if (!meus.some((w) => dist(w, u) < p.raio)) continue;
      u.uivoMs = p.duraMs * efeito;
      u.uivoForca = efeito * (u.especie === "lobo" ? p.bonusLobo : 1);
      u.panicoMs = 0;
      u.panicoEmMs = 0;
    }
    for (const r of rivais) atrair(s, r, meus, p.atraiRaio, p.atraiMs, "uivoAtraiu");
  },

  /** Abraço Esmagador: larga o mel e esmaga o inimigo mais perto. Lã ainda faz BOING. */
  urso(s, lado, meus, rivais) {
    const p = BALANCE.poderes.urso;
    let abracou = false;
    for (const u of meus) {
      acordar(u);
      u.enjoadoDeMelMs = p.enjoaMs;
      u.viuMel = false;
      const alvo = maisPerto(u, rivais.filter((r) => !r.caiu && r.vooMs <= 0 && r.investidaMs <= 0));
      if (!alvo || dist(alvo, u) >= p.alcance + BALANCE.especies[alvo.especie].raio) {
        falar(s, u, ["Ué, cadê todo mundo?"]);
        anotar(s, "abracoVazio", u);
        continue;
      }
      abracou = true;
      emitir(s, { tipo: "abraco", unidade: u.id, x: alvo.x, y: alvo.y });
      falar(s, u, ["Vem cá, abraço!", "ABRAÇÃO!", "GRRROAR!"]);
      u.golpeMs = Math.max(u.golpeMs, 800);
      if (ferir(s, u, alvo, p.dano * u.forcaMult) && !alvo.caiu) {
        alvo.atordoadoMs = Math.max(alvo.atordoadoMs, p.atordoaMs);
      }
    }
    // Abraçar o vento custa menos recarga: errar o tempo é piada, não castigo.
    if (!abracou) s.recargas[lado].urso = recargaTotal(s, lado, "urso") * p.recargaSemAlvo;
  },
};

function maisPerto(u: Unidade, lista: Unidade[]): Unidade | null {
  let melhor: Unidade | null = null;
  let menor = Infinity;
  for (const x of lista) {
    const d = dist(u, x);
    if (d < menor) {
      menor = d;
      melhor = x;
    }
  }
  return melhor;
}

function atrair(s: BattleState, r: Unidade, barulhentos: Unidade[], raio: number, ms: number, tipo: TipoComico): void {
  if (r.atraidoMs > 0) return;
  const isca = maisPerto(r, barulhentos);
  if (!isca || dist(isca, r) >= raio) return;
  if (r.alvo !== isca.id) anotar(s, tipo, r);
  r.alvo = isca.id;
  r.atraidoMs = ms;
}

// ───────────────────────────── IA dos poderes ─────────────────────────────

/** Vale a pena usar agora? Serve para a IA e para a dica do tutorial. */
export function isGoodMoment(s: BattleState, lado: Lado, especie: SpeciesId): boolean {
  const meus = visiveis(s, lado, especie);
  const rivais = visiveis(s, oposto(lado)).filter((r) => r.vooMs <= 0);
  const perto = (raio: number) => rivais.filter((r) => meus.some((m) => dist(m, r) < raio)).length;
  switch (especie) {
    case "galinha":
      return perto(120) >= Math.max(1, Math.min(3, rivais.length));
    case "ovelha":
      return perto(75) >= 1;
    case "coruja":
      return s.tempoMs > 5_000;
    case "javali":
      return meus.some((j) => {
        const naReta = rivais.filter(
          (r) => Math.abs(r.y - j.y) < BALANCE.poderes.javali.faixa && (r.x - j.x) * frente(lado) > 0,
        ).length;
        return naReta >= Math.max(1, Math.min(2, rivais.length));
      });
    case "lobo":
      return perto(110) >= 1;
    case "urso":
      return perto(BALANCE.poderes.urso.alcance) >= 1;
  }
}

function pensarIa(s: BattleState): void {
  s.iaPensaMs -= TICK_MS;
  if (s.iaPensaMs > 0) return;
  s.iaPensaMs = BALANCE.batalha.iaPensaMs;
  // Quem pensa primeiro também é sorteado: um poder disparado antes pode decidir a luta.
  const ordem = sortear(s) < 0.5 ? s.ia : [...s.ia].reverse();
  for (const lado of ordem) {
    for (const id of SPECIES_IDS) {
      if (!powerStatus(s, lado, id).pronto || !isGoodMoment(s, lado, id)) continue;
      if (sortear(s) >= BALANCE.batalha.iaReflexo) continue;
      triggerPower(s, lado, id);
      break;
    }
  }
}

// ───────────────────────────── Simulação ─────────────────────────────

/** Avança a luta. Qualquer dt serve: o tempo é quebrado em ticks fixos de TICK_MS. */
export function step(s: BattleState, dtMs: number): BattleState {
  if (s.fim || !Number.isFinite(dtMs) || dtMs <= 0) return s;
  s.sobraMs += dtMs;
  while (s.sobraMs >= TICK_MS && !s.fim) {
    s.sobraMs -= TICK_MS;
    tick(s);
  }
  return s;
}

function tick(s: BattleState): void {
  s.tempoMs += TICK_MS;
  for (const lado of LADOS) {
    for (const id of SPECIES_IDS) {
      const falta = s.recargas[lado][id];
      if (falta !== undefined) s.recargas[lado][id] = Math.max(0, falta - TICK_MS);
    }
  }
  pensarIa(s);
  cairMel(s);
  emboscar(s);
  medirCerco(s);

  // Cara ou coroa a cada tick para nenhum lado agir sempre primeiro. (Alternar par/ímpar não serve:
  // os intervalos de ataque são múltiplos do tick e o mesmo lado levaria vantagem a luta toda.)
  const ordem = s.unidades.filter((u) => !u.caiu);
  if (sortear(s) < 0.5) ordem.reverse();
  for (const u of ordem) if (!u.caiu) agir(s, u);

  separar(s);
  verificarFim(s);
}

/** O mel cai do céu. Ninguém sabe por quê, e o urso não pergunta. */
function cairMel(s: BattleState): void {
  const p = BALANCE.poderes.urso;
  for (const pote of s.mel) pote.restaMs -= TICK_MS;
  s.mel = s.mel.filter((pote) => pote.restaMs > 0);
  if (!s.unidades.some((u) => u.especie === "urso" && !u.caiu)) return;
  s.proximoMelMs -= TICK_MS;
  if (s.proximoMelMs > 0) return;
  s.proximoMelMs = p.melCadaMs * (0.8 + sortear(s) * 0.5) * fatorMel(s);
  const pote = { x: 300 + sortear(s) * 300, y: 90 + sortear(s) * 340, restaMs: p.melDuraMs };
  s.mel.push(pote);
  emitir(s, { tipo: "mel", x: pote.x, y: pote.y });
}

function emboscar(s: BattleState): void {
  const ocultos = s.unidades.filter((u) => u.oculto && !u.caiu);
  if (!ocultos.length) return;
  if (s.tempoMs < BALANCE.batalha.emboscadaEmMs && visiveis(s, "defesa").length > 0) return;
  for (const u of ocultos) {
    revelar(s, u);
    u.surpresa = true;
    falar(s, u, ["SURPRESA!"]);
    anotar(s, "surpresa", u);
  }
}

const encostado = (a: Unidade, b: Unidade) =>
  dist(a, b) <= BALANCE.especies[a.especie].raio + BALANCE.especies[b.especie].raio + 11;

/** Só conta quem é mais fraco: é a união dos pequenos que atrapalha o grandão. */
function medirCerco(s: BattleState): void {
  for (const u of s.unidades) {
    if (u.caiu || u.oculto) continue;
    let emVolta = 0;
    for (const r of s.unidades) {
      if (r.lado === u.lado || r.caiu || r.oculto || r.vooMs > 0 || r.panicoMs > 0) continue;
      if (ESTRELAS[r.especie] < ESTRELAS[u.especie] && encostado(u, r)) emVolta++;
    }
    // Uma vez cercado, só escapa quando sobram menos de três: evita ligar e desligar a cada empurrão.
    const cercado = emVolta >= BALANCE.batalha.cercoMinimo - (u.cercado ? 1 : 0);
    if (cercado && !u.cercado) {
      anotar(s, "cercado", u);
      falar(s, u, ["Sai! Sai! Sai!", "São muitos!", "Quem me bicou?!"]);
    }
    u.cercado = cercado;
  }
}

const baixar = (ms: number) => Math.max(0, ms - TICK_MS);

function agir(s: BattleState, u: Unidade): void {
  if (u.casuloMs > 0) {
    u.casuloMs = baixar(u.casuloMs);
    // Ninguém bateu: a lã solta sozinha, e a vergonha é mais curta.
    if (u.casuloMs === 0) desfazerCasulo(s, u, BALANCE.poderes.ovelha.tosquiadaMs * 0.7);
  }
  u.tosquiadaMs = baixar(u.tosquiadaMs);
  u.uivoMs = baixar(u.uivoMs);
  u.atraidoMs = baixar(u.atraidoMs);
  u.enjoadoDeMelMs = baixar(u.enjoadoDeMelMs);
  if (u.panicoEmMs > 0) {
    u.panicoEmMs = baixar(u.panicoEmMs);
    if (u.panicoEmMs === 0) panicar(s, u);
  }
  if (u.oculto) return;

  if (u.investidaMs > 0) return investir(s, u);
  if (u.tontoMs > 0) return void (u.tontoMs = baixar(u.tontoMs));
  if (u.atordoadoMs > 0) return void (u.atordoadoMs = baixar(u.atordoadoMs));
  if (u.cochiloMs > 0) return void (u.cochiloMs = baixar(u.cochiloMs));
  if (u.panicoMs > 0) return fugir(s, u);
  if (u.especie === "urso" && buscarMel(s, u)) return;
  if (u.especie === "coruja" && cochilar(s, u)) return;
  u.vooMs = baixar(u.vooMs);
  lutar(s, u);
}

function investir(s: BattleState, j: Unidade): void {
  const p = BALANCE.poderes.javali;
  j.investidaMs = baixar(j.investidaMs);
  j.x += frente(j.lado) * p.velocidade * DT;
  for (const r of visiveis(s, oposto(j.lado))) {
    if (j.atingidos.includes(r.id) || r.vooMs > 0 || r.investidaMs > 0) continue;
    if (Math.abs(r.y - j.y) >= p.faixa || Math.abs(r.x - j.x) >= 34) continue;
    j.atingidos.push(r.id);
    ferir(s, j, r, p.dano * j.forcaMult, { quebra: true });
    if (r.caiu) continue;
    r.atordoadoMs = Math.max(r.atordoadoMs, p.atordoaMs);
    r.y += r.y >= j.y ? p.desvia : -p.desvia;
    manterNoCampo(r);
  }
  if (j.lado === "ataque" && s.palicada > 0 && j.x > 560) derrubarPalicada(s);

  const naParede = j.x <= 26 || j.x >= CAMPO.largura - 26;
  if (!naParede && j.investidaMs > 0) return;
  j.investidaMs = 0;
  j.tontoMs = p.tontoMs;
  j.alvo = null;
  manterNoCampo(j);
  emitir(s, { tipo: "parede", unidade: j.id, x: j.x, y: j.y });
  falar(s, j, ["Quem pôs essa parede aí?", "Tô vendo estrelinha...", "PAREDE 1 x 0 EU"]);
  anotar(s, "parede", j);
}

function fugir(s: BattleState, g: Unidade): void {
  g.panicoMs = baixar(g.panicoMs);
  g.x -= frente(g.lado) * BALANCE.especies[g.especie].velocidade * BALANCE.poderes.galinha.panicoVelocidade * DT;
  const zigue = (s.tempoMs / TICK_MS + g.id * 3) % 10 < 5 ? 1 : -1;
  g.y += zigue * 90 * DT;
  manterNoCampo(g);
}

/** Devolve true enquanto o urso está ocupado com mel. */
function buscarMel(s: BattleState, u: Unidade): boolean {
  const p = BALANCE.poderes.urso;
  if (u.comendoMs > 0) {
    u.comendoMs = baixar(u.comendoMs);
    u.vida = Math.min(u.vidaMax, u.vida + u.vidaMax * p.curaPorSegundo * DT);
    if (u.comendoMs === 0) {
      u.enjoadoDeMelMs = p.enjoaMs;
      u.viuMel = false;
      s.mel = s.mel.filter((pote) => dist(pote, u) >= 40);
    }
    return true;
  }
  if (u.enjoadoDeMelMs > 0) return false;
  let pote: PoteDeMel | null = null;
  for (const m of s.mel) if (!pote || dist(m, u) < dist(pote, u)) pote = m;
  if (!pote || dist(pote, u) >= p.melRaio) {
    u.viuMel = false;
    return false;
  }
  if (!u.viuMel) {
    u.viuMel = true;
    falar(s, u, ["MEL!!"]);
    anotar(s, "mel", u);
  }
  if (dist(pote, u) > 24) {
    andar(u, pote, BALANCE.especies.urso.velocidade * p.melCorrida);
  } else {
    u.comendoMs = p.comendoMs;
    falar(s, u, ["nhac nhac... guerra? que guerra?"]);
  }
  return true;
}

function cochilar(s: BattleState, c: Unidade): boolean {
  const p = BALANCE.poderes.coruja;
  if (s.diaOuNoite === "noite" || c.vooMs > 0) return false;
  if (sortear(s) >= p.cochiloChancePorSegundo * DT) return false;
  c.cochiloMs = p.cochiloMs;
  falar(s, c, ["uaaah... zzz", "Que claridade...", "só cinco minutinhos"]);
  anotar(s, "sono", c);
  return true;
}

function andar(u: Unidade, para: { x: number; y: number }, velocidade: number): void {
  const d = dist(u, para);
  if (d === 0) return;
  const passo = Math.min(d, velocidade * DT);
  u.x += ((para.x - u.x) / d) * passo;
  u.y += ((para.y - u.y) / d) * passo;
}

const podeMirar = (u: Unidade, r: Unidade) =>
  r.lado !== u.lado && !r.caiu && !r.oculto && r.investidaMs <= 0 && (r.vooMs <= 0 || u.especie === "coruja");

function escolherAlvo(s: BattleState, u: Unidade): Unidade | null {
  let melhor: Unidade | null = null;
  let menor = Infinity;
  for (const r of s.unidades) {
    if (!podeMirar(u, r)) continue;
    let nota = dist(u, r);
    // Lobo é cavalaria de flanco: prefere caçar a retaguarda.
    if (u.especie === "lobo") nota *= r.especie === "coruja" ? 0.45 : r.especie === "galinha" ? 0.8 : 1.1;
    // Coruja no ar mergulha em quem está lá atrás e já está fraco.
    if (u.vooMs > 0) nota = (u.lado === "ataque" ? CAMPO.largura - r.x : r.x) + r.vida * 0.1;
    if (r.id === u.alvo) nota *= 0.8;
    if (nota < menor) {
      menor = nota;
      melhor = r;
    }
  }
  return melhor;
}

function lutar(s: BattleState, u: Unidade): void {
  const b = BALANCE.especies[u.especie];
  const pc = BALANCE.poderes.coruja;
  const pl = BALANCE.poderes.lobo;

  u.miraMs -= TICK_MS;
  let alvo = u.alvo === null ? null : (s.unidades[u.alvo] ?? null);
  if (!alvo || !podeMirar(u, alvo) || (u.miraMs <= 0 && u.atraidoMs <= 0)) {
    alvo = escolherAlvo(s, u);
    u.alvo = alvo?.id ?? null;
    u.miraMs = 600;
  }

  const uivo = u.uivoMs > 0 ? u.uivoForca : 0;
  let ritmo = 1 + uivo * (pl.rapidez - 1);
  if (u.especie === "coruja" && s.diaOuNoite === "dia") ritmo /= pc.lentidaoDia;
  if (u.cercado) ritmo /= BALANCE.batalha.cercoLentidao;
  u.golpeMs = Math.max(0, u.golpeMs - TICK_MS * ritmo);
  if (!alvo) return;

  const alcance = u.vooMs > 0 ? pc.alcanceVoo : b.alcance || b.raio + BALANCE.especies[alvo.especie].raio + 5;
  if (dist(u, alvo) > alcance) {
    andar(u, alvo, b.velocidade * (uivo > 0 ? pl.corrida : 1) * (u.vooMs > 0 ? pc.velocidadeVoo : 1));
  }
  if (u.golpeMs > 0 || dist(u, alvo) > alcance + 6) return;

  u.golpeMs = b.intervaloAtaqueMs;
  let dano = b.dano * u.forcaMult * (0.9 + sortear(s) * 0.2) * (1 + uivo * (pl.dano - 1));
  if (u.especie === "coruja") {
    if (s.diaOuNoite === "noite") dano *= pc.danoNoite;
    if (u.vooMs > 0) dano *= pc.danoVoo;
    emitir(s, { tipo: "flecha", de: u.id, para: alvo.id });
  }
  if (u.tosquiadaMs > 0) dano *= BALANCE.poderes.ovelha.danoTosquiada;
  if (u.surpresa) {
    dano *= BALANCE.batalha.emboscadaDano;
    u.surpresa = false;
  }
  ferir(s, u, alvo, dano, { aereo: u.especie === "coruja" });
}

/** Empurra corpos sobrepostos. É isso que faz o enxame dar a volta e cercar o alvo. */
function separar(s: BattleState): void {
  const corpos = s.unidades.filter((u) => !u.caiu && !u.oculto && u.investidaMs <= 0);
  // Mede tudo antes de mover: assim a posição na lista não favorece nenhum lado.
  const empurroes = corpos.map(() => ({ x: 0, y: 0 }));
  for (let i = 0; i < corpos.length; i++) {
    for (let j = i + 1; j < corpos.length; j++) {
      const a = corpos[i]!;
      const b = corpos[j]!;
      if (a.vooMs > 0 !== b.vooMs > 0) continue;
      const ra = BALANCE.especies[a.especie].raio;
      const rb = BALANCE.especies[b.especie].raio;
      const minimo = (ra + rb) * 0.92;
      const d = dist(a, b);
      if (d >= minimo) continue;
      const nx = d < 0.2 ? 0 : (b.x - a.x) / d;
      const ny = d < 0.2 ? 1 : (b.y - a.y) / d;
      const forca = Math.min(minimo - d, 180 * DT);
      const pesoA = rb / (ra + rb); // o menor cede mais
      empurroes[i]!.x -= nx * forca * pesoA;
      empurroes[i]!.y -= ny * forca * pesoA;
      empurroes[j]!.x += nx * forca * (1 - pesoA);
      empurroes[j]!.y += ny * forca * (1 - pesoA);
    }
  }
  corpos.forEach((u, i) => {
    u.x += empurroes[i]!.x;
    u.y += empurroes[i]!.y;
    manterNoCampo(u);
  });
}

/** 1 = tropa inteira; 0 = ninguém de pé. Boa para a barra de cada lado na tela. */
export function armyHealth(s: BattleState, lado: Lado): number {
  let atual = 0;
  let total = 0;
  for (const u of s.unidades) {
    if (u.lado !== lado) continue;
    const forca = BALANCE.especies[u.especie].forca;
    total += forca;
    if (!u.caiu) atual += forca * (0.4 + (0.6 * u.vida) / u.vidaMax);
  }
  return total ? atual / total : 0;
}

/** Em empate exato, a defesa segura o território. */
function verificarFim(s: BattleState): void {
  const ataque = armyHealth(s, "ataque");
  const defesa = armyHealth(s, "defesa");
  const vencedor: Lado = ataque > defesa ? "ataque" : "defesa";
  let motivo: MotivoFim | null = null;
  if (ataque === 0 || defesa === 0) motivo = "todosCairam";
  else if (Math.min(ataque, defesa) < BALANCE.batalha.rendicao) motivo = "rendicao";
  else if (s.tempoMs >= BALANCE.batalha.limiteMs) motivo = "tempo";
  if (!motivo) return;
  s.fim = { vencedor, motivo };
  for (const u of visiveis(s, vencedor).slice(0, 4)) falar(s, u, ["UHUUU!", "É CAMPEÃO!", "BARBARIDADE!"]);
  for (const u of visiveis(s, oposto(vencedor)).slice(0, 4)) falar(s, u, ["Me rendo!", "Trégua! TRÉGUA!", "Eu só vim pelo lanche!"]);
  emitir(s, { tipo: "fim", vencedor });
}

// ───────────────────────────── Leitura para render e UI ─────────────────────────────

/** Entrega e esvazia os eventos desde a última chamada. Chame uma vez por quadro. */
export function drainEvents(s: BattleState): EventoBatalha[] {
  const eventos = s.eventos;
  s.eventos = [];
  return eventos;
}

export function unitPose(u: Unidade): Pose {
  if (u.caiu) return "caiu";
  if (u.oculto) return "oculto";
  if (u.investidaMs > 0) return "investida";
  if (u.tontoMs > 0) return "tonto";
  if (u.atordoadoMs > 0) return "atordoado";
  if (u.cochiloMs > 0) return "cochilo";
  if (u.panicoMs > 0) return "panico";
  if (u.comendoMs > 0) return "comendo";
  if (u.vooMs > 0) return "voo";
  if (u.tosquiadaMs > 0) return "tosquiada";
  return "normal";
}

export function isOver(s: BattleState): boolean {
  return s.fim !== null;
}

// ───────────────────────────── Relatório ─────────────────────────────

/** Sem sorteio: calcula o total de perdas e divide entre as espécies na proporção de quem caiu. */
function repartirPerdas(caidos: TropaCompleta, taxa: number, minimo: number): TropaCompleta {
  const total = somaTropa(caidos);
  const perdas = tropaVazia();
  if (total === 0) return perdas;
  let faltam = Math.min(total, Math.max(minimo, Math.round(total * taxa)));
  const cotas = SPECIES_IDS.map((id) => ({ id, exata: (caidos[id] * faltam) / total }));
  for (const { id, exata } of cotas) perdas[id] = Math.floor(exata);
  faltam -= somaTropa(perdas);
  // Sobras vão para as maiores frações; no empate, para a espécie mais barata.
  cotas.sort((a, b) => (b.exata % 1) - (a.exata % 1) || SPECIES_IDS.indexOf(a.id) - SPECIES_IDS.indexOf(b.id));
  for (const { id } of cotas) {
    if (faltam <= 0) break;
    if (perdas[id] >= caidos[id]) continue;
    perdas[id]++;
    faltam--;
  }
  return perdas;
}

function calcularSaque(s: BattleState, vencedor: Lado): Resources {
  const r = BALANCE.resultado;
  const forca = troopStrength(s.enviados[oposto(vencedor)], s.diaOuNoite);
  const base = s.saqueBase ?? {
    patacas: Math.round(forca * r.saquePorForca.patacas),
    madeira: Math.round(forca * r.saquePorForca.madeira),
    comida: Math.round(forca * r.saquePorForca.comida),
  };
  if (vencedor === "ataque") return { ...base };
  return { patacas: Math.round(base.patacas * r.saqueDefesa), madeira: 0, comida: 0 };
}

/** Relatório final, ou null se a luta ainda não acabou. */
export function result(s: BattleState): RelatorioBatalha | null {
  if (!s.fim) return null;
  const { vencedor, motivo } = s.fim;
  const perdedor = oposto(vencedor);
  const conquista = vencedor === "ataque";
  const r = BALANCE.resultado;

  const montar = (lado: Lado): RelatorioLado => {
    const caidos = tropaVazia();
    for (const u of s.unidades) if (u.lado === lado && u.caiu) caidos[u.especie]++;
    const perdeu = lado === perdedor;
    const perdas = repartirPerdas(caidos, perdeu ? r.perdaPerdedor : r.perdaVencedor, perdeu ? 1 : 0);
    const enviados = { ...s.enviados[lado] };
    const sobreviventes = tropaVazia();
    const saldo = tropaVazia();
    for (const id of SPECIES_IDS) {
      sobreviventes[id] = enviados[id] - perdas[id];
      saldo[id] = 0 - perdas[id];
    }
    return { enviados, caidos, perdas, sobreviventes, saldo };
  };
  const lados = { ataque: montar("ataque"), defesa: montar("defesa") };

  const capturados = conquista && s.captura ? { ...lados.defesa.sobreviventes } : tropaVazia();
  for (const id of SPECIES_IDS) {
    lados.ataque.saldo[id] += capturados[id];
    lados.defesa.saldo[id] -= capturados[id];
  }

  return {
    vencedor, perdedor, motivo, duracaoMs: s.tempoMs, conquista,
    ...lados,
    capturados,
    saque: calcularSaque(s, vencedor),
    vergonha: { lado: perdedor, forca: r.vergonhaForca, duracaoMin: r.vergonhaMin },
    resumo: RESUMO[motivo](s.nomes[vencedor], s.nomes[perdedor]),
    eventosComicos: escreverEventos(s),
  };
}

const RESUMO: Record<MotivoFim, (vencedor: string, perdedor: string) => string> = {
  todosCairam: (v, p) => `Vitória de ${v}! Não sobrou ninguém de ${p} em pé, só de pernas pro ar.`,
  rendicao: (v, p) => `Vitória de ${v}! ${p} levantou a bandeira branca (era uma cueca).`,
  tempo: (v, p) => `Vitória de ${v} por canseira! ${p} pediu para ir ao banheiro e não voltou.`,
};

const NOMES: Record<SpeciesId, { um: string; varios: string }> = {
  galinha: { um: "Uma galinha", varios: "galinhas" },
  ovelha: { um: "Uma ovelha", varios: "ovelhas" },
  coruja: { um: "Uma coruja", varios: "corujas" },
  javali: { um: "Um javali", varios: "javalis" },
  lobo: { um: "Um lobo", varios: "lobos" },
  urso: { um: "Um urso", varios: "ursos" },
};

/** [singular, plural]. Cada frase conta a piada e também o efeito na luta. */
const FRASES: Record<TipoComico, readonly [string, string]> = {
  panico: ["entrou em pânico e parou de lutar para correr em zigue-zague.", "entraram em pânico e pararam de lutar para correr em zigue-zague."],
  cacarejoAtraiu: ["ouviu o cacarejo e foi tirar satisfação com a galinha.", "ouviram o cacarejo e foram tirar satisfação com a galinha."],
  ricochete: ["bateu no casulo de lã e voltou voando: BOING!", "bateram no casulo de lã e voltaram voando: BOING!"],
  tosquiada: ["ficou tosquiada e, de tanta vergonha, bateu fraquinho.", "ficaram tosquiadas e, de tanta vergonha, bateram fraquinho."],
  revelado: ["estava na moita, mas a coruja viu tudo lá de cima.", "estavam na moita, mas a coruja viu tudo lá de cima."],
  sono: ["cochilou no meio da batalha. É que era de dia.", "cochilaram no meio da batalha. É que era de dia."],
  parede: ["só sabia ir reto, achou a parede e ficou vendo estrelinha.", "só sabiam ir reto, acharam a parede e ficaram vendo estrelinha."],
  uivoAtraiu: ["ouviu o uivo de longe e foi reclamar do barulho com o lobo.", "ouviram o uivo de longe e foram reclamar do barulho com o lobo."],
  rouco: ["uivou demais, ficou rouco e o uivo saiu pela metade: cof, cof!", "uivaram demais, ficaram roucos e o uivo saiu pela metade: cof, cof!"],
  mel: ["viu um pote de mel e esqueceu que estava na guerra.", "viram um pote de mel e esqueceram que estavam na guerra."],
  abracoVazio: ["abriu os braços para o abraço e só abraçou o vento.", "abriram os braços para o abraço e só abraçaram o vento."],
  surpresa: ["pulou da moita gritando SURPRESA! O primeiro golpe doeu em triplo.", "pularam da moita gritando SURPRESA! O primeiro golpe doeu em triplo."],
  cercado: ["ficou no meio da roda dos pequenos e não sabia em quem bater.", "ficaram no meio da roda dos pequenos e não sabiam em quem bater."],
};

function escreverEventos(s: BattleState): string[] {
  const max = BALANCE.resultado.eventosNoRelatorio;
  // Primeiro uma piada de cada tipo e lado; se sobrar espaço, entram as repetições.
  const vistos = new Set<string>();
  const ineditos: RegistroComico[] = [];
  const repetidos: RegistroComico[] = [];
  for (const r of s.diario) {
    const chave = `${r.tipo}:${r.lado}`;
    (vistos.has(chave) ? repetidos : ineditos).push(r);
    vistos.add(chave);
  }
  return [...ineditos, ...repetidos]
    .slice(0, max)
    .sort((a, b) => a.tMs - b.tMs)
    .map((r) => {
      const nome = NOMES[r.especie];
      const [um, varios] = FRASES[r.tipo];
      return `${s.nomes[r.lado]}: ${r.quem.length === 1 ? `${nome.um} ${um}` : `${r.quem.length} ${nome.varios} ${varios}`}`;
    });
}

// ───────────────────────────── Ponte com GameState ─────────────────────────────

/** Bichos prontos para a guerra: fora do trabalho e fora da reserva. */
export function readyTroops(tropas: TroopMap): TropaCompleta {
  const prontos = tropaVazia();
  for (const id of SPECIES_IDS) {
    const g = tropas[id];
    prontos[id] = g.standbyMode === "ready" ? g.count - g.working : 0;
  }
  return prontos;
}

/** Aplica perdas e capturas à tropa salva (não altera a original). Respeita o teto de 999 do save. */
export function applyResult(tropas: TroopMap, relatorio: RelatorioBatalha, lado: Lado): TroopMap {
  const nova = {} as TroopMap;
  for (const id of SPECIES_IDS) {
    const g = tropas[id];
    const count = clamp(g.count + relatorio[lado].saldo[id], 0, 999);
    nova[id] = { ...g, count, working: Math.min(g.working, count) };
  }
  return nova;
}

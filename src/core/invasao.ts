/**
 * Invasão: a ligação entre o mapa e o tabuleiro. Aqui se sabe quem luta onde, com que ajuda, e o que muda na ilha
 * quando a luta acaba. TypeScript puro.
 *
 *   problemaDoAtaque(g, terra) -> prepararBatalha(g, onde, bando, desde) -> comecoDaLuta(g, b) / lutaGuardada(g, b)
 *   -> refazerLuta(g, b, gritos) -> aplicarLuta(copia, onde, luta, quando)
 *
 * O treino, a fome e as ajudas ficam congelados na BatalhaPendente: mexer na vila com a luta aberta não muda a luta.
 * Defesa sem o jogador usa bandoSugerido e nenhum grito (ver chegarMarcha em ai.ts).
 *
 * Ordem de imports: (base, terras) < invasao < ai < temporada < jogada.
 */
import { AJUDANTES, fugirDaInvasao } from "./ajudantes.ts";
import { BALANCE } from "./balance.ts";
import { comHerois, nivelDoHeroi, premioDaLuta, preparoDaLuta, type Preparo } from "./base.ts";
import { declararGuerra, hash, juntar, mandarParaCasa, somar, temBicho, voltarSocios, type GameWithWorld } from "./diplomacy.ts";
import { SPECIES_IDS, type AjudanteId, type Resources, type SpeciesId } from "./game.ts";
import {
  avancarLuta, casaDoJogador, casaEm, criarLuta, distancia, problemaDaArrumacao, TODAS_AS_CASAS,
  type GritoDado, type HeroiNoTabuleiro, type Luta, type MotivoDoFim, type OpcoesDaLuta, type Plano, type TerraDeLuta,
} from "./tabuleiro.ts";
import { contarFeitos, type Novidades } from "./sonhos.ts";
import { tabuleiroDaTerra } from "./terras.ts";
import {
  addNews, canReach, changeOpinion, getAi, getTerritory, JOGADOR, pactBetween,
  type Marcha, type Personalidade, type PlayerId, type Territorio, type WorldState,
} from "./world.ts";
import type { Tropa } from "./tropa.ts";
import { diaDaIlha } from "./turno.ts";

// ───────────────────────────── Tipos ─────────────────────────────

/** Onde é a luta. `marcha` null = o jogador ataca; número = ele defende contra esta marcha. */
export interface OndeLutar {
  territorio: string;
  marcha: number | null;
}

/** O que a tela manda: quem vai, em que casa e com que plano. */
export type LugarDoHeroi = Pick<HeroiNoTabuleiro, "heroi" | "casa" | "plano">;

export interface BatalhaPendente extends OndeLutar {
  /** A arrumação, já com o treino e as ajudas de quando a luta começou. */
  bando: HeroiNoTabuleiro[];
  opcoes: Required<OpcoesDaLuta>;
  /** Quando começou (ISO). */
  desde: string;
  /** Gritos que o chefe já deu. */
  gritos: GritoDado[];
  /** Até que lance a pessoa já viu. Dali para trás, nada muda. */
  visto: number;
}

/** Como a luta terminou, para a tela de resultado. */
export interface Desfecho {
  lado: "ataque" | "defesa";
  territorio: string;
  /** Quem estava do outro lado. null = terra sem dono. */
  contra: PlayerId | null;
  venceu: boolean;
  motivo: MotivoDoFim;
  rodadas: number;
  bando: Array<{ heroi: SpeciesId; caiu: boolean }>;
  /** Saque, ou o consolo de quem perdeu. */
  premio: Resources;
  /** Servos do vencido que mudaram de lado e ficaram de guarda na terra. */
  guarda?: Tropa;
  /** A marcha chegou e o bando se defendeu sem o chefe. */
  sozinho?: true;
  /** Ajudantes que trabalhavam na terra invadida e se esconderam. */
  fugiram?: AjudanteId[];
  /** Sonhos e duplas que andaram. Ausente = relatório de antes deles. */
  novidades?: Novidades;
  /** Quando terminou (ISO). */
  quando: string;
}

/** As três estrelas do resultado. São só orgulho: não mudam o prêmio. */
export function estrelasDaLuta(d: Pick<Desfecho, "venceu" | "rodadas" | "bando">): Array<{ texto: string; ganhou: boolean }> {
  const limite = BALANCE.tabuleiro.rodadasDaEstrela;
  return [
    { texto: "Vencer a luta", ganhou: d.venceu },
    { texto: "Ninguém desmaiar", ganhou: d.venceu && d.bando.every((m) => !m.caiu) },
    { texto: `Vencer em até ${limite} rodadas`, ganhou: d.venceu && d.rodadas <= limite },
  ];
}

// ───────────────────────────── Pode lutar? ─────────────────────────────

/** Por que não dá para atacar este território? null = pode atacar. */
export function attackStatus(state: GameWithWorld, territorioId: string): string | null {
  const w = state.world;
  const t = getTerritory(w, territorioId);
  if (t.capital) return t.dono === JOGADOR ? "É a sua vila. Guarde essa espada!" : "Capital não se ataca. É a regra da vizinhança.";
  if (t.dono === JOGADOR) return "Já é seu!";
  if (!canReach(w, JOGADOR, t)) return "Longe demais. Conquiste um vizinho antes.";
  if (t.dono !== null) {
    const pacto = pactBetween(w, JOGADOR, t.dono);
    if (pacto?.tipo === "alianca") return "É do seu aliado. Só traindo.";
    if (pacto?.tipo === "tregua") return "Vocês estão em trégua. Respire fundo.";
  }
  return null;
}

/** O bando ataca uma vez por turno. Defender não conta. */
export const jaAtacou = (w: WorldState): boolean => w.ataqueNoTurno === w.turno;

export const problemaDoAtaque = (state: GameWithWorld, territorioId: string): string | null =>
  attackStatus(state, territorioId) ?? (jaAtacou(state.world) ? "O bando já atacou neste turno. Passe o turno e ele volta com fome de briga." : null);

export function acharMarcha(w: WorldState, id: number): Marcha {
  const m = w.marchas.find((item) => item.id === id);
  if (!m) throw new RangeError("Esta marcha já foi embora.");
  return m;
}

// ───────────────────────────── Antes da luta ─────────────────────────────

/** De quem são os inimigos desta luta. */
export const inimigoEm = (g: GameWithWorld, onde: OndeLutar): PlayerId | null =>
  onde.marcha === null ? getTerritory(g.world, onde.territorio).dono : acharMarcha(g.world, onde.marcha).ia;

/** Marcha de fim de temporada é dura até em terra fraca: vale o nível da terra ou o do dia, o que for maior. */
export const nivelDaMarcha = (w: WorldState, territorio: string): number =>
  Math.max(getTerritory(w, territorio).nivel, BALANCE.ia.contraJogador.nivel[diaDaIlha(w) - 1]!);

export function terraDaLuta(g: GameWithWorld, onde: OndeLutar): TerraDeLuta {
  if (onde.marcha === null) return tabuleiroDaTerra(g.world, onde.territorio);
  const { ia, tropa } = acharMarcha(g.world, onde.marcha);
  return tabuleiroDaTerra(g.world, onde.territorio, { chefe: ia, tropa, nivel: nivelDaMarcha(g.world, onde.territorio) });
}

export const preparoEm = (g: GameWithWorld, onde: OndeLutar): Preparo => preparoDaLuta(g, inimigoEm(g, onde), onde.marcha === null ? null : onde.territorio);

/** Lugar de cada um numa arrumação sem capricho: escudo na frente, arqueiro atrás, lobo pela beirada. */
const POSTO: Record<SpeciesId, { casa: number; plano: Plano }> = {
  urso: { casa: casaEm(3, 2), plano: "avancar" },
  javali: { casa: casaEm(2, 2), plano: "avancar" },
  ovelha: { casa: casaEm(4, 2), plano: "avancar" },
  galinha: { casa: casaEm(3, 1), plano: "avancar" },
  lobo: { casa: casaEm(1, 1), plano: "flanquear" },
  coruja: { casa: casaEm(4, 0), plano: "avancar" },
};
/** Com treino igual, a ordem em que são chamados. */
const CHAMADA: readonly SpeciesId[] = ["urso", "javali", "coruja", "lobo", "ovelha", "galinha"];

/** O bando que se arruma sozinho: os mais treinados, cada um no posto dele. Serve de começo para a tela e para a defesa sem o chefe. */
export function bandoSugerido(g: GameWithWorld, terra: TerraDeLuta, vagas: number): LugarDoHeroi[] {
  const { herois } = comHerois(g);
  const ocupadas = new Set<number>();
  return [...CHAMADA]
    .sort((a, b) => nivelDoHeroi(herois[b]) - nivelDoHeroi(herois[a]) || CHAMADA.indexOf(a) - CHAMADA.indexOf(b))
    .slice(0, vagas)
    .map((heroi) => {
      const posto = POSTO[heroi];
      const casa = TODAS_AS_CASAS.filter((c) => casaDoJogador(terra, c) && !ocupadas.has(c))
        .sort((a, b) => distancia(a, posto.casa) - distancia(b, posto.casa) || a - b)[0]!;
      ocupadas.add(casa);
      return { heroi, casa, plano: posto.plano };
    });
}

/** De onde sai a sorte das habilidades desta luta. Fica no save: recarregar a página não muda o que vai acontecer. */
export const sementeDaLuta = (territorio: string, desde: string): number => hash(`${territorio}|${desde}|habilidades`);

/** Confere a arrumação e congela o que vale nesta luta. Devolve a frase do problema se ela não serve. */
export function prepararBatalha(g: GameWithWorld, onde: OndeLutar, bando: readonly LugarDoHeroi[], desde: string): BatalhaPendente | string {
  const p = preparoEm(g, onde);
  const problema = problemaDaArrumacao(terraDaLuta(g, onde), bando, p.vagas);
  if (problema) return problema;
  return {
    territorio: onde.territorio, marcha: onde.marcha, desde, opcoes: { ...p.opcoes, semente: sementeDaLuta(onde.territorio, desde) }, gritos: [], visto: 0,
    bando: bando.map(({ heroi, casa, plano }) => ({ heroi, casa, plano, reforco: p.reforcos[heroi] })),
  };
}

// ───────────────────────────── A luta ─────────────────────────────

/** A luta desde o primeiro lance. */
export const comecoDaLuta = (g: GameWithWorld, b: BatalhaPendente): Luta => criarLuta(terraDaLuta(g, b), b.bando, b.opcoes);

/** Refaz a luta com estes gritos até um lance (ou até o fim). null = algum grito não valia. */
export function refazerLuta(g: GameWithWorld, b: BatalhaPendente, gritos: readonly GritoDado[], ate = Infinity): Luta | null {
  const luta = comecoDaLuta(g, b);
  return avancarLuta(luta, gritos, ate) ? luta : null;
}

/** A luta no ponto em que a pessoa parou. */
export const lutaGuardada = (g: GameWithWorld, b: BatalhaPendente): Luta => refazerLuta(g, b, b.gritos, b.visto) ?? comecoDaLuta(g, b);

// ───────────────────────────── Depois da luta ─────────────────────────────

export function envergonhar(w: WorldState, quem: PlayerId | null): void {
  if (quem !== null) w.vergonhaAte[quem] = w.turno + BALANCE.resultado.vergonhaTurnos;
}

/** Perdas de uma briga fora da tela. */
export function apanhar(tropa: Tropa, fracao: number): Tropa {
  const sobra: Tropa = {};
  for (const id of SPECIES_IDS) {
    const n = tropa[id] ?? 0;
    const vivos = n - Math.round(n * fracao);
    if (vivos > 0) sobra[id] = vivos;
  }
  return temBicho(sobra) ? sobra : { galinha: 1 }; // sempre sobra uma galinha para contar a história
}

/** Parte dos bichos fica de guarda na terra tomada; o resto volta. */
export function dividir(tropa: Tropa): { fica: Tropa; volta: Tropa } {
  const fica: Tropa = {};
  const volta: Tropa = {};
  for (const id of SPECIES_IDS) {
    const n = tropa[id] ?? 0;
    const guarda = Math.ceil(n * BALANCE.ia.ficaDeGuarda);
    if (guarda > 0) fica[id] = guarda;
    if (n > guarda) volta[id] = n - guarda;
  }
  return { fica, volta };
}

/** Vencer muda o que os outros pensam: valentão respeita, amigo da paz fica triste. */
export function impressionar(w: WorldState, vencido: PlayerId | null): void {
  const efeito: Record<Personalidade, number> = { agressivo: 4, oportunista: 4, comerciante: 0, amistoso: vencido === null ? 0 : -4 };
  for (const ia of w.ias) if (ia.id !== vencido) changeOpinion(w, ia.id, JOGADOR, efeito[ia.personalidade]);
}

/** A marcha venceu: a terra e a guarda que morava nela mudam de dono. */
export function tomarDoJogador(w: WorldState, m: Marcha, sobreviventes: Tropa): void {
  const ia = getAi(w, m.ia);
  const t = getTerritory(w, m.alvo);
  const { fica, volta } = dividir(voltarSocios(w, m, sobreviventes));
  t.dono = ia.id;
  t.guarnicao = temBicho(fica) ? fica : { galinha: 1 };
  juntar(ia.tropa, volta);
  w.marchas = w.marchas.filter((item) => item.id !== m.id);
  addNews(w, "perda", `${ia.vila} tomou ${t.nome}. Seu bando jura que foi sem querer.`, ia.id, JOGADOR, t.id);
}

/** A terra é do jogador, e os servos vencidos passam para o lado dele (GDD §6.3): ficam de guarda ali mesmo. */
function venceuOAtaque(g: GameWithWorld, t: Territorio): Pick<Desfecho, "guarda"> {
  const w = g.world;
  const dono = t.dono;
  const guarda = apanhar(t.guarnicao, BALANCE.resultado.perdaPerdedor);
  t.dono = JOGADOR;
  t.guarnicao = guarda;
  impressionar(w, dono);
  envergonhar(w, dono);
  addNews(w, "conquista", `${t.nome} agora é seu!`, JOGADOR, dono, t.id);
  return { guarda: { ...guarda } };
}

/** Leva uma luta terminada para o mapa, o cofre e as amizades. Altera `g`: passe uma cópia. */
export function aplicarLuta(g: GameWithWorld, onde: OndeLutar, luta: Luta, quando: string): Desfecho {
  if (!luta.fim) throw new Error("A luta ainda não acabou.");
  const w = g.world;
  const t = getTerritory(w, onde.territorio);
  const { venceu, motivo } = luta.fim;
  const contra = inimigoEm(g, onde);
  // A conta do prêmio vem antes: a guerra que começa agora não tira a ajuda que valeu na luta.
  const premio = premioDaLuta(g, { saque: t.saque, dono: contra }, venceu);
  g.resources = somar(g.resources, premio);
  const { feitos, novidades } = contarFeitos(g, luta);
  g.feitos = feitos;
  let ganhos: Pick<Desfecho, "guarda"> = {};
  let fugiram: AjudanteId[] = [];

  if (onde.marcha === null) {
    w.ataqueNoTurno = w.turno;
    if (contra !== null) declararGuerra(w, JOGADOR, contra, false);
    if (venceu) ganhos = venceuOAtaque(g, t);
    else {
      envergonhar(w, JOGADOR);
      addNews(w, "ataqueFalhou", `Vexame em ${t.nome}. Melhor não comentar.`, JOGADOR, contra, t.id);
    }
  } else {
    const m = acharMarcha(w, onde.marcha);
    fugiram = fugirDaInvasao(g, t.id);
    if (fugiram.length) {
      const nomes = fugiram.map((id) => AJUDANTES[id].nome).join(" e ");
      addNews(w, "susto", `${nomes} ${fugiram.length > 1 ? "fugiram" : "fugiu"} da invasão em ${t.nome} e ${fugiram.length > 1 ? "largaram" : "largou"} tudo.`, m.ia, JOGADOR, t.id);
    }
    if (venceu) {
      mandarParaCasa(w, m.id, apanhar(m.tropa, BALANCE.resultado.perdaPerdedor));
      impressionar(w, m.ia);
      envergonhar(w, m.ia);
      addNews(w, "defesa", `Você defendeu ${t.nome}! ${getAi(w, m.ia).vila} fugiu tropeçando.`, JOGADOR, m.ia, t.id);
    } else {
      const juntos: Tropa = { ...m.tropa };
      for (const id of SPECIES_IDS) if (t.guarnicao[id]) juntos[id] = (juntos[id] ?? 0) + t.guarnicao[id]!;
      tomarDoJogador(w, m, juntos);
      envergonhar(w, JOGADOR);
    }
  }
  return {
    lado: onde.marcha === null ? "ataque" : "defesa", territorio: t.id, contra, venceu, motivo, rodadas: luta.rodada,
    bando: luta.pecas.filter((p) => p.time === "jogador").map((p) => ({ heroi: p.especie, caiu: p.vida <= 0 })),
    premio, novidades, quando, ...ganhos, ...(fugiram.length ? { fugiram } : {}),
  };
}

/** O bando defende sem o chefe: arrumação sugerida e nenhum grito. Altera `g`. */
export function defenderSozinho(g: GameWithWorld, m: Marcha, quando: string): Desfecho {
  const onde: OndeLutar = { territorio: m.alvo, marcha: m.id };
  const b = prepararBatalha(g, onde, bandoSugerido(g, terraDaLuta(g, onde), preparoEm(g, onde).vagas), quando);
  if (typeof b === "string") throw new Error(b);
  return { ...aplicarLuta(g, onde, refazerLuta(g, b, [])!, quando), sozinho: true };
}

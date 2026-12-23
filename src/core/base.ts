/**
 * A base dos heróis: treino, classes, vagas, ajuda dos aliados e o que a vila leva para o tabuleiro. TypeScript puro.
 *
 * Comida treina Vida, Patacas treinam Força e Madeira treina Guarda. O Quartel libera os níveis de treino e as classes;
 * o Alojamento aumenta o bando. Presentes, alianças, guerras e traições são as de diplomacy.ts: aqui só se diz o que
 * elas mudam na luta.
 *
 *   const p = preparoDaLuta(estado, terra.dono);
 *   criarLuta(tabuleiroDaTerra(mundo, terra.id), bando.map((m) => ({ ...m, reforco: p.reforcos[m.heroi] })), p.opcoes);
 *
 * Ordem de imports: game < balance < ajudantes, herois < tabuleiro < sonhos, village, world < diplomacy < base. As ações não alteram o
 * state recebido e recebem os pedidos do cliente sem confiar neles.
 */
import { ajudantesDe, cercaDe, comFome, pesoDaCerca } from "./ajudantes";
import { BALANCE } from "./balance";
import { fightsAshamed, type GameWithWorld } from "./diplomacy";
import {
  ATRIBUTOS, canAfford, CLASSES_DO_HEROI, heroisNovos, MAX_TREINO, SPECIES_IDS,
  type Atributo, type ClasseId, type GameState, type Herois, type Resources, type SpeciesId, type TreinoDoHeroi,
} from "./game";
import { CLASSES, HEROIS } from "./herois";
import { golpeDaDupla, sonhoDe } from "./sonhos";
import type { OpcoesDaLuta, Peso, Reforco } from "./tabuleiro";
import { addResources, isSpeciesId, missingText, type VillageResult } from "./village";
import { alliesOf, getAi, JOGADOR, pactBetween, type Personalidade, type PlayerId, type Territorio, type WorldState } from "./world";

const B = BALANCE.base;

export const NOME_DO_ATRIBUTO: Record<Atributo, string> = { vida: "Vida", forca: "Força", guarda: "Guarda" };

// ───────────────────────────── Heróis ─────────────────────────────

export const totalDeTreinos = (h: TreinoDoHeroi): number => ATRIBUTOS.reduce((soma, a) => soma + h[a], 0);
/** Todo herói começa no nível 1 e sobe um por treino. */
export const nivelDoHeroi = (h: TreinoDoHeroi): number => 1 + totalDeTreinos(h);

/**
 * Heróis de um save de antes deles: cada um herda parte do que a vila investiu na espécie dele. O treino é repartido por
 * igual, sem passar do que o Quartel libera. A tropa continua na vila, trabalhando.
 */
export function heroisDaTropa(state: Pick<GameState, "troops" | "buildings">): Herois {
  const herois = heroisNovos();
  const teto = nivelLiberado(state);
  for (const id of SPECIES_IDS) {
    const camas = state.troops[id].count * BALANCE.especies[id].vagas;
    const treinos = Math.min(B.veterano.maximo, teto * ATRIBUTOS.length, Math.floor(camas / B.veterano.camasPorTreino));
    for (let i = 0; i < treinos; i++) herois[id][ATRIBUTOS[i % ATRIBUTOS.length]!]++;
  }
  return herois;
}

/**
 * Garante os heróis no save. Quem já tem volta sem mudança. Num save antigo, os rivais começam a treinar junto com os
 * heróis: quem já estava na terceira temporada não encontra inimigos três temporadas à frente.
 */
export function comHerois<T extends GameState>(state: T): T & { herois: Herois } {
  if (state.herois) return state as T & { herois: Herois };
  const w = state.world;
  return {
    ...state, herois: heroisDaTropa(state),
    ...(w ? { world: { ...w, heroisDesde: { temporada: w.temporada?.numero ?? 1, turno: w.turno } } } : {}),
  };
}

// ───────────────────────────── Treino ─────────────────────────────

/** Até que nível o Quartel deixa treinar cada atributo. */
export const nivelLiberado = (state: Pick<GameState, "buildings">): number => Math.min(MAX_TREINO, state.buildings.barracks);

const vezes = (r: Resources, n: number): Resources =>
  ({ patacas: Math.round(r.patacas * n), madeira: Math.round(r.madeira * n), comida: Math.round(r.comida * n) });

/** Vida, Força e Guarda de um herói com este treino, sem ajuda de aliado nem classe. Guarda é a parte do golpe que ele não leva. */
export function atributosDoHeroi(heroi: SpeciesId, h: Pick<TreinoDoHeroi, Atributo>): Record<Atributo, number> {
  const ficha = BALANCE.tabuleiro.fichas[heroi];
  const { vida, forca, guarda } = B.treino.soma;
  return { vida: Math.round(ficha.vida * (1 + vida * h.vida)), forca: Math.round(ficha.forca * (1 + forca * h.forca)), guarda: guarda * h.guarda };
}

/** Preço do próximo nível, ou null se já está no máximo. */
export function custoDoTreino(state: GameState, heroi: SpeciesId, atributo: Atributo): Resources | null {
  const base = B.treino.custo[comHerois(state).herois[heroi][atributo]];
  if (base === undefined) return null;
  const desconto = Math.max(0, state.buildings.barracks - MAX_TREINO) * B.treino.descontoDoQuartel;
  return { patacas: 0, madeira: 0, comida: 0, [B.treino.recurso[atributo]]: Math.round(base * (1 - desconto)) };
}

/** null = pode treinar; texto = motivo para o botão apagado. */
export function problemaDoTreino(state: GameState, heroi: SpeciesId, atributo: Atributo): string | null {
  const custo = custoDoTreino(state, heroi, atributo);
  if (!custo) return `${HEROIS[heroi].nome} já está no máximo de ${NOME_DO_ATRIBUTO[atributo]}.`;
  const nivel = comHerois(state).herois[heroi][atributo];
  if (nivel >= nivelLiberado(state)) return `Precisa do Quartel nível ${nivel + 1}.`;
  return canAfford(state.resources, custo) ? null : missingText(state.resources, custo);
}

const nao = (state: GameState, mensagem: string): VillageResult => ({ state, ok: false, mensagem });

function mudarHeroi(state: GameState, heroi: SpeciesId, custo: Resources, muda: Partial<TreinoDoHeroi>, mensagem: string): VillageResult {
  const { herois } = comHerois(state);
  return {
    state: { ...state, resources: addResources(state.resources, custo, -1), herois: { ...herois, [heroi]: { ...herois[heroi], ...muda } } },
    ok: true, mensagem,
  };
}

export function treinarHeroi(state: GameState, heroi: unknown, atributo: unknown): VillageResult {
  if (!isSpeciesId(heroi)) return nao(state, "Esse herói não existe.");
  if (!ATRIBUTOS.includes(atributo as Atributo)) return nao(state, "Esse treino não existe.");
  const a = atributo as Atributo;
  const motivo = problemaDoTreino(state, heroi, a);
  if (motivo) return nao(state, motivo);
  const nivel = comHerois(state).herois[heroi][a] + 1;
  return mudarHeroi(state, heroi, custoDoTreino(state, heroi, a)!, { [a]: nivel }, `${HEROIS[heroi].nome}: ${NOME_DO_ATRIBUTO[a]} no nível ${nivel}!`);
}

// ───────────────────────────── Classes ─────────────────────────────

/** Trocar de classe custa menos que a primeira: errar não prende ninguém. */
export const custoDaClasse = (state: GameState, heroi: SpeciesId): Resources =>
  vezes(B.classe.custo, comHerois(state).herois[heroi].classe ? B.classe.troca : 1);

export function problemaDaClasse(state: GameState, heroi: SpeciesId, classe: ClasseId): string | null {
  const h = comHerois(state).herois[heroi];
  if (h.classe === classe) return "Já é a classe dele.";
  if (state.buildings.barracks < B.classe.quartel) return `Precisa do Quartel nível ${B.classe.quartel}.`;
  const falta = B.classe.treinos - totalDeTreinos(h);
  if (falta > 0) return `${falta === 1 ? "Falta 1 treino" : `Faltam ${falta} treinos`} para escolher a classe.`;
  const custo = custoDaClasse(state, heroi);
  return canAfford(state.resources, custo) ? null : missingText(state.resources, custo);
}

export function escolherClasse(state: GameState, heroi: unknown, classe: unknown): VillageResult {
  if (!isSpeciesId(heroi)) return nao(state, "Esse herói não existe.");
  if (!(CLASSES_DO_HEROI[heroi] as readonly unknown[]).includes(classe)) return nao(state, "Essa classe não é desse herói.");
  const c = classe as ClasseId;
  const motivo = problemaDaClasse(state, heroi, c);
  if (motivo) return nao(state, motivo);
  return mudarHeroi(state, heroi, custoDaClasse(state, heroi), { classe: c }, `${HEROIS[heroi].nome} agora é ${CLASSES[c].nome}!`);
}

// ───────────────────────────── O que vai para a luta ─────────────────────────────

/** Quantos heróis cabem numa luta. */
export const vagasDoBando = (state: Pick<GameState, "buildings">): number =>
  B.vagas[Math.min(state.buildings.housing, B.vagas.length) - 1]!;

const maisPorcento = (n: number) => `${Math.round(Math.abs(n - 1) * 100)}%`;

/** O que cada jeito de chefe faz pelo aliado. */
export const AJUDA: Record<Personalidade, string> = {
  amistoso: `Manda marmita: o bando entra com ${maisPorcento(B.ajuda.vida)} mais vida.`,
  comerciante: `Compra a sobra: o saque vale ${maisPorcento(B.ajuda.saque)} a mais.`,
  oportunista: `Some com o almoço deles: inimigos com ${maisPorcento(B.ajuda.inimigoVida)} menos vida.`,
  agressivo: "Ensina a berrar: um grito do chefe a mais por luta.",
};

/**
 * Aliados que ajudam nesta luta, no máximo `maxAliancas` (os mais antigos). Ninguém ajuda contra si mesmo nem contra
 * quem é aliado ou está em trégua com ele. `contra` = dono da terra atacada ou da marcha; null = terra sem dono.
 */
export function aliadosNaLuta(w: WorldState, contra: PlayerId | null): Personalidade[] {
  return alliesOf(w, JOGADOR).slice(0, B.maxAliancas).filter((id) => {
    if (contra === null) return true;
    const pacto = id === contra ? undefined : pactBetween(w, id, contra)?.tipo;
    return id !== contra && pacto !== "alianca" && pacto !== "tregua";
  }).map((id) => getAi(w, id).personalidade);
}

/** Quanto os inimigos já treinaram a esta altura do jogo. */
export function treinoDosRivais(w: WorldState): number {
  const R = B.rivaisTreinam;
  const agora = w.temporada?.numero ?? 1;
  const desde = w.heroisDesde ?? { temporada: 1, turno: 0 };
  const temporadas = Math.max(0, agora - desde.temporada);
  const turnos = temporadas > 0 ? w.turno : w.turno - desde.turno;
  return Math.min(R.maximo, 1 + Math.max(0, turnos - R.sossego) * R.porTurno + temporadas * R.porTemporada);
}

export interface Preparo {
  vagas: number;
  /** Treino, classe, sonho, dupla e ajudas de cada herói. */
  reforcos: Record<SpeciesId, Reforco>;
  /** Passe direto para criarLuta e repetirLuta. */
  opcoes: Required<OpcoesDaLuta>;
  /** O que está ajudando ou atrapalhando, em frases para a tela. */
  avisos: string[];
}

/** Tudo que a vila e a diplomacia mudam numa luta contra este dono. `defendida` = a terra do jogador que está sendo atacada. */
export function preparoDaLuta(state: GameWithWorld, contra: PlayerId | null, defendida: string | null = null): Preparo {
  const w = state.world;
  const { herois } = comHerois(state);
  const aliados = aliadosNaLuta(w, contra);
  const avisos = aliados.map((p) => AJUDA[p]);
  const bando: Peso = { vida: 1, forca: 1 };
  const treino = treinoDosRivais(w);
  const inimigo: Peso = { vida: treino, forca: treino };

  if (aliados.includes("amistoso")) bando.vida *= B.ajuda.vida;
  if (aliados.includes("oportunista")) inimigo.vida *= B.ajuda.inimigoVida;
  const { preparo } = ajudantesDe(state);
  if (preparo.forca > 0) {
    bando.forca *= 1 + preparo.forca;
    avisos.push(`Armas amoladas no Quartel: o bando bate ${maisPorcento(1 + preparo.forca)} mais forte.`);
  }
  if (preparo.vida > 0) {
    bando.vida *= 1 + preparo.vida;
    avisos.push(`Sopa do Alojamento: o bando entra com ${maisPorcento(1 + preparo.vida)} mais vida.`);
  }
  if (defendida !== null && cercaDe(state, defendida) > 0) {
    const peso = pesoDaCerca(state, defendida);
    inimigo.vida *= peso;
    inimigo.forca *= peso;
    avisos.push(`Cerca com ${cercaDe(state, defendida)} ${cercaDe(state, defendida) === 1 ? "degrau" : "degraus"}: eles chegam ${maisPorcento(peso)} mais fracos.`);
  }
  if (comFome(state)) {
    bando.forca *= B.fomeForca;
    avisos.push(`Barriga vazia: o bando bate ${maisPorcento(B.fomeForca)} mais fraco.`);
  }
  if (contra !== null && fightsAshamed(w, JOGADOR, contra)) {
    bando.forca *= B.vergonhaForca;
    avisos.push(`O bando está com vergonha: bate ${maisPorcento(B.vergonhaForca)} mais fraco.`);
  }
  if (contra !== null && fightsAshamed(w, contra, JOGADOR)) {
    inimigo.forca *= B.vergonhaForca;
    avisos.push(`Eles estão com vergonha: batem ${maisPorcento(B.vergonhaForca)} mais fraco.`);
  }

  const { vida, forca, guarda } = B.treino.soma;
  const reforcos = Object.fromEntries(SPECIES_IDS.map((id): [SpeciesId, Reforco] => {
    const h = herois[id];
    return [id, {
      vida: (1 + vida * h.vida) * bando.vida, forca: (1 + forca * h.forca) * bando.forca, guarda: guarda * h.guarda, classe: h.classe,
      sonho: sonhoDe(state, id).realizado, dupla: golpeDaDupla(state, id),
    }];
  })) as Record<SpeciesId, Reforco>;
  const gritos = BALANCE.tabuleiro.gritos + (aliados.includes("agressivo") ? B.ajuda.gritos : 0);
  return { vagas: vagasDoBando(state), reforcos, opcoes: { gritos, inimigo }, avisos };
}

/** O que a luta por esta terra rende. Perder também traz um pouco, para sempre dar para melhorar algo. */
export function premioDaLuta(state: GameWithWorld, terra: Pick<Territorio, "saque" | "dono">, venceu: boolean): Resources {
  const feira = aliadosNaLuta(state.world, terra.dono).includes("comerciante") ? B.ajuda.saque : 1;
  return vezes(terra.saque, (venceu ? 1 : B.consolo) * feira);
}

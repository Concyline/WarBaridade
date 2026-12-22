/**
 * Diplomacia do WarBaridade (GDD §6.5). TypeScript puro: sem DOM, Canvas ou React.
 *
 * Duas medidas:
 * - opinião (`ia.opiniao[quem]`, de -100 a 100): a reputação por relação, o que CADA chefe acha de você;
 * - reputação (`world.reputacao[quem]`, de 0 a 100): a fama pública, igual para todos. Trair derruba.
 *
 * Ações do jogador (não alteram o estado recebido; devolvem um novo):
 *   giveGift, proposeTrade, proposeAlliance, leaveAlliance, declareWar, proposePeace, betrayAlly
 * Antes do clique: actionStatus (dá para clicar?), giftEffect, tradePrice, peacePrice.
 *
 * Aliados na batalha:
 *   const respostas = askAllies(estado, { tipo: "ataque", territorioId, enviados });
 *   const reforcos = respostas.flatMap((r) => r.reforco ?? []);
 *   prepareAttack(estado, id, enviados, reforcos) -> createBattle -> applyPlayerAttack(estado, id, rel, reforcos)
 *
 * Ordem dos arquivos: game < balance < battle < world < diplomacy < ai. Este arquivo nunca importa ai.ts.
 * As funções em português que recebem WorldState ALTERAM o mundo: são as peças que ai.ts também usa,
 * para as IAs seguirem as mesmas regras entre elas.
 */
import { BALANCE } from "./balance";
import { prontosParaLutar } from "./descanso";
import { readyTroops, troopStrength, type Lado, type RelatorioBatalha, type RelatorioLado, type Tropa } from "./battle";
import { FALAS, type Momento } from "./diplomacy-text";
import { ATRIBUTOS, canAfford, MAX_RESOURCE, SPECIES_IDS, type GameState, type Resources, type TroopMap } from "./game";
import {
  addNews, alliesOf, betray, changeOpinion, changeReputation, dayOrNight, getAi, getTerritory, isAshamed, isBetrayed,
  JOGADOR, maiuscula, pactBetween, playerName, relation, setPact,
  type AgendaDiplomatica, type Marcha, type PlayerIA, type PlayerId, type Relacao, type WorldState,
} from "./world";

export type GameWithWorld = GameState & { world: WorldState };
export type Recurso = keyof Resources;

export const NOME_RECURSO: Record<Recurso, string> = { patacas: "Patacas", madeira: "Madeira", comida: "Comida" };
export const RECURSOS = Object.keys(NOME_RECURSO) as Recurso[];

// ───────────────────────────── Peças comuns ─────────────────────────────

export const hasWorld = (state: GameState): state is GameWithWorld => state.world !== undefined;

export function copiar(state: GameState): GameWithWorld {
  if (!hasWorld(state)) throw new Error("Este save ainda não tem mundo. Chame ensureWorld antes.");
  return structuredClone(state);
}

/** FNV-1a de 32 bits. */
export function hash(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export const nada = (): Resources => ({ patacas: 0, madeira: 0, comida: 0 });

export function somar(r: Resources, mais: Resources, vezes = 1): Resources {
  const limite = (v: number) => Math.min(MAX_RESOURCE, Math.max(0, v));
  return {
    patacas: limite(r.patacas + mais.patacas * vezes),
    madeira: limite(r.madeira + mais.madeira * vezes),
    comida: limite(r.comida + mais.comida * vezes),
  };
}

export const temBicho = (tropa: Tropa): boolean => SPECIES_IDS.some((id) => (tropa[id] ?? 0) > 0);

export function juntar(tropas: TroopMap, tropa: Tropa, sinal: 1 | -1 = 1): void {
  for (const id of SPECIES_IDS) {
    const g = tropas[id];
    g.count = Math.min(999, Math.max(0, g.count + sinal * (tropa[id] ?? 0)));
    g.working = Math.min(g.working, g.count);
  }
}

/** Escolhe um pouco de cada espécie até chegar na força pedida ou encher as vagas da marcha. */
export function montarMarcha(prontos: Tropa, forca: number, vagasLivres: number = BALANCE.batalha.vagasDaMarcha): Tropa {
  const marcha: Tropa = {};
  let vagas = vagasLivres;
  let total = 0;
  for (let entrou = true; entrou && total < forca;) {
    entrou = false;
    for (const id of [...SPECIES_IDS].reverse()) {
      const e = BALANCE.especies[id];
      if (total >= forca || (marcha[id] ?? 0) >= (prontos[id] ?? 0) || e.vagas > vagas) continue;
      marcha[id] = (marcha[id] ?? 0) + 1;
      vagas -= e.vagas;
      total += e.forca;
      entrou = true;
    }
  }
  return marcha;
}

/** Força que o player consegue pôr em campo agora. */
export function readyStrength(state: GameWithWorld, quem: PlayerId): number {
  const w = state.world;
  const prontos = quem === JOGADOR ? prontosParaLutar(state) : readyTroops(getAi(w, quem).tropa);
  return troopStrength(montarMarcha(prontos, Infinity), dayOrNight(w));
}

/** Força que um chefe exigente enxerga antes de se aliar: a tropa pronta e, no caso do jogador, o treino dos heróis. */
function forcaParaAlianca(state: GameWithWorld, quem: PlayerId): number {
  const treinos = quem === JOGADOR && state.herois
    ? SPECIES_IDS.reduce((soma, id) => soma + ATRIBUTOS.reduce((n, a) => n + state.herois![id][a], 0), 0) : 0;
  return readyStrength(state, quem) + treinos * BALANCE.base.forcaPorTreino;
}

/** A conta de readyStrength com todo mundo no elmo, até quem trabalha: o que o player conseguiria juntar. */
export function fullStrength(state: GameWithWorld, quem: PlayerId): number {
  const tropas = quem === JOGADOR ? state.troops : getAi(state.world, quem).tropa;
  const todos = Object.fromEntries(SPECIES_IDS.map((id) => [id, tropas[id].count])) as Tropa;
  return troopStrength(montarMarcha(todos, Infinity), dayOrNight(state.world));
}

export const falar = (ia: PlayerIA, momento: Momento): string => (ia.fala = FALAS[ia.personalidade][momento]);

export function agendaDe(w: WorldState, iaId: PlayerId): AgendaDiplomatica {
  w.agenda ??= {};
  return (w.agenda[iaId] ??= { mimos: 0, mimoTurno: 0, recusaAteTurno: 0, trocaAteTurno: 0, ajudaAteTurno: 0 });
}

/** Muda a opinião e dá a notícia quando os dois viram amigos. */
function agradar(w: WorldState, iaId: PlayerId, quem: PlayerId, pontos: number): void {
  const antes = relation(w, iaId, quem);
  changeOpinion(w, iaId, quem, pontos);
  if (antes !== "amizade" && relation(w, iaId, quem) === "amizade") {
    addNews(w, "amizade", `${getAi(w, iaId).vila} agora é amiga de ${playerName(w, quem)}.`, iaId, quem);
  }
}

// ───────────────────────────── Regras de pacto (jogador e IAs) ─────────────────────────────

/**
 * Entra em guerra. `avisou` = declarou antes de atacar. Atacar de surpresa mancha mais a reputação.
 * Aliados de quem apanhou ficam bravos; inimigos dele gostam.
 */
export function declararGuerra(w: WorldState, quem: PlayerId, contra: PlayerId, avisou: boolean): void {
  const G = BALANCE.diplomacia.guerra;
  if (pactBetween(w, quem, contra)?.tipo !== "guerra") {
    const eramAmigos = contra !== JOGADOR && relation(w, contra, quem) === "amizade";
    changeReputation(w, quem, (avisou ? G.reputacaoAvisou : G.reputacaoSurpresa) + (eramAmigos ? G.reputacaoAmigo : 0));
    for (const ia of w.ias) {
      if (ia.id === quem || ia.id === contra) continue;
      const pacto = pactBetween(w, ia.id, contra)?.tipo;
      if (pacto === "alianca") changeOpinion(w, ia.id, quem, G.aliadoDoAlvo);
      if (pacto === "guerra") changeOpinion(w, ia.id, quem, G.inimigoDoAlvo);
    }
    setPact(w, quem, contra, "guerra");
    addNews(w, "guerra", `${maiuscula(playerName(w, quem))} entrou em guerra com ${playerName(w, contra)}.`, quem, contra);
  }
  changeOpinion(w, contra, quem, BALANCE.ia.opiniaoAtacado);
}

export function aliar(w: WorldState, a: PlayerId, b: PlayerId): void {
  setPact(w, a, b, "alianca");
  changeOpinion(w, a, b, BALANCE.ia.opiniaoAlianca);
  changeOpinion(w, b, a, BALANCE.ia.opiniaoAlianca);
  for (const quem of [a, b]) changeReputation(w, quem, BALANCE.diplomacia.reputacao.alianca);
  addNews(w, "alianca", `${maiuscula(playerName(w, a))} e ${playerName(w, b)} agora são aliados!`, a, b);
}

export function fazerPaz(w: WorldState, a: PlayerId, b: PlayerId): void {
  setPact(w, a, b, "tregua", BALANCE.ia.treguaDura);
  for (const [quem, sobre] of [[a, b], [b, a]] as const) {
    changeReputation(w, quem, BALANCE.diplomacia.reputacao.paz);
    const ia = w.ias.find((item) => item.id === quem);
    if (!ia) continue;
    if (ia.vinganca?.contra === sobre) ia.vinganca = null;
    ia.opiniao[sobre] = Math.max(ia.opiniao[sobre] ?? 0, -20);
  }
  if (a === JOGADOR || b === JOGADOR) {
    for (const m of w.marchas.filter((item) => item.ia === a || item.ia === b)) mandarParaCasa(w, m.id, m.tropa);
  }
  addNews(w, "paz", `${maiuscula(playerName(w, a))} e ${playerName(w, b)} fizeram as pazes. Ufa.`, a, b);
}

export function mandarParaCasa(w: WorldState, marchaId: number, tropa: Tropa): void {
  const m = w.marchas.find((item) => item.id === marchaId);
  if (!m) return;
  w.marchas = w.marchas.filter((item) => item !== m);
  juntar(getAi(w, m.ia).tropa, voltarSocios(w, m, tropa));
}

/** Cada sócio da união leva para casa a parte dele dos sobreviventes. Devolve o que é do chefe da marcha. */
export function voltarSocios(w: WorldState, m: Marcha, sobreviventes: Tropa): Tropa {
  const socios = m.socios ?? [];
  const doChefe: Tropa = {};
  const dosSocios = socios.map((): Tropa => ({}));
  for (const id of SPECIES_IDS) {
    const partes = socios.map((s) => s.tropa[id] ?? 0);
    const meus = (m.tropa[id] ?? 0) - partes.reduce((a, b) => a + b, 0);
    const { meu, partes: volta } = repartir(sobreviventes[id] ?? 0, partes, meus);
    if (meu > 0) doChefe[id] = meu;
    volta.forEach((n, i) => { if (n > 0) dosSocios[i]![id] = n; });
  }
  socios.forEach((s, i) => juntar(getAi(w, s.ia).tropa, dosSocios[i]!));
  return doChefe;
}

export type ObstaculoAlianca =
  | "jaAliados" | "naoGuerra" | "naoRaiva" | "naoFama" | "naoAmizade" | "naoLotado" | "naoForca";

/** O que impede esta IA de se aliar? null = ela topa. Vale para IA com IA e para o jogador. */
export function allianceObstacle(state: GameWithWorld, iaId: PlayerId, com: PlayerId): ObstaculoAlianca | null {
  const w = state.world;
  const I = BALANCE.ia;
  const ia = getAi(w, iaId);
  const jeito = I.personalidades[ia.personalidade];
  const pacto = pactBetween(w, iaId, com)?.tipo;
  if (pacto === "alianca") return "jaAliados";
  if (pacto === "guerra") return "naoGuerra";
  if (ia.vinganca?.contra === com || isBetrayed(w, iaId, com)) return "naoRaiva";
  if ((w.reputacao[com] ?? 0) < I.reputacaoParaAlianca) return "naoFama";
  if ((ia.opiniao[com] ?? 0) < jeito.aliancaOpiniao) return "naoAmizade";
  if (alliesOf(w, iaId).length >= I.maxAliancas) return "naoLotado";
  if (com === JOGADOR && alliesOf(w, com).length >= BALANCE.base.maxAliancas) return "naoLotado";
  if (jeito.exigeForca && forcaParaAlianca(state, com) < readyStrength(state, iaId) * I.forcaParaAlianca) return "naoForca";
  return null;
}

/** Esta IA toparia uma aliança? */
export const wouldAlly = (state: GameWithWorld, iaId: PlayerId, com: PlayerId): boolean =>
  iaId !== com && allianceObstacle(state, iaId, com) === null;

/** Convívio entre duas IAs: trocam o que sobra em cada vila e passam a se gostar mais. */
export function conviver(w: WorldState, a: PlayerId, b: PlayerId): void {
  const um = getAi(w, a);
  const outro = getAi(w, b);
  const sobra = (ia: PlayerIA) => RECURSOS.reduce((x, y) => (ia.recursos[y] > ia.recursos[x] ? y : x));
  const da = sobra(um);
  const recebe = sobra(outro);
  const C = BALANCE.diplomacia.convivio;
  if (da !== recebe) {
    const quanto = Math.floor(Math.min(C.maximo, um.recursos[da] * C.fracao, outro.recursos[recebe] * C.fracao));
    const vai = { ...nada(), [da]: quanto };
    const vem = { ...nada(), [recebe]: quanto };
    um.recursos = somar(somar(um.recursos, vai, -1), vem);
    outro.recursos = somar(somar(outro.recursos, vem, -1), vai);
  }
  agradar(w, a, b, C.opiniao);
  agradar(w, b, a, C.opiniao);
}

/** Esquece traições vencidas. Chamado uma vez por turno. */
export function vencerTraicoes(w: WorldState): void {
  if (w.traicoes) w.traicoes = w.traicoes.filter((t) => t.ateTurno > w.turno);
}

/**
 * Este player luta com vergonha contra este outro? Pela última derrota ou por ter traído o adversário:
 * é a vantagem de quem foi traído.
 */
export const fightsAshamed = (w: WorldState, quem: PlayerId, contra: PlayerId | null): boolean =>
  isAshamed(w, quem) || (contra !== null && isBetrayed(w, contra, quem));

// ───────────────────────────── Ações do jogador ─────────────────────────────

export type AcaoDiplomatica = "presentear" | "trocar" | "alianca" | "romper" | "guerra" | "paz" | "trair";

export interface RespostaDiplomatica {
  /** Se a ação era impossível, é o mesmo estado recebido. */
  state: GameWithWorld;
  /** A ação aconteceu / o chefe aceitou. */
  ok: boolean;
  /** Frase pronta para o balão ou para o aviso. */
  mensagem: string;
  /** O que fazer para dar certo da próxima vez, sem mistério. */
  dica?: string;
  /** Quanto mudou a opinião deste chefe e a reputação do jogador, para o "+8" na tela. */
  opiniao: number;
  reputacao: number;
}

/** Por que esta ação não está disponível? null = pode clicar (o chefe ainda pode recusar). */
export function actionStatus(state: GameWithWorld, iaId: PlayerId, acao: AcaoDiplomatica): string | null {
  const w = state.world;
  const ia = getAi(w, iaId);
  const pacto = pactBetween(w, iaId, JOGADOR);
  const tipo = pacto?.tipo;
  switch (acao) {
    case "presentear":
      return null;
    case "trocar":
      return tipo === "guerra" ? "Vocês estão em guerra. A feira fechou." : null;
    case "alianca": {
      if (tipo === "alianca") return "Vocês já são aliados!";
      const espera = (w.agenda?.[iaId]?.recusaAteTurno ?? 0) - w.turno;
      return espera > 0 ? `${ia.chefe} acabou de dizer não. Espere ${espera} ${turnos(espera)}.` : null;
    }
    case "romper":
    case "trair":
      return tipo === "alianca" ? null : "Só dá para fazer isso com um aliado.";
    case "guerra":
      if (tipo === "guerra") return "Já estão em guerra!";
      if (tipo === "alianca") return "É seu aliado. Ou se despede, ou trai.";
      if (tipo === "tregua") {
        const falta = Math.max(1, (pacto!.ateTurno ?? w.turno) - w.turno);
        return `Vocês estão em trégua por mais ${falta} ${turnos(falta)}.`;
      }
      return null;
    case "paz":
      return tipo === "guerra" ? null : "Vocês nem estão brigando.";
  }
}

const turnos = (n: number) => (n === 1 ? "turno" : "turnos");

const impossivel = (state: GameWithWorld, mensagem: string): RespostaDiplomatica =>
  ({ state, ok: false, mensagem, opiniao: 0, reputacao: 0 });

/** Roda a ação numa cópia e mede o que mudou na opinião e na reputação. */
function negociar(
  state: GameWithWorld, iaId: PlayerId,
  acao: (g: GameWithWorld, ia: PlayerIA) => { ok: boolean; mensagem: string; dica?: string },
): RespostaDiplomatica {
  const g = copiar(state);
  const ia = getAi(g.world, iaId);
  const r = acao(g, ia);
  return {
    state: g, ...r,
    opiniao: (ia.opiniao[JOGADOR] ?? 0) - (getAi(state.world, iaId).opiniao[JOGADOR] ?? 0),
    reputacao: (g.world.reputacao[JOGADOR] ?? 0) - (state.world.reputacao[JOGADOR] ?? 0),
  };
}

const quantiaValida = (n: number) => Number.isInteger(n) && n >= 0;
const pacoteValido = (r: Resources) => RECURSOS.every((id) => quantiaValida(r[id])) && RECURSOS.some((id) => r[id] > 0);

function faltaRecurso(state: GameState, custo: Resources): string | null {
  if (canAfford(state.resources, custo)) return null;
  return `Falta ${NOME_RECURSO[RECURSOS.find((r) => state.resources[r] < custo[r])!]}.`;
}

// ── Presente

/** Presentes recentes que o chefe ainda lembra: cada um faz o próximo valer menos. */
function enjoo(w: WorldState, iaId: PlayerId): number {
  const a = w.agenda?.[iaId];
  if (!a) return 0;
  return Math.max(0, a.mimos - Math.floor((w.turno - a.mimoTurno) / BALANCE.diplomacia.presente.enjooPassa));
}

/** Quantos pontos de opinião este presente vale agora. */
export function giftEffect(state: GameWithWorld, iaId: PlayerId, presente: Resources): number {
  const w = state.world;
  const P = BALANCE.diplomacia.presente;
  const gosto = P.gosto[getAi(w, iaId).personalidade];
  const valor = RECURSOS.reduce((soma, r) => soma + presente[r] * gosto[r], 0);
  const emGuerra = pactBetween(w, iaId, JOGADOR)?.tipo === "guerra" ? P.emGuerra : 1;
  const desconfiado = (w.reputacao[JOGADOR] ?? 0) < BALANCE.ia.reputacaoParaAlianca ? P.famaRuim : 1;
  const pontos = (valor / 100) * P.pontosPor100 * emGuerra * desconfiado;
  return Math.round(Math.min(P.maximo, pontos) * P.enjoo ** enjoo(w, iaId));
}

export function giveGift(state: GameWithWorld, iaId: PlayerId, presente: Resources): RespostaDiplomatica {
  if (!pacoteValido(presente)) return impossivel(state, "Presente vazio não vale. Nem com lacinho.");
  const falta = faltaRecurso(state, presente);
  if (falta) return impossivel(state, falta);
  return negociar(state, iaId, (g, ia) => {
    const w = g.world;
    const pontos = giftEffect(state, iaId, presente);
    const cansado = enjoo(w, iaId);
    g.resources = somar(g.resources, presente, -1);
    ia.recursos = somar(ia.recursos, presente);
    const agenda = agendaDe(w, iaId);
    agenda.mimos = cansado + 1;
    agenda.mimoTurno = w.turno;
    agradar(w, iaId, JOGADOR, pontos);
    const enjoado = cansado >= BALANCE.diplomacia.presente.reclamaCom;
    const emGuerra = pactBetween(w, iaId, JOGADOR)?.tipo === "guerra";
    return {
      ok: true, mensagem: falar(ia, emGuerra ? "mimoGuerra" : enjoado ? "mimoEnjoo" : "mimo"),
      ...(enjoado ? { dica: "Muitos presentes seguidos valem menos. Dê um tempo." } : {}),
    };
  });
}

// ── Troca

export interface OfertaDeTroca {
  da: Recurso;
  quantoDa: number;
  quer: Recurso;
  quantoQuer: number;
}

/**
 * Quanto o chefe pede de volta por `quantoQuer`. Nunca menos que 1 por 1: ir e voltar na troca não dá lucro.
 * Fama ruim encarece.
 */
export function tradePrice(state: GameWithWorld, iaId: PlayerId, quantoQuer: number): number {
  const w = state.world;
  const T = BALANCE.diplomacia.troca;
  const ia = getAi(w, iaId);
  const suspeita = Math.max(0, BALANCE.mundo.reputacaoInicial - (w.reputacao[JOGADOR] ?? 0)) * T.famaRuim;
  const taxa = T.preco[ia.personalidade] - (ia.opiniao[JOGADOR] ?? 0) * T.desconto + suspeita;
  return Math.ceil(quantoQuer * Math.max(1, taxa));
}

export function proposeTrade(state: GameWithWorld, iaId: PlayerId, oferta: OfertaDeTroca): RespostaDiplomatica {
  const motivo = actionStatus(state, iaId, "trocar");
  if (motivo) return impossivel(state, motivo);
  const { da, quantoDa, quer, quantoQuer } = oferta;
  if (!RECURSOS.includes(da) || !RECURSOS.includes(quer) || da === quer) return impossivel(state, "Escolha dois recursos diferentes.");
  if (![quantoDa, quantoQuer].every((n) => quantiaValida(n) && n > 0)) return impossivel(state, "Troca de nada por nada já é de graça.");
  const pago = { ...nada(), [da]: quantoDa };
  const falta = faltaRecurso(state, pago);
  if (falta) return impossivel(state, falta);

  return negociar(state, iaId, (g, ia) => {
    const w = g.world;
    const D = BALANCE.diplomacia;
    if ((w.reputacao[JOGADOR] ?? 0) < D.troca.reputacaoMinima) {
      return { ok: false, mensagem: falar(ia, "trocaFama"), dica: `Boicote: sua reputação precisa chegar a ${D.troca.reputacaoMinima}.` };
    }
    const estoque = Math.floor(ia.recursos[quer] * D.troca.fracaoDoCofre);
    if (quantoQuer > estoque) {
      return { ok: false, mensagem: falar(ia, "trocaSemEstoque"), dica: `Dá para pedir até ${estoque} de ${NOME_RECURSO[quer]}.` };
    }
    const preco = tradePrice(state, iaId, quantoQuer);
    if (quantoDa < preco) {
      return { ok: false, mensagem: falar(ia, "trocaCara"), dica: `${ia.chefe} quer ${preco} de ${NOME_RECURSO[da]}.` };
    }
    const recebido = { ...nada(), [quer]: quantoQuer };
    g.resources = somar(somar(g.resources, pago, -1), recebido);
    ia.recursos = somar(somar(ia.recursos, recebido, -1), pago);
    // Só a primeira troca de cada período agrada, para ninguém virar melhor amigo trocando 1 por 1.
    const agenda = agendaDe(w, iaId);
    if (w.turno >= agenda.trocaAteTurno && quantoQuer >= D.troca.minimoQueAgrada) {
      agenda.trocaAteTurno = w.turno + D.troca.agradaCada;
      agradar(w, iaId, JOGADOR, BALANCE.ia.opiniaoTroca);
      changeReputation(w, JOGADOR, D.reputacao.troca);
    }
    addNews(w, "troca", `Negócio fechado com ${ia.vila}.`, JOGADOR, iaId);
    return { ok: true, mensagem: falar(ia, "trocaSim") };
  });
}

// ── Aliança

export function proposeAlliance(state: GameWithWorld, iaId: PlayerId): RespostaDiplomatica {
  const motivo = actionStatus(state, iaId, "alianca");
  if (motivo) return impossivel(state, motivo);
  return negociar(state, iaId, (g, ia) => {
    const obstaculo = allianceObstacle(g, iaId, JOGADOR);
    if (obstaculo === null || obstaculo === "jaAliados") {
      aliar(g.world, iaId, JOGADOR);
      return { ok: true, mensagem: falar(ia, "aliancaSim") };
    }
    agendaDe(g.world, iaId).recusaAteTurno = g.world.turno + BALANCE.diplomacia.esperaDepoisDoNao;
    return { ok: false, mensagem: falar(ia, obstaculo), dica: dicaDeAlianca(g, ia, obstaculo) };
  });
}

function dicaDeAlianca(g: GameWithWorld, ia: PlayerIA, obstaculo: Exclude<ObstaculoAlianca, "jaAliados">): string {
  const I = BALANCE.ia;
  switch (obstaculo) {
    case "naoGuerra": return "Peça paz primeiro.";
    case "naoRaiva": return "Espere a raiva passar.";
    case "naoFama": return `Sua reputação precisa chegar a ${I.reputacaoParaAlianca}. Ela sobe com o tempo e com acordos.`;
    case "naoAmizade": {
      const falta = Math.ceil(I.personalidades[ia.personalidade].aliancaOpiniao - (ia.opiniao[JOGADOR] ?? 0));
      return `Faltam ${falta} de amizade. Presentes e trocas ajudam.`;
    }
    case "naoLotado":
      if (alliesOf(g.world, JOGADOR).length >= BALANCE.base.maxAliancas) {
        return `Você já tem ${BALANCE.base.maxAliancas} aliados. Despeça-se de um antes.`;
      }
      return `${ia.vila} já tem ${I.maxAliancas} aliados.`;
    case "naoForca": {
      const precisa = Math.ceil(readyStrength(g, ia.id) * I.forcaParaAlianca);
      return `Você mostra força ${Math.round(forcaParaAlianca(g, JOGADOR))}, contando os heróis. Precisa de ${precisa}.`;
    }
  }
}

/** Sair da aliança pela porta da frente: custa pouco e vira trégua. Trair é outra coisa. */
export function leaveAlliance(state: GameWithWorld, iaId: PlayerId): RespostaDiplomatica {
  const motivo = actionStatus(state, iaId, "romper");
  if (motivo) return impossivel(state, motivo);
  return negociar(state, iaId, (g, ia) => {
    const R = BALANCE.diplomacia.romper;
    setPact(g.world, iaId, JOGADOR, "tregua", BALANCE.ia.treguaDura);
    changeOpinion(g.world, iaId, JOGADOR, R.opiniao);
    changeReputation(g.world, JOGADOR, R.reputacao);
    addNews(g.world, "fimAlianca", `Você e ${ia.vila} não são mais aliados. Foi amigável.`, JOGADOR, iaId);
    return { ok: true, mensagem: falar(ia, "despedida") };
  });
}

// ── Guerra e paz

export function declareWar(state: GameWithWorld, iaId: PlayerId): RespostaDiplomatica {
  const motivo = actionStatus(state, iaId, "guerra");
  if (motivo) return impossivel(state, motivo);
  return negociar(state, iaId, (g, ia) => {
    declararGuerra(g.world, JOGADOR, iaId, true);
    return { ok: true, mensagem: falar(ia, "guerraRecebida") };
  });
}

/** Patacas que o chefe pede para parar a guerra. Quem está mais forte paga menos. Conta a tropa toda, até no trabalho. */
export function peacePrice(state: GameWithWorld, iaId: PlayerId): number {
  const P = BALANCE.diplomacia.paz;
  const razao = fullStrength(state, iaId) / Math.max(1, fullStrength(state, JOGADOR));
  const aperto = Math.min(P.razaoMax, Math.max(P.razaoMin, razao));
  return Math.round((P.patacas * P.fator[getAi(state.world, iaId).personalidade] * aperto) / 10) * 10;
}

/** Pede paz pagando `patacas` (padrão: o preço pedido). Quem foi traído não aceita até a raiva passar. */
export function proposePeace(state: GameWithWorld, iaId: PlayerId, patacas = peacePrice(state, iaId)): RespostaDiplomatica {
  const motivo = actionStatus(state, iaId, "paz");
  if (motivo) return impossivel(state, motivo);
  if (!quantiaValida(patacas)) return impossivel(state, "Essa conta não fecha.");
  const traido = state.world.traicoes?.find((t) => t.vitima === iaId && t.traidor === JOGADOR && t.ateTurno > state.world.turno);
  const pago = { ...nada(), patacas };
  const falta = traido ? null : faltaRecurso(state, pago);
  if (falta) return impossivel(state, falta);
  return negociar(state, iaId, (g, ia) => {
    if (traido) {
      const espera = traido.ateTurno - g.world.turno;
      return { ok: false, mensagem: falar(ia, "pazRaiva"), dica: `A raiva da traição passa em ${espera} ${turnos(espera)}.` };
    }
    const preco = peacePrice(state, iaId);
    if (patacas < preco) return { ok: false, mensagem: falar(ia, "pazCara"), dica: `${ia.chefe} quer ${preco} Patacas.` };
    g.resources = somar(g.resources, pago, -1);
    ia.recursos = somar(ia.recursos, pago);
    fazerPaz(g.world, iaId, JOGADOR);
    return { ok: true, mensagem: falar(ia, "pazSim") };
  });
}

// ── Traição

/** O que o jogador leva do cofre do aliado se trair agora. */
export function betrayalLoot(state: GameWithWorld, iaId: PlayerId): Resources {
  const T = BALANCE.diplomacia.traicao;
  const cofre = getAi(state.world, iaId).recursos;
  const parte = (v: number) => Math.min(T.rouboMaximo, Math.floor(v * T.rouboFracao));
  return { patacas: parte(cofre.patacas), madeira: parte(cofre.madeira), comida: parte(cofre.comida) };
}

/**
 * Trair: leva parte do cofre agora e paga caro depois. A reputação despenca com todos, o traído entra em
 * guerra, marcha contra qualquer terra do jogador e, contra ele, a tropa do traidor luta com vergonha.
 */
export function betrayAlly(state: GameWithWorld, iaId: PlayerId): RespostaDiplomatica {
  const motivo = actionStatus(state, iaId, "trair");
  if (motivo) return impossivel(state, motivo);
  return negociar(state, iaId, (g, ia) => {
    const roubo = betrayalLoot(state, iaId);
    betray(g.world, JOGADOR, iaId);
    ia.recursos = somar(ia.recursos, roubo, -1);
    g.resources = somar(g.resources, roubo);
    return { ok: true, mensagem: falar(ia, "traido"), dica: "Sua tropa está com vergonha de você. A vingança vem aí!" };
  });
}

// ───────────────────────────── Reforço dos aliados ─────────────────────────────

export interface Reforco {
  ia: PlayerId;
  tropa: Tropa;
}

export interface RespostaDeAliado {
  ia: PlayerId;
  /** null = não vem; a fala explica. */
  reforco: Reforco | null;
  fala: string;
}

export type PedidoDeReforco =
  | { tipo: "ataque"; territorioId: string; enviados: Tropa }
  | { tipo: "defesa"; marchaId: number };

/**
 * Pergunta a cada aliado se ele vem lutar. Só consulta: não muda nada, e perguntar de novo no mesmo
 * turno dá a mesma resposta. No ataque, o reforço acompanha o tamanho da tropa enviada.
 */
export function askAllies(state: GameWithWorld, pedido: PedidoDeReforco): RespostaDeAliado[] {
  const w = state.world;
  const R = BALANCE.diplomacia.reforco;
  let inimigo: PlayerId | null;
  let base: Tropa;
  let sorte: string;
  if (pedido.tipo === "ataque") {
    inimigo = getTerritory(w, pedido.territorioId).dono;
    base = pedido.enviados;
    sorte = `${w.turno}|${pedido.territorioId}`;
  } else {
    const m = w.marchas.find((item) => item.id === pedido.marchaId);
    if (!m) throw new RangeError("Esta marcha já foi embora.");
    inimigo = m.ia;
    base = m.tropa;
    sorte = `marcha|${m.id}`;
  }
  const forcaBase = troopStrength(base, dayOrNight(w)) * R.fracaoDaBatalha;

  return alliesOf(w, JOGADOR).map((id): RespostaDeAliado => {
    const ia = getAi(w, id);
    const nao = (momento: Momento): RespostaDeAliado => ({ ia: id, reforco: null, fala: FALAS[ia.personalidade][momento] });
    const pacto = inimigo === null || inimigo === id ? undefined : pactBetween(w, id, inimigo)?.tipo;
    if (inimigo === id || pacto === "alianca" || pacto === "tregua") return nao("reforcoAmigo");
    if ((w.agenda?.[id]?.ajudaAteTurno ?? 0) > w.turno) return nao("reforcoCansado");
    const vontade = R.lealdade[ia.personalidade][pedido.tipo] + (ia.opiniao[JOGADOR] ?? 0) * R.opiniaoAjuda;
    if (hash(`${w.seed}|${sorte}|${id}`) / 4_294_967_296 >= vontade) return nao("reforcoNao");
    const tropa = escolherReforco(w, ia, forcaBase);
    if (!temBicho(tropa)) return nao("reforcoSemTropa");
    return { ia: id, reforco: { ia: id, tropa }, fala: FALAS[ia.personalidade].reforcoVai };
  });
}

/** Bichos prontos da IA, começando pela espécie favorita, sem passar da força combinada. */
function escolherReforco(w: WorldState, ia: PlayerIA, forca: number): Tropa {
  const R = BALANCE.diplomacia.reforco;
  const prontos = readyTroops(ia.tropa);
  let resto = Math.min(forca, troopStrength(prontos, dayOrNight(w)) * R.fracaoDaTropa);
  let vagas: number = R.vagas;
  const tropa: Tropa = {};
  const ordem = [ia.especieFavorita, ...[...SPECIES_IDS].reverse().filter((id) => id !== ia.especieFavorita)];
  for (const id of ordem) {
    const e = BALANCE.especies[id];
    const n = Math.min(prontos[id], Math.floor(resto / e.forca), Math.floor(vagas / e.vagas));
    if (n <= 0) continue;
    tropa[id] = n;
    resto -= n * e.forca;
    vagas -= n * e.vagas;
  }
  return tropa;
}

/** Tropa do jogador + aliados, para o createBattle. */
export function somarReforcos(tropa: Tropa, reforcos: readonly Reforco[]): Tropa {
  const total: Tropa = { ...tropa };
  for (const r of reforcos) for (const id of SPECIES_IDS) if (r.tropa[id]) total[id] = (total[id] ?? 0) + r.tropa[id]!;
  return total;
}

/**
 * Separa o relatório: devolve só a parte do jogador e o que volta para cada aliado.
 * As perdas são repartidas conforme quantos bichos cada um mandou. Capturados ficam com o jogador.
 */
export function splitReport(
  relatorio: RelatorioBatalha, lado: Lado, reforcos: readonly Reforco[],
): { meu: RelatorioBatalha; aliados: Array<Reforco & { perdas: Tropa }> } {
  const todos = relatorio[lado];
  const meu: RelatorioLado = structuredClone(todos);
  const aliados = reforcos.map((r) => ({ ia: r.ia, tropa: { ...r.tropa }, perdas: {} as Tropa }));
  for (const id of SPECIES_IDS) {
    const total = todos.enviados[id];
    const partes = reforcos.map((r) => r.tropa[id] ?? 0);
    const meus = total - partes.reduce((a, b) => a + b, 0);
    if (meus < 0) throw new RangeError("Este relatório não é da batalha com estes reforços.");
    const caidos = repartir(todos.caidos[id], partes, meus);
    const perdas = repartir(todos.perdas[id], partes, meus);
    aliados.forEach((a, i) => { if (perdas.partes[i]) a.perdas[id] = perdas.partes[i]!; });
    const doGrupo = todos.perdas[id] - perdas.meu;
    meu.enviados[id] = meus;
    meu.caidos[id] = caidos.meu;
    meu.perdas[id] = perdas.meu;
    meu.sobreviventes[id] = meus - perdas.meu;
    meu.saldo[id] += doGrupo; // o que os aliados perderam não sai da tropa do jogador
  }
  return { meu: { ...relatorio, [lado]: meu }, aliados };
}

function repartir(quantos: number, partes: readonly number[], meus: number): { meu: number; partes: number[] } {
  const total = meus + partes.reduce((a, b) => a + b, 0);
  let resto = quantos;
  const saida = partes.map((n) => {
    const x = total === 0 ? 0 : Math.min(resto, n, Math.round((quantos * n) / total));
    resto -= x;
    return x;
  });
  // Se sobrou mais do que o jogador mandou, os aliados ficam com o excesso.
  for (let i = 0; i < saida.length && resto > meus; i++) {
    const cabe = Math.min(resto - meus, partes[i]! - saida[i]!);
    saida[i]! += cabe;
    resto -= cabe;
  }
  return { meu: resto, partes: saida };
}

/** Depois da luta: aliados levam as perdas para casa, descansam e compram a briga do jogador. */
export function voltarReforcos(w: WorldState, aliados: ReadonlyArray<Reforco & { perdas: Tropa }>, inimigo: PlayerId | null): void {
  for (const a of aliados) {
    const ia = getAi(w, a.ia);
    juntar(ia.tropa, a.perdas, -1);
    agendaDe(w, a.ia).ajudaAteTurno = w.turno + BALANCE.diplomacia.reforco.descanso;
    falar(ia, "reforcoVai");
    addNews(w, "reforco", `${ia.vila} mandou reforço para a sua batalha!`, a.ia, JOGADOR);
    if (inimigo !== null && inimigo !== a.ia && !pactBetween(w, a.ia, inimigo)) declararGuerra(w, a.ia, inimigo, true);
  }
}

/** IA atacada por IA: um aliado dela pode chegar com ajuda. Devolve a força extra e quem ajudou. */
export function socorroEntreIas(w: WorldState, vitima: PlayerId, atacante: PlayerId, defesa: number): { forca: number; reforco: Reforco | null } {
  const R = BALANCE.diplomacia.reforco;
  for (const id of alliesOf(w, vitima)) {
    if (id === JOGADOR || id === atacante) continue;
    const pacto = pactBetween(w, id, atacante)?.tipo;
    if (pacto === "alianca" || pacto === "tregua") continue;
    const ia = getAi(w, id);
    const vontade = R.lealdade[ia.personalidade].defesa + (ia.opiniao[vitima] ?? 0) * R.opiniaoAjuda;
    if (hash(`${w.seed}|${w.turno}|${vitima}|${id}`) / 4_294_967_296 >= vontade) continue;
    const tropa = escolherReforco(w, ia, defesa * R.fracaoDaBatalha);
    if (!temBicho(tropa)) continue;
    return { forca: troopStrength(tropa, dayOrNight(w)), reforco: { ia: id, tropa } };
  }
  return { forca: 0, reforco: null };
}

// ───────────────────────────── Para a tela ─────────────────────────────

export interface ContatoDiplomatico {
  ia: PlayerId;
  relacao: Relacao;
  /** Opinião do chefe sobre o jogador, de -100 a 100. */
  opiniao: number;
  /** Turnos até a trégua acabar; null se não há trégua. */
  tregua: number | null;
  /** Turnos de raiva por traição que o jogador ainda aguenta (0 = nenhuma). */
  raiva: number;
  aliados: PlayerId[];
  inimigos: PlayerId[];
  /** Motivo de cada botão estar apagado; null = aceso. */
  acoes: Record<AcaoDiplomatica, string | null>;
  fala: string;
}

const ACOES: readonly AcaoDiplomatica[] = ["presentear", "trocar", "alianca", "romper", "guerra", "paz", "trair"];

/** Tudo que a tela de diplomacia precisa, um contato por IA. */
export function diplomacyContacts(state: GameWithWorld): ContatoDiplomatico[] {
  const w = state.world;
  return w.ias.map((ia) => {
    const pacto = pactBetween(w, ia.id, JOGADOR);
    const raiva = w.traicoes?.find((t) => t.vitima === ia.id && t.traidor === JOGADOR);
    return {
      ia: ia.id, relacao: relation(w, ia.id), opiniao: Math.round(ia.opiniao[JOGADOR] ?? 0),
      tregua: pacto?.tipo === "tregua" ? Math.max(0, (pacto.ateTurno ?? w.turno) - w.turno) : null,
      raiva: raiva ? Math.max(0, raiva.ateTurno - w.turno) : 0,
      aliados: alliesOf(w, ia.id),
      inimigos: w.pactos.filter((p) => p.tipo === "guerra" && (p.a === ia.id || p.b === ia.id)).map((p) => (p.a === ia.id ? p.b : p.a)),
      acoes: Object.fromEntries(ACOES.map((a) => [a, actionStatus(state, ia.id, a)])) as Record<AcaoDiplomatica, string | null>,
      fala: ia.fala,
    };
  });
}

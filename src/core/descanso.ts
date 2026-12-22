/**
 * Descanso e troca de função (GDD §6.3: trabalhar ou lutar é a decisão central da aldeia).
 *
 * - "lutou":  quem voltou de um ataque descansa antes do próximo. Pode trabalhar e pode defender uma terra.
 * - "trocou": quem largou o trabalho demora um pouco para achar o elmo. Até lá, não ataca nem defende.
 *
 * As folgas ficam em GameState.folgas e somem sozinhas em applyProduction (game.ts), que põe o save em dia.
 * Por isso nada aqui recebe o relógio para LER: leia sempre um state em dia.
 *
 * Ordem de imports: game < balance < battle < descanso < (village, world < diplomacy < ai) < jogada.
 */
import { BALANCE } from "./balance";
import { readyTroops, type Tropa, type TropaCompleta } from "./battle";
import { SPECIES_IDS, type Folga, type GameState, type SpeciesId, type TroopMap } from "./game";

/** Folgas criadas quase juntas viram uma só: arrastar a barra não enche o save. */
const JUNTA_MS = 10_000;

/** Quantos desta espécie estão de folga por este motivo, e quando o último fica livre (ISO). */
export function deFolga(state: GameState, especie: SpeciesId, motivo: Folga["motivo"]): { quantos: number; ate: string | null } {
  let quantos = 0;
  let ate: string | null = null;
  for (const f of state.folgas ?? []) {
    const n = f.motivo === motivo ? (f.tropa[especie] ?? 0) : 0;
    if (n === 0) continue;
    quantos += n;
    if (ate === null || Date.parse(f.ate) > Date.parse(ate)) ate = f.ate;
  }
  return { quantos: Math.min(quantos, state.troops[especie].count), ate };
}

/** Quem pode entrar numa luta agora. Cansado defende a terra, mas não ataca de novo. */
export function prontosPara(state: GameState, luta: "ataque" | "defesa"): TropaCompleta {
  const prontos = readyTroops(state.troops);
  for (const id of SPECIES_IDS) {
    prontos[id] -= deFolga(state, id, "trocou").quantos;
    if (luta === "ataque") prontos[id] -= deFolga(state, id, "lutou").quantos;
    prontos[id] = Math.max(0, prontos[id]);
  }
  return prontos;
}

function folgar(folgas: readonly Folga[], tropa: Tropa, motivo: Folga["motivo"], minutos: number, agora: Date): Folga[] {
  if (minutos <= 0 || !SPECIES_IDS.some((id) => (tropa[id] ?? 0) > 0)) return [...folgas];
  const fim = agora.getTime() + minutos * 60_000;
  const i = folgas.findIndex((f) => f.motivo === motivo && Math.abs(Date.parse(f.ate) - fim) < JUNTA_MS);
  const soma: Tropa = i < 0 ? {} : { ...folgas[i]!.tropa };
  for (const id of SPECIES_IDS) if (tropa[id]) soma[id] = (soma[id] ?? 0) + tropa[id]!;
  return [...folgas.filter((_, n) => n !== i), { ate: new Date(fim).toISOString(), motivo, tropa: soma }];
}

/** Quem lutou no ataque vai descansar. */
export function cansar<T extends GameState>(state: T, tropa: Tropa, agora: Date): T {
  return { ...state, folgas: folgar(state.folgas ?? [], tropa, "lutou", BALANCE.descanso.depoisDoAtaqueMin, agora) };
}

/** Passa até `n` bichos de um motivo para outro, da folga mais nova para a mais velha. Devolve quantos passaram. */
function passar(folgas: Folga[], id: SpeciesId, n: number, de: Folga["motivo"], para: Folga["motivo"] | null): number {
  let falta = n;
  for (let i = folgas.length - 1; i >= 0 && falta > 0; i--) {
    const f = folgas[i]!;
    const k = f.motivo === de ? Math.min(falta, f.tropa[id] ?? 0) : 0;
    if (k === 0) continue;
    falta -= k;
    folgas[i] = { ...f, tropa: { ...f.tropa, [id]: f.tropa[id]! - k } };
    if (para === null) continue;
    const j = folgas.findIndex((x) => x.motivo === para && x.ate === f.ate);
    if (j < 0) folgas.push({ ate: f.ate, motivo: para, tropa: { [id]: k } });
    else folgas[j] = { ...folgas[j]!, tropa: { ...folgas[j]!.tropa, [id]: (folgas[j]!.tropa[id] ?? 0) + k } };
  }
  return n - falta;
}

/**
 * Muda quem trabalha. Quem ainda descansa de um ataque pode trabalhar, mas continua cansado: revezar com quem
 * estava na roça não apaga o descanso. Quem larga o trabalho entra em "trocou"; quem volta ao trabalho sai de lá na hora,
 * então desistir da mudança não custa nada. Na primeira vez do tutorial ninguém espera.
 */
export function realocar<T extends GameState>(state: T, troops: TroopMap, agora: Date): T {
  let folgas = [...(state.folgas ?? [])];
  const saiu: Tropa = {};
  for (const id of SPECIES_IDS) {
    const muda = troops[id].working - state.troops[id].working;
    if (muda > 0) {
      // Quem acabou de largar o trabalho volta primeiro: é quase sempre um clique que a pessoa desfez.
      const voltou = passar(folgas, id, muda, "trocou", null);
      passar(folgas, id, muda - voltou, "lutou", "lutouNaRoca");
    } else if (muda < 0) {
      // Descansados saem antes; os cansados, por último e ainda cansados.
      const cansados = deFolga(state, id, "lutouNaRoca").quantos;
      const saemCansados = Math.max(0, cansados - troops[id].working);
      saiu[id] = -muda - passar(folgas, id, saemCansados, "lutouNaRoca", "lutou");
    }
  }
  folgas = folgas.filter((f) => SPECIES_IDS.some((id) => (f.tropa[id] ?? 0) > 0));
  const aprendendo = state.tutorial !== undefined && state.tutorial.passo !== "fim" && !state.tutorial.revisao;
  if (!aprendendo) folgas = folgar(folgas, saiu, "trocou", BALANCE.descanso.largarTrabalhoMin, agora);
  return { ...state, troops, folgas };
}

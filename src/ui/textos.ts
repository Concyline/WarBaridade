/** Formatos e rótulos que várias telas usam. */
import { BALANCE } from "../core/balance";
import type { Terreno, Tropa } from "../core/tropa";
import { SPECIES, SPECIES_IDS, type Resources, type SpeciesId } from "../core/game";
import type { Personalidade, Relacao } from "../core/world";

const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

export const formatNumber = (value: number): string => inteiro.format(Math.floor(value));

/** O core conta a produção por minuto da ilha; a tela mostra por turno. */
export const porTurno = (r: Resources): Resources =>
  ({ patacas: r.patacas * BALANCE.mundo.turnoMin, madeira: r.madeira * BALANCE.mundo.turnoMin, comida: r.comida * BALANCE.mundo.turnoMin });

export function formatRate(porMinuto: number): string {
  const n = Math.round(porMinuto * BALANCE.mundo.turnoMin);
  return `${n > 0 ? "+" : ""}${inteiro.format(n)}/turno`;
}

export function costSummary(cost: Resources): string {
  const parts: string[] = [];
  if (cost.patacas) parts.push(`${formatNumber(cost.patacas)} Patacas`);
  if (cost.madeira) parts.push(`${formatNumber(cost.madeira)} Madeira`);
  if (cost.comida) parts.push(`${formatNumber(cost.comida)} Comida`);
  return parts.join(" · ") || "Grátis";
}

export const emTurnos = (n: number): string => `${n} ${n === 1 ? "turno" : "turnos"}`;

export const emTerras = (n: number): string => `${n} ${n === 1 ? "terra" : "terras"}`;

export const nomeDaEspecie = (id: SpeciesId): string => SPECIES.find((s) => s.id === id)!.name;

/** Sem o sobrenome: "Galinha", e não "Galinha Guerreira". */
export const nomeCurto = (id: SpeciesId): string => nomeDaEspecie(id).split(" ")[0]!;

/** "3 Galinha Guerreira, 1 Urso" */
export const listarTropa = (tropa: Tropa): string =>
  SPECIES_IDS.filter((id) => (tropa[id] ?? 0) > 0).map((id) => `${tropa[id]} ${nomeDaEspecie(id)}`).join(", ");

export const TERRENOS: Record<Terreno, { nome: string; /** Para que serve ter esta terra. */ papel: string }> = {
  campo: { nome: "Campo aberto", papel: "Boa para Patacas e comida." },
  floresta: { nome: "Floresta", papel: "É daqui que sai a madeira." },
  forte: { nome: "Forte", papel: "Difícil de tomar e fácil de segurar." },
  mel: { nome: "Terra do mel", papel: "Mata a fome da tropa inteira." },
};

export const PERSONALIDADES: Record<Personalidade, string> = {
  amistoso: "Amistoso", oportunista: "Oportunista", agressivo: "Agressivo", comerciante: "Comerciante",
};

export const RELACOES: Record<Relacao, string> = {
  neutro: "Neutro", amizade: "Amizade", alianca: "Aliança", hostil: "Hostil", guerra: "Guerra",
};

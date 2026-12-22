/** Formatos e rótulos que várias telas usam. */
import type { Terreno, Tropa } from "../core/battle";
import { SPECIES, SPECIES_IDS, type Resources, type SpeciesId } from "../core/game";
import type { Personalidade, Relacao } from "../core/world";

const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

export const formatNumber = (value: number): string => inteiro.format(Math.floor(value));

export function formatRate(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}/min`;
}

export function costSummary(cost: Resources): string {
  const parts: string[] = [];
  if (cost.patacas) parts.push(`${formatNumber(cost.patacas)} Patacas`);
  if (cost.madeira) parts.push(`${formatNumber(cost.madeira)} Madeira`);
  if (cost.comida) parts.push(`${formatNumber(cost.comida)} Comida`);
  return parts.join(" · ") || "Grátis";
}

/** 95 s -> "1 min 35 s". */
export function duracao(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1_000));
  if (s < 60) return `${s} s`;
  const min = Math.floor(s / 60);
  if (min >= 60) return `${Math.floor(min / 60)} h ${min % 60} min`;
  return s % 60 ? `${min} min ${s % 60} s` : `${min} min`;
}

export const nomeDaEspecie = (id: SpeciesId): string => SPECIES.find((s) => s.id === id)!.name;

/** "3 Galinha Guerreira, 1 Urso" */
export const listarTropa = (tropa: Tropa): string =>
  SPECIES_IDS.filter((id) => (tropa[id] ?? 0) > 0).map((id) => `${tropa[id]} ${nomeDaEspecie(id)}`).join(", ");

export const TERRENOS: Record<Terreno, { nome: string; dica: string }> = {
  campo: { nome: "Campo aberto", dica: "Sem surpresa: é bico contra focinho." },
  floresta: { nome: "Floresta", dica: "Tem gente na moita. A Coruja, voando, enxerga todo mundo." },
  forte: { nome: "Forte", dica: "Paliçada protege a defesa. O Javali atravessa com a cabeça." },
  mel: { nome: "Terra do mel", dica: "Cai mel toda hora. Urso com fome esquece a guerra." },
};

export const PERSONALIDADES: Record<Personalidade, string> = {
  amistoso: "Amistoso", oportunista: "Oportunista", agressivo: "Agressivo", comerciante: "Comerciante",
};

export const RELACOES: Record<Relacao, string> = {
  neutro: "Neutro", amizade: "Amizade", alianca: "Aliança", hostil: "Hostil", guerra: "Guerra",
};

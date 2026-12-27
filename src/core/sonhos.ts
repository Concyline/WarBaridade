/**
 * Heróis vivos: o sonho de cada um, que anda a cada luta, e a amizade das duplas. TypeScript puro.
 *
 * Realizar o sonho muda o superpoder do herói para sempre (o efeito está em tabuleiro.ts). Lutar junto sobe o nível da
 * dupla, e o golpe em dupla bate mais. Nada disso se compra: só se ganha lutando, e perder também conta.
 *
 * Ordem de imports: game < balance < herois < tabuleiro < sonhos < base.
 */
import { BALANCE } from "./balance.ts";
import { DUPLA_IDS, SPECIES_IDS, type DuplaId, type Feitos, type GameState, type SpeciesId } from "./game.ts";
import { duplaDe, DUPLAS } from "./herois.ts";
import type { Luta } from "./tabuleiro.ts";

const D = BALANCE.tabuleiro.duplas;

export const feitosNovos = (): Feitos => ({
  sonhos: Object.fromEntries(SPECIES_IDS.map((id) => [id, 0])) as Record<SpeciesId, number>,
  duplas: Object.fromEntries(DUPLA_IDS.map((id) => [id, 0])) as Record<DuplaId, number>,
});

/** Save de antes dos sonhos começa do zero. */
export const feitosDe = (state: Pick<GameState, "feitos">): Feitos => state.feitos ?? feitosNovos();

export interface Sonho {
  feito: number;
  meta: number;
  realizado: boolean;
}

export function sonhoDe(state: Pick<GameState, "feitos">, heroi: SpeciesId): Sonho {
  const meta = BALANCE.tabuleiro.sonhos[heroi].meta;
  const feito = Math.min(meta, feitosDe(state).sonhos[heroi]);
  return { feito, meta, realizado: feito >= meta };
}

/** Nível da amizade, de 1 a 3. */
export const nivelDaAmizade = (lutas: number): number => D.lutas.filter((n) => lutas >= n).length;

export interface Amizade {
  nivel: number;
  lutas: number;
  /** Lutas para o próximo nível, ou null no último. */
  proximo: number | null;
  /** Quanto multiplica o golpe em dupla. */
  golpe: number;
}

export function amizadeDe(state: Pick<GameState, "feitos">, dupla: DuplaId): Amizade {
  const lutas = feitosDe(state).duplas[dupla];
  const nivel = nivelDaAmizade(lutas);
  return { nivel, lutas, proximo: D.lutas[nivel] ?? null, golpe: D.golpe[nivel - 1]! };
}

/** O golpe em dupla deste herói. */
export const golpeDaDupla = (state: Pick<GameState, "feitos">, heroi: SpeciesId): number => amizadeDe(state, duplaDe(heroi).id).golpe;

/** O que uma luta mudou, para a tela de resultado. */
export interface Novidades {
  /** Quanto o sonho de cada um andou. Só quem andou aparece. */
  sonhos: Partial<Record<SpeciesId, number>>;
  /** Sonhos que se realizaram nesta luta. */
  realizados: SpeciesId[];
  /** Duplas que subiram de nível. */
  duplas: DuplaId[];
}

/** Soma uma luta terminada aos feitos. O ovo da Dona Crista e a prova de mel do Barão só contam na vitória. */
export function contarFeitos(state: Pick<GameState, "feitos">, luta: Luta): { feitos: Feitos; novidades: Novidades } {
  const antes = feitosDe(state);
  const feitos: Feitos = { sonhos: { ...antes.sonhos }, duplas: { ...antes.duplas } };
  const novidades: Novidades = { sonhos: {}, realizados: [], duplas: [] };
  const bando = luta.pecas.filter((p) => p.time === "jogador");
  for (const { especie } of bando) {
    const { feito, meta } = sonhoDe(state, especie);
    const porVencer = luta.fim?.venceu ? BALANCE.tabuleiro.sonhos[especie].porVitoria : 0;
    const andou = Math.min(meta - feito, (luta.feitos[especie] ?? 0) + porVencer);
    if (andou <= 0) continue;
    feitos.sonhos[especie] = feito + andou;
    novidades.sonhos[especie] = andou;
    if (feito + andou >= meta) novidades.realizados.push(especie);
  }
  for (const id of DUPLA_IDS) {
    if (!DUPLAS[id].herois.every((h) => bando.some((p) => p.especie === h))) continue;
    feitos.duplas[id]++;
    if (nivelDaAmizade(feitos.duplas[id]) > nivelDaAmizade(antes.duplas[id])) novidades.duplas.push(id);
  }
  return { feitos, novidades };
}

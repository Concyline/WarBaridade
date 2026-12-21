import type { WorldState } from "./world";
import { parseWorld } from "./world-save";

export const SPECIES_IDS = [
  "galinha",
  "ovelha",
  "coruja",
  "javali",
  "lobo",
  "urso",
] as const;

export type SpeciesId = (typeof SPECIES_IDS)[number];
export type StandbyMode = "ready" | "reserve";

export interface Species {
  id: SpeciesId;
  name: string;
  stars: number;
  speedLabel: string;
  role: string;
  power: string;
  powerDescription: string;
  weakness: string;
  image: string;
  productionPerWorker: Resources;
  foodPerAnimal: number;
}

export interface Resources {
  patacas: number;
  madeira: number;
  comida: number;
}

export interface TroopGroup {
  count: number;
  working: number;
  standbyMode: StandbyMode;
}

export type TroopMap = Record<SpeciesId, TroopGroup>;

export type BuildingId = "commandCenter" | "farm" | "sawmill" | "mint";

export interface Buildings {
  commandCenter: number;
  farm: number;
  sawmill: number;
  mint: number;
}

export interface GameState {
  villageName: string | null;
  resources: Resources;
  troops: TroopMap;
  buildings: Buildings;
  lastTickAt: string;
  /** Mapa e players de IA. Saves antigos não têm: ensureWorld (ai.ts) cria. */
  world?: WorldState;
}

export interface Rates extends Resources {
  hunger: boolean;
}

export const MAX_RESOURCE = 999_999;
export const MAX_TICK_MINUTES = 8 * 60;
export const MAX_BUILDING_LEVEL = 10;

const zero: Resources = { patacas: 0, madeira: 0, comida: 0 };

export const SPECIES: Species[] = [
  {
    id: "galinha",
    name: "Galinha Guerreira",
    stars: 1,
    speedLabel: "Muito rápida",
    role: "Caos e controle",
    power: "Cacarejo do Pânico",
    powerDescription: "Grito que atordoa e desorganiza os inimigos próximos.",
    weakness: "Entra em pânico fácil — e o cacarejo atrai atenção de todos.",
    image: "bicho-galinha-movimentos.jpg",
    productionPerWorker: { patacas: 2, madeira: 1, comida: 3 },
    foodPerAnimal: 0.35,
  },
  {
    id: "ovelha",
    name: "Ovelha",
    stars: 2,
    speedLabel: "Rápida",
    role: "Escudo e suporte",
    power: "Casulo de Lã",
    powerDescription: "Lã elástica bloqueia o próximo golpe e devolve o atacante.",
    weakness: "Depois do casulo, fica tosquiada e morre de vergonha.",
    image: "bicho-ovelha-movimentos.jpg",
    productionPerWorker: { patacas: 3, madeira: 1, comida: 1 },
    foodPerAnimal: 0.45,
  },
  {
    id: "coruja",
    name: "Coruja",
    stars: 2,
    speedLabel: "Média",
    role: "Vigia e alcance",
    power: "Voo Silencioso",
    powerDescription: "Voa sobre muralhas, revela perigos e ataca de cima.",
    weakness: "De dia, vive bocejando e piscando sonolenta.",
    image: "bicho-coruja-movimentos.jpg",
    productionPerWorker: { patacas: 2, madeira: 2, comida: 0 },
    foodPerAnimal: 0.6,
  },
  {
    id: "javali",
    name: "Javali",
    stars: 4,
    speedLabel: "Lenta",
    role: "Tanque iniciador",
    power: "Investida de Presas",
    powerDescription: "Dispara em linha reta, quebrando escudos e defesas.",
    weakness: "Teimoso: só vai reto — bate na parede e fica tonto.",
    image: "bicho-javali-movimentos.jpg",
    productionPerWorker: { patacas: 4, madeira: 3, comida: 0 },
    foodPerAnimal: 1.4,
  },
  {
    id: "lobo",
    name: "Lobo",
    stars: 4,
    speedLabel: "Lenta no golpe, rápida no flanco",
    role: "Flanco e matilha",
    power: "Uivo da Matilha",
    powerDescription: "Acelera e fortalece lobos e aliados próximos.",
    weakness: "Uivar alto atrai inimigos; usar demais deixa rouco.",
    image: "bicho-lobo-movimentos.jpg",
    productionPerWorker: { patacas: 4, madeira: 1, comida: 0 },
    foodPerAnimal: 1.3,
  },
  {
    id: "urso",
    name: "Urso",
    stars: 5,
    speedLabel: "Muito lenta",
    role: "Brutamontes e cerco",
    power: "Abraço Esmagador",
    powerDescription: "Agarra um inimigo e o esmaga num abraço devastador.",
    weakness: "Lento e apaixonado por mel: um pote distrai tudo.",
    image: "bicho-urso-movimentos-original.jpg",
    productionPerWorker: { patacas: 6, madeira: 3, comida: 0 },
    foodPerAnimal: 2.3,
  },
];

export const BUILDINGS: Array<{
  id: BuildingId;
  name: string;
  description: string;
  effect: string;
}> = [
  {
    id: "commandCenter",
    name: "Centro do Chefe",
    description: "O coração da vila: comanda o crescimento do assentamento.",
    effect: "+ prestígio da vila",
  },
  {
    id: "farm",
    name: "Fazenda",
    description: "Planta a comida que sustenta toda a tropa.",
    effect: "+4 Comida/min por nível",
  },
  {
    id: "sawmill",
    name: "Serraria",
    description: "Madeira para construir, evoluir e aprontar a guerra.",
    effect: "+3 Madeira/min por nível",
  },
  {
    id: "mint",
    name: "Armazém da Pataca",
    description: "Guarda e multiplica a moeda carimbada com pata de pato.",
    effect: "+2 Patacas/min por nível",
  },
];

export function createInitialGameState(now: Date = new Date()): GameState {
  return {
    villageName: null,
    resources: { patacas: 120, madeira: 60, comida: 80 },
    troops: {
      galinha: { count: 6, working: 3, standbyMode: "ready" },
      ovelha: { count: 4, working: 2, standbyMode: "ready" },
      coruja: { count: 2, working: 1, standbyMode: "ready" },
      javali: { count: 1, working: 0, standbyMode: "ready" },
      lobo: { count: 1, working: 0, standbyMode: "ready" },
      urso: { count: 1, working: 0, standbyMode: "ready" },
    },
    buildings: { commandCenter: 1, farm: 1, sawmill: 1, mint: 1 },
    lastTickAt: now.toISOString(),
  };
}

interface SplitRates {
  species: Resources;
  buildings: Resources;
  foodConsumption: number;
}

/** Bônus por minuto dos territórios do jogador. Sem mapa no save, é zero. */
function territoryRates(state: GameState): Resources {
  const total: Resources = { ...zero };
  for (const territorio of state.world?.territorios ?? []) {
    if (territorio.dono !== "jogador") continue;
    total.patacas += territorio.bonus.patacas;
    total.madeira += territorio.bonus.madeira;
    total.comida += territorio.bonus.comida;
  }
  return total;
}

function splitRates(state: GameState): SplitRates {
  const species: Resources = { ...zero };
  const lands = territoryRates(state);
  let foodConsumption = 0;

  for (const item of SPECIES) {
    const group = state.troops[item.id];
    species.patacas += item.productionPerWorker.patacas * group.working;
    species.madeira += item.productionPerWorker.madeira * group.working;
    species.comida += item.productionPerWorker.comida * group.working;
    // Reserva descansa e consome metade da comida; quem está pronto/trabalhando, come cheio.
    const resting = group.count - group.working;
    const fullRations = group.working + (group.standbyMode === "reserve" ? resting * 0.5 : resting);
    foodConsumption += item.foodPerAnimal * fullRations;
  }

  return {
    species,
    buildings: {
      patacas: state.buildings.mint * 2 + lands.patacas,
      madeira: state.buildings.sawmill * 3 + lands.madeira,
      comida: state.buildings.farm * 4 + lands.comida,
    },
    foodConsumption,
  };
}

export function calculateRates(state: GameState): Rates {
  const split = splitRates(state);
  const rates: Resources = {
    patacas: split.species.patacas + split.buildings.patacas,
    madeira: split.species.madeira + split.buildings.madeira,
    comida: split.species.comida + split.buildings.comida - split.foodConsumption,
  };
  return { ...rates, hunger: rates.comida < 0 && state.resources.comida <= 0 };
}

export function applyProduction(state: GameState, now: Date = new Date()): GameState {
  const last = new Date(state.lastTickAt).getTime();
  const safeLast = Number.isFinite(last) ? last : now.getTime();
  const elapsedMinutes = Math.min(
    Math.max(0, (now.getTime() - safeLast) / 60_000),
    MAX_TICK_MINUTES,
  );

  if (elapsedMinutes <= 0) return state;

  const split = splitRates(state);
  const netFood =
    split.species.comida + split.buildings.comida - split.foodConsumption;
  const clamp = (value: number) => Math.min(MAX_RESOURCE, Math.max(0, value));

  // A fome entra no meio do intervalo: produção cheia até a comida zerar,
  // depois a produção da tropa cai pela metade (prédios não param).
  let fullMinutes = elapsedMinutes;
  if (netFood < 0) {
    fullMinutes =
      state.resources.comida <= 0
        ? 0
        : Math.min(elapsedMinutes, state.resources.comida / -netFood);
  }
  const hungryMinutes = elapsedMinutes - fullMinutes;
  const speciesMultiplier =
    elapsedMinutes === 0 ? 1 : (fullMinutes + hungryMinutes * 0.5) / elapsedMinutes;

  return {
    ...state,
    resources: {
      patacas: clamp(
        state.resources.patacas +
          (split.buildings.patacas + split.species.patacas * speciesMultiplier) * elapsedMinutes,
      ),
      madeira: clamp(
        state.resources.madeira +
          (split.buildings.madeira + split.species.madeira * speciesMultiplier) * elapsedMinutes,
      ),
      comida: clamp(state.resources.comida + netFood * elapsedMinutes),
    },
    lastTickAt: now.toISOString(),
  };
}

export function buildingCost(id: BuildingId, currentLevel: number): Resources {
  const step = Math.max(1, currentLevel);
  switch (id) {
    case "commandCenter":
      return { patacas: 90 * step, madeira: 70 * step, comida: 25 * step };
    case "farm":
      return { patacas: 35 + 25 * (step - 1), madeira: 25 + 20 * (step - 1), comida: 0 };
    case "sawmill":
      return { patacas: 35 + 25 * (step - 1), madeira: 0, comida: 15 + 10 * (step - 1) };
    case "mint":
      return { patacas: 0, madeira: 30 + 25 * (step - 1), comida: 20 + 15 * (step - 1) };
  }
}

export function canAfford(resources: Resources, cost: Resources): boolean {
  return (
    resources.patacas >= cost.patacas &&
    resources.madeira >= cost.madeira &&
    resources.comida >= cost.comida
  );
}

const BLOCKED_TERMS = new Set([
  "admin",
  "moderador",
  "oficial",
  "suporte",
  "porra",
  "merda",
  "bosta",
  "caralho",
  "puta",
  "buceta",
  "fdp",
  "foda",
  "sexo",
  "cuzao",
]);

const LEET_DIGITS: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
};

export function containsBlockedTerm(value: string): boolean {
  const tokens = value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

  // Token inteiro, com variantes anti-dígito-colado/leetspeak:
  // "Computador"/"Disputa" passam; "PORRA123", "Merda2" e "P0rra" não.
  return tokens.some((token) => {
    const candidates = new Set<string>();
    for (const part of token.match(/[a-z]+/g) ?? []) candidates.add(part);
    candidates.add(token.replace(/[0-9]/g, ""));
    candidates.add(token.replace(/[0-9]/g, (digit) => LEET_DIGITS[digit] ?? ""));
    candidates.add(token.split(/[0-9]/)[0] ?? "");
    return [...candidates].some((candidate) => BLOCKED_TERMS.has(candidate));
  });
}

export function validateVillageName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length < 3 || name.length > 24) return null;
  if (!/^[\p{L}\p{N}][\p{L}\p{N} '\-]*[\p{L}\p{N}]$/u.test(name)) return null;
  if (containsBlockedTerm(name)) return null;
  return name;
}

export function villageNameError(raw: string): string | null {
  if (validateVillageName(raw)) return null;
  const trimmed = raw.trim();
  if (trimmed.length < 3) return "O nome da vila precisa de pelo menos 3 letras.";
  if (trimmed.length > 24) return "O nome da vila pode ter no máximo 24 caracteres.";
  return "Use letras, números, espaços, hífen ou apóstrofo — e nada de palavrão, a vila é família 10+.";
}

export function parseTroopMap(raw: unknown): TroopMap | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const result = {} as TroopMap;

  for (const id of SPECIES_IDS) {
    const group = input[id] as Partial<TroopGroup> | undefined;
    if (!group || typeof group !== "object") return null;
    const { count, working, standbyMode } = group;
    if (typeof count !== "number" || typeof working !== "number") return null;
    if (!Number.isInteger(count) || !Number.isInteger(working)) return null;
    if (count < 0 || count > 999 || working < 0 || working > count) return null;
    if (standbyMode !== "ready" && standbyMode !== "reserve") return null;
    result[id] = { count, working, standbyMode };
  }
  return result;
}

/**
 * Alocação enviada pelo cliente: só `working` e `standbyMode` têm valor.
 * `count` sempre vem do estado salvo no servidor — o cliente nunca inventa tropa.
 */
export function parseTroopAllocation(raw: unknown, current: TroopMap): TroopMap | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const result = {} as TroopMap;

  for (const id of SPECIES_IDS) {
    const group = input[id] as Partial<TroopGroup> | undefined;
    if (!group || typeof group !== "object") return null;
    const { working, standbyMode } = group;
    const count = current[id].count;
    if (typeof working !== "number" || !Number.isInteger(working)) return null;
    if (working < 0 || working > count) return null;
    if (standbyMode !== "ready" && standbyMode !== "reserve") return null;
    result[id] = { count, working, standbyMode };
  }
  return result;
}

export function parseGameState(raw: unknown): GameState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const state = raw as Partial<GameState>;
  const troops = parseTroopMap(state.troops);
  if (!troops) return null;
  if (!state.resources || !state.buildings || typeof state.lastTickAt !== "string") return null;

  const resources = state.resources as Partial<Resources>;
  const buildings = state.buildings as Partial<Buildings>;
  const finiteResource = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.min(MAX_RESOURCE, Math.max(0, value))
      : null;
  const patacas = finiteResource(resources.patacas);
  const madeira = finiteResource(resources.madeira);
  const comida = finiteResource(resources.comida);
  const level = (value: unknown) =>
    Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_BUILDING_LEVEL
      ? (value as number)
      : null;
  const commandCenter = level(buildings.commandCenter);
  const farm = level(buildings.farm);
  const sawmill = level(buildings.sawmill);
  const mint = level(buildings.mint);
  if (
    patacas === null ||
    madeira === null ||
    comida === null ||
    commandCenter === null ||
    farm === null ||
    sawmill === null ||
    mint === null
  ) {
    return null;
  }

  // Mapa ausente ou estragado não derruba a vila: o campo some e ensureWorld gera outro.
  const world = state.world === undefined ? null : parseWorld(state.world);

  return {
    villageName:
      state.villageName === null || validateVillageName(state.villageName)
        ? (state.villageName as string | null)
        : null,
    resources: { patacas, madeira, comida },
    troops,
    buildings: { commandCenter, farm, sawmill, mint },
    lastTickAt: state.lastTickAt,
    ...(world ? { world } : {}),
  };
}

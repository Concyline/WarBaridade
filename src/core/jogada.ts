/**
 * Jogadas: a porta única para mexer no save. O servidor (api/jogo.ts) e o modo local do navegador
 * chamam as mesmas duas funções:
 *
 *   emDia(state, agora)          // deixa o save pronto para jogar: converte save antigo, cria os heróis, os ajudantes e o mundo, troca a ilha oval
 *   jogar(state, acao, agora)    // emDia + uma ação do jogador, validada do zero
 *
 * O jogo é por turnos: o tempo da ilha só anda na ação "passarTurno". `agora` é a hora de verdade, e só serve para
 * a luta ao vivo, para o presente do dia e para converter save antigo.
 *
 * `acao` vem do cliente e não é confiável: ele manda só o pedido, nunca o estado.
 *
 * Batalha em duas etapas, para a luta ser ao vivo na tela e o resultado ser do servidor:
 *   1. "atacar" ou "defender" leva a arrumação do bando, que é conferida e guardada em state.battle. O turno não passa
 *      até a luta acabar.
 *   2. a tela luta com lutaEmAndamento(state) e manda "luta" a cada grito e de tempos em tempos. O save guarda os gritos
 *      e até que lance a pessoa já viu: recarregar a página continua dali, não dá para ensaiar;
 *   3. "fecharBatalha" manda a lista completa de gritos. A luta é refeita aqui, lance por lance, e vale este resultado.
 *
 * Ordem de imports: game < balance < (ajudantes, tropa, turno) < (village, world < diplomacy < (base, terras) <
 * invasao < ai) < temporada < continente < jogada.
 */
import { AJUDANTES, colher, comAjudantes, horaExtra, mandar, moradoresDaVila, nivelDoAjudante, trabalhando, voltarDeOndeNaoExiste, type Colheita } from "./ajudantes.ts";
import { answerProposal, attackStatus, comChefesDeHoje, ensureWorld, runWorldTurn } from "./ai.ts";
import { BALANCE } from "./balance.ts";
import { comHerois, escolherClasse, treinarHeroi } from "./base.ts";
import { irParaOContinente, MAPA_CHEGOU } from "./continente.ts";
import { troopStrength } from "./tropa.ts";
import {
  betrayAlly, copiar, declareWar, giveGift, hasWorld, leaveAlliance, proposeAlliance, proposePeace, proposeTrade,
  NOME_RECURSO, RECURSOS, type GameWithWorld, type OfertaDeTroca, type Recurso,
} from "./diplomacy.ts";
import {
  applyProduction, buildingCost, BUILDINGS, dueJobs, MAX_RESOURCE, PASSOS_TUTORIAL, SPECIES_IDS, validateVillageName, villageNameError,
  type AjudanteId, type Atributo, type ClasseId, type GameState, type LugarDeTrabalho, type PassoTutorial, type Resources, type SpeciesId,
} from "./game.ts";
import {
  acharMarcha, aplicarLuta, lutaGuardada, prepararBatalha, problemaDoAtaque, refazerLuta,
  type BatalhaPendente, type Desfecho, type LugarDoHeroi, type OndeLutar,
} from "./invasao.ts";
import { PLANOS, type GritoDado, type Luta, type Plano } from "./tabuleiro.ts";
import { aTurnos, diaDaIlha, relogio, TURNO_MS } from "./turno.ts";
import { contarLutas, proximaTemporada, temporadaAcabou, temporadaDe } from "./temporada.ts";
import { cancelJob, isSpeciesId, startBuilding } from "./village.ts";
import { dayOrNight, getTerritory, JOGADOR, pactBetween, type Noticia, type PlayerId, type Territorio } from "./world.ts";

export type { BatalhaPendente, Desfecho } from "./invasao.ts";

// ───────────────────────────── Tipos públicos ─────────────────────────────

export type Acao =
  | { tipo: "renomear"; nome: string }
  | { tipo: "passarTurno" }
  /** Na festa: pega o prêmio e começa a temporada seguinte. */
  | { tipo: "novaTemporada" }
  | { tipo: "presenteDoDia" }
  /** Manda um ajudante para um prédio ou uma terra. null = folga. */
  | { tipo: "mandarAjudante"; ajudante: AjudanteId; lugar: LugarDeTrabalho | null }
  | { tipo: "horaExtra"; ajudante: AjudanteId; ligada: boolean }
  | { tipo: "construir"; predio: string }
  | { tipo: "cancelar"; id: number }
  | { tipo: "treinarHeroi"; heroi: SpeciesId; atributo: Atributo }
  | { tipo: "escolherClasse"; heroi: SpeciesId; classe: ClasseId }
  | { tipo: "atacar"; territorio: string; bando: LugarDoHeroi[] }
  | { tipo: "defender"; marcha: number; bando: LugarDoHeroi[] }
  /** Marca o ponto da luta: todos os gritos até agora e o lance que a pessoa está vendo. */
  | { tipo: "luta"; desde: string; gritos: GritoDado[]; lance: number }
  /** Sem mais gritos, o bando termina sozinho. */
  | { tipo: "fecharBatalha"; gritos: GritoDado[] }
  | { tipo: "lerRelatorio" }
  | { tipo: "responder"; proposta: number; aceita: boolean }
  | { tipo: "presentear"; ia: PlayerId; recursos: Resources }
  | { tipo: "trocar"; ia: PlayerId; oferta: OfertaDeTroca }
  | { tipo: "alianca" | "romper" | "guerra" | "paz" | "trair"; ia: PlayerId }
  | { tipo: "tutorial"; ir: "proximo" | "pular" | "refazer" };

export interface Resultado {
  /** Grave sempre que `mudou`, mesmo com ok = false: um "não" do chefe também fica na memória dele. */
  state: GameState;
  ok: boolean;
  /** Frase pronta para a tela. */
  mensagem: string;
  dica?: string;
  desfecho?: Desfecho;
  /** O que os ajudantes trouxeram quando o turno passou, para a aldeia mostrar. */
  colheita?: Colheita;
}

// ───────────────────────────── Relógio e turno ─────────────────────────────

/** Deixa o save pronto para jogar. O tempo da ilha não anda aqui. `mudou` = vale gravar. */
export function emDia(state: GameState, agora: Date = new Date()): { state: GameState; mudou: boolean } {
  // Os heróis de um save antigo saem da tropa, então vêm antes de ela se aposentar.
  const g = comAjudantes(comHerois(aTurnos(state, agora)));
  // O mundo só nasce depois do nome.
  const comMundo = g.villageName && !hasWorld(g) ? ensureWorld(g, { now: relogio(g) }) : g;
  const pronto = voltarDeOndeNaoExiste(irParaOContinente(comChefesDeHoje(comMundo)));
  return { state: pronto, mudou: pronto !== state };
}

/** Terras do jogador em que uma marcha chega quando este turno passar. */
const terrasInvadidas = (g: GameWithWorld): string[] => g.world.marchas
  .filter((m) => m.chegaNoTurno <= g.world.turno + 1 && getTerritory(g.world, m.alvo).dono === JOGADOR && pactBetween(g.world, m.ia, JOGADOR)?.tipo === "guerra")
  .map((m) => m.alvo);

/** A vila entrega o que produziu, os ajudantes trazem a colheita, o que estava em obra fica pronto e cada rival joga. */
function passarTurno(g: GameWithWorld): Resultado {
  const fim = new Date(relogio(g).getTime() + TURNO_MS);
  const prontos = dueJobs(g, fim);
  const moravam = moradoresDaVila(g);
  const { state: colhido, colheita } = colher(g, applyProduction(g, fim), terrasInvadidas(g));
  const { state: virou, eventos } = runWorldTurn(colhido);
  const quantas = (tipo: Noticia["tipo"]) => eventos.filter((n) => n.tipo === tipo).length;
  const state = voltarDeOndeNaoExiste(contarLutas(virou, quantas("defesa"), quantas("perda")));

  const novidades = prontos.flatMap((job) =>
    "building" in job ? [`${BUILDINGS.find((b) => b.id === job.building)!.name} no nível ${state.buildings[job.building]}`] : []);
  const recados = [
    ...moradoresDaVila(state).filter((id) => !moravam.includes(id)).map((id) => `${AJUDANTES[id].nome}, ${AJUDANTES[id].bicho.toLowerCase()}, veio morar na vila!`),
    ...colheita.enrolados.map((id) => `${AJUDANTES[id].nome} se enrolou na hora extra e descansa um turno.`),
    ...colheita.subiram.map((id) => `${AJUDANTES[id].nome} subiu para o nível ${nivelDoAjudante(state.ajudantes!.time[id])}.`),
  ];
  if (temporadaAcabou(state)) return { state: passarDe(state, "turno"), ok: true, mensagem: "Acabou a temporada! A ilha inteira está em festa." };
  const dia = diaDaIlha(state.world);
  const virada = dia === diaDaIlha(g.world) ? "" : dia === BALANCE.temporada.dias ? " É o último dia da temporada!" : ` Começou o dia ${dia} da ilha.`;
  return {
    state: passarDe(state, "turno"), ok: true, colheita,
    mensagem: `Turno ${state.world.turno}, ${dayOrNight(state.world) === "dia" ? "de dia" : "de noite"}. ` +
      [resumoDaColheita(colheita.total), ...(novidades.length > 0 ? [`Ficou pronto: ${novidades.join(", ")}.`] : []), ...recados].join(" ") + virada,
  };
}

function resumoDaColheita(total: Resources): string {
  const partes = RECURSOS.filter((r) => total[r] > 0).map((r) => `${total[r].toLocaleString("pt-BR")} de ${NOME_RECURSO[r]}`);
  return partes.length ? `Os ajudantes trouxeram ${partes.join(", ").replace(/, ([^,]*)$/, " e $1")}.` : "Ninguém trabalhou neste turno, e os rivais jogaram.";
}

function novaTemporada(g: GameWithWorld): Resultado {
  const state = proximaTemporada(g);
  return { state, ok: true, mensagem: `Começou a temporada ${temporadaDe(state.world).numero}! Mapa novo, vila de sempre.` };
}

/** O presente por voltar ao jogo já pode ser pego? */
export function presentePronto(state: GameState, agora: Date): boolean {
  const passou = agora.getTime() - Date.parse(state.presenteEm ?? "");
  // Presente "no futuro" é relógio que voltou atrás: não vale um segundo.
  return !Number.isFinite(passou) || passou >= BALANCE.presenteDoDia.horas * 3_600_000;
}

function presenteDoDia(g: GameState, agora: Date): Resultado {
  if (!presentePronto(g, agora)) return nao(g, "O presente de hoje já foi. Amanhã a coruja traz outro.");
  const { recursos } = BALANCE.presenteDoDia;
  const resources = Object.fromEntries(RECURSOS.map((r) => [r, Math.min(MAX_RESOURCE, g.resources[r] + recursos[r])])) as unknown as Resources;
  return { state: { ...g, resources, presenteEm: agora.toISOString() }, ok: true, mensagem: "Que bom que você voltou! A vila juntou um presentinho." };
}

// ───────────────────────────── Batalha ─────────────────────────────

/** A luta no ponto em que a pessoa parou, com os gritos que ela já deu. */
export const lutaEmAndamento = (state: GameState): Luta | null =>
  state.battle && hasWorld(state) ? lutaGuardada(state, state.battle) : null;

const MAIS_LANCES = 1_000;
const lerLance = (raw: unknown): number | null =>
  Number.isInteger(raw) && (raw as number) >= 0 && (raw as number) <= MAIS_LANCES ? (raw as number) : null;

/** Só lê o formato. Quem diz se o grito vale é a luta refeita. */
function lerGritos(raw: unknown): GritoDado[] | null {
  if (!Array.isArray(raw) || raw.length > 20) return null;
  const lidos: GritoDado[] = [];
  for (const item of raw) {
    const g = (item ?? {}) as Record<string, unknown>;
    const lance = lerLance(g.lance);
    if (lance === null || !isSpeciesId(g.heroi)) return null;
    if (g.tipo === "poder") lidos.push({ tipo: "poder", heroi: g.heroi, lance });
    else if (g.tipo === "plano" && PLANOS.includes(g.plano as Plano)) lidos.push({ tipo: "plano", heroi: g.heroi, plano: g.plano as Plano, lance });
    else return null;
  }
  return lidos;
}

const mesmoGrito = (a: GritoDado, b: GritoDado) =>
  a.tipo === b.tipo && a.heroi === b.heroi && a.lance === b.lance && (a.tipo !== "plano" || b.tipo !== "plano" || a.plano === b.plano);

/** A lista da tela continua a que está guardada? Precisa repetir os gritos gravados e não mexer no que a pessoa já viu. */
function continua(b: BatalhaPendente, gritos: readonly GritoDado[]): boolean {
  const novo = gritos[b.gritos.length];
  return gritos.length >= b.gritos.length && b.gritos.every((g, i) => mesmoGrito(g, gritos[i]!)) && (!novo || novo.lance >= b.visto);
}

/** Guarda o ponto da luta. Pedido velho, fora de ordem ou com grito que não valia não muda nada. */
function marcarLuta(g: GameWithWorld, a: Pedido): Resultado {
  const b = g.battle;
  if (!b || b.desde !== a.desde) return nao(g, "Essa batalha já acabou.");
  const gritos = lerGritos(a.gritos);
  const lance = lerLance(a.lance);
  if (!gritos || lance === null) return nao(g, "O juiz não entendeu essa batalha.");
  const luta = continua(b, gritos) ? refazerLuta(g, b, gritos, Math.max(b.visto, lance, gritos.at(-1)?.lance ?? 0)) : null;
  if (!luta) return nao(g, "A luta já passou desse ponto.");
  return { state: { ...g, battle: { ...b, gritos, visto: luta.lances } }, ok: true, mensagem: "" };
}

function fecharBatalha(state: GameWithWorld, gritos: readonly GritoDado[], agora: Date): Resultado {
  const b = state.battle;
  if (!b) return nao(state, "Essa batalha já acabou. O bando se virou sozinho.");
  // Lista que não bate com a guardada, ou com grito que não valia: vale a guardada.
  const luta = (continua(b, gritos) ? refazerLuta(state, b, gritos) : null) ?? refazerLuta(state, b, b.gritos) ?? refazerLuta(state, b, [])!;
  const g = copiar(state);
  delete g.battle;
  const desfecho = aplicarLuta(g, b, luta, agora.toISOString());
  g.ultimoDesfecho = desfecho;
  const { venceu } = desfecho;
  const contada = contarLutas(g, venceu ? 1 : 0, venceu ? 0 : 1);
  return { state: venceu ? passarDe(contada, "batalhar") : contada, ok: true, mensagem: resumoDaLuta(desfecho), desfecho };
}

const RESUMOS: Record<Desfecho["motivo"], string> = {
  capitao: "O capitão deles viu estrelas. O resto enrolou até anoitecer e foi embora.",
  inimigosCairam: "Não sobrou ninguém em pé do outro lado.",
  bandoCaiu: "O bando inteiro foi tirar uma soneca forçada.",
  tempo: "Anoiteceu, todo mundo cansou e a terra ficou com quem já estava lá.",
};

/** O que aconteceu na luta, numa frase. */
export const resumoDaLuta = (d: Desfecho): string => RESUMOS[d.motivo];

// ───────────────────────────── Tutorial ─────────────────────────────

export const passoAtual = (state: GameState): PassoTutorial => state.tutorial?.passo ?? "fim";

/** O alvo mais fácil para a primeira batalha. */
export function alvoDoTutorial(state: GameWithWorld): Territorio | null {
  const forca = (t: Territorio) => troopStrength(t.guarnicao, "dia");
  return state.world.territorios
    .filter((t) => t.dono === null && attackStatus(state, t.id) === null)
    .sort((a, b) => forca(a) - forca(b))[0] ?? null;
}

/** Se o tutorial está neste passo, vai para o seguinte. */
function passarDe<T extends GameState>(g: T, passo: PassoTutorial): T {
  if (!g.tutorial || g.tutorial.passo !== passo || passo === "fim") return g;
  const proximo = PASSOS_TUTORIAL[PASSOS_TUTORIAL.indexOf(passo) + 1]!;
  const novo = { ...g, tutorial: { ...g.tutorial, passo: proximo } };
  // Ninguém trava no tutorial por falta de Pataca: completa o que faltar para o passo seguinte.
  if (g.tutorial.revisao) return novo;
  if (proximo === "construir") novo.resources = noMinimo(g.resources, buildingCost("farm", g.buildings.farm));
  if (proximo === "treinar") novo.resources = noMinimo(g.resources, { patacas: BALANCE.base.treino.custo[0], madeira: 0, comida: 0 });
  return novo;
}

const noMinimo = (r: Resources, custo: Resources): Resources => ({
  patacas: Math.max(r.patacas, custo.patacas), madeira: Math.max(r.madeira, custo.madeira), comida: Math.max(r.comida, custo.comida),
});

// ───────────────────────────── Ações ─────────────────────────────

type Pedido = Record<string, unknown>;
type NoMapa = (g: GameWithWorld, a: Pedido, agora: Date) => Resultado;

const nao = (state: GameState, mensagem: string): Resultado => ({ state, ok: false, mensagem });

/** Só lê o formato. Quem confere vagas, casas e repetidos é problemaDaArrumacao. */
function lerBando(raw: unknown): LugarDoHeroi[] | null {
  if (!Array.isArray(raw) || raw.length > SPECIES_IDS.length) return null;
  const lidos: LugarDoHeroi[] = [];
  for (const item of raw) {
    const { heroi, casa, plano } = (item ?? {}) as Record<string, unknown>;
    if (!isSpeciesId(heroi) || !Number.isInteger(casa) || !PLANOS.includes(plano as Plano)) return null;
    lidos.push({ heroi, casa: casa as number, plano: plano as Plano });
  }
  return lidos;
}

const lerRecursos = (raw: unknown): Resources => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<Recurso, unknown>>;
  return Object.fromEntries(RECURSOS.map((id) => [id, typeof r[id] === "number" ? r[id] : 0])) as unknown as Resources;
};

function lerOferta(raw: unknown): OfertaDeTroca {
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<OfertaDeTroca>;
  return { da: o.da!, quer: o.quer!, quantoDa: Number(o.quantoDa), quantoQuer: Number(o.quantoQuer) }; // proposeTrade valida
}

const NA_VILA = {
  mandarAjudante(g: GameState, a: Pedido): Resultado {
    const r = mandar(g, a.ajudante, a.lugar);
    return r.ok && trabalhando(r.state) >= BALANCE.tutorial.trabalhando ? { ...r, state: passarDe(r.state, "trabalhar") } : r;
  },
  horaExtra: (g: GameState, a: Pedido): Resultado => horaExtra(g, a.ajudante, a.ligada),
  construir(g: GameState, a: Pedido): Resultado {
    const r = startBuilding(g, a.predio);
    return r.ok ? { ...r, state: passarDe(r.state, "construir") } : r;
  },
  cancelar: (g: GameState, a: Pedido): Resultado => cancelJob(g, a.id),
  treinarHeroi(g: GameState, a: Pedido): Resultado {
    const r = treinarHeroi(g, a.heroi, a.atributo);
    return r.ok ? { ...r, state: passarDe(r.state, "treinar") } : r;
  },
  escolherClasse: (g: GameState, a: Pedido): Resultado => escolherClasse(g, a.heroi, a.classe),
  tutorial(g: GameState, a: Pedido): Resultado {
    const ok = (state: GameState): Resultado => ({ state, ok: true, mensagem: "" });
    if (a.ir === "pular") return ok({ ...g, tutorial: { passo: "fim", revisao: true } });
    if (a.ir === "refazer") return ok({ ...g, tutorial: { passo: "trabalhar", revisao: true } });
    if (a.ir === "proximo") return ok(passarDe(g, passoAtual(g)));
    return nao(g, "Não entendi o pedido.");
  },
  lerRelatorio,
};

/** Só apaga o que já foi lido. */
function lerRelatorio(g: GameState): Resultado {
  const { ultimoDesfecho: _, ...state } = g;
  return { state, ok: true, mensagem: "" };
}

const comChefe = (fazer: (g: GameWithWorld, ia: PlayerId, a: Pedido) => Resultado): NoMapa =>
  (g, a) => fazer(g, String(a.ia), a);

/** Precisam do mundo parado: nenhuma vale no meio de uma batalha. */
const NO_MAPA: Record<string, NoMapa> = {
  passarTurno: (g) => passarTurno(g),
  novaTemporada: (g) => novaTemporada(g),
  presenteDoDia: (g, _, agora) => presenteDoDia(g, agora),
  atacar(g, a, agora) {
    const territorio = String(a.territorio);
    const motivo = problemaDoAtaque(g, territorio);
    return motivo ? nao(g, motivo) : comecar(g, { territorio, marcha: null }, a, agora);
  },
  defender(g, a, agora) {
    const marcha = Number(a.marcha);
    return comecar(g, { territorio: acharMarcha(g.world, marcha).alvo, marcha }, a, agora);
  },
  responder: (g, a) => conversou(answerProposal(g, Number(a.proposta), a.aceita === true)),
  presentear: comChefe((g, ia, a) => conversou(giveGift(g, ia, lerRecursos(a.recursos)))),
  trocar: comChefe((g, ia, a) => conversou(proposeTrade(g, ia, lerOferta(a.oferta)))),
  alianca: comChefe((g, ia) => conversou(proposeAlliance(g, ia))),
  romper: comChefe((g, ia) => conversou(leaveAlliance(g, ia))),
  guerra: comChefe((g, ia) => conversou(declareWar(g, ia))),
  paz: comChefe((g, ia) => conversou(proposePeace(g, ia))),
  trair: comChefe((g, ia) => conversou(betrayAlly(g, ia))),
};

/** As únicas jogadas de mapa que valem depois do último turno. */
const NA_FESTA: readonly string[] = ["novaTemporada"];

function comecar(g: GameWithWorld, onde: OndeLutar, a: Pedido, agora: Date): Resultado {
  const bando = lerBando(a.bando);
  if (!bando) return nao(g, "Não entendi quem vai para a luta.");
  const battle = prepararBatalha(g, onde, bando, agora.toISOString());
  if (typeof battle === "string") return nao(g, battle);
  return { state: { ...g, battle }, ok: true, mensagem: `${getTerritory(g.world, onde.territorio).nome}: às armas!` };
}

/** Qualquer conversa com um chefe, até levar um não, completa o último passo do tutorial. */
const conversou = ({ state, ok, mensagem, dica }: Resultado): Resultado =>
  ({ state: passarDe(state, "diplomacia"), ok, mensagem, ...(dica ? { dica } : {}) });

const tem = (tabela: object, tipo: string) => Object.prototype.hasOwnProperty.call(tabela, tipo);

/** Faz uma jogada. Não altera o state recebido e nunca confia em `acao`. */
export function jogar(state: GameState, acao: unknown, agora: Date = new Date()): Resultado {
  const g = emDia(state, agora).state;
  const tipo = String((acao as Pedido | null | undefined)?.tipo);
  // A tela ainda mostrava a ilha oval: "atacar t6" falava de outra terra. O pedido não vale, mas o mapa novo fica.
  if (state.world && !state.world.costa && g.world?.costa && tem(NO_MAPA, tipo)) return nao(g, MAPA_CHEGOU);
  const r = fazer(g, acao, agora);
  // A luta que segurava a mudança acabou nesta jogada: o mapa novo chega junto com a resposta.
  const depois = irParaOContinente(r.state);
  if (depois === r.state) return r;
  return { ...r, state: depois, mensagem: r.mensagem ? `${r.mensagem} ${MAPA_CHEGOU}` : MAPA_CHEGOU };
}

function fazer(g: GameState, acao: unknown, agora: Date): Resultado {
  const a = (acao && typeof acao === "object" ? acao : {}) as Pedido;
  const tipo = String(a.tipo);

  if (tipo === "renomear") {
    const nome = validateVillageName(a.nome);
    if (!nome) return nao(g, villageNameError(String(a.nome ?? "")) ?? "Esse nome não dá.");
    return { state: emDia({ ...g, villageName: nome }, agora).state, ok: true, mensagem: `Vida longa a ${nome}!` };
  }
  if (tem(NA_VILA, tipo)) return NA_VILA[tipo as keyof typeof NA_VILA](g, a);
  if (!hasWorld(g)) return nao(g, "Primeiro dê um nome para a sua vila.");

  if (tipo === "fecharBatalha") {
    const gritos = lerGritos(a.gritos);
    return gritos ? fecharBatalha(g, gritos, agora) : nao(g, "O juiz não entendeu essa batalha.");
  }
  if (tipo === "luta") return marcarLuta(g, a);
  if (!tem(NO_MAPA, tipo)) return nao(g, "Não entendi o pedido.");
  if (g.battle) return nao(g, "Tem uma batalha acontecendo! Termine a luta primeiro.");
  if (temporadaAcabou(g) !== NA_FESTA.includes(tipo) && tipo !== "presenteDoDia") {
    return nao(g, temporadaAcabou(g) ? "A temporada acabou e a ilha está em festa. Comece a próxima!" : "A festa é só no fim da temporada.");
  }
  try {
    return NO_MAPA[tipo]!(g, a, agora);
  } catch (erro) {
    // Território ou chefe que não existe: o core avisa com RangeError.
    if (erro instanceof RangeError) return nao(g, erro.message);
    throw erro;
  }
}

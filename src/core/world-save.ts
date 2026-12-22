/**
 * Leitura segura do mundo salvo. Fica separado de world.ts porque game.ts importa este arquivo:
 * aqui só entram TIPOS do mundo, e SPECIES_IDS só é usado dentro das funções. Assim não há ciclo
 * na carga (balance.ts precisa de game.ts pronto).
 */
import { parseGameState, SPECIES_IDS, type Folga, type Resources } from "./game";
import type {
  AgendaDiplomatica, Marcha, Noticia, Pacto, PlayerIA, Proposta, Territorio, Traicao, WorldState,
} from "./world";
import type { Lado, RelatorioBatalha, RelatorioLado, Tropa, TropaCompleta } from "./battle";
import type { BatalhaPendente, ComandoDeBatalha, Desfecho } from "./jogada";

type Obj = Record<string, unknown>;

class SaveInvalido extends Error {}

function exige(ok: unknown): asserts ok {
  if (!ok) throw new SaveInvalido();
}
function obj(v: unknown): Obj {
  exige(v && typeof v === "object" && !Array.isArray(v));
  return v as Obj;
}
function lista<T>(v: unknown, ler: (item: Obj) => T, max = 200): T[] {
  exige(Array.isArray(v) && v.length <= max);
  return v.map((item) => ler(obj(item)));
}
function texto(v: unknown): string {
  exige(typeof v === "string" && v.length <= 300);
  return v;
}
function num(v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  exige(typeof v === "number" && Number.isFinite(v) && v >= min && v <= max);
  return v;
}
function int(v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  exige(Number.isInteger(v));
  return num(v, min, max);
}
function um<T extends string>(v: unknown, opcoes: readonly T[]): T {
  exige(opcoes.includes(v as T));
  return v as T;
}
function numeros(v: unknown, ids: readonly string[], min: number, max: number): Record<string, number> {
  return Object.fromEntries(Object.entries(obj(v)).map(([id, n]) => {
    exige(ids.includes(id));
    return [id, num(n, min, max)];
  }));
}
function recursos(v: unknown): Resources {
  const r = obj(v);
  return { patacas: num(r.patacas), madeira: num(r.madeira), comida: num(r.comida) };
}
function tropa(v: unknown): Tropa {
  const bruto = obj(v);
  const lida: Tropa = {};
  for (const id of SPECIES_IDS) if (bruto[id] !== undefined) lida[id] = int(bruto[id], 0, 999);
  return lida;
}
const vazia = (t: Tropa) => SPECIES_IDS.every((id) => !t[id]);

/** Mundo validado, ou null se o save está ausente, estragado ou é de uma versão desconhecida. */
export function parseWorld(raw: unknown): WorldState | null {
  try {
    return ler(obj(raw));
  } catch (erro) {
    if (erro instanceof SaveInvalido) return null;
    throw erro;
  }
}

/** Batalha em andamento. Estragada ou de um lugar que não existe mais: some, e a tropa fica em casa. */
export function parseBatalha(raw: unknown, w: WorldState): BatalhaPendente | null {
  try {
    const b = obj(raw);
    const desde = texto(b.desde);
    exige(Number.isFinite(Date.parse(desde)));
    const marcha = b.marcha === null ? null : int(b.marcha);
    exige(marcha === null || w.marchas.some((m) => m.id === marcha));
    const enviados = tropa(b.enviados);
    exige(!vazia(enviados));
    const comandos = b.comandos === undefined ? undefined : lista(b.comandos, (c): ComandoDeBatalha =>
      ({ em: int(c.em, 0, 1_000_000), especie: um(c.especie, SPECIES_IDS) }), 300);
    exige(!comandos || comandos.every((c, i) => i === 0 || c.em >= comandos[i - 1]!.em));
    return {
      ...(comandos ? { comandos } : {}),
      ...(b.visto === undefined ? {} : { visto: int(b.visto, 0, 1_000_000) }),
      ...(b.fome === true ? { fome: true } : {}),
      territorio: um(b.territorio, w.territorios.map((t) => t.id)), marcha, enviados, desde,
      reforcos: lista(b.reforcos, (r) => ({ ia: um(r.ia, w.ias.map((ia) => ia.id)), tropa: tropa(r.tropa) }), 20),
    };
  } catch (erro) {
    if (erro instanceof SaveInvalido) return null;
    throw erro;
  }
}

/** Folgas validadas. Ausentes ou estragadas: ninguém descansa. */
export function parseFolgas(raw: unknown): Folga[] | null {
  if (raw === undefined) return null;
  try {
    return lista(raw, (f): Folga => {
      const ate = texto(f.ate);
      exige(Number.isFinite(Date.parse(ate)));
      return { ate, motivo: um(f.motivo, ["lutou", "lutouNaRoca", "trocou"]), tropa: tropa(f.tropa) };
    });
  } catch (erro) {
    if (erro instanceof SaveInvalido) return null;
    throw erro;
  }
}

const LADOS: readonly Lado[] = ["ataque", "defesa"];

function completa(v: unknown, min = 0): TropaCompleta {
  const t = obj(v);
  return Object.fromEntries(SPECIES_IDS.map((id) => [id, int(t[id], min, 9_999)])) as TropaCompleta;
}
function relatorioLado(v: unknown): RelatorioLado {
  const l = obj(v);
  return {
    enviados: completa(l.enviados), caidos: completa(l.caidos), perdas: completa(l.perdas),
    sobreviventes: completa(l.sobreviventes), saldo: completa(l.saldo, -9_999),
  };
}
function relatorio(v: unknown): RelatorioBatalha {
  const r = obj(v);
  const vergonha = obj(r.vergonha);
  exige(typeof r.conquista === "boolean" && Array.isArray(r.eventosComicos) && r.eventosComicos.length <= 50);
  return {
    vencedor: um(r.vencedor, LADOS), perdedor: um(r.perdedor, LADOS), motivo: um(r.motivo, ["todosCairam", "rendicao", "tempo"]),
    duracaoMs: num(r.duracaoMs), conquista: r.conquista, ataque: relatorioLado(r.ataque), defesa: relatorioLado(r.defesa),
    capturados: completa(r.capturados), saque: recursos(r.saque),
    vergonha: { lado: um(vergonha.lado, LADOS), forca: num(vergonha.forca), duracaoMin: num(vergonha.duracaoMin) },
    resumo: texto(r.resumo), eventosComicos: r.eventosComicos.map(texto),
  };
}

/** Relatório guardado. É só leitura para a pessoa: estragado, some sem mexer em mais nada. */
export function parseDesfecho(raw: unknown, w: WorldState): Desfecho | null {
  try {
    const d = obj(raw);
    return {
      lado: um(d.lado, LADOS), territorio: um(d.territorio, w.territorios.map((t) => t.id)), quando: texto(d.quando),
      relatorio: relatorio(d.relatorio), meu: relatorio(d.meu),
      aliados: lista(d.aliados, (a) => ({
        ia: um(a.ia, ["jogador", ...w.ias.map((ia) => ia.id)]), tropa: tropa(a.tropa), perdas: tropa(a.perdas),
      }), 20),
      ...(d.guarda === undefined ? {} : { guarda: tropa(d.guarda) }),
    };
  } catch (erro) {
    if (erro instanceof SaveInvalido) return null;
    throw erro;
  }
}

function ler(w: Obj): WorldState {
  exige(w.versao === 1);
  const ultimoTurnoEm = texto(w.ultimoTurnoEm);
  exige(Number.isFinite(new Date(ultimoTurnoEm).getTime()));

  const idsIa = lista(w.ias, (ia) => texto(ia.id), 20);
  const players = ["jogador", ...idsIa];
  exige(new Set(players).size === players.length);
  const player = (v: unknown) => um(v, players);
  const iaId = (v: unknown) => um(v, idsIa);
  const idsTerra = lista(w.territorios, (t) => texto(t.id));
  exige(new Set(idsTerra).size === idsTerra.length);

  const territorios = lista(w.territorios, (t): Territorio => {
    exige(typeof t.capital === "boolean" && Array.isArray(t.vizinhos));
    const lido: Territorio = {
      id: texto(t.id), nome: texto(t.nome), x: num(t.x), y: num(t.y), capital: t.capital,
      nivel: int(t.nivel, 0, 5), terreno: um(t.terreno, ["campo", "floresta", "forte", "mel"]),
      dono: t.dono === null ? null : player(t.dono), guarnicao: tropa(t.guarnicao),
      bonus: recursos(t.bonus), saque: recursos(t.saque), vizinhos: t.vizinhos.map((v) => um(v, idsTerra)),
      ...(t.passagem === true ? { passagem: true } : {}),
    };
    // Fora as terras do jogador e as capitais, sempre há alguém de guarda (a batalha exige).
    exige(lido.capital || lido.dono === "jogador" || !vazia(lido.guarnicao));
    return lido;
  });
  for (const id of players) exige(territorios.filter((t) => t.capital && t.dono === id).length === 1);

  const ias = lista(w.ias, (ia): PlayerIA => {
    // A vila da IA usa os mesmos tipos da vila do jogador, então passa pelo mesmo leitor.
    const vila = parseGameState({
      villageName: null, resources: ia.recursos, troops: ia.tropa, buildings: ia.predios, lastTickAt: "",
    });
    exige(vila);
    const v = ia.vinganca === null ? null : obj(ia.vinganca);
    return {
      id: texto(ia.id), vila: texto(ia.vila), chefe: texto(ia.chefe), cor: texto(ia.cor),
      personalidade: um(ia.personalidade, ["amistoso", "oportunista", "agressivo", "comerciante"]),
      especieFavorita: um(ia.especieFavorita, SPECIES_IDS),
      recursos: vila.resources, tropa: vila.troops, predios: vila.buildings,
      opiniao: numeros(ia.opiniao, players, -100, 100), agirNoTurno: int(ia.agirNoTurno), obraAteTurno: int(ia.obraAteTurno),
      vinganca: v && { contra: player(v.contra), ateTurno: int(v.ateTurno) }, fala: texto(ia.fala),
    };
  }, 20);

  return {
    versao: 1, seed: int(w.seed, 0, 0xffffffff), rng: int(w.rng, 0, 0xffffffff), turno: int(w.turno), ultimoTurnoEm,
    territorios, ias,
    pactos: lista(w.pactos, (p): Pacto => {
      const pacto: Pacto = {
        tipo: um(p.tipo, ["alianca", "guerra", "tregua"]), a: player(p.a), b: player(p.b),
        desdeTurno: int(p.desdeTurno), ateTurno: p.ateTurno === null ? null : int(p.ateTurno),
      };
      exige(pacto.a !== pacto.b);
      return pacto;
    }),
    reputacao: numeros(w.reputacao, players, 0, 100),
    marchas: lista(w.marchas, (m): Marcha => {
      const marcha: Marcha = {
        id: int(m.id), ia: iaId(m.ia), alvo: um(m.alvo, idsTerra), tropa: tropa(m.tropa),
        chegaNoTurno: int(m.chegaNoTurno), motivo: um(m.motivo, ["ambicao", "vinganca", "traicao"]),
        ...(m.socios === undefined ? {} : { socios: lista(m.socios, (s) => ({ ia: iaId(s.ia), tropa: tropa(s.tropa) }), 20) }),
      };
      exige(!vazia(marcha.tropa) && !territorios.find((t) => t.id === marcha.alvo)!.capital);
      return marcha;
    }),
    propostas: lista(w.propostas, (p): Proposta => ({
      id: int(p.id), ia: iaId(p.ia), tipo: um(p.tipo, ["alianca", "paz", "troca", "cobranca", "divisao"]),
      oferece: recursos(p.oferece), pede: recursos(p.pede), expiraNoTurno: int(p.expiraNoTurno), texto: texto(p.texto),
      ...(p.tipo === "divisao" ? { terra: um(p.terra, idsTerra) } : {}),
    })),
    noticias: lista(w.noticias, (n): Noticia => ({
      turno: int(n.turno),
      tipo: um(n.tipo, [
        "conquista", "ataqueFalhou", "marcha", "defesa", "perda", "alianca", "fimAlianca", "guerra", "paz",
        "traicao", "presente", "proposta", "troca", "amizade", "reforco",
        "uniao", "acordo", "rotina",
      ]),
      texto: texto(n.texto), quem: player(n.quem), alvo: n.alvo === null ? null : player(n.alvo),
      territorio: n.territorio === null ? null : um(n.territorio, idsTerra),
      ...(n.porque === undefined ? {} : { porque: texto(n.porque) }),
    })),
    vergonhaAte: numeros(w.vergonhaAte, players, 0, Number.MAX_SAFE_INTEGER),
    sossegoAteTurno: int(w.sossegoAteTurno), proximoId: int(w.proximoId),
    // Campos da diplomacia: mundos salvos antes dela não têm, e continuam sem até o primeiro uso.
    ...(w.traicoes === undefined ? {} : {
      traicoes: lista(w.traicoes, (t): Traicao => ({
        traidor: player(t.traidor), vitima: player(t.vitima), ateTurno: int(t.ateTurno),
      })),
    }),
    ...(w.agenda === undefined ? {} : {
      agenda: Object.fromEntries(Object.entries(obj(w.agenda)).map(([id, v]): [string, AgendaDiplomatica] => {
        const a = obj(v);
        return [iaId(id), {
          mimos: int(a.mimos), mimoTurno: int(a.mimoTurno), recusaAteTurno: int(a.recusaAteTurno),
          trocaAteTurno: int(a.trocaAteTurno), ajudaAteTurno: int(a.ajudaAteTurno),
          ...(a.conversaAteTurno === undefined ? {} : { conversaAteTurno: int(a.conversaAteTurno) }),
        }];
      })),
    }),
    ...(w.temporada === undefined ? {} : (() => {
      const t = obj(w.temporada);
      return { temporada: { numero: int(t.numero, 1), vitorias: int(t.vitorias), derrotas: int(t.derrotas) } };
    })()),
    ...(w.heroisDesde === undefined ? {} : (() => {
      const d = obj(w.heroisDesde);
      return { heroisDesde: { temporada: int(d.temporada, 1), turno: int(d.turno) } };
    })()),
    // Sem contorno: mundo de antes do continente, que fica com a ilha oval até a próxima temporada.
    ...(w.costa === undefined ? {} : (() => {
      const costa = lista(w.costa, (p) => ({ x: num(p.x, 0, 2_000), y: num(p.y, 0, 2_000) }));
      exige(costa.length >= 3);
      return { costa };
    })()),
    ...(w.uniao === undefined ? {} : (() => {
      const u = obj(w.uniao);
      exige(Array.isArray(u.membros) && u.membros.length <= 20);
      return { uniao: { membros: u.membros.map(iaId), ateTurno: int(u.ateTurno) } };
    })()),
  };
}

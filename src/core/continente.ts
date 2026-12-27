/**
 * Mudança para o continente. Mundo salvo sem `costa` é da ilha oval, de antes do mapa irregular: ele troca de mapa
 * assim que ninguém está no meio de uma luta. O resto do save não muda: vila, heróis, sonhos, recursos, turno,
 * acordos e amizades.
 *
 * Cada um fica com a mesma quantidade de terras, juntas e perto da própria vila, e a guarda delas vai junto.
 *
 * Ordem de imports: temporada < continente < jogada.
 */
import { createWorld, devolverProposta } from "./ai.ts";
import { copiar, hasWorld, hash, type GameWithWorld } from "./diplomacy.ts";
import type { GameState } from "./game.ts";
import { temporadaDe, turnosQueFaltam } from "./temporada.ts";
import { relogio } from "./turno.ts";
import { addNews, canReach, JOGADOR, territoriesOf, type PlayerId, type Territorio, type WorldState } from "./world.ts";

export const MAPA_CHEGOU = "A neblina baixou e a ilha era um continente! As suas terras agora ficam perto da vila.";

/**
 * Pode trocar de mapa agora? Luta, marcha e relatório ainda não lido falam de terras do mapa velho, então terminam antes.
 * Na festa também não troca: a temporada seguinte já nasce no continente.
 */
const podeMudar = (g: GameWithWorld): boolean =>
  !g.world.costa && !g.battle && !g.ultimoDesfecho && g.world.marchas.length === 0 && turnosQueFaltam(g.world) > 0;

/** Leva o save da ilha oval para o continente. Devolve o mesmo objeto se não há o que mudar. */
export function irParaOContinente<T extends GameState>(state: T): T | GameWithWorld {
  if (!hasWorld(state) || !podeMudar(state)) return state;
  const g = copiar(state);
  const w = g.world;
  // O pedido de divisão aponta para uma terra que vai sumir. O que o chefe ofereceu volta para o cofre dele.
  for (const p of w.propostas.filter((item) => item.terra !== undefined)) devolverProposta(w, p);

  const novo = createWorld(hash(`${w.seed}|continente`), relogio(g), temporadaDe(w).numero);
  repartir(w, novo);
  g.world = {
    ...w, seed: novo.seed, rng: novo.rng, territorios: novo.territorios, costa: novo.costa!,
    noticias: w.noticias.map((n) => ({ ...n, territorio: null })),
  };
  addNews(g.world, "rotina", MAPA_CHEGOU, JOGADOR);
  return g;
}

/** Reparte as terras do mapa novo na mesma quantidade que cada um tinha no velho. Altera `novo`. */
function repartir(velho: WorldState, novo: WorldState): void {
  const deInicio = new Map(novo.territorios.map((t) => [t.id, t.dono]));
  for (const t of novo.territorios) if (!t.capital) t.dono = null;
  const meta = (quem: PlayerId) => territoriesOf(velho, quem).length;
  const rivais = novo.ias.map((ia) => ia.id);

  // Primeiro o quintal de cada rival, que nunca encosta na vila do jogador. Depois o jogador, e por fim o que falta aos rivais.
  for (const ia of rivais) while (territoriesOf(novo, ia).length < meta(ia) && pegar(novo, ia, (t) => t.dono === null && deInicio.get(t.id) === ia));
  // Cercado por um quintal, o jogador fica com ele: as terras dele nunca se separam, e o rival escolhe outra em seguida.
  while (territoriesOf(novo, JOGADOR).length < meta(JOGADOR) && (pegar(novo, JOGADOR, (t) => t.dono === null && canReach(novo, JOGADOR, t))
    || pegar(novo, JOGADOR, (t) => canReach(novo, JOGADOR, t))));
  // Um de cada vez, para nenhum rival cercar o outro.
  let faltam = rivais;
  while (faltam.length > 0) faltam = faltam.filter((ia) => territoriesOf(novo, ia).length < meta(ia) && pegar(novo, ia));

  const porNivel = (a: Territorio, b: Territorio) => a.nivel - b.nivel;
  for (const quem of [JOGADOR, ...rivais]) {
    const antigas = territoriesOf(velho, quem).sort(porNivel);
    territoriesOf(novo, quem).sort(porNivel).forEach((t, i) => { t.guarnicao = antigas[i]!.guarnicao; });
  }
}

/** Dá a `quem` a terra que serve mais perto da capital dele, de preferência encostada nas que já tem. */
function pegar(w: WorldState, quem: PlayerId, serve: (t: Territorio) => boolean = (t) => t.dono === null): boolean {
  const capital = w.territorios.find((t) => t.capital && t.dono === quem)!;
  const longe = (t: Territorio) => (t.x - capital.x) ** 2 + (t.y - capital.y) ** 2;
  const servem = w.territorios.filter((t) => !t.capital && t.dono !== quem && serve(t)).sort((a, b) => longe(a) - longe(b));
  const terra = servem.find((t) => canReach(w, quem, t)) ?? servem[0];
  if (terra) terra.dono = quem;
  return terra !== undefined;
}

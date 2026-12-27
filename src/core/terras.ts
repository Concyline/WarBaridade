/**
 * O tabuleiro de cada terra do mapa: terreno, inimigos, capitão, dificuldade e dica. TypeScript puro.
 *
 *   const terra = tabuleiroDaTerra(mundo, "t7");        // o que o jogador enfrenta ao atacar
 *   const defesa = tabuleiroDaTerra(mundo, "t7", { chefe: marcha.ia, tropa: marcha.tropa, nivel: 3 });   // quem vem atacar
 *
 * Nada disso vai para o save: o desenho sai da seed do mundo e do id da terra, então a tela e o servidor montam
 * o mesmo tabuleiro. O chão não muda durante a temporada; os inimigos mudam só se a guarnição mudar.
 *
 * Ordem de imports: world < diplomacy < terras. Os números ficam em BALANCE.tabuleiro.terras.
 */
import { BALANCE } from "./balance.ts";
import { troopStrength, type Tropa } from "./tropa.ts";
import { hash } from "./diplomacy.ts";
import { SPECIES_IDS } from "./game.ts";
import { HEROIS } from "./herois.ts";
import { casaEm, CASAS, colunaDe, LINHAS, linhaDe, vizinhas, type InimigoNoTabuleiro, type TerraDeLuta } from "./tabuleiro.ts";
import { classeDoCorpo, eVilao, nomeDoCorpo, SERVOS, servosDaTropa, vilaoDaTerra, vilaoDoChefe, VILOES, type CorpoId, type VilaoId } from "./viloes.ts";
import { getAi, getTerritory, JOGADOR, roll, shuffle, type PlayerId, type Territorio, type WorldState } from "./world.ts";

const T = BALANCE.tabuleiro;
const G = T.terras;

type Sorteio = { rng: number };
type Chao = Pick<TerraDeLuta, "morro" | "mata" | "lama" | "pedra" | "mel">;

/** Quem luta do lado de lá. Sem isto, a guarnição e a dificuldade da própria terra. */
export interface DoOutroLado {
  /** O chefe que comanda. O vilão dele vem junto. */
  chefe: PlayerId;
  tropa: Tropa;
  /** 1 a 5, como em Territorio.nivel. */
  nivel: number;
}

const nivelCerto = (nivel: number) => Math.min(5, Math.max(1, nivel));

// ───────────────────────────── Chão ─────────────────────────────

/** Dá para ir de qualquer casa a qualquer outra sem passar pelas pedras? */
function tudoLigado(pedra: readonly number[]): boolean {
  const inicio = casaEm(3, 0);
  const vistas = new Set([inicio]);
  for (const casa of vistas) for (const v of vizinhas(casa)) if (!pedra.includes(v)) vistas.add(v);
  return vistas.size === CASAS - pedra.length;
}

function sortearChao(s: Sorteio, terra: Pick<Territorio, "terreno" | "passagem">): Chao {
  const chao: Chao = { morro: [], mata: [], lama: [], pedra: [], mel: [] };
  const usadas = new Set<number>();
  // Pedra nunca fecha o caminho: a que fecharia fica de fora.
  const porPedra = (casas: readonly number[]) => {
    for (const casa of casas) {
      if (usadas.has(casa) || !tudoLigado([...chao.pedra, casa])) continue;
      chao.pedra.push(casa);
      usadas.add(casa);
    }
  };
  if (terra.passagem) porPedra(G.passagem.map(([linha, coluna]) => casaEm(linha, coluna)));
  if (terra.terreno === "forte") {
    const muro = Array.from({ length: LINHAS }, (_, linha) => casaEm(linha, G.muroDoForte.coluna));
    porPedra(shuffle(s, muro).slice(0, LINHAS - G.muroDoForte.portoes));
  }
  const casas = shuffle(s, Array.from({ length: CASAS }, (_, casa) => casa));
  for (const tipo of ["mel", "pedra", "lama", "morro", "mata"] as const) {
    const [de, ate] = G.colunas[tipo];
    const servem = casas.filter((c) => !usadas.has(c) && colunaDe(c) >= de && colunaDe(c) <= ate);
    const escolhidas = servem.slice(0, G.chao[terra.terreno][tipo]);
    if (tipo === "pedra") porPedra(escolhidas);
    else for (const casa of escolhidas) {
      chao[tipo].push(casa);
      usadas.add(casa);
    }
  }
  return chao;
}

// ───────────────────────────── Inimigos ─────────────────────────────

/** Troca a tropa numerosa do mapa por poucas peças: quem manda e os servos dele, na proporção em que estão de guarda. */
function escolherCorpos(vilao: VilaoId, comVilao: boolean, tropa: Tropa, maximo: number): CorpoId[] {
  const bichos = SPECIES_IDS.reduce((total, id) => total + (tropa[id] ?? 0), 0);
  const servos = Math.max(1, Math.min(maximo, bichos)) - 1;
  const [a, b] = VILOES[vilao].servos;
  const doPrimeiro = servosDaTropa(vilao, tropa).find((x) => x.servo === a)?.n ?? 0;
  // Com dois servos ou mais, vem pelo menos um de cada: os truques deles se completam.
  const n = Math.min(Math.max(servos > 1 ? 1 : 0, Math.round((servos * doPrimeiro) / Math.max(1, bichos))), servos > 1 ? servos - 1 : servos);
  return [comVilao ? vilao : a, ...Array.from({ length: servos }, (_, i) => (i < n ? a : b))];
}

const FLANQUEIA: readonly CorpoId[] = ["toupeira", "morcego"];

function planoDe(corpo: CorpoId, capitao: boolean, terreno: Territorio["terreno"]): InimigoNoTabuleiro["plano"] {
  if (capitao) return terreno === "forte" ? "proteger" : "avancar";
  return FLANQUEIA.includes(corpo) ? "flanquear" : "avancar";
}

function porInimigos(s: Sorteio, corpos: readonly CorpoId[], chefe: string | null, terreno: Territorio["terreno"], chao: Chao): InimigoNoTabuleiro[] {
  const livres = shuffle(s, Array.from({ length: CASAS }, (_, casa) => casa))
    .filter((c) => colunaDe(c) >= G.colunaDosInimigos && !chao.pedra.includes(c) && !chao.lama.includes(c));
  const nome = (lista: readonly string[]) => lista[Math.floor(roll(s) * lista.length)]!;
  return corpos.map((corpo, i): InimigoNoTabuleiro => {
    const capitao = i === 0;
    const naBeira = (c: number) => linhaDe(c) < 2 || linhaDe(c) > LINHAS - 3;
    const gosta = (c: number): boolean => {
      if (capitao) return colunaDe(c) === 9 && !naBeira(c);
      if (T.viloes.fichas[corpo].alcance > 1) return colunaDe(c) >= 9;
      if (FLANQUEIA.includes(corpo)) return colunaDe(c) >= 8 && naBeira(c);
      return colunaDe(c) <= 8;
    };
    const casa = livres.find(gosta) ?? livres[0]!;
    livres.splice(livres.indexOf(casa), 1);
    return {
      especie: classeDoCorpo(corpo), corpo, casa, plano: planoDe(corpo, capitao, terreno),
      nome: !capitao ? nomeDoCorpo(corpo) : eVilao(corpo) ? chefe ?? nomeDoCorpo(corpo) : nome(SERVOS[corpo].chefes),
      ...(capitao ? { capitao, ...(eVilao(corpo) ? {} : { peso: { ...G.capitao } }) } : {}),
    };
  });
}

/**
 * Multiplicador de vida e força que deixa este grupo com a dificuldade do nível. A tabela foi medida em lutas simuladas,
 * uma para cada vilão, com ele e sem ele. Guarnição abaixo ou acima do normal da terra deixa a luta um pouco mais leve ou
 * mais dura.
 */
function pesoDoNivel(vilao: VilaoId, comVilao: boolean, tropa: Tropa, nivel: number, terra: Pick<Territorio, "terreno" | "passagem">): number {
  const base = G.peso[vilao][comVilao ? "comVilao" : "soServos"][nivel - 1]! / (G.valorDoTerreno[terra.terreno] * (terra.passagem ? G.valorDaPassagem : 1));
  const cheia = troopStrength(tropa, "dia") / BALANCE.mundo.forcaPorNivel[nivel]!;
  const [minimo, maximo] = G.guarnicaoMexe;
  return Math.round(Math.min(G.pesoMaximo, base * Math.min(maximo, Math.max(minimo, Math.sqrt(cheia)))) * 100) / 100;
}

// ───────────────────────────── Dica ─────────────────────────────

/** Uma dica sobre quem manda e, se houver, uma sobre o perigo do lugar. */
function dicaDe(inimigos: readonly InimigoNoTabuleiro[], chao: Chao, terra: Pick<Territorio, "terreno" | "passagem">): string {
  const { corpo, especie } = inimigos[0]!;
  const cacadores = SPECIES_IDS.filter((id) => BALANCE.especies[id].fregues === especie).map((id) => HEROIS[id].nome);
  const um = eVilao(corpo) ? VILOES[corpo].um : SERVOS[corpo!].um;
  const doChefe = `Quem manda aqui é ${um}: ${cacadores.join(" e ")} ${cacadores.length > 1 ? "batem" : "bate"} mais forte nesse bicho.`;
  const tem = (id: CorpoId) => inimigos.some((i) => i.corpo === id && !i.capitao);
  const doLugar = tem("toupeira") ? "A toupeira cava e sai lá atrás: não deixe a coruja sozinha."
    : tem("gamba") ? "O frasco do gambá deixa tonto: derrube ele cedo."
    : chao.mel.length ? "Tem mel no chão: nem urso nem tamanduá resiste."
    : terra.terreno === "forte" ? "O muro tem poucas entradas: o cerco se forma no portão."
    : terra.passagem ? "O caminho é estreito: quem vai na frente segura a fila."
    : terra.terreno === "floresta" ? "Flecha e pedrada perdem força em quem está na mata."
    : "Do morro se bate mais forte.";
  return `${doChefe} ${doLugar}`;
}

// ───────────────────────────── Tabuleiro ─────────────────────────────

/** Tabuleiro da terra nesta temporada. Mesma seed, mesma terra e mesma tropa = mesmo tabuleiro. */
export function tabuleiroDaTerra(mundo: WorldState, id: string, doOutroLado?: DoOutroLado): TerraDeLuta {
  const terra = getTerritory(mundo, id);
  const tropa = doOutroLado?.tropa ?? terra.guarnicao;
  const nivel = nivelCerto(doOutroLado?.nivel ?? terra.nivel);
  const dono = doOutroLado?.chefe ?? terra.dono;
  // O vilão só aparece em pessoa no que é dele. Terra sem dono fica com os servos do vizinho mais perto.
  const chefe = dono === null || dono === JOGADOR ? null : getAi(mundo, dono);
  const vilao = chefe ? vilaoDoChefe(chefe.id) : vilaoDaTerra(mundo, terra);
  // Sorteios separados: mudar a guarnição não pode mexer no chão.
  const chao = sortearChao({ rng: hash(`${mundo.seed}|${id}|chao`) }, terra);
  const corpos = escolherCorpos(vilao, chefe !== null, tropa, G.inimigos[nivel - 1]!);
  const inimigos = porInimigos({ rng: hash(`${mundo.seed}|${id}|inimigos`) }, corpos, chefe?.chefe ?? null, terra.terreno, chao);
  const peso = pesoDoNivel(vilao, chefe !== null, tropa, nivel, terra);
  return { nome: terra.nome, dica: dicaDe(inimigos, chao, terra), ...chao, peso: { vida: peso, forca: peso }, inimigos };
}

/**
 * O tabuleiro de cada terra do mapa: terreno, inimigos, capitão, dificuldade e dica. TypeScript puro.
 *
 *   const terra = tabuleiroDaTerra(mundo, "t7");        // o que o jogador enfrenta ao atacar
 *   const defesa = tabuleiroDaTerra(mundo, "t7", { tropa: marcha.tropa, nivel: 3 });   // quem vem atacar
 *
 * Nada disso vai para o save: o desenho sai da seed do mundo e do id da terra, então a tela e o servidor montam
 * o mesmo tabuleiro. O chão não muda durante a temporada; os inimigos mudam só se a guarnição mudar.
 *
 * Ordem de imports: world < diplomacy < terras. Os números ficam em BALANCE.tabuleiro.terras.
 */
import { BALANCE } from "./balance";
import { troopStrength, type Tropa } from "./battle";
import { hash } from "./diplomacy";
import { SPECIES_IDS, type SpeciesId } from "./game";
import { HEROIS } from "./herois";
import { casaEm, CASAS, colunaDe, LINHAS, linhaDe, vizinhas, type InimigoNoTabuleiro, type TerraDeLuta } from "./tabuleiro";
import { getTerritory, roll, shuffle, type Territorio, type WorldState } from "./world";

const T = BALANCE.tabuleiro;
const G = T.terras;

type Sorteio = { rng: number };
type Chao = Pick<TerraDeLuta, "morro" | "mata" | "lama" | "pedra" | "mel">;

/** Quem luta do lado de lá. Sem isto, a guarnição e a dificuldade da própria terra. */
export interface DoOutroLado {
  tropa: Tropa;
  /** 1 a 5, como em Territorio.nivel. */
  nivel: number;
}

const CAPITAES: Record<SpeciesId, readonly string[]> = {
  galinha: ["Capitã Omelete", "Capitã Poleiro", "Capitã Có-Có"],
  ovelha: ["Capitã Novelo", "Capitã Tosquia", "Capitã Fiapo"],
  coruja: ["Capitão Olheira", "Capitão Corujão", "Capitão Insônia"],
  javali: ["Capitão Lamaçal", "Capitão Galo na Testa", "Capitão Marcha à Ré"],
  lobo: ["Capitão Pulga", "Capitão Desafino", "Capitão Meia-Lua"],
  urso: ["Capitão Ronco", "Capitão Soneca", "Capitão Pança"],
};
const BICHO: Record<SpeciesId, { nome: string; um: string; nele: string }> = {
  galinha: { nome: "Galinha", um: "uma galinha", nele: "nela" },
  ovelha: { nome: "Ovelha", um: "uma ovelha", nele: "nela" },
  coruja: { nome: "Coruja", um: "uma coruja", nele: "nela" },
  javali: { nome: "Javali", um: "um javali", nele: "nele" },
  lobo: { nome: "Lobo", um: "um lobo", nele: "nele" },
  urso: { nome: "Urso", um: "um urso", nele: "nele" },
};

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

/** Troca a tropa numerosa do mapa por poucas peças, na mesma proporção de força. A primeira é o capitão. */
function escolherEspecies(tropa: Tropa, maximo: number): SpeciesId[] {
  const bichos = SPECIES_IDS.reduce((total, id) => total + (tropa[id] ?? 0), 0);
  const quantos = Math.max(1, Math.min(maximo, bichos));
  const forca = (id: SpeciesId) => (tropa[id] ?? 0) * BALANCE.especies[id].forca;
  const pecas: SpeciesId[] = [];
  const conta = (id: SpeciesId) => pecas.filter((p) => p === id).length;
  while (pecas.length < quantos) {
    // Cada peça a mais da mesma espécie divide a vez dela, como na conta de cadeiras de uma eleição.
    const vez = (id: SpeciesId) => (conta(id) < G.iguais[id] ? forca(id) / (conta(id) + 1) : 0);
    const melhor = SPECIES_IDS.reduce((a, b) => (vez(b) > vez(a) ? b : a));
    pecas.push(vez(melhor) > 0 ? melhor : "galinha");
  }
  return pecas;
}

function planoDe(especie: SpeciesId, capitao: boolean, terreno: Territorio["terreno"]): InimigoNoTabuleiro["plano"] {
  if (capitao) return especie === "ovelha" || terreno === "forte" ? "proteger" : "avancar";
  return especie === "lobo" ? "flanquear" : "avancar";
}

function porInimigos(s: Sorteio, especies: readonly SpeciesId[], terreno: Territorio["terreno"], chao: Chao): InimigoNoTabuleiro[] {
  const livres = shuffle(s, Array.from({ length: CASAS }, (_, casa) => casa))
    .filter((c) => colunaDe(c) >= G.colunaDosInimigos && !chao.pedra.includes(c) && !chao.lama.includes(c));
  const nome = (lista: readonly string[]) => lista[Math.floor(roll(s) * lista.length)]!;
  return especies.map((especie, i): InimigoNoTabuleiro => {
    const capitao = i === 0;
    const naBeira = (c: number) => linhaDe(c) < 2 || linhaDe(c) > LINHAS - 3;
    const gosta = (c: number): boolean => {
      if (capitao) return colunaDe(c) === 9 && !naBeira(c);
      if (especie === "coruja") return colunaDe(c) >= 9;
      if (especie === "lobo") return colunaDe(c) >= 8 && naBeira(c);
      return colunaDe(c) <= 8;
    };
    const casa = livres.find(gosta) ?? livres[0]!;
    livres.splice(livres.indexOf(casa), 1);
    return {
      especie, nome: capitao ? nome(CAPITAES[especie]) : BICHO[especie].nome, casa,
      plano: planoDe(especie, capitao, terreno),
      ...(capitao ? { capitao, peso: { ...G.capitao } } : {}),
    };
  });
}

/**
 * Multiplicador de vida e força que deixa este grupo com a dificuldade do nível, seja qual for a mistura de bichos.
 * Guarnição abaixo ou acima do normal da terra deixa a luta um pouco mais leve ou mais dura.
 */
function pesoDoNivel(
  inimigos: readonly InimigoNoTabuleiro[], tropa: Tropa, nivel: number, terra: Pick<Territorio, "terreno" | "passagem">,
): number {
  const soma = inimigos.reduce((total, i) => total + (i.capitao ? G.valorDoCapitao : G.valor)[i.especie], 0)
    * G.valorDoTerreno[terra.terreno] * (terra.passagem ? G.valorDaPassagem : 1);
  const cheia = troopStrength(tropa, "dia") / BALANCE.mundo.forcaPorNivel[nivel]!;
  const [minimo, maximo] = G.guarnicaoMexe;
  const peso = (G.desafio[nivel - 1]! / soma) * Math.min(maximo, Math.max(minimo, Math.sqrt(cheia)));
  return Math.round(Math.min(G.pesoMaximo, peso) * 100) / 100;
}

// ───────────────────────────── Dica ─────────────────────────────

/** Uma dica sobre o capitão e, se houver, uma sobre o perigo do lugar. */
function dicaDe(inimigos: readonly InimigoNoTabuleiro[], chao: Chao, terra: Pick<Territorio, "terreno" | "passagem">): string {
  const capitao = inimigos[0]!.especie;
  const cacadores = SPECIES_IDS.filter((id) => BALANCE.especies[id].fregues === capitao).map((id) => HEROIS[id].nome);
  const { um, nele } = BICHO[capitao];
  const doCapitao = cacadores.length
    ? `Quem manda aqui é ${um}: ${cacadores.join(" e ")} ${cacadores.length > 1 ? "batem" : "bate"} mais forte ${nele}.`
    : `Quem manda aqui é ${um}: corra até lá e acabe logo com isso.`;
  const doLugar = inimigos.some((i) => i.especie === "lobo" && !i.capitao) ? "O lobo vem por trás: deixe alguém perto da coruja."
    : chao.mel.length ? "Tem mel no chão, e urso nenhum resiste."
    : terra.terreno === "forte" ? "O muro tem poucas entradas: o cerco se forma no portão."
    : terra.passagem ? "O caminho é estreito: quem vai na frente segura a fila."
    : terra.terreno === "floresta" ? "Flecha perde força em quem está na mata."
    : "Do morro se bate mais forte.";
  return `${doCapitao} ${doLugar}`;
}

// ───────────────────────────── Tabuleiro ─────────────────────────────

/** Tabuleiro da terra nesta temporada. Mesma seed, mesma terra e mesma tropa = mesmo tabuleiro. */
export function tabuleiroDaTerra(mundo: WorldState, id: string, doOutroLado?: DoOutroLado): TerraDeLuta {
  const terra = getTerritory(mundo, id);
  const tropa = doOutroLado?.tropa ?? terra.guarnicao;
  const nivel = nivelCerto(doOutroLado?.nivel ?? terra.nivel);
  // Sorteios separados: mudar a guarnição não pode mexer no chão.
  const chao = sortearChao({ rng: hash(`${mundo.seed}|${id}|chao`) }, terra);
  const especies = escolherEspecies(tropa, G.inimigos[nivel - 1]!);
  const inimigos = porInimigos({ rng: hash(`${mundo.seed}|${id}|inimigos`) }, especies, terra.terreno, chao);
  const peso = pesoDoNivel(inimigos, tropa, nivel, terra);
  return { nome: terra.nome, dica: dicaDe(inimigos, chao, terra), ...chao, peso: { vida: peso, forca: peso }, inimigos };
}

/**
 * Cena de batalha. Lê o BattleState, anda a luta com step() e desenha; as regras ficam em battle.ts.
 *
 *   const cena = criarCenaBatalha(canvas, luta, { aoTerminar: (relatorio) => abrirRelatorio(relatorio) });
 *   cena.usarPoder("galinha");   // botão da tela
 *   cena.destruir();             // ao sair
 *
 * O pai do canvas precisa ter altura. Em celular em pé o campo gira: sua tropa sobe a tela.
 */
import {
  CAMPO, drainEvents, isOver, result, step, triggerPower, unitPose,
  type BattleState, type Lado, type RelatorioBatalha, type Tropa, type Unidade,
} from "../core/battle";
import { BALANCE } from "../core/balance";
import { SPECIES, SPECIES_IDS, type SpeciesId } from "../core/game";
import { audio } from "../audio/audio";
import type { EfeitoId } from "../audio/sons";
import {
  arrumar, desenharEtiqueta, desenharFala, escolherEtiquetas, fraquezaDe, medirEtiqueta, medirFala, novaFala,
  type Caixa, type Fala, type Fraqueza,
} from "./baloes";
import { andar, apanhar, balancar, cair, festejar, golpear, PARADO, respirar, trocar, type Movimento } from "./animacao";
import { acaso, barra, criarCache, elipse, estrela, letreiro, poteDeMel } from "./desenho";
import { desenharPalicada, desenharParticulas, envelhecer, juntarParticulas, particulasDe, type Particula } from "./efeitos";
import { criarPalco, type Tique } from "./palco";
import {
  barraca, barrilzinho, carvalho, cerca, clareira, estradas, florzinha, moitaRica, pinceladas, pinheiro, ripa, rocha, sombra, tintas, tufo, vinheta,
} from "./pintura";
import { carregarSprites, desenharBicho, SPRITES, type QuadroId } from "./sprites";
import { COR_ESPECIE, VISUAL } from "./visual";
import { encaixar, paraTela, type Vista } from "./vista";

const V = VISUAL.batalha;

export interface OpcoesCenaBatalha {
  /** Lado do jogador. Padrão: "ataque". */
  lado?: Lado;
  /** Quantos bichos do lado do jogador são reforço de aliados: ganham anel verde. */
  aliados?: Tropa;
  /** Chamado uma vez, depois da comemoração. */
  aoTerminar?(relatorio: RelatorioBatalha): void;
  /** Chamado quando um poder dispara, dos dois lados. */
  aoUsarPoder?(lado: Lado, especie: SpeciesId): void;
  /** Um poder do jogador foi aceito. `tempoMs` é o relógio da luta: com ele dá para repetir a batalha igualzinha. */
  aoMandarPoder?(especie: SpeciesId, tempoMs: number): void;
  /** Tocar num bicho seu dispara o poder da espécie dele. Padrão: true. */
  toqueDispara?: boolean;
  /** Tempo entre o fim da luta e aoTerminar, em ms. */
  comemoraMs?: number;
}

export interface CenaBatalha {
  /** Igual a triggerPower para o lado do jogador. Devolve false se ainda não dá. */
  usarPoder(especie: SpeciesId): boolean;
  pausar(sim: boolean): void;
  /** 1 = normal, 2 = dobro. */
  velocidade(vezes: number): void;
  /** Anel pulsando em volta de uma espécie sua, para o tutorial. null apaga. */
  destacar(especie: SpeciesId | null): void;
  destruir(): void;
}

/** O que a cena lembra de cada bicho entre um quadro e outro. Nada disso volta para a luta. */
interface Corpo {
  x: number;
  y: number;
  virado: boolean;
  andouMs: number;
  golpeMs: number;
  /** Alterna golpe e golpe2. */
  golpes: number;
  golpeAntes: number;
  poderMs: number;
  quedaMs: number;
  doeuMs: number;
  vidaAntes: number;
  fraqueza: Fraqueza | null;
  /** Afastamento só do desenho, para ninguém virar bolo. A luta continua usando a posição de verdade. */
  afasta: number;
  /** Onde o bicho aparece, em unidades do campo. */
  px: number;
  py: number;
  /** Ciclos de passada já andados. */
  fase: number;
  quadro: QuadroId;
  trocaMs: number;
  barraMs: number;
  tocouChao: boolean;
  /** Última passada que levantou poeira. */
  pisouEm: number;
}

export interface Situacao {
  andando: boolean;
  golpeando: boolean;
  segundoGolpe: boolean;
  usandoPoder: boolean;
  /** null enquanto a luta continua. */
  venceu: boolean | null;
}

/** Escolhe o quadro do sprite. Puro, para testar que toda pose do battle.ts tem desenho. */
export function quadroDoBicho(u: Unidade, s: Situacao): QuadroId {
  const pose = unitPose(u);
  switch (pose) {
    case "caiu": case "tonto": case "atordoado": case "cochilo": return "tonto";
    case "investida": return "poder";
    case "voo": return s.golpeando ? "golpe2" : "poder";
    case "panico": return "correndo";
    case "comendo": return "parado"; // na arte, o urso parado já está comendo mel
    case "oculto": return "defesa";
    case "tosquiada": case "normal":
  }
  if (s.venceu !== null) return s.venceu ? "festa" : "tonto";
  if (s.usandoPoder) return "poder";
  if (s.golpeando) return s.segundoGolpe ? "golpe2" : "golpe";
  if (u.casuloMs > 0) return "defesa";
  if (s.andando) return "correndo";
  return pose === "tosquiada" || u.cercado ? "defesa" : "parado";
}

/** Ids dos bichos que são reforço: os últimos de cada espécie, do lado do jogador. */
export function idsDosAliados(s: BattleState, lado: Lado, aliados: Tropa | undefined): Set<number> {
  const ids = new Set<number>();
  if (!aliados) return ids;
  for (const especie of SPECIES_IDS) {
    const n = aliados[especie] ?? 0;
    if (n > 0) for (const u of s.unidades.filter((x) => x.lado === lado && x.especie === especie).slice(-n)) ids.add(u.id);
  }
  return ids;
}

const SOM_DO_EVENTO: Partial<Record<string, EfeitoId>> = {
  dano: "golpe", flecha: "flecha", abraco: "abraco", parede: "parede", caiu: "caiu",
  revelado: "revelado", mel: "mel", palicada: "palicada",
};
/** "tonto" e "cercado" não estão aqui: a batida na parede já fez barulho e o cerco é só confusão. */
const SOM_DA_FRAQUEZA: Partial<Record<Fraqueza, EfeitoId>> = {
  panico: "panico", tosquiada: "tosquiada", sono: "sono", mel: "comendo",
};
const NOME_DO_PODER = Object.fromEntries(SPECIES.map((e) => [e.id, e.power])) as Record<SpeciesId, string>;
/** Lugares onde o battle.ts esconde a emboscada. As moitas ficam lá mesmo quando não há ninguém. */
const MOITAS = [330, 390, 450].flatMap((x) => [{ x, y: 34 }, { x, y: CAMPO.altura - 34 }]);

/** Estandarte fincado no chão, com a cor do time. */
function pendao(g: CanvasRenderingContext2D, x: number, y: number, s: number, cor: string): void {
  sombra(g, x, y, 9 * s, 3 * s);
  ripa(g, x, y, x, y - 52 * s, 3 * s);
  ripa(g, x - 10 * s, y - 49 * s, x + 10 * s, y - 49 * s, 2.4 * s);
  g.fillStyle = cor;
  g.strokeStyle = VISUAL.tinta;
  g.lineWidth = 1.6 * s;
  g.lineJoin = "round";
  g.beginPath();
  for (const [dx, dy] of [[-9, -47], [9, -47], [9, -18], [0, -24], [-9, -18]] as const) g.lineTo(x + dx * s, y + dy * s);
  g.closePath();
  g.fill();
  g.stroke();
  // Pata de bicho no lugar de brasão.
  elipse(g, x, y - 33 * s, 3.6 * s, 3 * s, "#fff3d6");
  for (const [dx, dy] of [[-4, -38], [0, -40], [4, -38]] as const) elipse(g, x + dx * s, y + dy * s, 1.5 * s, 1.8 * s, "#fff3d6");
}

type Tinta = ReturnType<typeof tintas>;
function bloco(g: CanvasRenderingContext2D, x: number, y: number, s: number, c: Tinta): void {
  g.strokeStyle = VISUAL.tinta;
  g.lineWidth = 1.5 * s;
  for (const [dy, alto, cor] of [[0, 26, c.pedra[2]], [-26, 9, c.pedra[1]]] as const) {
    g.fillStyle = cor;
    g.beginPath();
    g.rect(x - 15 * s, y + (dy - alto) * s, 30 * s, alto * s);
    g.fill();
    g.stroke();
  }
  g.fillStyle = c.pedra[0];
  for (const [dx, dy, l] of [[-13, -23, 12], [1, -23, 12], [-13, -14, 7], [-4, -14, 11], [9, -14, 4], [-13, -6, 13], [2, -6, 11]] as const) g.fillRect(x + dx * s, y + dy * s, l * s, 6 * s);
}
function torreao(g: CanvasRenderingContext2D, x: number, y: number, s: number, c: Tinta, cor: string): void {
  sombra(g, x, y, 24 * s, 7 * s);
  g.strokeStyle = VISUAL.tinta;
  g.lineWidth = 1.6 * s;
  g.lineJoin = "round";
  g.fillStyle = c.pedra[0];
  g.beginPath();
  for (const [dx, dy] of [[-17, 0], [-15, -46], [15, -46], [17, 0]] as const) g.lineTo(x + dx * s, y + dy * s);
  g.closePath();
  g.fill();
  for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) {
    g.fillStyle = [c.pedra[1], c.pedra[0], c.pedra[2]][Math.floor(acaso(i + j * 5) * 3)]!;
    g.fillRect(x + (-15 + i * 7.8 + (j % 2) * 2) * s, y - (5 + j * 6.4) * s, 6 * s, 5 * s);
  }
  g.fillStyle = "#2b143040";
  g.fillRect(x + 5 * s, y - 46 * s, 11 * s, 45 * s);
  g.stroke();
  g.fillStyle = cor;
  g.beginPath();
  g.moveTo(x - 21 * s, y - 45 * s);
  g.quadraticCurveTo(x, y - 39 * s, x + 21 * s, y - 45 * s);
  g.quadraticCurveTo(x + 5 * s, y - 58 * s, x, y - 76 * s);
  g.quadraticCurveTo(x - 5 * s, y - 58 * s, x - 21 * s, y - 45 * s);
  g.fill();
  g.stroke();
  elipse(g, x, y - 28 * s, 3 * s, 5 * s, "#2f1b16");
}
function colmeia(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  sombra(g, x, y, 20 * s, 6 * s);
  g.strokeStyle = VISUAL.tinta;
  g.lineWidth = 1.5 * s;
  for (const [dy, r] of [[-5, 17], [-14, 15.5], [-23, 12], [-31, 7]] as const) {
    g.fillStyle = "#e0a030";
    g.beginPath();
    g.ellipse(x, y + dy * s, r * s, 6.4 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    elipse(g, x - r * 0.3 * s, y + (dy - 2) * s, r * 0.5 * s, 2 * s, "#ffd77a");
  }
  elipse(g, x, y - 8 * s, 4.5 * s, 5 * s, "#4a2a12");
}

export function criarCenaBatalha(canvas: HTMLCanvasElement, luta: BattleState, o: OpcoesCenaBatalha = {}): CenaBatalha {
  void carregarSprites();
  const meu = o.lado ?? "ataque";
  const aliados = idsDosAliados(luta, meu, o.aliados);
  const fundo = criarCache();
  const corpos = luta.unidades.map((u): Corpo => ({
    x: u.x, y: u.y, virado: u.lado === "defesa", andouMs: 0, golpeMs: 0, golpes: u.id, golpeAntes: u.golpeMs,
    poderMs: 0, quedaMs: u.caiu ? V.quedaMs : 0, doeuMs: 0, vidaAntes: u.vida, fraqueza: null,
    afasta: luta.tempoMs > 0 ? 0 : u.lado === "ataque" ? -V.entrada : V.entrada, px: u.x, py: u.y, fase: acaso(u.id), quadro: "parado", trocaMs: 0, barraMs: 0,
    tocouChao: false, pisouEm: 0,
  }));
  /** Luz em cima de quem soltou o poder. */
  let holofote: { t: number; lado: Lado; especie: SpeciesId } | null = null;
  let particulas: Particula[] = [];
  let falas: Fala[] = [];
  let vista: Vista = encaixar(1, 1, { mundo: CAMPO });
  let tremor = 0;
  let pausada = false;
  let vezes = 1;
  let destaque: SpeciesId | null = null;
  let fimMs = 0;
  let avisou = false;

  /** Muito bicho na tela: todos encolhem um pouco, para dar para ver quem é quem. */
  const aperto = Math.min(1, Math.max(V.apertoMin, 1 - (luta.unidades.length - V.apertoDesde) * V.apertoPorBicho));
  const alturaDe = (u: Unidade) => SPRITES[u.especie].tamanho * aperto * vista.escala;

  const noAr = (u: Unidade) => u.vooMs > 0 && !u.caiu;
  /** Na tela em pé o campo gira, mas o bicho continua de lado; o que importa é o dx na tela. */
  const dxNaTela = (dx: number, dy: number) => (vista.girado ? dy : dx);

  function ouvirEventos(): void {
    for (const e of drainEvents(luta)) {
      juntarParticulas(particulas, particulasDe(e, (id) => {
        const c = corpos[id];
        return c ? { x: c.px, y: c.py } : { x: 0, y: 0 };
      }));
      const som = SOM_DO_EVENTO[e.tipo];
      if (som) audio.efeito(som);
      switch (e.tipo) {
        case "poder": {
          const deles = luta.unidades.filter((u) => u.lado === e.lado && u.especie === e.especie && !u.caiu && !u.oculto);
          for (const u of deles) corpos[u.id]!.poderMs = V.poderMs;
          const rouco = e.especie === "lobo" && (luta.usos[e.lado].lobo ?? 0) > BALANCE.poderes.lobo.uivosLimpos;
          if (rouco) audio.efeito("rouco");
          else audio.especie(e.especie);
          if (deles.length) {
            if (!holofote || e.lado === meu) holofote = { t: 0, lado: e.lado, especie: e.especie };
            particulas.push({
              tipo: "grito", t: 0, dura: 1_100, forte: true, texto: `${NOME_DO_PODER[e.especie]}!`,
              cor: e.lado === meu ? "#ffe27a" : "#ff9a8a",
              x: deles.reduce((a, u) => a + u.x, 0) / deles.length, y: deles.reduce((a, u) => a + u.y, 0) / deles.length,
            });
          }
          if (e.especie === "javali") tremor = Math.max(tremor, 260);
          o.aoUsarPoder?.(e.lado, e.especie);
          break;
        }
        case "casulo":
          if (e.bloqueou) audio.efeito("boing");
          break;
        case "parede": case "abraco": case "palicada":
          tremor = 380;
          break;
        case "fala": {
          const u = luta.unidades[e.unidade];
          if (!u || u.oculto) break;
          // Grito de poder não é fraqueza, mesmo que o bicho esteja cercado. Já o pânico vale até com ele atordoado.
          const fraqueza = corpos[u.id]!.poderMs > 0 ? null : u.panicoMs > 0 && !u.caiu ? "panico" : fraquezaDe(luta, u);
          falas = novaFala(falas, { unidade: u.id, texto: e.texto, fraqueza, restaMs: V.falaMs });
          break;
        }
        case "fim":
          audio.efeito(e.vencedor === meu ? "vitoria" : "derrota");
          break;
      }
    }
  }

  /** Bichos amontoados abrem espaço, cada um para o seu lado: viram fileiras em vez de um bolo. */
  function afastar(dt: number): void {
    const alvos = luta.unidades.map(() => 0);
    const vivos = luta.unidades.filter((u) => !u.caiu && !u.oculto && !noAr(u));
    for (const u of vivos) {
      const recua = u.lado === "ataque" ? -1 : 1;
      let vizinhos = 0;
      for (const v of vivos) {
        if (v === u) continue;
        const a = corpos[u.id]!;
        const b = corpos[v.id]!;
        const perto = (SPRITES[u.especie].tamanho + SPRITES[v.especie].tamanho) * aperto * 0.5;
        const dx = Math.abs(a.x - b.x) / (perto * 0.8);
        const dy = Math.abs(a.y - b.y) / (perto * (vista.girado ? 0.7 : 0.62));
        if (dx >= 1 || dy >= 1) continue;
        // Contra o rival, um passinho para trás; entre amigos, o de id maior vai para a segunda fila.
        if (v.lado !== u.lado) alvos[u.id] = Math.max(alvos[u.id]! * recua, (1 - dx) * perto * 0.36) * recua;
        else if (v.id < u.id) vizinhos++;
      }
      if (vizinhos % 2 === 1) alvos[u.id]! += recua * V.afastaMax * 0.75;
    }
    for (const u of luta.unidades) {
      const c = corpos[u.id]!;
      const alvo = Math.max(-V.afastaMax, Math.min(V.afastaMax, alvos[u.id]!));
      // Na entrada em campo a distância é grande, e a corrida, mais rápida.
      const passo = (dt / 1_000) * (Math.abs(c.afasta) > V.afastaMax + 1 ? V.entrada * 1.5 : V.afastaVeloz);
      const d = Math.max(-passo, Math.min(passo, alvo - c.afasta));
      const andou = Math.hypot(c.x + c.afasta + d - c.px, c.y - c.py);
      c.afasta += d;
      c.px = c.x + c.afasta;
      c.py = c.y;
      if (Math.abs(d) > 0.4) c.andouMs = Math.max(c.andouMs, 90);
      c.fase += Math.min(andou, 40) / (SPRITES[u.especie].tamanho * aperto * VISUAL.corpo[u.especie].passada);
    }
  }

  function atualizarCorpos(dt: number): void {
    const suave = 1 - Math.exp(-dt / 45); // a luta anda a 20 passos por segundo; a tela, a 60
    for (const u of luta.unidades) {
      const c = corpos[u.id]!;
      const dx = u.x - c.x;
      const dy = u.y - c.y;
      const longe = Math.hypot(dx, dy);
      if (longe > 160) {
        c.x = u.x;
        c.y = u.y;
      } else {
        c.x += dx * suave;
        c.y += dy * suave;
      }
      c.andouMs = longe > 0.9 ? 160 : Math.max(0, c.andouMs - dt);
      c.trocaMs = Math.max(0, c.trocaMs - dt);
      c.barraMs = Math.max(0, c.barraMs - dt);
      // battle.ts não avisa cada golpe; a recarga subir de repente quer dizer que ele acabou de bater.
      if (u.golpeMs > c.golpeAntes + 150 && !u.caiu) {
        c.golpeMs = V.golpeMs;
        c.golpes++;
      }
      c.golpeAntes = u.golpeMs;
      c.golpeMs = Math.max(0, c.golpeMs - dt);
      c.poderMs = Math.max(0, c.poderMs - dt);
      if (u.vida < c.vidaAntes - 0.5) {
        // Cercado por três, não vira estroboscópio: o tranco só recomeça depois de assentar.
        if (c.doeuMs <= 0) c.doeuMs = V.trancoMs;
        c.barraMs = V.barraMs;
      } else c.doeuMs = Math.max(0, c.doeuMs - dt);
      c.vidaAntes = u.vida;
      if (u.caiu) c.quedaMs += dt;

      const fugindo = u.panicoMs > 0 || u.investidaMs > 0;
      const alvo = u.alvo === null || fugindo ? undefined : corpos[u.alvo];
      const olhar = alvo ? dxNaTela(alvo.x - c.x, alvo.y - c.y) : longe > 0.9 ? dxNaTela(dx, dy) : 0;
      if (Math.abs(olhar) > (alvo ? 8 : 1.5)) c.virado = olhar < 0;

      const f = fraquezaDe(luta, u);
      if (f && f !== c.fraqueza) {
        const som = SOM_DA_FRAQUEZA[f];
        if (som) audio.efeito(som);
      }
      c.fraqueza = f;
    }
  }

  function pintarFundo(g: CanvasRenderingContext2D, w: number, h: number): void {
    const noite = luta.diaOuNoite === "noite";
    const c = tintas(noite);
    const e = vista.escala;
    const s = Math.max(0.55, e);
    const base = g.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, c.grama[2]);
    base.addColorStop(0.35, c.grama[0]);
    base.addColorStop(1, c.grama[1]);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    pinceladas(g, 0, 0, w, h, Math.round((w * h) / 520), c.grama, 13 * s, 21, 0.3);

    const meio = paraTela(vista, CAMPO.largura / 2, CAMPO.altura / 2);
    const [rx, ry] = vista.girado ? [CAMPO.altura * 0.43, CAMPO.largura * 0.4] : [CAMPO.largura * 0.4, CAMPO.altura * 0.4];
    // A estrada que liga os dois acampamentos passa pela arena.
    const longe = Math.max(w, h);
    estradas(g, [{
      largura: 62 * e,
      pontos: vista.girado
        ? [[meio.x + 30 * e, meio.y + longe], [meio.x - 14 * e, meio.y + ry * e], [meio.x, meio.y], [meio.x + 16 * e, meio.y - ry * e], [meio.x - 30 * e, meio.y - longe]]
        : [[meio.x - longe, meio.y + 30 * e], [meio.x - rx * e, meio.y - 10 * e], [meio.x, meio.y], [meio.x + rx * e, meio.y + 14 * e], [meio.x + longe, meio.y - 26 * e]],
    }], c);
    clareira(g, meio.x, meio.y, rx * e, ry * e, c, luta.seed % 97);

    const naArena = (x: number, y: number, folga = 1.06) => ((x - meio.x) / (rx * e * folga)) ** 2 + ((y - meio.y) / (ry * e * folga)) ** 2 < 1;
    for (let i = 0; i < 190; i++) {
      const x = acaso(i) * w;
      const y = acaso(i + 500) * h;
      if (naArena(x, y)) continue;
      if (i % 17 === 0) rocha(g, x, y, s * (0.5 + acaso(i + 3) * 0.5), c, i);
      else if (i % (luta.terreno === "mel" ? 2 : 6) === 0) for (const d of [-5, 1, 6]) florzinha(g, x + d * s, y + (d % 2) * 2, s * 0.85, c.flor[i % c.flor.length]!);
      else tufo(g, x, y, s * (0.8 + acaso(i) * 0.5), c, i);
    }

    // Acampamentos: o seu de um lado, o do rival do outro.
    const cores = meu === "ataque" ? [VISUAL.cor.jogador, VISUAL.cor.rival] : [VISUAL.cor.rival, VISUAL.cor.jogador];
    const objetos: Array<{ y: number; pintar(): void }> = [];
    const por = (x: number, y: number, pintar: (px: number, py: number) => void) => objetos.push({ y, pintar: () => pintar(x, y) });
    const alto = paraTela(vista, vista.girado ? CAMPO.largura : 0, 0).y;
    const fundoDoCampo = paraTela(vista, vista.girado ? 0 : CAMPO.largura, CAMPO.altura).y;
    if (!vista.girado) {
      const lado = meio.x - rx * e;
      for (const [k, cor] of cores.entries()) {
        const x = (d: number) => (k ? w - d : d);
        const forte = luta.terreno === "forte" && k === 1;
        if (!forte) {
          por(x(lado * 0.42), meio.y - ry * e * 0.62, (px, py) => barraca(g, px, py, s * 1.15, cor, k === 1));
          por(x(lado * 0.3), meio.y + ry * e * 0.72, (px, py) => barraca(g, px, py, s * 1.35, cor, k === 1));
        }
        por(x(lado * 0.78), meio.y + ry * e * 0.52, (px, py) => barrilzinho(g, px, py, s * 1.05));
        por(x(lado * 0.92), meio.y + ry * e * 0.62, (px, py) => barrilzinho(g, px, py, s * 0.9));
        por(x(lado * 0.72), meio.y - ry * e * 0.25, (px, py) => pendao(g, px, py, s * 1.25, cor));
        por(x(lado * 0.72), meio.y + ry * e * 0.3, (px, py) => pendao(g, px, py, s * 1.25, cor));
        por(0, fundoDoCampo + 12 * s, () => cerca(g, x(-6), h - 16 * s, x(lado * 0.95), h - 7 * s, s * 1.2));
      }
      if (luta.terreno === "forte") {
        // Muro do forte atrás da defesa.
        const mx = w - lado * 0.55;
        for (let y = alto + 10 * s; y < h - 6 * s; y += 21 * s) {
          if (Math.abs(y - meio.y) < 44 * e) continue;
          por(mx, y, (px, py) => bloco(g, px, py, s, c));
        }
        for (const d of [-1, 1]) por(mx, meio.y + d * 58 * e + 14 * s, (px, py) => torreao(g, px, py, s * 1.35, c, cores[1]!));
      }
    } else {
      por(w * 0.12, alto + 8 * s, (px, py) => barraca(g, px, py, s * 1.2, cores[1]!));
      por(w * 0.88, alto + 14 * s, (px, py) => barraca(g, px, py, s * 1.2, cores[1]!, true));
      por(w * 0.1, fundoDoCampo + 6 * s, (px, py) => barraca(g, px, py, s * 1.2, cores[0]!));
      por(w * 0.9, fundoDoCampo + 6 * s, (px, py) => barraca(g, px, py, s * 1.2, cores[0]!, true));
      if (luta.terreno === "forte") for (const d of [0.3, 0.7]) por(w * d, alto + 8 * s, (px, py) => torreao(g, px, py, s * 1.2, c, cores[1]!));
    }
    if (luta.terreno === "mel") {
      const colmeias = [[250, 6], [470, 520], [650, 6], [330, 524], [590, 522]] as const;
      for (const [x, y] of colmeias) {
        const p = paraTela(vista, x, y);
        por(p.x, p.y, (px, py) => colmeia(g, px, py, s * 1.15));
      }
    }
    // Mata no alto, fechada: esconde o fim do mundo.
    const denso = luta.terreno === "floresta" ? 0.62 : 1;
    for (let fila = 0; fila < 4; fila++) {
      const y = -6 * s + (fila * (alto - 4 * s)) / 3.4;
      const passo = 31 * s * denso * (fila > 1 ? 1.25 : 1);
      for (let x = -10 + (fila % 2) * passo * 0.5; x < w + 20; x += passo) {
        const i = Math.round(x * 3 + fila * 101);
        const px = x + (acaso(i) - 0.5) * passo * 0.7;
        const py = y + acaso(i + 9) * 9 * s;
        if (i % 4 === 0) por(px, py, (a, b) => carvalho(g, a, b, s * (0.8 + acaso(i + 4) * 0.3), c, i));
        else por(px, py, (a, b) => pinheiro(g, a, b, s * (0.85 + acaso(i + 4) * 0.4), c, i));
      }
    }
    for (const [x, tam] of [[0.01, 1.5], [0.5, 0.9], [0.42, 0.7], [0.99, 1.6]] as const) por(w * x, h + 3 * s, (px, py) => moitaRica(g, px, py, s * tam, c, Math.round(x * 100)));
    objetos.sort((a, b) => a.y - b.y);
    for (const ob of objetos) ob.pintar();
    vinheta(g, w, h, noite);
    if (noite) {
      // Fogueiras e lua: luz quente dos lados, clara no meio, para a tropa não sumir no escuro.
      const luz = (x: number, y: number, r: number, cor: string) => {
        const d = g.createRadialGradient(x, y, 0, x, y, r);
        d.addColorStop(0, cor);
        d.addColorStop(1, `${cor.slice(0, 7)}00`);
        g.fillStyle = d;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      };
      luz(meio.x, meio.y, rx * e * 1.1, "#c9d6ff3d");
      for (const p of tochas()) luz(p.x, p.y - 20 * s, 120 * s, "#ff9a3c66");
    }
  }

  /** Lugares das tochas acesas à noite, na tela. */
  function tochas(): Array<{ x: number; y: number }> {
    return ([[120, 40], [120, 490], [780, 40], [780, 490]] as const).map(([x, y]) => paraTela(vista, x, y));
  }

  function desenharTocha(q: Tique, x: number, y: number, i: number): void {
    const { ctx } = q;
    const s = Math.max(0.55, vista.escala);
    sombra(ctx, x, y, 9 * s, 3 * s);
    ripa(ctx, x, y, x, y - 24 * s, 4 * s, "#8a5a2c");
    const v = q.calmo ? 0 : q.t / 90 + i * 2;
    for (const [r, cor] of [[8, "#ff7a2e"], [5.5, "#ffb02e"], [3, "#fff0a8"]] as const) {
      ctx.fillStyle = cor;
      ctx.beginPath();
      ctx.moveTo(x - r * s, y - 26 * s);
      ctx.quadraticCurveTo(x - r * s, y - (30 + r) * s, x + Math.sin(v) * 2 * s, y - (28 + r * 2.4 + Math.sin(v * 1.7) * 2) * s);
      ctx.quadraticCurveTo(x + r * s, y - (30 + r) * s, x + r * s, y - 26 * s);
      ctx.quadraticCurveTo(x, y - 21 * s, x - r * s, y - 26 * s);
      ctx.fill();
    }
  }

  function desenharUnidade(q: Tique, u: Unidade): void {
    const { ctx } = q;
    const c = corpos[u.id]!;
    if (u.caiu && c.quedaMs > V.quedaMs) return;
    if (u.oculto && u.lado !== meu) return;
    const e = vista.escala;
    const p = paraTela(vista, c.px, c.py);
    const altura = alturaDe(u);
    const raio = BALANCE.especies[u.especie].raio * e;
    const pose = unitPose(u);
    const venceu = luta.fim ? luta.fim.vencedor === u.lado : null;
    const quadro = quadroDoBicho(u, {
      andando: c.andouMs > 0, golpeando: c.golpeMs > 0, segundoGolpe: c.golpes % 2 === 1, usandoPoder: c.poderMs > 0, venceu,
    });
    if (quadro !== c.quadro) {
      c.quadro = quadro;
      c.trocaMs = V.trocaMs;
    }

    const chaoY = p.y + raio * 0.6;
    const lado = c.virado ? -1 : 1;
    const tempo = q.calmo ? 0 : q.t;
    let alfa = u.oculto ? 0.6 : 1;
    let m: Movimento = PARADO;
    if (u.caiu) {
      const k = cair(c.quedaMs / V.quedaMs);
      m = k;
      alfa = k.alfa;
      if (c.quedaMs > V.quedaMs * 0.42 && !c.tocouChao) {
        c.tocouChao = true;
        particulas.push({ tipo: "poeira", t: 0, dura: 520, x: c.px - lado * 50, y: c.py, forca: 1.3 });
      }
    } else if (venceu) m = q.calmo ? PARADO : festejar(u.especie, q.t, u.id);
    else if (pose === "tonto" || pose === "atordoado") m = balancar(tempo, u.id);
    else if (pose === "cochilo") m = { ...PARADO, esticaY: 1 + Math.sin(tempo / 420) * 0.045, curva: 0.05 };
    else if (pose === "panico") {
      m = andar(u.especie, c.fase * 1.4);
      m = { ...m, dx: Math.sin(tempo / 34 + u.id) * 0.03, curva: 0.16 };
    } else if (pose === "investida") {
      const a = andar(u.especie, c.fase);
      m = { ...a, esticaX: a.esticaX * 1.1, esticaY: a.esticaY * 0.94, curva: 0.1, angulo: vista.girado ? (u.lado === "ataque" ? -0.5 : 0.5) : a.angulo };
    } else if (pose === "voo") m = { ...PARADO, angulo: Math.sin(tempo / 260 + u.id) * 0.07, esticaY: 1 + Math.sin(tempo / 95 + u.id) * 0.07, esticaX: 1 - Math.sin(tempo / 95 + u.id) * 0.04 };
    else if (c.poderMs > 0) {
      // Incha, treme e solta.
      const k = 1 - c.poderMs / V.poderMs;
      const incha = Math.sin(Math.min(1, k * 1.6) * Math.PI);
      m = { ...PARADO, dy: -incha * 0.12, esticaX: 1 + incha * 0.16, esticaY: 1 + incha * 0.13, dx: q.calmo ? 0 : Math.sin(q.t / 22) * 0.018 * incha };
    } else if (c.golpeMs > 0) m = golpear(u.especie, 1 - c.golpeMs / V.golpeMs);
    else if (c.andouMs > 0 && !q.calmo) {
      m = andar(u.especie, c.fase);
      if (m.dy > -0.012 && c.pisouEm !== Math.floor(c.fase * 2)) {
        c.pisouEm = Math.floor(c.fase * 2);
        particulas.push({ tipo: "poeira", t: 0, dura: 380, x: c.px - lado * raio * 0.5, y: c.py, forca: SPRITES[u.especie].tamanho / 150 });
      }
    } else m = respirar(u.especie, tempo, u.id);
    if (c.doeuMs > 0 && !u.caiu) {
      const t = apanhar(c.doeuMs / V.trancoMs);
      m = { ...m, dx: m.dx + t.dx, curva: m.curva + t.curva, esticaX: m.esticaX * t.esticaX, esticaY: m.esticaY * t.esticaY };
    }
    if (!q.calmo) m = trocar(m, c.trocaMs / V.trocaMs);

    const x = p.x + m.dx * altura * lado;
    let y = chaoY + m.dy * altura;
    let { esticaX, esticaY } = m;
    if (pose === "tosquiada") {
      // Sem lã, a ovelha encolhe de vergonha.
      esticaX *= 0.72;
      esticaY *= 0.9;
    }
    const voando = noAr(u);
    sombra(ctx, x, chaoY, altura * (voando ? 0.28 : 0.38) * Math.max(0.6, 1 + m.dy), altura * 0.1, (voando ? 0.24 : 0.36) * alfa);

    // Anel de time: cor E desenho diferentes, para quem não distingue azul de vermelho.
    if (!u.caiu) {
      const doTime = u.lado !== meu ? "rival" : aliados.has(u.id) ? "aliado" : "jogador";
      ctx.strokeStyle = VISUAL.cor[doTime];
      ctx.fillStyle = `${VISUAL.cor[doTime]}55`;
      ctx.lineWidth = Math.max(1.5, 3 * e);
      ctx.setLineDash(doTime === "rival" ? [6 * e, 4 * e] : []);
      ctx.beginPath();
      ctx.ellipse(p.x, chaoY, raio * 1.15, raio * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      if (u.uivoMs > 0) elipse(ctx, p.x, chaoY, raio * 1.5, raio * 0.65, `${COR_ESPECIE.lobo}70`);
      if (u.lado === meu && u.especie === destaque) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        const r = raio * (1.45 + Math.sin(q.t / 140) * 0.18);
        ctx.beginPath();
        ctx.ellipse(p.x, chaoY, r, r * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (noAr(u)) y -= V.voo * e + (q.calmo ? 0 : Math.sin(q.t / 150 + u.id) * 4 * e);

    desenharBicho(ctx, u.especie, quadro, x, y, {
      altura, densidade: q.densidade, virado: c.virado, angulo: m.angulo * lado, esticaX, esticaY, alfa, curva: m.curva, pernas: m.pernas,
      clarao: c.doeuMs > V.trancoMs - V.claraoMs ? 0.8 : 0,
    });
    if (u.caiu) return;

    if (u.casuloMs > 0) {
      const cy = y - altura * 0.45;
      const r = altura * 0.6;
      ctx.fillStyle = "#fff8e88c";
      ctx.strokeStyle = "#cdbb98";
      ctx.lineWidth = 2;
      ctx.beginPath();
      const gomos = 11;
      for (let i = 0; i < gomos; i++) {
        const a = (i / gomos) * Math.PI * 2 + (q.calmo ? 0 : q.t / 2_400);
        const b = ((i + 1) / gomos) * Math.PI * 2 + (q.calmo ? 0 : q.t / 2_400);
        if (i === 0) ctx.moveTo(x + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.quadraticCurveTo(x + Math.cos((a + b) / 2) * r * 1.3, cy + Math.sin((a + b) / 2) * r * 1.3, x + Math.cos(b) * r, cy + Math.sin(b) * r);
      }
      ctx.fill();
      ctx.stroke();
    }
    const cabeca = y - altura * (quadro === "tonto" ? 0.92 : 1.06);
    if (pose === "atordoado" || pose === "tonto") {
      for (let i = 0; i < 3; i++) {
        const a = (q.calmo ? 0 : q.t / 170) + i * 2.1;
        estrela(ctx, x + Math.cos(a) * raio, cabeca + Math.sin(a) * 5 * e, Math.max(4, 7 * e), pose === "tonto" ? "#ffd84d" : "#8fd0ff");
      }
    }
    if (pose === "cochilo") {
      for (let i = 0; i < 3; i++) {
        const k = ((q.t / 1_300 + i / 3) % 1);
        ctx.globalAlpha = 1 - k;
        letreiro(ctx, "Z", x + (10 + k * 18) * e, cabeca - k * 28 * e, (11 + k * 9) * Math.max(0.8, e), "#ffffff");
        ctx.globalAlpha = 1;
      }
    }
    if (c.barraMs > 0 && u.vida < u.vidaMax && !luta.fim) {
      ctx.globalAlpha = Math.min(1, c.barraMs / 400);
      barra(ctx, x, cabeca - 8, Math.max(24, raio * 1.7), u.vida / u.vidaMax, u.lado === meu ? "#6fd34a" : "#ff5a48", 5);
      ctx.globalAlpha = 1;
    }
  }

  /** O campo escurece um instante e só quem soltou o poder continua aceso, com raios atrás. */
  function iluminarPoder(q: Tique, h: { t: number; lado: Lado; especie: SpeciesId }): void {
    const { ctx } = q;
    const k = h.t / V.holofoteMs;
    const forca = Math.min(1, k * 8) * Math.min(1, (1 - k) * 3);
    const deles = luta.unidades.filter((u) => u.lado === h.lado && u.especie === h.especie && !u.caiu && !u.oculto);
    if (!deles.length) return;
    ctx.save();
    ctx.globalAlpha = forca * 0.4;
    ctx.fillStyle = "#180c24";
    ctx.fillRect(-10, -10, q.largura + 20, q.altura + 20);
    ctx.globalCompositeOperation = "lighter";
    for (const u of deles) {
      const c = corpos[u.id]!;
      const p = paraTela(vista, c.px, c.py);
      const r = alturaDe(u) * 1.7;
      const y = p.y - alturaDe(u) * 0.4 - (noAr(u) ? V.voo * vista.escala : 0);
      const d = ctx.createRadialGradient(p.x, y, 0, p.x, y, r);
      d.addColorStop(0, `${COR_ESPECIE[h.especie]}c0`);
      d.addColorStop(1, `${COR_ESPECIE[h.especie]}00`);
      ctx.globalAlpha = forca * 0.5;
      ctx.fillStyle = d;
      ctx.beginPath();
      const giro = q.calmo ? 0 : q.t / 1_500;
      for (let i = 0; i < 24; i++) {
        const a = giro + (i / 24) * Math.PI * 2;
        ctx.lineTo(p.x + Math.cos(a) * r * (i % 2 ? 1 : 0.5), y + Math.sin(a) * r * (i % 2 ? 1 : 0.5));
      }
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = forca;
    for (const u of deles) desenharUnidade(q, u);
    ctx.restore();
  }

  /** Onde fica o topo da cabeça na tela, para a ponta do balão. */
  function cabecaDe(u: Unidade): { x: number; y: number } {
    const c = corpos[u.id]!;
    const p = paraTela(vista, c.px, c.py);
    const e = vista.escala;
    return { x: p.x, y: p.y + BALANCE.especies[u.especie].raio * 0.6 * e - alturaDe(u) * 1.06 - 10 - (noAr(u) ? V.voo * e : 0) };
  }

  function desenharBaloes(q: Tique): void {
    const itens: Array<{ caixa: Caixa; fala?: Fala; etiqueta?: Fraqueza }> = [];
    // Etiquetas primeiro: elas ficam coladas no bicho e as falas sobem em volta.
    if (!luta.fim) {
      for (const [id, etiqueta] of escolherEtiquetas(luta)) {
        const ponta = cabecaDe(luta.unidades[id]!);
        itens.push({ etiqueta, caixa: { ...ponta, ...medirEtiqueta(q.ctx, etiqueta) } });
      }
    }
    for (const fala of [...falas].sort((a, b) => Number(!!b.fraqueza) - Number(!!a.fraqueza))) {
      const ponta = cabecaDe(luta.unidades[fala.unidade]!);
      itens.push({ fala, caixa: { ...ponta, y: ponta.y - 6, ...medirFala(q.ctx, fala.texto) } });
    }
    const lugares = arrumar(itens.map((i) => i.caixa), q.largura, q.altura);
    itens.forEach((item, i) => {
      const lugar = lugares[i];
      if (!lugar) return;
      if (item.etiqueta) desenharEtiqueta(q.ctx, item.caixa, lugar, item.etiqueta);
      else if (item.fala) desenharFala(q.ctx, item.caixa, lugar, item.fala.texto, item.fala.fraqueza !== null);
    });
  }

  function desenhar(q: Tique): void {
    const { ctx } = q;
    vista = encaixar(q.largura, q.altura, { mundo: CAMPO, folga: { cima: 74, baixo: 20, lados: 34 }, podeGirar: true });
    const dt = pausada ? 0 : q.dt * vezes;
    if (dt > 0) {
      step(luta, dt);
      ouvirEventos();
      atualizarCorpos(dt);
      afastar(dt);
      if (holofote && (holofote.t += dt) > V.holofoteMs) holofote = null;
      particulas = envelhecer(particulas, dt);
      for (const f of falas) f.restaMs -= dt;
      falas = falas.filter((f) => f.restaMs > 0);
      tremor = Math.max(0, tremor - dt);
    }

    ctx.save();
    if (tremor > 0 && !q.calmo) {
      const f = (tremor / 380) * 6;
      ctx.translate(Math.sin(q.t / 11) * f, Math.cos(q.t / 13) * f);
    }
    const chaveDoFundo = `${luta.diaOuNoite}|${luta.terreno}|${vista.girado}`;
    fundo(ctx, chaveDoFundo, q.largura, q.altura, q.densidade, (g) => pintarFundo(g, q.largura, q.altura));
    desenharParticulas(ctx, particulas, vista, true, q.largura);

    // Do fundo para a frente, com quem voa por cima de todos.
    const cenario: Array<{ y: number; pintar(): void }> = luta.mel.map((m) => {
      const p = paraTela(vista, m.x, m.y);
      return { y: p.y, pintar: () => poteDeMel(ctx, p.x, p.y, 17 * vista.escala + 3) };
    });
    if (luta.terreno === "floresta") {
      for (const m of MOITAS) {
        const p = paraTela(vista, m.x, m.y);
        cenario.push({ y: p.y + 18 * vista.escala, pintar: () => moitaRica(ctx, p.x, p.y + 18 * vista.escala, vista.escala * 1.35, tintas(luta.diaOuNoite === "noite"), Math.round(m.x)) });
      }
    }
    if (luta.diaOuNoite === "noite") tochas().forEach((p, i) => cenario.push({ y: p.y, pintar: () => desenharTocha(q, p.x, p.y, i) }));
    if (luta.palicada > 0) {
      const parte = luta.palicada / BALANCE.batalha.palicadaVida;
      cenario.push({ y: vista.girado ? paraTela(vista, 590, 0).y : -1, pintar: () => desenharPalicada(ctx, vista, parte) });
    }
    for (const u of luta.unidades) {
      const c = corpos[u.id]!;
      cenario.push({ y: paraTela(vista, c.px, c.py).y + (noAr(u) ? 10_000 : 0), pintar: () => desenharUnidade(q, u) });
    }
    cenario.sort((a, b) => a.y - b.y);
    for (const item of cenario) item.pintar();
    if (holofote) iluminarPoder(q, holofote);

    desenharParticulas(ctx, particulas, vista, false, q.largura);
    desenharBaloes(q);
    ctx.restore();

    if (isOver(luta)) {
      if (!pausada) fimMs += q.dt;
      const k = Math.min(1, fimMs / 350);
      const ganhou = luta.fim!.vencedor === meu;
      letreiro(ctx, ganhou ? "VITÓRIA!" : "DERROTA... MAS COM ESTILO", q.largura / 2, q.altura * 0.24,
        Math.min(ganhou ? 58 : 38, q.largura / (ganhou ? 6.5 : 15)) * (1.5 - 0.5 * k), ganhou ? "#ffd84d" : "#ffb09a");
      if (!avisou && fimMs >= (o.comemoraMs ?? 2_600)) {
        avisou = true;
        o.aoTerminar?.(result(luta)!);
      }
    }
  }

  const usarPoder = (especie: SpeciesId): boolean => {
    // Na lição do tutorial a luta para esperando justamente o toque no bicho destacado.
    if ((pausada && especie !== destaque) || !triggerPower(luta, meu, especie)) return false;
    o.aoMandarPoder?.(especie, luta.tempoMs);
    return true;
  };

  /** Bicho seu embaixo do dedo. A área é maior que o desenho, para dedo de gente. */
  function bichoEm(px: number, py: number): Unidade | null {
    let melhor: Unidade | null = null;
    let menor = Infinity;
    for (const u of luta.unidades) {
      if (u.lado !== meu || u.caiu || u.oculto) continue;
      const c = corpos[u.id]!;
      const p = paraTela(vista, c.px, c.py);
      const altura = alturaDe(u);
      const d = Math.hypot(px - p.x, py - (p.y - altura * 0.35 - (noAr(u) ? V.voo * vista.escala : 0)));
      if (d < Math.max(24, altura * 0.6) && d < menor) {
        menor = d;
        melhor = u;
      }
    }
    return melhor;
  }

  const toca = o.toqueDispara !== false;
  const palco = criarPalco(canvas, {
    desenhar,
    ...(toca ? {
      aoTocar: (x: number, y: number) => {
        const u = bichoEm(x, y);
        if (u && !usarPoder(u.especie) && !luta.fim) audio.efeito("negado");
      },
      temAlgo: (x: number, y: number) => bichoEm(x, y) !== null,
    } : {}),
  });

  return {
    usarPoder,
    pausar: (sim) => void (pausada = sim),
    velocidade: (n) => void (vezes = Math.min(4, Math.max(0.25, n))),
    destacar: (especie) => void (destaque = especie),
    destruir: () => palco.destruir(),
  };
}

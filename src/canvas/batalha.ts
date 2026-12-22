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
import { acaso, arvore, barra, criarCache, elipse, estrela, letreiro, moita, pedra, poteDeMel } from "./desenho";
import { desenharPalicada, desenharParticulas, envelhecer, juntarParticulas, particulasDe, type Particula } from "./efeitos";
import { criarPalco, type Tique } from "./palco";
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

export function criarCenaBatalha(canvas: HTMLCanvasElement, luta: BattleState, o: OpcoesCenaBatalha = {}): CenaBatalha {
  void carregarSprites();
  const meu = o.lado ?? "ataque";
  const aliados = idsDosAliados(luta, meu, o.aliados);
  const fundo = criarCache();
  const corpos = luta.unidades.map((u): Corpo => ({
    x: u.x, y: u.y, virado: u.lado === "defesa", andouMs: 0, golpeMs: 0, golpes: u.id, golpeAntes: u.golpeMs,
    poderMs: 0, quedaMs: u.caiu ? V.quedaMs : 0, doeuMs: 0, vidaAntes: u.vida, fraqueza: null,
  }));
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
      juntarParticulas(particulas, particulasDe(e, (id) => corpos[id] ?? { x: 0, y: 0 }));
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
            particulas.push({
              tipo: "grito", t: 0, dura: 1_100, texto: `${NOME_DO_PODER[e.especie]}!`,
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
      // battle.ts não avisa cada golpe; a recarga subir de repente quer dizer que ele acabou de bater.
      if (u.golpeMs > c.golpeAntes + 150 && !u.caiu) {
        c.golpeMs = V.golpeMs;
        c.golpes++;
      }
      c.golpeAntes = u.golpeMs;
      c.golpeMs = Math.max(0, c.golpeMs - dt);
      c.poderMs = Math.max(0, c.poderMs - dt);
      c.doeuMs = u.vida < c.vidaAntes - 0.5 ? 120 : Math.max(0, c.doeuMs - dt);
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
    g.fillStyle = noite ? "#39584a" : "#93c05a";
    g.fillRect(0, 0, w, h);
    g.fillStyle = noite ? "#33503f" : "#89b651";
    const faixa = 76 * vista.escala;
    for (let i = 0; i * faixa < Math.max(w, h); i += 2) {
      if (vista.girado) g.fillRect(0, i * faixa, w, faixa);
      else g.fillRect(i * faixa, 0, faixa, h);
    }
    const meio = paraTela(vista, CAMPO.largura / 2, CAMPO.altura / 2);
    const [rx, ry] = vista.girado ? [190, 250] : [290, 165];
    elipse(g, meio.x, meio.y, (rx + 12) * vista.escala, (ry + 12) * vista.escala, noite ? "#4d5142" : "#bfae62");
    elipse(g, meio.x, meio.y, rx * vista.escala, ry * vista.escala, noite ? "#5f594a" : "#d6b778");
    const s = Math.max(0.5, vista.escala);
    for (let i = 0; i < 70; i++) {
      const x = acaso(i) * w;
      const y = acaso(i + 500) * h;
      if (i % 9 === 0) pedra(g, x, y, s * 0.8);
      else {
        g.strokeStyle = noite ? "#4c7058" : "#6fa03f";
        g.lineWidth = 1.5;
        g.beginPath();
        for (const d of [-3, 0, 3]) {
          g.moveTo(x + d * s, y);
          g.lineTo(x + d * 1.8 * s, y - 6 * s);
        }
        g.stroke();
      }
    }
    // Árvores só na beirada de cima e no que sobrar em volta: nada tapa a luta.
    const passo = (luta.terreno === "floresta" ? 24 : 58) * s;
    const topo = paraTela(vista, vista.girado ? CAMPO.largura : 0, 0).y;
    for (let y = 26 * s; y <= Math.max(30 * s, topo - 30 * s); y += 26 * s) {
      for (let x = (y % 3) * 9; x < w + 20; x += passo) arvore(g, x + acaso(x + y) * 18, y + acaso(x) * 8, s * (0.75 + acaso(x * 3) * 0.35), noite, Math.round(x));
    }
    if (luta.terreno === "mel") {
      for (const [x, y] of [[250, 14], [470, 506], [650, 14]] as const) {
        const p = paraTela(vista, x, y);
        for (const [dy, r] of [[0, 15], [-9, 12], [-17, 8]] as const) elipse(g, p.x, p.y + dy * s, r * s, 7 * s, dy % 2 ? "#e0a030" : "#f2bc4a");
        elipse(g, p.x, p.y - 3 * s, 3.5 * s, 3.5 * s, "#5a3519");
      }
    }
  }

  function desenharUnidade(q: Tique, u: Unidade): void {
    const { ctx } = q;
    const c = corpos[u.id]!;
    if (u.caiu && c.quedaMs > V.quedaMs) return;
    if (u.oculto && u.lado !== meu) return;
    const e = vista.escala;
    const p = paraTela(vista, c.x, c.y);
    const altura = alturaDe(u);
    const raio = BALANCE.especies[u.especie].raio * e;
    const pose = unitPose(u);
    const venceu = luta.fim ? luta.fim.vencedor === u.lado : null;
    const quadro = quadroDoBicho(u, {
      andando: c.andouMs > 0, golpeando: c.golpeMs > 0, segundoGolpe: c.golpes % 2 === 1, usandoPoder: c.poderMs > 0, venceu,
    });

    let x = p.x;
    let y = p.y + raio * 0.6;
    let angulo = 0;
    let esticaX = 1;
    let esticaY = 1;
    let alfa = u.oculto ? 0.6 : 1;
    const ritmo = q.t / V.passoMs + u.id * 1.7;
    const lado = c.virado ? -1 : 1;

    if (u.caiu) {
      const k = c.quedaMs / V.quedaMs;
      x -= lado * k * 60 * e;
      y -= Math.abs(Math.sin(k * 8)) * 26 * e * (1 - k);
      angulo = -lado * Math.sin(Math.min(1, k * 2) * Math.PI) * 0.7;
      alfa = Math.min(1, (1 - k) * 2);
    } else if (venceu) {
      y -= q.calmo ? 0 : Math.abs(Math.sin(q.t / 170 + u.id)) * 14 * e;
    } else if (pose === "tonto" || pose === "atordoado") {
      angulo = q.calmo ? 0 : Math.sin(q.t / 120 + u.id) * 0.13;
    } else if (pose === "cochilo") {
      esticaY = 1 + Math.sin(q.t / 330) * 0.04;
    } else if (pose === "panico") {
      if (!q.calmo) x += Math.sin(q.t / 28 + u.id) * 2.5 * e;
      angulo = lado * 0.12;
    } else if (pose === "investida") {
      if (vista.girado) angulo = u.lado === "ataque" ? -lado * 0.5 : lado * 0.5;
    } else if (c.golpeMs > 0) {
      const bote = Math.sin((c.golpeMs / V.golpeMs) * Math.PI) * raio * 0.7;
      const alvo = u.alvo === null ? undefined : corpos[u.alvo];
      if (alvo && u.especie !== "coruja") {
        const a = paraTela(vista, alvo.x, alvo.y);
        const d = Math.hypot(a.x - p.x, a.y - p.y) || 1;
        x += ((a.x - p.x) / d) * bote;
        y += ((a.y - p.y) / d) * bote;
      }
    } else if (c.andouMs > 0 && !q.calmo) {
      y -= Math.abs(Math.sin(ritmo)) * 5 * e;
      angulo = Math.sin(ritmo) * 0.05;
    } else if (!q.calmo) {
      esticaY = 1 + Math.sin(q.t / 380 + u.id) * 0.018;
    }
    if (pose === "tosquiada") {
      // Sem lã, a ovelha encolhe de vergonha.
      esticaX *= 0.72;
      esticaY *= 0.9;
    }

    // Anel de time: cor E desenho diferentes, para quem não distingue azul de vermelho.
    if (!u.caiu) {
      const doTime = u.lado !== meu ? "rival" : aliados.has(u.id) ? "aliado" : "jogador";
      ctx.strokeStyle = VISUAL.cor[doTime];
      ctx.fillStyle = `${VISUAL.cor[doTime]}55`;
      ctx.lineWidth = Math.max(1.5, 3 * e);
      ctx.setLineDash(doTime === "rival" ? [6 * e, 4 * e] : []);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + raio * 0.6, raio * 1.15, raio * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      if (u.uivoMs > 0) elipse(ctx, p.x, p.y + raio * 0.6, raio * 1.5, raio * 0.65, `${COR_ESPECIE.lobo}70`);
      if (u.lado === meu && u.especie === destaque) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        const r = raio * (1.45 + Math.sin(q.t / 140) * 0.18);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + raio * 0.6, r, r * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (noAr(u)) y -= V.voo * e + (q.calmo ? 0 : Math.sin(q.t / 150 + u.id) * 4 * e);

    desenharBicho(ctx, u.especie, quadro, x, y, {
      altura, densidade: q.densidade, virado: c.virado, angulo, esticaX, esticaY, alfa: c.doeuMs > 0 ? alfa * 0.65 : alfa,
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
    if (u.vida < u.vidaMax && !luta.fim) {
      barra(ctx, x, cabeca - 8, Math.max(22, raio * 1.9), u.vida / u.vidaMax, u.lado === meu ? "#6fd34a" : "#ff5a48");
    }
  }

  /** Onde fica o topo da cabeça na tela, para a ponta do balão. */
  function cabecaDe(u: Unidade): { x: number; y: number } {
    const c = corpos[u.id]!;
    const p = paraTela(vista, c.x, c.y);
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
        cenario.push({ y: p.y + 18 * vista.escala, pintar: () => moita(ctx, p.x, p.y + 18 * vista.escala, vista.escala * 1.2, luta.diaOuNoite === "noite") });
      }
    }
    if (luta.palicada > 0) {
      const parte = luta.palicada / BALANCE.batalha.palicadaVida;
      cenario.push({ y: vista.girado ? paraTela(vista, 590, 0).y : -1, pintar: () => desenharPalicada(ctx, vista, parte) });
    }
    for (const u of luta.unidades) {
      const c = corpos[u.id]!;
      cenario.push({ y: paraTela(vista, c.x, c.y).y + (noAr(u) ? 10_000 : 0), pintar: () => desenharUnidade(q, u) });
    }
    cenario.sort((a, b) => a.y - b.y);
    for (const item of cenario) item.pintar();

    if (luta.diaOuNoite === "noite") {
      ctx.fillStyle = "#141a4a26";
      ctx.fillRect(-10, -10, q.largura + 20, q.altura + 20);
    }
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
      const p = paraTela(vista, c.x, c.y);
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

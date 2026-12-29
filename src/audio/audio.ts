/**
 * Toca os sons de sons.ts e a trilha de musica.ts com Web Audio. Nada é baixado: tudo é sintetizado na hora.
 *
 *   import { audio } from "../audio/audio";
 *   audio.ligarNoPrimeiroToque();      // uma vez, em main.tsx
 *   audio.especie("galinha");
 *   audio.efeito("construcao");
 *   audio.alternarMudo();              // botão de efeitos; a escolha fica salva no aparelho
 *
 *   audio.musica("aldeia");            // troca de faixa com fade; repetir a mesma não recomeça
 *   audio.intensidade(3);              // camadas da batalha, de 1 a 4
 *   audio.motivo("lobo");              // abaixa a música e toca o motivo do herói
 *   audio.fimDeLuta("vitoria");
 *   audio.alternarMudoMusica();
 *
 * Navegador só libera som depois de um toque ou tecla. Antes disso (ou sem Web Audio) as chamadas
 * não dão erro: efeito se perde, e a música pedida começa quando o som liberar.
 */
import type { AjudanteId, SpeciesId } from "../core/game";
import type { VilaoId } from "../core/viloes";
import { criarInstrumentos, type Instrumento, type InstrumentoId } from "./instrumentos";
import {
  FINS, lerSecao, MOTIVOS, MUSICAS, TOQUES, VOLUME_MUSICA,
  type FimId, type MusicaId, type NotaDaMusica, type Secao, type ToqueId,
} from "./musica";
import { ESPERA_MS, SONS_AJUDANTE, SONS_EFEITO, SONS_ESPECIE, SONS_VILAO, VOLUME_GERAL, type EfeitoId, type Nota, type Som } from "./sons";

const CHAVE = "warbaridade:mudo";
const CHAVE_MUSICA = "warbaridade:mudo-musica";
/** Só estes segundos de música ficam agendados: criar uma faixa inteira de uma vez engasga celular fraco. */
const ADIANTE = 1.6;
const DE_QUANTO_EM_QUANTO_MS = 250;
/** Teto de notas de efeito novas por janela: o throttle por chave sozinho deixa passar centenas por segundo se várias chaves disparam juntas. O clique nunca é cortado. */
const VOZES_MAX = 32;
const JANELA_VOZES_MS = 500;
const QUASE_ZERO = 0.0001;

function lerMudo(chave: string): boolean {
  try {
    return globalThis.localStorage?.getItem(chave) === "1";
  } catch {
    return false; // navegação privada pode bloquear o armazenamento
  }
}

function guardarMudo(chave: string, mudo: boolean): void {
  try {
    globalThis.localStorage?.setItem(chave, mudo ? "1" : "0");
  } catch { /* sem armazenamento: vale só até fechar */ }
}

const lidas = new Map<Secao, ReturnType<typeof lerSecao>>();
function ler(secao: Secao): ReturnType<typeof lerSecao> {
  let lida = lidas.get(secao);
  if (!lida) lidas.set(secao, lida = lerSecao(secao));
  return lida;
}

interface FaixaTocando {
  id: MusicaId;
  bus: GainNode;
  camadas: GainNode[];
  /** Null com o contexto suspenso: o relógio não acorda à toa nem agenda nota. */
  relogio: ReturnType<typeof setInterval> | null;
  /** Qual seção vem agora, qual nota dela, e quando ela começou. */
  secao: number;
  nota: number;
  inicio: number;
}

export class Audio {
  #ctx: AudioContext | null = null;
  #saida: GainNode | null = null;
  #chiado: AudioBuffer | null = null;
  #mudo = lerMudo(CHAVE);
  #ultimo = new Map<string, number>();
  /** Janela fixa do teto de vozes (#tocar), no relógio do áudio. */
  #janelaVozes = -Infinity;
  #vozes = 0;
  #ouvintes = new Set<(mudo: boolean) => void>();

  /** Música: volume e mudo em `#saidaMusica`; `#fundo` é a faixa, que abaixa quando um bicho fala. */
  #saidaMusica: GainNode | null = null;
  #fundo: GainNode | null = null;
  #instrumentos: Record<InstrumentoId, Instrumento> | null = null;
  #mudoMusica = lerMudo(CHAVE_MUSICA);
  #ouvintesMusica = new Set<(mudo: boolean) => void>();
  #pedida: MusicaId | null = null;
  #tocando: FaixaTocando | null = null;
  #intensidade = 1;
  /** Até quando vitória ou derrota ainda toca: a próxima faixa espera. */
  #ocupadaAte = 0;
  #abaixadaAte = 0;

  get mudo(): boolean {
    return this.#mudo;
  }

  /** Chame dentro de um toque ou tecla. Pode chamar quantas vezes quiser. */
  ligar(): void {
    if (this.#ctx) {
      // No iPhone o estado também pode ser "interrupted" (ligação, troca de app).
      if (this.#ctx.state !== "running") void this.#ctx.resume().catch(() => {});
      return;
    }
    if (typeof AudioContext === "undefined") return;
    try {
      const ctx = new AudioContext();
      const saida = ctx.createGain();
      saida.gain.value = this.#mudo ? 0 : VOLUME_GERAL;
      const limite = ctx.createDynamicsCompressor(); // segura o volume quando muitos sons se juntam
      saida.connect(limite).connect(ctx.destination);
      const saidaMusica = ctx.createGain();
      saidaMusica.gain.value = this.#mudoMusica ? 0 : VOLUME_MUSICA;
      const limiteMusica = ctx.createDynamicsCompressor(); // separado: a música não pode abaixar os efeitos
      limiteMusica.threshold.value = -14;
      limiteMusica.ratio.value = 6;
      saidaMusica.connect(limiteMusica).connect(ctx.destination);
      const fundo = ctx.createGain();
      fundo.connect(saidaMusica);
      const chiado = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const dados = chiado.getChannelData(0);
      for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
      this.#ctx = ctx;
      this.#saida = saida;
      this.#chiado = chiado;
      this.#saidaMusica = saidaMusica;
      this.#fundo = fundo;
      this.#instrumentos = criarInstrumentos(ctx, chiado);
      // Suspender/retomar (aba oculta, interrupção do iPhone) pausa e religa o agendamento da música.
      ctx.onstatechange = () => this.#aoMudarEstado();
      this.#comecar();
      if (ctx.state !== "running") void ctx.resume().catch(() => {});
    } catch {
      this.#ctx = null;
    }
  }

  /** Liga o som no primeiro toque ou tecla e religa quando o app volta. Devolve quem desfaz. */
  ligarNoPrimeiroToque(alvo: EventTarget = window): () => void {
    const ligar = () => this.ligar();
    // touchend/pointerup: o Safari não aceita o começo do toque como gesto.
    const eventos = ["pointerup", "touchend", "keydown"];
    for (const e of eventos) alvo.addEventListener(e, ligar, { passive: true });
    // Trocou de aba ou apagou a tela: o jogo se cala.
    const pagina = globalThis.document;
    const esconder = () => {
      if (!this.#ctx) return;
      void (pagina.hidden ? this.#ctx.suspend() : this.#ctx.resume()).catch(() => {});
    };
    pagina?.addEventListener("visibilitychange", esconder);
    return () => {
      for (const e of eventos) alvo.removeEventListener(e, ligar);
      pagina?.removeEventListener("visibilitychange", esconder);
    };
  }

  definirMudo(mudo: boolean): void {
    if (mudo === this.#mudo) return;
    this.#mudo = mudo;
    guardarMudo(CHAVE, mudo);
    if (this.#ctx && this.#saida) {
      this.#saida.gain.setTargetAtTime(mudo ? 0 : VOLUME_GERAL, this.#ctx.currentTime, 0.02);
    }
    for (const avisar of this.#ouvintes) avisar(mudo);
  }

  /** Devolve o estado novo: true = mudo. */
  alternarMudo(): boolean {
    this.definirMudo(!this.#mudo);
    return this.#mudo;
  }

  /** Para o botão de som acompanhar o estado (serve de `subscribe` no useSyncExternalStore). */
  aoMudarMudo = (avisar: (mudo: boolean) => void): (() => void) => {
    this.#ouvintes.add(avisar);
    return () => void this.#ouvintes.delete(avisar);
  };

  /** Som-assinatura de um herói ou de um vilão. Devolve true se tocou. */
  especie(id: SpeciesId | VilaoId): boolean {
    return this.#tocar(`especie:${id}`, { ...SONS_ESPECIE, ...SONS_VILAO }[id], ESPERA_MS.especie);
  }

  /** Som-assinatura de um ajudante, quando a pessoa toca nele na vila. */
  ajudante(id: AjudanteId): boolean {
    return this.#tocar(`ajudante:${id}`, SONS_AJUDANTE[id], ESPERA_MS.especie);
  }

  efeito(id: EfeitoId): boolean {
    return this.#tocar(id, SONS_EFEITO[id], ESPERA_MS[id] ?? ESPERA_MS.padrao);
  }

  #tocar(chave: string, som: Som, esperaMs: number): boolean {
    const ctx = this.#ctx;
    if (!ctx || this.#mudo || ctx.state !== "running") return false;
    const agora = ctx.currentTime * 1_000;
    if (agora - (this.#ultimo.get(chave) ?? -Infinity) < esperaMs) return false;
    // Teto global de notas novas: sem isto, chaves diferentes juntas passam do throttle uma da outra.
    // Rejeitado não marca #ultimo, então o som pode tocar quando a janela virar; o clique nunca é cortado.
    if (agora - this.#janelaVozes >= JANELA_VOZES_MS) {
      this.#janelaVozes = agora;
      this.#vozes = 0;
    }
    if (chave !== "clique" && this.#vozes + som.length > VOZES_MAX) return false;
    this.#ultimo.set(chave, agora);
    this.#vozes += som.length;
    if (chave !== "clique") this.#abaixar(0.6, ctx.currentTime + 0.4);
    for (const nota of som) this.#nota(ctx, nota);
    return true;
  }

  // ───────────────────────────── Música ─────────────────────────────

  get musicaMuda(): boolean {
    return this.#mudoMusica;
  }

  definirMudoMusica(mudo: boolean): void {
    if (mudo === this.#mudoMusica) return;
    this.#mudoMusica = mudo;
    guardarMudo(CHAVE_MUSICA, mudo);
    if (this.#ctx) this.#saidaMusica!.gain.setTargetAtTime(mudo ? 0 : VOLUME_MUSICA, this.#ctx.currentTime, 0.05);
    if (mudo) this.#parar(0.05);
    else this.#comecar();
    for (const avisar of this.#ouvintesMusica) avisar(mudo);
  }

  alternarMudoMusica(): boolean {
    this.definirMudoMusica(!this.#mudoMusica);
    return this.#mudoMusica;
  }

  aoMudarMudoMusica = (avisar: (mudo: boolean) => void): (() => void) => {
    this.#ouvintesMusica.add(avisar);
    return () => void this.#ouvintesMusica.delete(avisar);
  };

  /** A faixa que está tocando, ou que vai tocar quando o som liberar. */
  get faixa(): MusicaId | null {
    return this.#pedida;
  }

  musica(id: MusicaId): void {
    if (id === this.#pedida) return;
    this.#pedida = id;
    if (id === "batalha") this.#intensidade = 1;
    this.#parar(0.15);
    this.#comecar();
  }

  pararMusica(): void {
    this.#pedida = null;
    this.#parar(0.15);
  }

  /** Camadas da batalha: tambores, cordas, coro e ária. */
  intensidade(n: 1 | 2 | 3 | 4): void {
    this.#intensidade = n;
    if (this.#tocando?.id !== "batalha") return;
    this.#tocando.camadas.forEach((g, i) => g.gain.setTargetAtTime(i < n ? 1 : 0, this.#ctx!.currentTime, 0.25));
  }

  /** Fecha a batalha no fim do compasso e toca a vitória ou a derrota. Com a música muda, vai o efeito curto. */
  fimDeLuta(id: FimId): void {
    const luta = this.#tocando?.id === "batalha" ? this.#tocando : null;
    this.#pedida = null;
    if (this.#mudoMusica) return void this.efeito(id);
    if (!this.#ctx) return;
    const agora = this.#ctx.currentTime;
    let comeca = agora + 0.05;
    if (luta) {
      const { compasso } = ler(MUSICAS.batalha.secoes[0]!);
      const passou = Math.max(0, agora - luta.inicio) % compasso;
      comeca = agora + compasso - passou;
    }
    this.#parar(0.04, comeca);
    this.#ocupadaAte = this.#tocarPorCima(FINS[id].secoes, comeca);
  }

  /** O motivo do herói: a música abaixa e volta quando ele acaba. */
  motivo(heroi: SpeciesId): void {
    const fim = this.#porCima(MOTIVOS[heroi].secoes);
    if (fim) this.#abaixar(0.3, fim);
  }

  toque(id: ToqueId): void {
    const fim = this.#porCima(TOQUES[id].secoes);
    if (fim) this.#abaixar(0.6, fim);
  }

  #porCima(secoes: readonly Secao[]): number {
    return !this.#ctx || this.#mudoMusica || this.#ctx.state !== "running" ? 0 : this.#tocarPorCima(secoes, this.#ctx.currentTime + 0.05);
  }

  /** Agenda tudo de uma vez (são trechos curtos) e devolve quando acaba. */
  #tocarPorCima(secoes: readonly Secao[], inicio: number): number {
    let t = inicio;
    for (const secao of secoes) {
      const { notas, dura } = ler(secao);
      for (const n of notas) this.#instrumentos![n.inst](t + n.t, n.hz, n.d, n.vol, this.#saidaMusica!);
      t += dura;
    }
    return t;
  }

  #abaixar(para: number, ate: number): void {
    const agora = this.#ctx!.currentTime;
    if (ate <= this.#abaixadaAte) return; // já está baixa por mais tempo
    this.#abaixadaAte = ate;
    const g = this.#fundo!.gain;
    g.cancelScheduledValues(agora);
    g.setTargetAtTime(para, agora, 0.05);
    g.setTargetAtTime(1, ate, 0.3);
  }

  #comecar(): void {
    const ctx = this.#ctx;
    const id = this.#pedida;
    if (!ctx || !id || this.#mudoMusica || this.#tocando) return;
    const bus = ctx.createGain();
    bus.connect(this.#fundo!);
    const camadas = [1, 2, 3, 4].map((n) => {
      const g = ctx.createGain();
      g.gain.value = id !== "batalha" || n <= this.#intensidade ? 1 : 0;
      g.connect(bus);
      return g;
    });
    const inicio = Math.max(ctx.currentTime + 0.25, this.#ocupadaAte);
    bus.gain.setValueAtTime(0, inicio - 0.05);
    bus.gain.linearRampToValueAtTime(1, inicio + 0.3);
    const f: FaixaTocando = { id, bus, camadas, secao: 0, nota: 0, inicio, relogio: null };
    this.#tocando = f;
    // Com o contexto suspenso, quem liga o relógio (e agenda) é a volta a "running" (#aoMudarEstado).
    if (ctx.state === "running") this.#ligarRelogio(f);
  }

  #agendar(f: FaixaTocando): void {
    const ctx = this.#ctx;
    // Sem o que tocar (contexto suspenso/interrompido ou faixa já parada), o relógio se aposenta:
    // o currentTime fica congelado, então nada se perde — a volta a "running" reagenda daqui.
    if (!ctx || this.#tocando !== f || ctx.state !== "running") {
      this.#pausarRelogio(f);
      return;
    }
    const { secoes, repeteDe } = MUSICAS[f.id];
    const ate = ctx.currentTime + ADIANTE;
    for (;;) {
      const { notas, dura } = ler(secoes[f.secao]!);
      for (; f.nota < notas.length; f.nota++) {
        const n: NotaDaMusica = notas[f.nota]!;
        if (f.inicio + n.t > ate) return;
        // Celular que travou não toca as notas atrasadas todas juntas.
        if (f.inicio + n.t > ctx.currentTime) this.#instrumentos![n.inst](f.inicio + n.t, n.hz, n.d, n.vol, f.camadas[n.camada - 1]!);
      }
      if (f.inicio + dura > ate) return;
      f.inicio += dura;
      f.nota = 0;
      f.secao = f.secao + 1 < secoes.length ? f.secao + 1 : repeteDe;
    }
  }

  /** O contexto voltou a tocar (ou parou): religa ou aposenta só o relógio, sem trocar a faixa. */
  #aoMudarEstado(): void {
    const f = this.#tocando;
    if (!f || !this.#ctx) return;
    if (this.#ctx.state === "running") this.#ligarRelogio(f);
    else this.#pausarRelogio(f);
  }

  #ligarRelogio(f: FaixaTocando): void {
    if (f.relogio || this.#tocando !== f) return;
    f.relogio = setInterval(() => this.#agendar(f), DE_QUANTO_EM_QUANTO_MS);
    this.#agendar(f);
  }

  #pausarRelogio(f: FaixaTocando): void {
    const relogio = f.relogio;
    if (!relogio) return;
    clearInterval(relogio);
    f.relogio = null;
  }

  /** Some em mais ou menos três vezes `some`, a partir de `quando`. */
  #parar(some: number, quando = 0): void {
    const f = this.#tocando;
    if (!f) return;
    this.#tocando = null;
    this.#pausarRelogio(f);
    const inicio = Math.max(quando, this.#ctx!.currentTime);
    f.bus.gain.cancelScheduledValues(inicio);
    f.bus.gain.setTargetAtTime(0, inicio, some);
    // Pelo relógio do áudio, e não por setTimeout: a aba pode estar escondida.
    const fim = this.#ctx!.createConstantSource();
    fim.onended = () => f.bus.disconnect();
    fim.start(inicio);
    fim.stop(inicio + some * 6);
  }

  #nota(ctx: AudioContext, n: Nota): void {
    const inicio = ctx.currentTime + 0.005 + (n.em ?? 0);
    const fim = inicio + n.dura;
    const extras: OscillatorNode[] = [];

    let fonte: OscillatorNode | AudioBufferSourceNode;
    if (n.onda === "ruido") {
      const chiado = ctx.createBufferSource();
      chiado.buffer = this.#chiado;
      chiado.loop = true;
      fonte = chiado;
    } else {
      const osc = ctx.createOscillator();
      osc.type = n.onda;
      (n.curva ?? [[0, 440]]).forEach(([t, hz], i) => {
        if (i === 0) osc.frequency.setValueAtTime(hz, inicio);
        else osc.frequency.exponentialRampToValueAtTime(hz, inicio + t);
      });
      if (n.vibrato) extras.push(this.#balanco(ctx, "sine", n.vibrato[0], n.vibrato[1], osc.frequency));
      fonte = osc;
    }

    let ponta: AudioNode = fonte;
    if (n.filtro) {
      const filtro = ctx.createBiquadFilter();
      filtro.type = n.filtro[0];
      filtro.frequency.value = n.filtro[1];
      filtro.Q.value = n.filtro[2] ?? 1;
      ponta = ponta.connect(filtro);
    }
    if (n.tremor) {
      const porta = ctx.createGain();
      porta.gain.value = 0.55;
      extras.push(this.#balanco(ctx, "square", n.tremor, 0.45, porta.gain));
      ponta = ponta.connect(porta);
    }

    const volume = ctx.createGain();
    const ataque = Math.min(0.02, n.dura * 0.25);
    volume.gain.setValueAtTime(QUASE_ZERO, inicio);
    volume.gain.exponentialRampToValueAtTime(n.volume, inicio + ataque);
    volume.gain.setValueAtTime(n.volume, inicio + n.dura * 0.6);
    volume.gain.exponentialRampToValueAtTime(QUASE_ZERO, fim);
    ponta.connect(volume).connect(this.#saida!);

    for (const no of [fonte, ...extras]) {
      no.start(inicio);
      no.stop(fim + 0.02);
    }
    fonte.onended = () => volume.disconnect();
  }

  #balanco(ctx: AudioContext, tipo: OscillatorType, vezes: number, quanto: number, alvo: AudioParam): OscillatorNode {
    const osc = ctx.createOscillator();
    const forca = ctx.createGain();
    osc.type = tipo;
    osc.frequency.value = vezes;
    forca.gain.value = quanto;
    osc.connect(forca).connect(alvo);
    return osc;
  }
}

/** O jogo inteiro usa este: um contexto de áudio só, um mudo só. */
export const audio = new Audio();

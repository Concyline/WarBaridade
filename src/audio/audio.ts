/**
 * Toca os sons de sons.ts com Web Audio. Nada é baixado: tudo é sintetizado na hora.
 *
 *   import { audio } from "../audio/audio";
 *   audio.ligarNoPrimeiroToque();      // uma vez, em main.tsx
 *   audio.especie("galinha");
 *   audio.efeito("construcao");
 *   audio.alternarMudo();              // botão de som; a escolha fica salva no aparelho
 *
 * Navegador só libera som depois de um toque ou tecla. Antes disso (ou sem Web Audio) as chamadas
 * não fazem nada e não dão erro.
 */
import type { SpeciesId } from "../core/game";
import { ESPERA_MS, SONS_EFEITO, SONS_ESPECIE, VOLUME_GERAL, type EfeitoId, type Nota, type Som } from "./sons";

const CHAVE = "warbaridade:mudo";
const QUASE_ZERO = 0.0001;

function lerMudo(): boolean {
  try {
    return globalThis.localStorage?.getItem(CHAVE) === "1";
  } catch {
    return false; // navegação privada pode bloquear o armazenamento
  }
}

export class Audio {
  #ctx: AudioContext | null = null;
  #saida: GainNode | null = null;
  #chiado: AudioBuffer | null = null;
  #mudo = lerMudo();
  #ultimo = new Map<string, number>();
  #ouvintes = new Set<(mudo: boolean) => void>();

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
      const chiado = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const dados = chiado.getChannelData(0);
      for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
      this.#ctx = ctx;
      this.#saida = saida;
      this.#chiado = chiado;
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
    return () => {
      for (const e of eventos) alvo.removeEventListener(e, ligar);
    };
  }

  definirMudo(mudo: boolean): void {
    if (mudo === this.#mudo) return;
    this.#mudo = mudo;
    try {
      globalThis.localStorage?.setItem(CHAVE, mudo ? "1" : "0");
    } catch { /* sem armazenamento: vale só até fechar */ }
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

  /** Som-assinatura. Devolve true se tocou. */
  especie(id: SpeciesId): boolean {
    return this.#tocar(`especie:${id}`, SONS_ESPECIE[id], ESPERA_MS.especie);
  }

  efeito(id: EfeitoId): boolean {
    return this.#tocar(id, SONS_EFEITO[id], ESPERA_MS[id] ?? ESPERA_MS.padrao);
  }

  #tocar(chave: string, som: Som, esperaMs: number): boolean {
    const ctx = this.#ctx;
    if (!ctx || this.#mudo || ctx.state !== "running") return false;
    const agora = ctx.currentTime * 1_000;
    if (agora - (this.#ultimo.get(chave) ?? -Infinity) < esperaMs) return false;
    this.#ultimo.set(chave, agora);
    for (const nota of som) this.#nota(ctx, nota);
    return true;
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

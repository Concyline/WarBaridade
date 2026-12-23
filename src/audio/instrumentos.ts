/**
 * Os instrumentos da trilha (docs/TRILHA-SONORA.md), portados de docs/trilha-maquete.html sem mudar o som.
 * Cada um recebe (início, Hz, duração em segundos, volume, saída) e se desliga sozinho. Quem toca é audio.ts.
 */
export type InstrumentoId =
  | "coro" | "coroO" | "coroHa" | "coroAzedo" | "soprano" | "kazoo" | "flauta" | "pianoBrinquedo" | "glock" | "sino"
  | "tuba" | "metal" | "trombone" | "pizz" | "cravo" | "timpano" | "rufo" | "caixa"
  | "galinha" | "ovelha" | "uivo" | "bocejo" | "bonk" | "prrt";
export type Instrumento = (t: number, f: number, d: number, v: number, saida: AudioNode) => void;

const Q0 = 0.0001;
type Vogal = "a" | "o" | "u";
const VOGAIS: Record<Vogal, readonly number[]> = { a: [800, 1150, 2900], o: [450, 800, 2830], u: [325, 700, 2530] };

/** `ruido` é um chiado de 1 segundo, tocado em volta. */
export function criarInstrumentos(ctx: BaseAudioContext, ruido: AudioBuffer): Record<InstrumentoId, Instrumento> {
  const osc = (tipo: OscillatorType, f: number) => { const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = f; return o; };
  const ganho = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filtro = (tipo: BiquadFilterType, f: number, q = 1, g = 0) => {
    const b = ctx.createBiquadFilter();
    b.type = tipo;
    b.frequency.value = f;
    b.Q.value = q;
    b.gain.value = g;
    return b;
  };
  const fonteRuido = () => { const s = ctx.createBufferSource(); s.buffer = ruido; s.loop = true; return s; };

  /** Sobe em `a`, segura até `d`, some em `r`. Devolve quando acaba. */
  function envelope(p: AudioParam, t: number, v: number, a: number, d: number, r: number): number {
    const segura = Math.max(a, d);
    p.setValueAtTime(Q0, t);
    p.exponentialRampToValueAtTime(v, t + a);
    p.setValueAtTime(v, t + segura);
    p.exponentialRampToValueAtTime(Q0, t + segura + r);
    return t + segura + r + 0.05;
  }
  /** Começa no máximo e cai. */
  function batida(p: AudioParam, t: number, v: number, cai: number): number {
    p.setValueAtTime(v, t);
    p.exponentialRampToValueAtTime(Q0, t + cai);
    return t + cai + 0.05;
  }
  function tocar(nos: readonly AudioScheduledSourceNode[], t: number, fim: number, apagar: AudioNode): void {
    for (const n of nos) {
      n.start(t);
      n.stop(fim);
    }
    nos[0]!.onended = () => apagar.disconnect();
  }
  function vibrato(t: number, vezes: number, cents: number, alvos: readonly OscillatorNode[], atraso = 0): OscillatorNode {
    const lfo = osc("sine", vezes);
    const forca = ganho(0);
    forca.gain.setValueAtTime(0, t);
    forca.gain.linearRampToValueAtTime(cents, t + atraso + 0.15);
    lfo.connect(forca);
    for (const a of alvos) forca.connect(a.detune);
    return lfo;
  }
  function parciais(t: number, f: number, v: number, saida: AudioNode, lista: ReadonlyArray<readonly [number, number, number]>): void {
    const vol = ganho(1);
    vol.connect(saida);
    const nos: OscillatorNode[] = [];
    let fimTotal = t;
    for (const [mult, peso, cai] of lista) {
      const g = ganho(0);
      fimTotal = Math.max(fimTotal, batida(g.gain, t, v * peso, cai));
      const o = osc("sine", f * mult);
      o.connect(g).connect(vol);
      nos.push(o);
    }
    tocar(nos, t, fimTotal, vol);
  }
  function grito(t: number, curva: ReadonlyArray<readonly [number, number]>, d: number, v: number, saida: AudioNode, tremido = 0): void {
    const vol = ganho(0), bp = filtro("bandpass", 1600, 2);
    bp.connect(vol).connect(saida);
    const fim = envelope(vol.gain, t, v, 0.01, d * 0.7, d * 0.3);
    const a = osc("square", curva[0]![1]);
    curva.forEach(([em, f], i) => i === 0 ? a.frequency.setValueAtTime(f, t) : a.frequency.exponentialRampToValueAtTime(f, t + em));
    a.connect(bp);
    const nos = [a];
    if (tremido) nos.push(vibrato(t, tremido, 140, [a]));
    tocar(nos, t, fim, vol);
  }
  /** Coro: três vozes levemente desafinadas passando pelos formantes de uma vogal. */
  function voz(t: number, f: number, d: number, v: number, saida: AudioNode, vogal: Vogal, desafino = 7, ataque = 0.18, solta = 0.35): void {
    const vol = ganho(0), mistura = ganho(3.2);
    VOGAIS[vogal].forEach((ff, i) => {
      const bp = filtro("bandpass", ff, i === 0 ? 6 : 10);
      mistura.connect(bp).connect(ganho([1, 0.6, 0.25][i]!)).connect(vol);
    });
    vol.connect(saida);
    const fim = envelope(vol.gain, t, v, ataque, d, solta);
    const vozes = [-desafino, 0, desafino].map((c) => { const o = osc("sawtooth", f); o.detune.value = c; o.connect(mistura); return o; });
    tocar([...vozes, vibrato(t, 5.2, 14, vozes)], t, fim, vol);
  }

  const instrumentos: Record<InstrumentoId, Instrumento> = {
    coro: (t, f, d, v, saida) => voz(t, f, d, v, saida, "a"),
    coroO: (t, f, d, v, saida) => voz(t, f, d, v, saida, "o"),
    coroHa: (t, f, d, v, saida) => voz(t, f, Math.min(d, 0.12), v, saida, "a", 9, 0.015, 0.14),
    coroAzedo: (t, f, d, v, saida) => voz(t, f, d, v, saida, "o", 38),

    /** Soprano: voz de ópera com vibrato que chega um pouco depois. */
    soprano(t, f, d, v, saida) {
      const vol = ganho(0), forma = filtro("peaking", 1100, 1.5, 9), suave = filtro("lowpass", 3800);
      forma.connect(suave).connect(vol).connect(saida);
      const fim = envelope(vol.gain, t, v, 0.08, d, 0.25);
      const a = osc("triangle", f), b = osc("sine", f * 2), bv = ganho(0.18);
      a.connect(forma); b.connect(bv).connect(forma);
      tocar([a, b, vibrato(t, 6, 28, [a, b], 0.2)], t, fim, vol);
    },
    kazoo(t, f, d, v, saida) {
      const vol = ganho(0), passa = filtro("highpass", 300), nariz = filtro("peaking", 1500, 2, 12), topo = filtro("lowpass", 3600);
      passa.connect(nariz).connect(topo).connect(vol).connect(saida);
      const fim = envelope(vol.gain, t, v, 0.02, d * 0.92, 0.06);
      const a = osc("sawtooth", f), b = osc("square", f * 1.003), bv = ganho(0.3);
      a.connect(passa); b.connect(bv).connect(passa);
      tocar([a, b, vibrato(t, 5, 16, [a, b])], t, fim, vol);
    },
    flauta(t, f, d, v, saida) {
      const vol = ganho(0);
      vol.connect(saida);
      const fim = envelope(vol.gain, t, v, 0.04, d * 0.9, 0.08);
      const a = osc("sine", f), b = osc("triangle", f), bv = ganho(0.25);
      const sopro = fonteRuido(), bp = filtro("bandpass", f * 2, 4), sv = ganho(0.05);
      a.connect(vol); b.connect(bv).connect(vol); sopro.connect(bp).connect(sv).connect(vol);
      tocar([a, b, sopro, vibrato(t, 5, 9, [a, b], 0.15)], t, fim, vol);
    },
    /** Parciais desafinadas + queda rápida = brinquedo. */
    pianoBrinquedo(t, f, d, v, saida) { parciais(t, f, v, saida, [[1, 1, 0.55], [3.01, 0.3, 0.25], [5.2, 0.12, 0.12]]); },
    glock(t, f, d, v, saida) { parciais(t, f, v, saida, [[1, 1, 1.2], [2.76, 0.25, 0.5], [5.4, 0.1, 0.25]]); },
    sino(t, f, d, v, saida) { parciais(t, f, v, saida, [[1, 1, 3.5], [2.4, 0.4, 2.5], [3, 0.3, 2], [4.2, 0.18, 1.5]]); },
    tuba(t, f, d, v, saida) {
      const vol = ganho(0), lp = filtro("lowpass", 250, 2);
      lp.connect(vol).connect(saida);
      lp.frequency.setValueAtTime(220, t);
      lp.frequency.exponentialRampToValueAtTime(650, t + 0.05);
      lp.frequency.exponentialRampToValueAtTime(380, t + 0.2);
      const fim = envelope(vol.gain, t, v, 0.03, d * 0.85, 0.08);
      const a = osc("sawtooth", f), b = osc("sine", f), bv = ganho(0.6);
      a.connect(lp); b.connect(bv).connect(vol);
      tocar([a, b], t, fim, vol);
    },
    metal(t, f, d, v, saida) {
      const vol = ganho(0), lp = filtro("lowpass", 400, 1.5);
      lp.connect(vol).connect(saida);
      lp.frequency.setValueAtTime(400, t);
      lp.frequency.exponentialRampToValueAtTime(2600, t + 0.07);
      lp.frequency.exponentialRampToValueAtTime(1500, t + 0.3);
      const fim = envelope(vol.gain, t, v, 0.04, d * 0.9, 0.1);
      const vozes = [-6, 6].map((c) => { const o = osc("sawtooth", f); o.detune.value = c; o.connect(lp); return o; });
      tocar([...vozes, vibrato(t, 5.5, 10, vozes, 0.3)], t, fim, vol);
    },
    /** Trombone triste: "uá" vem do filtro abrindo e fechando. */
    trombone(t, f, d, v, saida) {
      const vol = ganho(0), lp = filtro("lowpass", 800, 4);
      lp.connect(vol).connect(saida);
      const wah = osc("sine", 2.4), wv = ganho(550);
      wah.connect(wv).connect(lp.frequency);
      const fim = envelope(vol.gain, t, v, 0.05, d * 0.9, 0.2);
      const a = osc("sawtooth", f);
      a.frequency.setValueAtTime(f, t);
      a.frequency.linearRampToValueAtTime(f * 0.97, t + d);
      a.connect(lp);
      const nos: OscillatorNode[] = [a, wah];
      if (d > 1) nos.push(vibrato(t, 6, 45, [a], 0.4));
      tocar(nos, t, fim, vol);
    },
    pizz(t, f, d, v, saida) {
      const vol = ganho(0), lp = filtro("lowpass", 2400);
      lp.connect(vol).connect(saida);
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(400, t + 0.25);
      const fim = batida(vol.gain, t, v, 0.32);
      const a = osc("triangle", f), b = osc("sawtooth", f), bv = ganho(0.35);
      a.connect(lp); b.connect(bv).connect(lp);
      tocar([a, b], t, fim, vol);
    },
    cravo(t, f, d, v, saida) {
      const vol = ganho(0), hp = filtro("highpass", 500), lp = filtro("lowpass", 4200);
      hp.connect(lp).connect(vol).connect(saida);
      const fim = batida(vol.gain, t, v, 0.45);
      const a = osc("sawtooth", f), b = osc("square", f * 2), bv = ganho(0.12);
      a.connect(hp); b.connect(bv).connect(hp);
      tocar([a, b], t, fim, vol);
    },
    timpano(t, f, d, v, saida) {
      const vol = ganho(0);
      vol.connect(saida);
      const fim = batida(vol.gain, t, v, d > 0 && d < 1.4 ? d : 1.4); // d curto = batida do rufo
      const a = osc("sine", f * 1.4);
      a.frequency.setValueAtTime(f * 1.4, t);
      a.frequency.exponentialRampToValueAtTime(f, t + 0.08);
      const pancada = fonteRuido(), lp = filtro("lowpass", 320), pv = ganho(0);
      batida(pv.gain, t, v * 0.5, 0.15);
      a.connect(vol); pancada.connect(lp).connect(pv).connect(saida);
      tocar([a, pancada], t, fim, vol);
    },
    /** Rufo de tímpano que cresce até uma pancada final. */
    rufo(t, f, d, v, saida) {
      for (let x = 0; x < d - 0.05; x += 0.055) instrumentos.timpano(t + x, f, 0.22, v * (0.1 + 0.3 * x / d), saida);
      instrumentos.timpano(t + d, f, 0, v, saida);
    },
    caixa(t, f, d, v, saida) {
      const vol = ganho(0), hp = filtro("highpass", 1800);
      hp.connect(vol).connect(saida);
      const fim = batida(vol.gain, t, v, 0.12);
      const n = fonteRuido();
      n.connect(hp);
      const pele = osc("triangle", 190), pv = ganho(0);
      batida(pv.gain, t, v * 0.6, 0.06);
      pele.connect(pv).connect(saida);
      tocar([n, pele], t, fim, vol);
    },

    // ---- bichos dentro da música (mesmo desenho de src/audio/sons.ts) ----
    /** có-có-có-CÓÓÓ! (ignora a nota) */
    galinha(t, f, d, v, saida) {
      [0, 0.13, 0.26].forEach((em) => grito(t + em, [[0, 620], [0.07, 480]], 0.09, v * 0.6, saida));
      grito(t + 0.4, [[0, 560], [0.14, 1050], [0.5, 700]], 0.52, v, saida, 22);
    },
    ovelha(t, f, d, v, saida) {
      const vol = ganho(0), bp = filtro("bandpass", 950, 2.5);
      bp.connect(vol).connect(saida);
      const fim = envelope(vol.gain, t, v, 0.03, 0.6, 0.2);
      const a = osc("sawtooth", 400);
      a.frequency.setValueAtTime(400, t);
      a.frequency.exponentialRampToValueAtTime(440, t + 0.12);
      a.frequency.exponentialRampToValueAtTime(360, t + 0.8);
      a.connect(bp);
      tocar([a, vibrato(t, 9, 120, [a])], t, fim, vol);
    },
    /** Uivo: vogal "u" que sobe e desliza. */
    uivo(t, f, d, v, saida) {
      const vol = ganho(0), mistura = ganho(3);
      VOGAIS.u.forEach((ff, i) => mistura.connect(filtro("bandpass", ff, 8)).connect(ganho([1, 0.5, 0.2][i]!)).connect(vol));
      vol.connect(saida);
      const fim = envelope(vol.gain, t, v, 0.25, d * 0.8, 0.4);
      const a = osc("sawtooth", f);
      a.frequency.setValueAtTime(f, t);
      a.frequency.exponentialRampToValueAtTime(f * 1.33, t + d * 0.4);
      a.frequency.exponentialRampToValueAtTime(f * 1.05, t + d);
      a.connect(mistura);
      tocar([a, vibrato(t, 5, 25, [a], 0.3)], t, fim, vol);
    },
    bocejo(t, f, d, v, saida) {
      const vol = ganho(0), lp = filtro("lowpass", 1200);
      lp.connect(vol).connect(saida);
      const fim = envelope(vol.gain, t, v, 0.1, d * 0.8, 0.3);
      const a = osc("triangle", f);
      a.frequency.setValueAtTime(f, t);
      a.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.3);
      a.frequency.exponentialRampToValueAtTime(f * 0.5, t + d);
      a.connect(lp);
      tocar([a], t, fim, vol);
    },
    bonk(t, f, d, v, saida) {
      const vol = ganho(0);
      vol.connect(saida);
      const fim = batida(vol.gain, t, v, 0.28);
      const a = osc("sine", 900);
      a.frequency.setValueAtTime(900, t);
      a.frequency.exponentialRampToValueAtTime(140, t + 0.14);
      const n = fonteRuido(), bp = filtro("bandpass", 1300, 3), nv = ganho(0);
      batida(nv.gain, t, v * 0.6, 0.05);
      a.connect(vol); n.connect(bp).connect(nv).connect(saida);
      tocar([a, n], t, fim, vol);
    },
    /** "Prrrt" de kazoo: o som da traição. */
    prrt(t, f, d, v, saida) {
      const vol = ganho(0), porta = ganho(0.5), lp = filtro("lowpass", 900, 2);
      lp.connect(porta).connect(vol).connect(saida);
      const fim = envelope(vol.gain, t, v, 0.02, d, 0.1);
      const a = osc("sawtooth", 85), tremor = osc("square", 28), tv = ganho(0.5);
      tremor.connect(tv).connect(porta.gain);
      a.frequency.setValueAtTime(95, t);
      a.frequency.exponentialRampToValueAtTime(60, t + d);
      a.connect(lp);
      tocar([a, tremor], t, fim, vol);
    },
  };

  return instrumentos;
}

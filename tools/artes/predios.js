// Os seis prédios em dez níveis. Cada nível troca o material da parede e do telhado e ganha mais uma peça.
// Espaço do desenho: 480 de largura, de -32 a 464 de altura (4 vezes o desenho antigo, de 120 x 124). O chão fica em 440.
const OURO = "#e9b53a", PEDRA = "#b3a892", FERRO = "#5f6570", MADEIRA = "#a8703a";

// ───────────── Paredes: pintam o retângulo [0..W] x [-H..0], já na inclinação da parede ─────────────
const manchas = (g, W, H, r, n, cores, tam, alfa) => { for (let i = 0; i < n; i++) { g.globalAlpha = alfa * (0.5 + r() * 0.5); g.fillStyle = cores[Math.floor(r() * cores.length)]; g.fill(oval(r() * W, -r() * H, tam * (0.5 + r()), tam * (0.25 + r() * 0.35), r() * 0.6)); } g.globalAlpha = 1; };
function prancha(g, x, y, w, h, cor, r, deitada = false, traco = 2.6) {
  forma(g, reta([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]), cor, { volume: 3.5, traco, dentro(q, c) {
    const L = deitada ? w : h, l = deitada ? h : w, ponto = (a, b) => (deitada ? [x + a, y + b] : [x + b, y + a]);
    for (let i = 0; i < Math.max(2, l / 6); i++) { const b0 = r() * l, a0 = r() * L * 0.5, a1 = a0 + L * (0.3 + r() * 0.5), q1 = []; for (let k = 0; k <= 4; k++) q1.push(ponto(a0 + ((a1 - a0) * k) / 4, b0 + Math.sin(k * 1.7 + i) * 1.6)); linha(q, q1, 1.5, r() < 0.6 ? c.sombra : c.luz, 0.65); }
    if (r() < 0.45) { const [nx, ny] = ponto(L * (0.2 + r() * 0.6), l * 0.5); for (const k of [5.5, 3]) { q.strokeStyle = c.sombra; q.lineWidth = 1.4; q.stroke(oval(nx, ny, deitada ? k * 1.5 : k * 0.8, deitada ? k * 0.8 : k * 1.5)); } }
  } });
}
const prego = (g, x, y) => { g.fillStyle = "#3c3f49"; g.fill(oval(x, y, 2.4, 2.4)); g.fillStyle = "#cdd3da"; g.fill(oval(x - 0.7, y - 0.8, 0.9, 0.9)); };
/** Blocos de pedra em fiadas desencontradas. */
function blocos(g, W, H, r, cor, larg, alto, o = {}) {
  const lin = Math.ceil(H / alto) + 1; g.fillStyle = o.massa ?? "#6e6250"; g.fillRect(-4, -H - 8, W + 8, H + 12);
  for (let j = 0; j < lin; j++) for (let x = -(j % 2) * larg * 0.5 - r() * 4; x < W + 4;) {
    const w = larg * (o.igual ? 1 : 0.7 + r() * 0.65), y = -(j + 1) * alto, t = r(), k = o.redondo ?? 4, p = new Path2D(); p.roundRect(x + 1.2, y + 1.2, w - 2.4, alto - 2.4, k);
    forma(g, p, mistura(cor, t < 0.33 ? o.claro ?? "#fff0cc" : t > 0.7 ? o.escuro ?? "#5a4a55" : cor, 0.1 + r() * 0.22), { volume: o.volume ?? 4.5, traco: 1.8, tinta: o.risco ?? "#4a3a33", dentro(q, c) {
      for (let i = 0; i < 4; i++) { q.globalAlpha = 0.35; q.fillStyle = r() < 0.5 ? c.luz : c.sombra; q.fill(oval(x + r() * w, y + r() * alto, 1 + r() * 3.5, 0.8 + r() * 1.5)); }
      q.globalAlpha = 1;
      if (r() < (o.trinca ?? 0.12)) linha(q, [[x + w * 0.3, y], [x + w * 0.45, y + alto * 0.4], [x + w * 0.36, y + alto * 0.8]], 1.4, c.sombra, 0.9);
    } });
    x += w;
  }
}
const PAREDE = {
  /** 1: pau a pique, com o barro caindo. */
  barro(g, W, H, r, cor) {
    const base = mistura("#b98b5a", cor, 0.12), c = tons(base); g.fillStyle = base; g.fillRect(-4, -H - 6, W + 8, H + 12);
    manchas(g, W, H, r, W * H / 260, [c.luz, c.sombra, "#8c6238", "#d9b27c"], 14, 0.35);
    for (let i = 0; i < W * H / 420; i++) { const x = r() * W, y = -r() * H; linha(g, [[x, y], [x + 8 + r() * 14, y - 3 + r() * 6]], 1.6, r() < 0.5 ? c.sombra : "#e8cb8c", 0.55); } // palha no barro
    for (let i = 0; i < Math.max(2, W / 60); i++) { // buracos que mostram a trama
      const x = 16 + r() * (W - 32), y = -14 - r() * (H - 26), l = 12 + r() * 9;
      forma(g, curva([[x - l, y], [x - l * 0.4, y - l * 0.7], [x + l * 0.6, y - l * 0.6], [x + l, y + 2], [x + l * 0.3, y + l * 0.7], [x - l * 0.6, y + l * 0.5]]), "#5d3c22", { volume: 5, luz: [0.6, 0.7], traco: 2, tinta: "#6b4526", dentro(q) { for (let k = -2; k <= 2; k++) { linha(q, [[x + k * 6, y - 20], [x + k * 6 + 2, y + 20]], 3.4, "#a37443"); linha(q, [[x - 24, y + k * 6], [x + 24, y + k * 6 + 1]], 3, "#8a5e34"); } } });
    }
    for (let i = 0; i < W / 30; i++) { const x = r() * W, y = -r() * H; linha(g, [[x, y], [x + 4, y + 9], [x + 1, y + 16], [x + 7, y + 24]], 1.5, "#6b4526", 0.8); }
  },
  /** 2: tábua velha, torta e remendada. */
  tabuaVelha(g, W, H, r, cor) {
    g.fillStyle = "#3c2616"; g.fillRect(-4, -H - 6, W + 8, H + 12);
    const n = Math.max(3, Math.round(W / 20)), l = W / n;
    for (let i = 0; i < n; i++) { g.save(); g.translate(i * l + l / 2, 0); g.rotate((r() - 0.5) * 0.035); prancha(g, -l / 2 + 0.8, -H - 8, l - 1.6 - r() * 2, H + 12, mistura(mistura("#97774f", cor, 0.14), r() < 0.5 ? "#6f5a48" : "#b99a6b", r() * 0.5), r); g.restore(); }
    for (let i = 0; i < W / 70; i++) { const x = 8 + r() * (W - 50), y = -H * (0.25 + r() * 0.55); g.save(); g.translate(x, y); g.rotate(-0.12 + r() * 0.24); prancha(g, 0, -7, 38, 15, "#c49a62", r, true, 2.4); prego(g, 5, 0); prego(g, 33, 0); g.restore(); }
  },
  /** 3: tábua nova, na cor da casa. */
  tabua(g, W, H, r, cor) {
    const n = Math.max(3, Math.round(W / 17)), l = W / n, base = mistura("#c08447", cor, 0.42);
    for (let i = 0; i < n; i++) prancha(g, i * l, -H - 8, l, H + 12, mistura(base, r() < 0.5 ? "#e0b071" : "#8a5a30", r() * 0.28), r);
    for (const y of [-H * 0.16, -H * 0.84]) { prancha(g, -4, y - 6, W + 8, 12, mistura(base, "#6b4022", 0.4), r, true, 2.4); for (let i = 0; i < n; i++) prego(g, i * l + l / 2, y); }
  },
  /** 4: toras deitadas sobre pedra. */
  tora(g, W, H, r, cor) {
    const pe = Math.min(26, H * 0.24), n = Math.max(3, Math.round((H - pe) / 19)), a = (H - pe + 8) / n, base = mistura("#a86b35", cor, 0.24);
    g.save(); g.beginPath(); g.rect(-4, -pe, W + 8, pe + 6); g.clip(); blocos(g, W, pe, r, PEDRA, 26, 13, { redondo: 6 }); g.restore();
    for (let i = 0; i < n; i++) { const y = -pe - (i + 1) * a, p = new Path2D(); p.roundRect(-10, y, W + 20, a, a / 2); forma(g, p, mistura(base, i % 2 ? "#d39a58" : "#7c4a24", 0.22), { volume: a * 0.32, traco: 2.8, dentro(q, c) { for (let k = 0; k < W / 16; k++) { const x = r() * W, y1 = y + a * (0.2 + r() * 0.6); linha(q, [[x, y1], [x + 10, y1 + 1], [x + 20 + r() * 16, y1 - 1]], 1.6, r() < 0.55 ? c.sombra : c.luz, 0.7); } if (r() < 0.7) { const x = r() * W; q.fillStyle = c.sombra; q.fill(oval(x, y + a / 2, 4, 3)); } } }); linha(g, [[0, y + a], [W / 2, y + a + 0.6], [W, y + a]], 2, "#d8c08c", 0.55); }
  },
  /** 5: seixo de rio com massa. */
  seixo(g, W, H, r, cor) {
    g.fillStyle = "#8b7a5e"; g.fillRect(-4, -H - 6, W + 8, H + 12);
    const a = 19;
    for (let j = 0; j < H / a + 1; j++) for (let x = -(j % 2) * 12; x < W + 10;) { const w = 18 + r() * 15, y = -j * a - a / 2, k = r(); forma(g, curva(Array.from({ length: 7 }, (_, i) => pol(0, 0, (i / 7) * PI * 2, 1)).map(([u, v]) => [x + w / 2 + u * w * 0.5 * (0.88 + r() * 0.16), y + v * a * 0.52 * (0.85 + r() * 0.2)])), mistura(k < 0.3 ? "#a9a49a" : k < 0.55 ? "#c4ab84" : k < 0.8 ? "#8f887d" : "#b48d6d", cor, 0.07), { volume: 5.5, traco: 1.9, tinta: "#54483a", dentro(q, c) { q.globalAlpha = 0.4; for (let i = 0; i < 3; i++) { q.fillStyle = r() < 0.5 ? c.luz : c.sombra; q.fill(oval(x + r() * w, y + (r() - 0.5) * a, 1.6, 1.2)); } q.globalAlpha = 1; } }); x += w; }
    for (let i = 0; i < W / 30; i++) { const x = r() * W, y = -r() * H * 0.4; for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? "#6f9440" : "#8fb352"; g.fill(oval(x + r() * 14, y + r() * 6, 3.4, 2.4)); } }
  },
  /** 6: pedra talhada em fiadas. */
  pedra(g, W, H, r, cor) { blocos(g, W, H, r, mistura("#b0a690", cor, 0.08), 38, 21, { trinca: 0.2 }); for (let i = 0; i < W / 45; i++) { const x = r() * W; linha(g, [[x, 0], [x + 3, -14 - r() * 20], [x - 4, -30 - r() * 26]], 2.6, "#5f8238"); for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? "#79a243" : "#5f8238"; g.fill(oval(x - 5 + r() * 10, -r() * 44, 3.6, 2.6, r())); } } },
  /** 7: reboco com vigas à mostra. */
  enxaimel(g, W, H, r, cor) {
    const base = mistura("#efdfb8", cor, 0.08), c = tons(base); g.fillStyle = base; g.fillRect(-4, -H * 1.1, W + 8, H * 1.2); manchas(g, W, H, r, W * H / 330, ["#fff8e2", "#d6bf8f", "#c7ab78"], 18, 0.5);
    for (let i = 0; i < W / 40; i++) { const x = r() * W, y = -r() * H; linha(g, [[x, y], [x + 5, y + 8], [x + 2, y + 15]], 1.4, "#a48a5c", 0.8); }
    const viga = (x1, y1, x2, y2, l = 6.5) => { const t = tubo([[x1, y1], [(x1 + x2) / 2, (y1 + y2) / 2], [x2, y2]], [l, l, l], false); forma(g, t.p, mistura("#7a4a26", cor, 0.15), { volume: 3.4, traco: 2.6, dentro: (q) => veios(q, t, 3 + Math.floor(r() * 90)) }); };
    const v = Math.max(2, Math.round(W / 62)), l = W / v;
    for (let i = 0; i < v; i++) { const x = i * l; if (i % 2) { viga(x, -H * 0.06, x + l, -H * 0.5, 5); viga(x + l, -H * 0.06, x, -H * 0.5, 5); } else viga(x, -H * 0.06, x + l, -H * 0.5, 5); }
    for (let i = 0; i <= v; i++) viga(i * l, 2, i * l, -H - 4); for (const y of [-H * 0.04, -H * 0.5, -H * 0.97]) viga(-4, y, W + 4, y);
    for (let i = 0; i <= v; i++) prego(g, i * l, -H * 0.5);
  },
  /** 8: tijolinho com cantos de pedra. */
  tijolo(g, W, H, r, cor) {
    blocos(g, W, H, r, mistura("#b9583a", cor, 0.2), 24, 11.5, { massa: "#d9c3a0", risco: "#7a3826", volume: 2.6, redondo: 2, claro: "#f0a070", escuro: "#6b2f2a", trinca: 0.03 });
    for (const x of [0, W]) for (let j = 0; j < H / 23; j++) { const w = j % 2 ? 26 : 17, p = new Path2D(); p.roundRect(x ? W - w : 0, -(j + 1) * 23 + 1, w, 21, 3); forma(g, p, "#d8ccb0", { volume: 4, traco: 2.2 }); }
    const p = new Path2D(); p.roundRect(-6, -14, W + 12, 18, 3); forma(g, p, "#a99e88", { volume: 4, traco: 2.4 });
  },
  /** 9: pedra clara polida, com faixa entalhada. */
  clara(g, W, H, r, cor) {
    blocos(g, W, H, r, mistura("#e3d9bf", cor, 0.05), 48, 26, { igual: true, massa: "#a8977a", risco: "#8a7a62", redondo: 2.5, claro: "#fffaf0", escuro: "#b9a686", trinca: 0.02 });
    const y = -H * 0.86, p = new Path2D(); p.rect(-6, y - 13, W + 12, 24); forma(g, p, cor, { volume: 4, traco: 2.4, dentro(q, c) { for (let x = 4; x < W; x += 24) { q.fillStyle = "#fff4d4"; q.fill(reta([[x, y - 1], [x + 8, y - 9], [x + 16, y - 1], [x + 8, y + 7]])); q.fillStyle = c.sombra; q.fill(oval(x + 8, y - 1, 2.6, 2.6)); } } });
  },
  /** 10: mármore, faixas de cor e ouro. */
  real(g, W, H, r, cor) {
    blocos(g, W, H, r, "#f3ecdc", 54, 30, { igual: true, massa: "#c9b68a", risco: "#a8925e", redondo: 3, claro: "#ffffff", escuro: "#cfc3d6", trinca: 0 });
    for (let i = 0; i < W / 14; i++) { const x = r() * W, y = -r() * H; linha(g, [[x, y], [x + 8, y - 7], [x + 14, y - 5], [x + 26, y - 16]], 1.2, "#a99fb8", 0.5); }
    for (const [k, h] of [[0.08, 18], [0.88, 24]]) { const y = -H * k, p = new Path2D(); p.rect(-6, y - h / 2, W + 12, h); forma(g, p, cor, { volume: 4, traco: 0, dentro(q, c) { for (let x = 6; x < W + 10; x += 20) { q.fillStyle = x % 40 < 20 ? OURO : "#fff6dc"; q.fill(oval(x, y, 4.2, 4.2)); } } }); for (const s of [-1, 1]) { linha(g, [[-6, y + (s * h) / 2], [W / 2, y + (s * h) / 2], [W + 6, y + (s * h) / 2]], 6, "#7a5210"); linha(g, [[-6, y + (s * h) / 2], [W / 2, y + (s * h) / 2], [W + 6, y + (s * h) / 2]], 3.4, OURO); } }
  },
};
const PAREDE_DO_NIVEL = ["barro", "tabuaVelha", "tabua", "tora", "seixo", "pedra", "enxaimel", "tijolo", "clara", "real"];

// ───────────── Telhados: mesmo retângulo; y = 0 é o beiral ─────────────
function fiadas(g, W, H, alto, larg, r, peca) { const n = Math.ceil(H / alto) + 1; for (let j = n; j >= -1; j--) for (let i = -1; i <= W / larg + 1; i++) peca(i * larg + (j % 2 ? larg / 2 : 0), -j * alto, r, i, j); }
const escama = (x, y, l, a, ponta = 0.5) => { const p = new Path2D(); p.moveTo(x, y - a * 1.4); p.lineTo(x + l, y - a * 1.4); p.lineTo(x + l, y - a * ponta); p.quadraticCurveTo(x + l * 0.9, y, x + l / 2, y + a * 0.12); p.quadraticCurveTo(x + l * 0.1, y, x, y - a * ponta); p.closePath(); return p; };
function palha(g, W, H, r, cor, camadas, cheia) {
  const c = tons(cor); g.fillStyle = c.sombra; g.fillRect(-20, -H - 10, W + 40, H + 30);
  for (let j = 0; j < camadas; j++) { const y0 = -((camadas - 1 - j) * 0 + j) * (H / camadas); g.fillStyle = "#4a2c14"; g.globalAlpha = 0.45; g.fillRect(-20, y0 - 10, W + 40, 12); g.globalAlpha = 1;
    for (let i = 0; i < W * cheia; i++) { const x = -8 + r() * (W + 16), l = (H / camadas) * (0.8 + r() * 0.75), k = r(); linha(g, [[x + (r() - 0.5) * 8, y0 - l], [x + (r() - 0.5) * 4, y0 - l * 0.4], [x, y0 + 6 + r() * 7]], 1.6 + r() * 2.2, k < 0.4 ? c.luz : k < 0.7 ? c.base : k < 0.88 ? mistura(cor, "#7a4a1c", 0.5) : c.sombra, 0.9); } }
}
const TELHADO = {
  palhaRala(g, W, H, r, cor) { palha(g, W, H, r, mistura("#c0974e", cor, 0.08), 3, 0.7); for (let i = 0; i < W / 60; i++) { const x = (i + 0.4) * 60, t = tubo([[x + r() * 14, 6], [x + r() * 12, -H * 0.5], [x + r() * 14, -H]], [4, 4, 3.4]); forma(g, t.p, "#7a5230", { volume: 2.6, traco: 2.4 }); } manchas(g, W, H, r, 5, ["#6f8a3a", "#54702c"], 13, 0.7); },
  palha(g, W, H, r, cor) { palha(g, W, H, r, mistura("#e0ae48", cor, 0.1), 4, 1); for (const k of [0.3, 0.72]) { linha(g, [[-6, -H * k], [W / 2, -H * k + 2], [W + 6, -H * k]], 7, TINTA); linha(g, [[-6, -H * k], [W / 2, -H * k + 2], [W + 6, -H * k]], 4, "#b97c3a"); for (let x = 6; x < W; x += 16) linha(g, [[x, -H * k - 7], [x + 7, -H * k + 7]], 2.6, "#8a5424"); } },
  ripa(g, W, H, r, cor) { const b = mistura("#a4763f", cor, 0.3); fiadas(g, W, H, 17, 17, r, (x, y) => { const p = new Path2D(), l = 15 + r() * 3, c = r() * 5; p.rect(x, y - 24, l, 24 + c); forma(g, p, mistura(b, r() < 0.5 ? "#d9b072" : "#5f3d20", r() * 0.42), { volume: 3, traco: 2, dentro: (q, t) => { for (let i = 0; i < 3; i++) linha(q, [[x + 3 + i * 5, y - 22], [x + 4 + i * 5, y - 8], [x + 3 + i * 5, y + 2]], 1.2, t.sombra, 0.6); } }); }); },
  barro(g, W, H, r, cor) { const b = mistura("#c8683c", cor, 0.25), l = 17; g.fillStyle = "#5a2a18"; g.fillRect(-20, -H - 10, W + 40, H + 30); fiadas(g, W, H, 24, l, r, (x0, y, _, i) => { const x = i * l, p = new Path2D(); p.moveTo(x + 1, y - 30); p.lineTo(x + l - 1, y - 30); p.lineTo(x + l, y - 2); p.quadraticCurveTo(x + l / 2, y + 7, x, y - 2); p.closePath(); forma(g, p, mistura(b, r() < 0.5 ? "#eda06a" : "#7f3a24", r() * 0.35), { volume: 5, traco: 2, luz: [-0.95, -0.2] }); g.fillStyle = "#4a1f12"; g.fill(oval(x + l / 2, y + 0.5, l * 0.3, 2.2)); }); },
  telha(g, W, H, r, cor) { fiadas(g, W, H, 17, 20, r, (x, y) => forma(g, escama(x, y, 20, 17), mistura(cor, r() < 0.5 ? "#ffd9a0" : "#3a1a28", r() * 0.24), { volume: 3.6, traco: 2, tinta: mistura(cor, "#1c0f14", 0.7) })); },
  ardosia(g, W, H, r, cor) { const b = mistura("#6c7280", cor, 0.38); fiadas(g, W, H, 15, 22, r, (x, y) => { const p = reta([[x + r() * 2, y - 22], [x + 21, y - 22], [x + 21 - r() * 3, y - 3 + r() * 3], [x + 12, y + r() * 4], [x + 1 + r() * 3, y - 2 + r() * 3]]); forma(g, p, mistura(b, r() < 0.45 ? "#b9c2cc" : "#2c2c3c", r() * 0.42), { volume: 3, traco: 1.9, tinta: "#26222e", dentro: (q, c) => linha(q, [[x + 3, y - 12 + r() * 6], [x + 10, y - 11], [x + 19, y - 13 + r() * 5]], 1.3, c.luz, 0.6) }); }); },
  esmaltada(g, W, H, r, cor) { fiadas(g, W, H, 20, 22, r, (x, y, _, i, j) => { const outra = (i + Math.floor(j / 2)) % 4 === 0; forma(g, escama(x, y, 22, 20, 0.62), outra ? mistura(cor, "#fff3cf", 0.55) : mistura(cor, r() < 0.5 ? "#ffffff" : "#2b1430", r() * 0.14), { volume: 5, traco: 2.1, tinta: mistura(cor, "#1c0f14", 0.7) }); linha(g, [[x + 5, y - 13], [x + 6, y - 7]], 3, "#fff", 0.7); }); },
  cobre(g, W, H, r, cor) { const b = mistura(cor, "#ffd0a0", 0.12), c = tons(b); g.fillStyle = b; g.fillRect(-20, -H - 10, W + 40, H + 30); manchas(g, W, H, r, W * H / 300, [c.luz, c.sombra, "#58a48c", "#7cc4a8"], 17, 0.5); for (let x = 0; x <= W; x += 30) { for (let y = -((x / 30) % 2) * 20; y > -H - 20; y -= 42) linha(g, [[x + 2, y], [x + 15, y + 1], [x + 28, y]], 2.4, c.sombra, 0.9); linha(g, [[x, 4], [x, -H / 2], [x, -H - 6]], 7.5, mistura(b, TINTA, 0.75)); linha(g, [[x - 1, 4], [x - 1, -H / 2], [x - 1, -H - 6]], 4, c.luz); for (let y = -10; y > -H; y -= 21) prego(g, x, y); } },
  losango(g, W, H, r, cor) { const claro = mistura(cor, "#ffe6b0", 0.6), escuro = mistura(cor, "#2b1430", 0.42); fiadas(g, W, H, 13, 17, r, (x, y, _, i, j) => { const d = Math.abs((((Math.round(x / 8.5)) % 12) + 12) % 12 - 6) + (((j % 12) + 12) % 12 > 6 ? 12 - ((j % 12) + 12) % 12 : ((j % 12) + 12) % 12); forma(g, escama(x, y, 17, 13), d === 6 || d === 7 ? claro : d < 4 ? escuro : cor, { volume: 2.8, traco: 1.7, tinta: mistura(cor, "#1c0f14", 0.7) }); }); },
  real(g, W, H, r, cor) { fiadas(g, W, H, 21, 25, r, (x, y, _, i, j) => { const oura = j % 4 === 0; forma(g, escama(x, y, 25, 21, 0.7), oura ? OURO : mistura(cor, r() < 0.5 ? "#ffffff" : "#2b1430", r() * 0.16), { volume: 5, traco: 2.2, tinta: oura ? "#7a5210" : mistura(cor, "#1c0f14", 0.7), dentro: (q) => { if (!oura) { q.strokeStyle = OURO; q.lineWidth = 2; q.stroke(escama(x + 5, y - 5, 15, 13, 0.7)); } } }); linha(g, [[x + 6, y - 14], [x + 7, y - 7]], 2.6, "#fff", 0.75); }); },
};
const TELHADO_DO_NIVEL = ["palhaRala", "palha", "ripa", "barro", "telha", "ardosia", "esmaltada", "cobre", "losango", "real"];

// ───────────── Peças ─────────────
/** Leva o pincel para o plano de uma parede: a = pé esquerdo, b = pé direito, d = alto esquerdo. */
function noPlano(g, a, b, d, f) {
  const W = Math.hypot(b[0] - a[0], b[1] - a[1]), H = Math.hypot(d[0] - a[0], d[1] - a[1]);
  g.save(); g.transform((b[0] - a[0]) / W, (b[1] - a[1]) / W, -(d[0] - a[0]) / H, -(d[1] - a[1]) / H, a[0], a[1]); f(W, H); g.restore();
}
const sombreia = (g, caminho, alfa) => { g.save(); g.globalAlpha = alfa; g.fillStyle = "#2b1430"; g.fill(caminho); g.restore(); };
function parede(g, a, b, d, N, escuro, semente, bico) {
  const c = [b[0] + d[0] - a[0], b[1] + d[1] - a[1]], p = reta(bico ? [a, b, c, bico, d] : [a, b, c, d]);
  g.save(); g.clip(p);
  noPlano(g, a, b, d, (W, H) => { const r = sorteio(semente); if (!bico) return PAREDE[N.parede](g, W, H, r, N.cor); PAREDE[N.parede](g, W, H, r, N.cor); g.save(); g.beginPath(); g.rect(-6, -H * 2.4, W + 12, H * 1.4); g.clip(); g.translate(0, -H); PAREDE[N.parede === "tora" ? "tabua" : N.parede](g, W, H * 1.2, r, N.cor); g.restore(); });
  noPlano(g, a, b, d, (W, H) => { let s = g.createLinearGradient(0, -H * 1.02, 0, -H * 0.66); s.addColorStop(0, "#1c0a1499"); s.addColorStop(1, "#1c0a1400"); g.fillStyle = s; if (!bico) g.fillRect(-4, -H - 4, W + 8, H * 0.5); s = g.createLinearGradient(0, 0, 0, -H * 0.2); s.addColorStop(0, "#3d2a1290"); s.addColorStop(1, "#3d2a1200"); g.fillStyle = s; g.fillRect(-4, -H * 0.2, W + 8, H * 0.22); });
  g.restore();
  if (escuro) sombreia(g, p, escuro);
  g.strokeStyle = TINTA; g.lineWidth = 5.4; g.lineJoin = "round"; g.stroke(p);
}
function agua(g, a, b, d, N, escuro, semente) {
  const c = [b[0] + d[0] - a[0], b[1] + d[1] - a[1]], desfia = N.telhado.startsWith("palha"), r = sorteio(semente + 7), pts = [];
  if (desfia) { const n = 16; for (let i = 0; i <= n; i++) { const u = i / n, k = i % 2 ? -0.1 - r() * 0.06 : 0.01; pts.push([a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * k, a[1] + (b[1] - a[1]) * u + (d[1] - a[1]) * k]); } } else pts.push(a, b);
  const p = reta([...pts, c, d]);
  g.save(); g.clip(p); noPlano(g, a, b, d, (W, H) => { TELHADO[N.telhado](g, W, H, sorteio(semente), N.telha); const s = g.createLinearGradient(0, -H, 0, 0); s.addColorStop(0, "#fff3c050"); s.addColorStop(0.45, "#fff3c000"); s.addColorStop(1, "#2b143055"); g.fillStyle = s; g.fillRect(-20, -H - 8, W + 40, H + 30); }); g.restore();
  if (escuro) sombreia(g, p, escuro);
  g.strokeStyle = TINTA; g.lineWidth = 5.4; g.lineJoin = "round"; g.stroke(p);
}
/** Régua de madeira, ferro ou ouro. */
function regua(g, p, q, l, cor) { const t = tubo([p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], q], [l, l, l]); forma(g, t.p, cor, { volume: l * 0.55, traco: 3.6, dentro: (h) => { if (cor !== OURO) veios(h, t, Math.round(p[0] + q[1])); } }); }

/** Casa em três quartos: oitão à esquerda e lado comprido à direita. Medidas no espaço antigo (120 de largura). */
function casa(g, o, N) {
  const E = 4, m = (x, y) => [x * E, y * E], cai = o.lado * 0.2;
  const a = m(o.x, o.y - 3), b = m(o.x + o.frente, o.y), e = m(o.x + o.frente + o.lado, o.y - cai), h = o.h * E, incl = o.bico / (o.frente / 2), fora = 4;
  const bico = m(o.x + o.frente / 2, o.y - 1.5 - o.h - o.bico);
  const beiral = m(o.x + o.frente + fora, o.y - o.h + fora * incl), beiralE = m(o.x - fora, o.y - 3 - o.h + fora * incl), topo = [bico[0] - 12, bico[1] + 2];
  const fim = [beiral[0] + o.lado * E, beiral[1] - cai * E], acabamento = N.n >= 10 ? OURO : N.n >= 9 ? "#f4ead0" : N.n >= 6 ? mistura(N.telha, "#fff0cf", 0.35) : N.n >= 3 ? "#9a6434" : "#7a5230";
  parede(g, b, e, [b[0], b[1] - h], N, 0.26, o.semente);
  parede(g, a, b, [a[0], a[1] - h], N, 0, o.semente + 1, bico);
  agua(g, [beiral[0] - 12, beiral[1]], fim, topo, N, 0.04, o.semente + 2);
  // Sombra do telhado na empena, tabeiras e cumeeira.
  g.save(); g.clip(reta([a, b, [b[0], b[1] - h], bico, [a[0], a[1] - h]])); linha(g, [[beiralE[0], beiralE[1] + 14], [topo[0] + 12, topo[1] + 18]], 18, "#1c0a14", 0.35); linha(g, [[topo[0] + 12, topo[1] + 18], [beiral[0], beiral[1] + 14]], 18, "#1c0a14", 0.35); g.restore();
  regua(g, beiralE, topo, 9, acabamento); regua(g, topo, beiral, 9, acabamento);
  regua(g, topo, [topo[0] + o.lado * E, topo[1] - cai * E], N.telhado.startsWith("palha") ? 9 : 6.5, N.telhado.startsWith("palha") ? "#e6bd62" : N.n >= 10 ? OURO : mistura(N.telha, "#2b1430", 0.35));
  if (N.n >= 5) for (let i = 1; i < 5; i++) { const k = i / 5, x = topo[0] + o.lado * E * k, y = topo[1] - cai * E * k; forma(g, oval(x, y - 4, 7, 5.5), N.n >= 9 ? OURO : mistura(N.telha, "#ffe0b0", 0.25), { volume: 3, traco: 2.8 }); }
  // Ponta da empena: cada fase tem a sua.
  if (N.n >= 10) { forma(g, tubo([[topo[0], topo[1]], [topo[0], topo[1] - 18], [topo[0], topo[1] - 32]], [6, 4, 2]).p, OURO, { volume: 3, traco: 3 }); forma(g, oval(topo[0], topo[1] - 16, 9, 9), OURO, { volume: 4, traco: 3 }); }
  else if (N.n >= 7) { forma(g, oval(topo[0], topo[1] - 9, 9, 10), N.n >= 9 ? OURO : metal, { volume: 4, traco: 3 }); forma(g, reta([[topo[0] - 4, topo[1] - 17], [topo[0], topo[1] - 34], [topo[0] + 4, topo[1] - 17]]), N.n >= 9 ? OURO : metal, { volume: 2, traco: 2.6 }); }
  else if (N.n >= 3) for (const s of [-1, 1]) { const t = tubo([[topo[0] - s * 4, topo[1] + 4], [topo[0] + s * 8, topo[1] - 14], [topo[0] + s * 18, topo[1] - 22]], [6, 5, 3]); forma(g, t.p, acabamento, { volume: 3, traco: 3 }); }
  return { a, b, e, topo, bico, fim, beiral };
}
/** Torre redonda. chapeu: altura do cone, ou 0 para ameias. */
function torre(g, x, y, w, h, chapeu, N, semente) {
  [x, y, w, h, chapeu] = [x, y, w, h, chapeu].map((v) => v * 4);
  const p = new Path2D(); p.moveTo(x, y - 8); p.lineTo(x + 4, y - h); p.lineTo(x + w - 4, y - h); p.lineTo(x + w, y - 8); p.quadraticCurveTo(x + w / 2, y + 14, x, y - 8);
  g.save(); g.clip(p); g.save(); g.translate(x, y + 6); PAREDE[N.parede](g, w, h + 8, sorteio(semente), N.cor); g.restore();
  const s = g.createLinearGradient(x, 0, x + w, 0); s.addColorStop(0, "#2b143040"); s.addColorStop(0.16, "#fff3cf55"); s.addColorStop(0.42, "#fff3cf00"); s.addColorStop(0.68, "#2b143050"); s.addColorStop(1, "#2b1430b0"); g.fillStyle = s; g.fillRect(x, y - h, w, h + 20);
  const c = g.createLinearGradient(0, y - h, 0, y - h + 40); c.addColorStop(0, "#1c0a14a0"); c.addColorStop(1, "#1c0a1400"); g.fillStyle = c; g.fillRect(x, y - h, w, 40); g.restore();
  g.strokeStyle = TINTA; g.lineWidth = 5.4; g.stroke(p);
  const cx = x + w / 2, t = y - h;
  if (chapeu) {
    const f = 16, q = new Path2D(); q.moveTo(x - f, t + 8); q.quadraticCurveTo(cx, t + 30, x + w + f, t + 8); q.quadraticCurveTo(cx + w * 0.17, t - chapeu * 0.42, cx, t - chapeu); q.quadraticCurveTo(cx - w * 0.17, t - chapeu * 0.42, x - f, t + 8); q.closePath();
    g.save(); g.clip(q); g.save(); g.translate(x - f - 6, t + 22); TELHADO[N.telhado](g, w + f * 2 + 12, chapeu + 26, sorteio(semente + 5), N.telha); g.restore();
    const l = g.createLinearGradient(x - f, 0, x + w + f, 0); l.addColorStop(0, "#fff3cf30"); l.addColorStop(0.3, "#fff3cf48"); l.addColorStop(0.55, "#2b143010"); l.addColorStop(1, "#2b1430b0"); g.fillStyle = l; g.fillRect(x - f, t - chapeu, w + f * 2, chapeu + 40); g.restore();
    g.stroke(q);
    const pt = N.n >= 9 ? OURO : N.n >= 6 ? metal : "#9a6434"; forma(g, oval(cx, t - chapeu - 2, 8, 8), pt, { volume: 4, traco: 3 }); forma(g, reta([[cx - 3.5, t - chapeu - 8], [cx, t - chapeu - 28], [cx + 3.5, t - chapeu - 8]]), pt, { volume: 2, traco: 2.6 });
  } else if (N.n <= 4) { // paliçada
    const k = Math.max(4, Math.round(w / 20)), l = (w + 16) / k, r = sorteio(semente); for (let i = 0; i < k; i++) { const px = x - 8 + i * l, a = 30 + r() * 9; forma(g, reta([[px, t + 10], [px, t - a + 14], [px + l / 2, t - a], [px + l, t - a + 14], [px + l, t + 10]]), mistura("#a8703a", r() < 0.5 ? "#d9a868" : "#6b4022", r() * 0.4), { volume: 5, traco: 3.2 }); } regua(g, [x - 8, t + 2], [x + w + 8, t + 2], 5, "#7a5230");
  } else { const l = (w + 24) / 7, q = [[x - 12, t + 10]]; for (let i = 0; i < 7; i++) q.push([x - 12 + i * l, t - (i % 2 ? 12 : 30)], [x - 12 + (i + 1) * l, t - (i % 2 ? 12 : 30)]); q.push([x + w + 12, t + 10]); const m = reta(q); g.save(); g.clip(m); g.save(); g.translate(x - 12, t + 10); PAREDE[N.parede](g, w + 24, 44, sorteio(semente + 2), N.cor); g.restore(); const z = g.createLinearGradient(x, 0, x + w, 0); z.addColorStop(0.5, "#2b143000"); z.addColorStop(1, "#2b143090"); g.fillStyle = z; g.fillRect(x - 12, t - 40, w + 24, 60); g.restore(); g.stroke(m); }
  return { cx, t, topo: t - (chapeu || 30) };
}
function porta(g, x, y, w, h, N, o = {}) {
  [x, y, w, h] = [x, y, w, h].map((v) => v * 4);
  const arco = (k) => { const p = new Path2D(); p.moveTo(x - k, y); p.lineTo(x - k, y - h * 0.6); p.quadraticCurveTo(x - k, y - h - k, x + w / 2, y - h - k); p.quadraticCurveTo(x + w + k, y - h - k, x + w + k, y - h * 0.6); p.lineTo(x + w + k, y); p.closePath(); return p; };
  if (N.n >= 5 && !o.simples) { forma(g, arco(11), N.n >= 10 ? OURO : N.n >= 8 ? "#d8ccb0" : "#94897a", { volume: 5, traco: 3.6, dentro: (q, c) => { for (let i = 0; i < 13; i++) { const a = -PI + (i / 12) * PI; linha(q, [[x + w / 2 + Math.cos(a) * w * 0.4, y - h * 0.6 + Math.sin(a) * h * 0.3], [x + w / 2 + Math.cos(a) * w, y - h * 0.6 + Math.sin(a) * h * 0.8]], 2, c.sombra, 0.8); } for (let k = 1; k < 4; k++) linha(q, [[x - 14, y - k * h * 0.17], [x + w + 14, y - k * h * 0.17]], 2, c.sombra, 0.8); } }); }
  const cor = N.n <= 2 ? "#6e5136" : N.n >= 9 ? mistura(N.telha, "#4a2614", 0.35) : "#7a4722", r = sorteio(9 + N.n);
  g.save(); g.clip(arco(0)); const k = Math.max(3, Math.round(w / 15)); for (let i = 0; i < k; i++) prancha(g, x + (i * w) / k, y - h - 4, w / k, h + 6, mistura(cor, "#d9a868", r() * 0.22), r); 
  if (N.n >= 3) for (const v of [0.22, 0.6]) { const p = new Path2D(); p.rect(x, y - h * v - 5, w, 10); forma(g, p, N.n >= 9 ? OURO : metal, { volume: 3, traco: 2.4 }); for (let i = 0; i < k; i++) rebite(g, x + ((i + 0.5) * w) / k, y - h * v, 2.6); }
  linha(g, [[x, y - h * 0.95], [x + w / 2, y - h], [x + w, y - h * 0.95]], 16, "#1c0a14", 0.4); g.restore();
  g.strokeStyle = TINTA; g.lineWidth = 4.6; g.stroke(arco(0));
  g.strokeStyle = N.n >= 4 ? OURO : "#4a4f5c"; g.lineWidth = 3.4; g.stroke(oval(x + w * 0.78, y - h * 0.4, 5, 6));
}
function janela(g, x, y, w, h, N, o = {}) {
  [x, y, w, h] = [x, y, w, h].map((v) => v * 4);
  const p = new Path2D(); if (N.n >= 6) { p.moveTo(x, y + h); p.lineTo(x, y + h * 0.35); p.quadraticCurveTo(x + w / 2, y - h * 0.3, x + w, y + h * 0.35); p.lineTo(x + w, y + h); p.closePath(); } else p.rect(x, y, w, h);
  if (N.n >= 4) for (const s of [0, 1]) { const q = new Path2D(), l = w * 0.46, xx = s ? x + w + 1 : x - l - 1; q.rect(xx, y + 2, l, h - 2); forma(g, q, N.n >= 10 ? mistura(N.telha, "#ffffff", 0.1) : mistura(N.telha, "#7a4a26", 0.3), { volume: 3, traco: 2.8, dentro: (z, c) => { for (let i = 1; i < 6; i++) linha(z, [[xx, y + (i * h) / 6], [xx + l, y + (i * h) / 6]], 1.8, c.sombra, 0.8); } }); }
  if (N.n === 1) { forma(g, p, "#3a2416", { volume: 5, luz: [0.6, 0.7] }); linha(g, [[x + w / 2, y], [x + w / 2, y + h]], 5, "#8a5e34"); return; }
  forma(g, p, "#ffd06a", { volume: 0, traco: 6.5, dentro: (z) => { z.fillStyle = "#fff4c4"; z.globalAlpha = 0.85; z.fill(reta([[x, y], [x + w * 0.9, y], [x, y + h * 0.9]])); z.globalAlpha = 1; if (N.n >= 9) { let i = 0; for (const c of [N.telha, "#e9b53a", "#4f9fb8", "#c8506a"]) { z.fillStyle = c; z.globalAlpha = 0.6; z.fillRect(x + (i % 2) * w / 2, y + Math.floor(i / 2) * h / 2, w / 2, h / 2); i++; } z.globalAlpha = 1; } } });
  g.strokeStyle = N.n >= 9 ? OURO : "#8a5a30"; g.lineWidth = 3; g.stroke(p); linha(g, [[x + w / 2, y + 2], [x + w / 2, y + h]], 3); linha(g, [[x, y + h * 0.52], [x + w, y + h * 0.52]], 3);
  regua(g, [x - 6, y + h + 3], [x + w + 6, y + h + 3], 4.6, N.n >= 10 ? OURO : N.n >= 6 ? "#b8ad98" : "#9a6434");
  if (N.n >= 5 && o.flores !== false) { const r = sorteio(x + y); for (let i = 0; i < 9; i++) { g.fillStyle = i % 3 ? "#6f9a3c" : "#8fbb55"; g.fill(oval(x - 4 + i * (w + 8) / 8, y + h - 2 - r() * 4, 5, 4)); } for (let i = 0; i < 5; i++) { const fx = x + 1 + i * w / 4, fy = y + h - 5 - r() * 5; g.fillStyle = TINTA; g.fill(oval(fx, fy, 4.4, 4.4)); g.fillStyle = i % 2 ? "#ff8a78" : "#fff0b8"; g.fill(oval(fx, fy, 3.2, 3.2)); } }
}
function bandeirola(g, x, y, alto, cor, N) { cabo(g, x, y, x, y - alto, 3.4, "#a8703a"); forma(g, oval(x, y - alto, 6, 6), N.n >= 7 ? OURO : metal, { volume: 3, traco: 2.6 }); forma(g, curva([[x + 3, y - alto + 6], [x + 28, y - alto - 1], [x + 58, y - alto + 9], [x + 48, y - alto + 20], [x + 60, y - alto + 34], [x + 28, y - alto + 26], [x + 3, y - alto + 34]]), cor, { volume: 6, traco: 3.4, dentro: (q, c) => { linha(q, [[x + 18, y - alto], [x + 22, y - alto + 32]], 4, c.sombra, 0.4); linha(q, [[x + 38, y - alto], [x + 42, y - alto + 32]], 4, c.sombra, 0.4); } }); }
const pata = (g, x, y, e, cor) => { g.save(); g.translate(x, y); g.scale(e, e); g.fillStyle = cor; g.fill(oval(0, 6, 9, 7.5)); for (const [a, b] of [[-11, -3], [-4, -10], [5, -10], [12, -3]]) g.fill(oval(a, b, 3.8, 5)); g.restore(); };
function estandarte(g, x, y, w, h, cor, N) { [x, y, w, h] = [x, y, w, h].map((v) => v * 4); const p = N.n >= 7 ? reta([[x, y], [x + w, y], [x + w, y + h], [x + w / 2, y + h - w * 0.45], [x, y + h]]) : reta([[x, y], [x + w, y], [x + w, y + h * 0.8], [x + w / 2, y + h], [x, y + h * 0.8]]); forma(g, p, cor, { volume: 6, traco: 3.6, dentro: (q, c) => { for (const k of [0.3, 0.65]) linha(q, [[x + w * k, y], [x + w * k + 3, y + h]], 5, c.sombra, 0.3); if (N.n >= 5) { q.strokeStyle = OURO; q.lineWidth = 9; q.stroke(p); } } }); pata(g, x + w / 2, y + h * 0.42, w / 34, N.n >= 4 ? "#ffd98a" : "#f0dcb0"); regua(g, [x - 7, y], [x + w + 7, y], 4, N.n >= 8 ? OURO : "#9a6434"); }
function barril(g, x, y, e = 1) { g.save(); g.translate(x * 4, y * 4); g.scale(e, e); forma(g, curva([[-19, 0], [-24, -24], [-19, -48], [0, -52], [19, -48], [24, -24], [19, 0], [0, 5]]), "#a86a34", { volume: 8, traco: 4, dentro: (q, c) => { for (const k of [-12, -4, 5, 13]) linha(q, [[k, 4], [k * 1.3, -24], [k, -50]], 2.4, c.sombra, 0.8); } }); for (const k of [-10, -38]) forma(g, reta([[-22, k - 4], [22, k - 4], [22, k + 4], [-22, k + 4]]), metal, { volume: 2.6, traco: 2.6 }); forma(g, oval(0, -49, 19, 6), "#c98a4c", { volume: 2, traco: 3 }); g.restore(); }
function saco(g, x, y, cor = "#d9bd86") { g.save(); g.translate(x * 4, y * 4); forma(g, curva([[-20, 0], [-25, -22], [-10, -40], [-15, -52], [15, -52], [10, -40], [26, -20], [19, 1], [0, 5]]), cor, { volume: 9, traco: 4, dentro: (q, c) => { linha(q, [[6, -38], [13, -20], [8, -4]], 3, c.sombra, 0.7); linha(q, [[-7, -38], [-14, -22]], 3, c.sombra, 0.6); for (let i = 0; i < 5; i++) linha(q, [[-20, -8 - i * 7], [22, -7 - i * 7]], 1, c.sombra, 0.35); } }); linha(g, [[-11, -41], [0, -38], [11, -41]], 5, "#8a5a2c"); g.restore(); }
function tocha(g, x, y, N) { x *= 4; y *= 4; if (N.n >= 5) { cabo(g, x, y, x, y - 38, 4, "#4d4a55"); forma(g, reta([[x - 14, y - 48], [x + 14, y - 48], [x + 8, y - 34], [x - 8, y - 34]]), N.n >= 9 ? OURO : metal, { volume: 4, traco: 3.4 }); } else cabo(g, x, y, x, y - 44, 4.6); forma(g, curva([[x - 11, y - 48], [x - 12, y - 62], [x - 2, y - 82], [x + 3, y - 70], [x + 11, y - 64], [x + 10, y - 48]]), "#ff9a2e", { volume: 0, traco: 3.4 }); forma(g, curva([[x - 6, y - 49], [x - 5, y - 60], [x + 1, y - 69], [x + 6, y - 58], [x + 5, y - 49]]), "#ffe27a", { volume: 0, traco: 0 }); }
function toras(g, x, y, filas) { for (let j = 0; j < filas; j++) for (let i = 0; i < filas - j; i++) { const cx = (x + (i + j / 2) * 10) * 4, cy = (y - j * 8.4) * 4; forma(g, oval(cx, cy, 20, 19), "#8a5a30", { volume: 5, traco: 4 }); forma(g, oval(cx, cy, 15, 14), "#e3b472", { volume: 3, traco: 1.6, dentro: (q) => { for (const k of [11, 7.5, 4]) { q.strokeStyle = "#a8703a"; q.lineWidth = 1.7; q.stroke(oval(cx + 1, cy, k, k * 0.94)); } linha(q, [[cx, cy], [cx + 7, cy - 11]], 1.6, "#a8703a"); } }); } }
function moedas(g, x, y, n) { const r = sorteio(7); for (let i = 0; i < n; i++) { const cx = (x + ((i * 5.3) % 15) - 7) * 4, cy = (y - Math.floor(i / 3) * 2.4) * 4; forma(g, oval(cx, cy, 16, 8.5), i % 2 ? "#ffd257" : "#f0ac2a", { volume: 3, traco: 2.8, dentro: (q) => { q.strokeStyle = "#b97a10"; q.lineWidth = 1.6; q.stroke(oval(cx, cy - 1, 10, 4.6)); } }); } }
function pedrinhas(g, lista) { for (const [x, y, e] of lista) forma(g, curva([[x * 4 - 14 * e, y * 4], [x * 4 - 8 * e, y * 4 - 13 * e], [x * 4 + 6 * e, y * 4 - 14 * e], [x * 4 + 14 * e, y * 4 - 2 * e], [x * 4 + 2 * e, y * 4 + 4 * e]]), "#a39a8a", { volume: 5 * e, traco: 3 }); }
/** Tufos no pé da parede: prendem o prédio no chão. */
function matinho(g, xs, y = 111) { for (const x of xs) { const r = sorteio(x * 7 + 3); for (let i = 0; i < 6; i++) { const a = -1.57 + (i - 2.5) * 0.27, [px, py] = pol(x * 4, y * 4, a, 15 + r() * 11); forma(g, reta([[x * 4 - 3 + i, y * 4 + 2], [px, py], [x * 4 + 3 + i, y * 4 + 2]]), i % 2 ? "#6f9a3c" : "#88b34c", { volume: 0, traco: 1.8, tinta: "#38501e" }); } } }
function chamine(g, x, y, h, N, semente) { const a = [x * 4, y * 4], b = [(x + 9) * 4, y * 4], M = { ...N, parede: N.n <= 3 ? "seixo" : N.n <= 7 ? "pedra" : N.n === 8 ? "tijolo" : N.parede, cor: "#8a7a68" }; parede(g, a, b, [a[0], (y - h) * 4], M, 0.1, semente); regua(g, [a[0] - 5, (y - h) * 4], [b[0] + 5, (y - h) * 4], 7, N.n >= 10 ? OURO : "#bdb19a"); return [x + 4.5, y - h - 2]; }

// ───────────── Os prédios ─────────────
/** Devolve onde ficam as peças que se mexem no jogo, no espaço antigo (120 de largura). */
const COR_DO_PREDIO = { commandCenter: "#c8402c", barracks: "#a83a30", farm: "#d9932e", sawmill: "#6f8f3c", mint: "#80589f", housing: "#4f86a8" };
const PREDIO = {
  commandCenter(g, N) {
    const n = N.n, r = {}, c = n >= 4;
    const fundo = torre(g, 46 - n * 0.4, 76, 28 + n * 0.8, 32 + n * 2.3, c ? 16 + n * 0.4 : 0, N, 3);
    if (n >= 3) janela(g, 57, 76 - (32 + n * 2.3) + 7, 6, 8, N, { flores: false });
    bandeirola(g, fundo.cx, fundo.topo + (c ? 0 : 20), c ? 34 : 60, N.telha, N);
    torre(g, 24, 108, 72, 34 + n * 1.5, 0, N, 5);
    if (n >= 2) { const h = 32 + n * 3, w = 20 + Math.min(5, n * 0.5); for (const [x, s] of [[7, 7], [113 - w, 9]]) { const t = torre(g, x, 111, w, h, c ? 14 + n : 0, N, s); if (n >= 3) forma(g, reta([[t.cx - 5, t.t + 62], [t.cx - 5, t.t + 34], [t.cx, t.t + 27], [t.cx + 5, t.t + 34], [t.cx + 5, t.t + 62]]), "#3a2414", { volume: 3, traco: 3.4, luz: [0.6, 0.7] }); if (n >= 8) bandeirola(g, t.cx, t.topo - 14, 30, mistura(N.telha, OURO, 0.5), N); } }
    else { for (let i = 0; i < 7; i++) for (const s of [0, 1]) { const x = (s ? 92 + i * 3.6 : 4 + i * 3.6) * 4, a = 74 + ((i * 7) % 5) * 5; forma(g, reta([[x, 444], [x, 444 - a + 14], [x + 7, 444 - a], [x + 14, 444 - a + 14], [x + 14, 444]]), i % 2 ? "#a8703a" : "#8a5a30", { volume: 4, traco: 3.4 }); } }
    for (const x of n >= 4 ? [33, 76] : [35, 76]) estandarte(g, x, 74 - n * 0.4, 9 + n * 0.25, 18 + n * 0.8, N.telha, N);
    porta(g, 49, 111, 22, 20 + n * 0.5, N);
    if (n >= 5) { forma(g, oval(240, 336 - n * 2.4, 25, 25), n >= 9 ? OURO : metal, { volume: 6 }); forma(g, oval(240, 336 - n * 2.4, 18, 18), N.telha, { volume: 4, traco: 2.4 }); pata(g, 240, 336 - n * 2.4, 0.95, "#ffe0a0"); }
    else for (const s of [-1, 1]) forma(g, tubo([[240 + s * 5, 330], [240 + s * 24, 322], [240 + s * 32, 298]], [8, 7, 2]).p, OSSO, { volume: 5, traco: 3.6 });
    if (n >= 6) for (const [x, y, w] of [[40, 112.5, 40], [36, 115, 48]]) { const p = new Path2D(); p.roundRect(x * 4, y * 4 - 6, w * 4, 11, 4); forma(g, p, n >= 9 ? "#efe6d0" : "#a99e88", { volume: 3, traco: 3 }); }
    if (n >= 7) { const p = reta([[212, 446], [268, 446], [274, 462], [206, 462]]); forma(g, p, N.telha, { volume: 4, traco: 3 }); }
    tocha(g, 38, 112, N); tocha(g, 82, 112, N); matinho(g, [6, 26, 97, 114]); return r;
  },
  barracks(g, N) {
    const n = N.n;
    if (n >= 4) { const t = torre(g, 86 - n * 0.3, 99, 18 + n * 0.5, 34 + n * 3, n >= 6 ? 15 + n * 0.6 : 0, N, 21); janela(g, 93, 99 - (34 + n * 3) + 9, 6, 7, N, { flores: false }); if (n >= 5) bandeirola(g, t.cx, n >= 6 ? t.topo - 8 : t.topo + 16, 42, N.telha, N); }
    const c = casa(g, { x: 9, y: 108, frente: 40, lado: 46, h: 25 + n * 1.3, bico: 23 + n * 0.3, semente: 31 }, N);
    porta(g, 20, 107, 18, 20 + n * 0.4, N);
    const my = c.bico[1] + 92; // escudo com espadas
    for (const s of [-1, 1]) { g.save(); g.translate(116, my); g.scale(s, 1); g.rotate(-0.78); forma(g, reta([[-34, -4], [34, -4], [44, 0], [34, 4], [-34, 4]]), metal, { volume: 3, traco: 3.2 }); forma(g, reta([[-38, -13], [-31, -13], [-31, 13], [-38, 13]]), n >= 7 ? OURO : "#8a5a30", { volume: 2, traco: 2.8 }); g.restore(); }
    forma(g, curva([[96, my - 18], [116, my - 24], [136, my - 18], [134, my + 8], [116, my + 24], [98, my + 8]]), n <= 2 ? "#9a6434" : N.telha, { volume: 6, traco: 4, dentro: (q) => { if (n >= 4) { q.strokeStyle = n >= 8 ? OURO : "#cdd3da"; q.lineWidth = 8; q.stroke(curva([[96, my - 18], [116, my - 24], [136, my - 18], [134, my + 8], [116, my + 24], [98, my + 8]])); } } }); pata(g, 116, my, 0.85, "#ffe0a0");
    janela(g, 60, 87 - n * 1.15, 7, 8, N, { flores: false }); if (n >= 2) janela(g, 77, 83.6 - n * 1.15, 7, 8, N, { flores: false });
    if (n >= 3) { for (const k of [0, 1, 2].slice(0, n >= 7 ? 3 : 2)) { const x = 248 + k * 34, y = 424 - k * 7; forma(g, oval(x, y, 17, 17), k % 2 ? N.telha : "#d9c08a", { volume: 5, traco: 4 }); forma(g, oval(x, y, 6, 6), n >= 8 ? OURO : metal, { volume: 3, traco: 2.6 }); } }
    // Cavalete de lanças e o boneco que já apanhou bastante.
    for (let i = 0; i < Math.min(4, 1 + Math.ceil(n / 3)); i++) { const x = 12 + i * 11; cabo(g, x, 446, x + 9, 356, 3, "#a8703a"); forma(g, reta([[x + 4, 358], [x + 11, 332], [x + 16, 359]]), metal, { volume: 2.4, traco: 2.8 }); }
    cabo(g, 432, 446, 432, 350, 6); cabo(g, 396, 376, 468, 372, 5, "#d9b468");
    forma(g, curva([[410, 364], [454, 362], [456, 404], [432, 412], [408, 406]]), n >= 6 ? "#b58a5a" : "#dcb96c", { volume: 9, traco: 4, dentro: (q, t) => { pelo(q, t, [404, 360, 56, 54], { n: 40, semente: 3, tamanho: 12 }); if (n >= 5) { q.strokeStyle = "#fff0cf"; q.lineWidth = 5; q.stroke(oval(432, 386, 14, 14)); q.fillStyle = "#c8402c"; q.fill(oval(432, 386, 6, 6)); } } });
    forma(g, oval(432, 342, 21, 21), "#ecd08e", { volume: 7, traco: 4 }); for (const s of [-1, 1]) { linha(g, [[432 + s * 8 - 4, 336], [432 + s * 8 + 4, 344]], 3); linha(g, [[432 + s * 8 + 4, 336], [432 + s * 8 - 4, 344]], 3); }
    if (n >= 4) forma(g, curva([[410, 338], [414, 320], [432, 314], [450, 320], [454, 338], [432, 332]]), metal, { volume: 5, traco: 3.6 });
    cabo(g, 444, 390, 462, 352, 2.6, "#c98a4c"); forma(g, reta([[460, 356], [470, 338], [456, 344]]), "#fff0cf", { volume: 1, traco: 2 });
    matinho(g, [3, 54, 92]); return {};
  },
  farm(g, N) {
    const n = N.n, r = {}, celeiro = { ...N, cor: mistura(N.cor, "#b8372a", n <= 1 ? 0.2 : 0.75), cobre: 0 };
    if (n >= 3) { // moinho: as pás giram no jogo
      const M = { ...N, parede: ["", "", "", "tabua", "seixo", "seixo", "clara", "enxaimel", "tijolo", "clara", "real"][n] }, alto = 40 + n * 1.6;
      const x = 300, w = 116, y = 412, h = alto * 4, p = reta([[x, y - 4], [x + 24, y - h], [x + w - 24, y - h], [x + w, y - 4]]); g.save(); g.clip(p); g.save(); g.translate(x, y); PAREDE[M.parede](g, w, h, sorteio(43), "#e0c890"); g.restore(); const s = g.createLinearGradient(x, 0, x + w, 0); s.addColorStop(0.1, "#fff3cf60"); s.addColorStop(0.45, "#fff3cf00"); s.addColorStop(1, "#2b1430a0"); g.fillStyle = s; g.fillRect(x, y - h, w, h); g.restore(); g.strokeStyle = TINTA; g.lineWidth = 5.4; g.stroke(p);
      const q = new Path2D(); q.moveTo(x + 10, y - h + 6); q.quadraticCurveTo(x + w / 2, y - h - 88, x + w - 10, y - h + 6); q.quadraticCurveTo(x + w / 2, y - h + 24, x + 10, y - h + 6); g.save(); g.clip(q); g.save(); g.translate(x, y - h + 18); TELHADO[N.telhado](g, w, 90, sorteio(44), N.telha); g.restore(); const l = g.createLinearGradient(x, 0, x + w, 0); l.addColorStop(0.4, "#2b143000"); l.addColorStop(1, "#2b1430a0"); g.fillStyle = l; g.fillRect(x, y - h - 80, w, 110); g.restore(); g.stroke(q);
      janela(g, 86.5, 103 - alto + 20, 6, 7, N, { flores: false }); r.moinho = [89.5, 103 - alto - 2];
    }
    const c = casa(g, { x: 8, y: 106, frente: 38 + n * 0.2, lado: 30 + n * 0.4, h: 24 + n, bico: 21 + n * 0.2, semente: 41 }, celeiro);
    // Portão de celeiro com X branco.
    const [px, py, pw, ph] = [64, 424, 88, 80 + n * 2], r0 = sorteio(6), k = 5; for (let i = 0; i < k; i++) prancha(g, px + (i * pw) / k, py - ph, pw / k, ph - 2 + i, mistura(n <= 2 ? "#6b4a2c" : "#8a2d20", "#d98a5a", r0() * 0.25), r0);
    const branco = n >= 10 ? OURO : n <= 2 ? "#a88a60" : "#f6e8c8"; for (const [a, b] of [[[px, py - 4], [px + pw, py - ph]], [[px, py - ph], [px + pw, py + 2]], [[px, py - 2], [px, py - ph]], [[px + pw, py + 2], [px + pw, py - ph]], [[px, py - ph], [px + pw, py - ph]]]) regua(g, a, b, 4.6, branco);
    forma(g, oval(108, c.bico[1] + 74, 17, 19), "#3a2010", { volume: 5, luz: [0.6, 0.7], dentro: (q) => pelo(q, tons("#e6bd62"), [88, c.bico[1] + 74, 40, 22], { n: 30, ang: -1.5, tamanho: 14, forca: 1 }) });
    if (n >= 5) { const [x, y] = [c.topo[0] + 100, c.topo[1] - 24]; cabo(g, x, y + 8, x, y - 34, 2.6, "#5f6570"); linha(g, [[x - 20, y - 16], [x, y - 17], [x + 20, y - 18]], 4.4, "#5f6570"); forma(g, curva([[x - 24, y - 52], [x - 12, y - 42], [x + 4, y - 46], [x + 10, y - 62], [x + 18, y - 60], [x + 24, y - 54], [x + 16, y - 50], [x + 10, y - 34], [x - 12, y - 32]]), n >= 8 ? OURO : metal, { volume: 4, traco: 3.2 }); } // galo do vento
    if (n >= 2) { const x = 262, y = 440; for (const [dx, dy, e] of n >= 6 ? [[0, 0, 1], [-34, 4, 0.8], [-14, -34, 0.8]] : [[0, 0, 0.95]]) { g.save(); g.translate(x + dx, y + dy); g.scale(e, e); forma(g, oval(0, -22, 26, 24), "#e0b04e", { volume: 7, traco: 4, dentro: (q, t) => { for (let i = 1; i < 6; i++) { q.strokeStyle = i % 2 ? t.sombra : t.luz; q.lineWidth = 2; q.stroke(oval(0, -22, i * 4.6, i * 4.2)); } pelo(q, t, [-26, -46, 52, 48], { n: 26, tamanho: 9, semente: 4 }); } }); g.restore(); } } else saco(g, 60, 110);
    if (n >= 4) saco(g, 57, 111);
    // Horta que cresce com o nível.
    const cant = Math.min(8, 2 + n); forma(g, curva([[288, 448], [310, 432], [388, 424], [470, 432], [476, 450], [400, 460], [310, 460]]), "#7a4d26", { volume: 6, traco: 4, dentro: (q, t) => { for (let i = 0; i < 4; i++) linha(q, [[288, 436 + i * 8], [380, 430 + i * 8], [476, 438 + i * 8]], 2.6, t.sombra, 0.8); } });
    for (let i = 0; i < cant; i++) { const x = 306 + (i * 150) / Math.max(1, cant - 1), y = 446 - (i % 2) * 9, t = n <= 3 ? 0 : n <= 6 ? i % 2 : i % 3; for (const a of [-2.1, -1.57, -1.05]) forma(g, tubo([[x, y - 4], pol(x, y - 4, a, 10), pol(x, y - 4, a + 0.2, 19)], [4, 5, 1]).p, "#6fa83c", { volume: 2.4, traco: 2.2, tinta: "#38501e" }); forma(g, t === 2 ? oval(x, y, 12, 9) : oval(x, y, 8, 9), ["#e2513a", "#f08a2e", "#f0b23a"][t], { volume: 3.4, traco: 3 }); }
    if (n >= 7) { g.save(); g.translate(-16, 0); cabo(g, 466, 456, 466, 372, 3.6); cabo(g, 446, 396, 486, 392, 3.4); forma(g, curva([[454, 392], [478, 390], [482, 424], [450, 426]]), "#4f86a8", { volume: 5, traco: 3.4 }); forma(g, oval(466, 376, 11, 11), "#ecd08e", { volume: 4, traco: 3.2 }); forma(g, curva([[448, 370], [458, 364], [466, 350], [474, 364], [484, 370], [466, 374]]), "#c99a4a", { volume: 3, traco: 3 }); g.restore(); }
    matinho(g, [4, 50]); return r;
  },
  sawmill(g, N) {
    const n = N.n;
    if (n >= 6) casa(g, { x: 66, y: 95, frente: 24 + n * 0.3, lado: 22, h: 20 + n, bico: 15, semente: 55 }, N);
    if (n >= 8) chamine(g, 96, 68, 24, N, 57);
    const c = casa(g, { x: 8, y: 106, frente: 44, lado: 38, h: 25 + n * 1.1, bico: 21 + n * 0.3, semente: 51 }, N);
    const y0 = 424, h = 94 + n * 2.4, p = reta([[58, y0 - 4], [58, y0 - h], [182, y0 - h + 4], [182, y0 + 2]]); // boca da oficina
    forma(g, p, "#2c190d", { volume: 9, luz: [0.6, 0.7], traco: 5, dentro: (q) => { for (let i = 0; i < 4; i++) { linha(q, [[70 + i * 30, y0], [70 + i * 30, y0 - h]], 7, "#4a2c18"); } forma(q, oval(84, y0 - h + 34, 13, 13), "#4d4a55", { volume: 3, traco: 2 }); forma(q, reta([[126, y0 - h + 14], [170, y0 - h + 18], [168, y0 - h + 30], [126, y0 - h + 24]]), metal, { volume: 2, traco: 2 }); } });
    regua(g, [50, y0 - h], [190, y0 - h + 4], 8, n >= 10 ? OURO : n >= 6 ? "#b8ad98" : "#b9824a"); for (const x of [58, 182]) regua(g, [x, y0], [x, y0 - h], 6.5, n >= 9 ? "#efe6d0" : "#9a6434");
    // Bancada: a serra gira no jogo.
    const t = tubo([[36, 420], [120, 422], [212, 424]], [11, 11, 11]); forma(g, t.p, n >= 7 ? "#8d949c" : "#c98a4c", { volume: 5, traco: 4, dentro: (q) => veios(q, t, 5) }); for (const x of [52, 196]) cabo(g, x, 446, x, 428, 6);
    // Machado e serrote na empena.
    const my = c.bico[1] + 74; if (n >= 2) for (const s of [-1, 1]) { g.save(); g.translate(120, my); g.scale(s, 1); g.rotate(-0.9); cabo(g, -30, 0, 26, 0, 3.6); forma(g, curva([[14, -4], [18, -22], [38, -24], [38, -2], [22, 4]]), n >= 8 ? OURO : metal, { volume: 4, traco: 3 }); g.restore(); }
    janela(g, 63, 84.6 - n, 7, 7, N); if (n >= 5) janela(g, 77, 81.8 - n, 6, 7, N);
    toras(g, 82, 107, Math.min(4, 2 + Math.floor(n / 3)));
    if (n >= 3) for (let i = 0; i < Math.min(4, n - 2); i++) { g.save(); g.translate(232, 452 - i * 9); prancha(g, 0, 0, 76, 8, i % 2 ? "#e7bd7e" : "#d3a05f", sorteio(i + 3), true, 2.8); g.restore(); }
    if (n >= 4) { g.save(); g.translate(-4, -8); forma(g, tubo([[448, 446], [448, 424], [448, 412]], [18, 17, 19]).p, "#8a5a30", { volume: 6, traco: 4 }); forma(g, oval(448, 408, 19, 8), "#e3b472", { volume: 2, traco: 3 }); g.save(); g.translate(452, 392); g.rotate(-1.1); cabo(g, -14, 0, 44, 0, 3.6); forma(g, curva([[-16, -14], [-4, -12], [-2, 12], [-20, 14]]), metal, { volume: 4, traco: 3 }); g.restore(); g.restore(); }
    if (n >= 7) bandeirola(g, c.topo[0], c.topo[1] - 20, 40, N.telha, N);
    { const s = sorteio(4); for (let i = 0; i < 40; i++) { g.fillStyle = s() < 0.5 ? "#e7bd7e" : "#c98a4c"; g.fill(oval(70 + s() * 130, 444 + s() * 12, 3.4, 1.8, s())); } }
    matinho(g, [4, 57, 117]); return { serra: [30, 103] };
  },
  mint(g, N) {
    const n = N.n;
    if (n >= 4) { torre(g, 81, 100, 20 + n * 0.5, 34 + n * 3, 14 + n * 0.7, N, 61); janela(g, 88.5 + n * 0.15, 100 - (34 + n * 3) + 9, 6, 7, N, { flores: false }); }
    if (n >= 8) torre(g, 2, 98, 18, 40 + n * 2, 16, N, 65);
    const m = torre(g, 14, 109, 66, 38 + n * 1.3, 22 + n * 1.7, N, 63);
    forma(g, oval(m.cx, m.topo - 16, 14, 14), n >= 3 ? "#ffd257" : "#b9824a", { volume: 5, traco: 3.6 });
    // A moeda gigante: de madeira pintada a ouro com raios.
    const R = 48 + n * 1.6, y = 318 - n * 1.5; if (n >= 7) for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, q = pol(188, y, a, R + (n >= 9 ? 26 : 17)); forma(g, reta([pol(188, y, a - 0.15, R), q, pol(188, y, a + 0.15, R)]), i % 2 ? OURO : N.telha, { volume: 3, traco: 2.8 }); }
    const [bo, mi] = n <= 1 ? ["#7a5230", "#a87c48"] : n <= 2 ? ["#8a5a30", "#c9954c"] : n <= 4 ? ["#8f6a2a", "#d3a648"] : ["#b97a10", "#ffc83d"];
    forma(g, oval(188, y, R, R), bo, { volume: 7, traco: 5 }); forma(g, oval(187, y - 1, R - 8, R - 8), mi, { volume: 7, traco: 2.6, tinta: "#8a560a", dentro: (q, c) => { if (n <= 2) for (let i = -3; i < 4; i++) linha(q, [[188 + i * 15, y - 60], [188 + i * 15, y + 60]], 2.6, c.sombra, 0.8); q.strokeStyle = c.sombra; q.lineWidth = 3; q.stroke(oval(187, y - 1, R - 17, R - 17)); } }); pata(g, 187, y - 1, 2.1, "#8a560a"); pata(g, 185.5, y - 3, 2.1, n >= 5 ? "#fff0b8" : "#f0d08a"); if (n >= 4) linha(g, [[187 - R * 0.62, y - R * 0.2], [187 - R * 0.42, y - R * 0.56], [187 - R * 0.05, y - R * 0.68]], 6, "#fffbe0", 0.85);
    porta(g, 40, 110, 14, 13 + n * 0.25, N); if (n >= 2) { janela(g, 20, 77 - n, 6, 8, N, { flores: false }); janela(g, 68, 77 - n, 6, 8, N, { flores: false }); }
    moedas(g, 90, 111, 2 + n * 2);
    if (n >= 3) { g.save(); g.translate(436, 446); forma(g, reta([[-36, 0], [-36, -34], [36, -34], [36, 0]]), n >= 7 ? N.telha : MADEIRA, { volume: 7, traco: 4 }); if (n >= 5) moedas(g, 0, -9.4, 9); forma(g, curva([[-37, n >= 5 ? -58 : -34], [-24, n >= 5 ? -80 : -56], [24, n >= 5 ? -80 : -56], [37, n >= 5 ? -58 : -34]]), n >= 7 ? N.telha : "#c98a4c", { volume: 6, traco: 4 }); for (const x of [-22, 22]) forma(g, reta([[x - 5, 0], [x - 5, -34], [x + 5, -34], [x + 5, 0]]), n >= 8 ? OURO : metal, { volume: 3, traco: 2.8 }); forma(g, reta([[-7, -30], [7, -30], [7, -14], [-7, -14]]), OURO, { volume: 3, traco: 2.8 }); g.restore(); }
    if (n >= 6) { saco(g, 74, 112, "#e6cf9a"); g.fillStyle = "#b97a10"; g.fill(oval(296, 428, 8, 8)); }
    if (n >= 9) for (const [x, a] of [[8, 0], [13, 1], [10.5, 2]]) forma(g, reta([[x * 4 - 14, 448 - (a === 2 ? 16 : 0)], [x * 4 - 9, 434 - (a === 2 ? 16 : 0)], [x * 4 + 9, 434 - (a === 2 ? 16 : 0)], [x * 4 + 14, 448 - (a === 2 ? 16 : 0)]]), OURO, { volume: 4, traco: 3 });
    matinho(g, [15, 62]); return {};
  },
  housing(g, N) {
    const n = N.n;
    if (n >= 6) { casa(g, { x: 62, y: 92, frente: 28, lado: 22, h: 28 + n * 0.8, bico: 18, semente: 75 }, N); janela(g, 72.5, 92 - 28 - n * 0.8 + 6, 7, 8, N); }
    const f = chamine(g, 66, 62, 24 + n * 0.8, N, 77);
    const c = casa(g, { x: 8, y: 108, frente: 42, lado: 50, h: 23 + n * 1.2, bico: 25 + n * 0.4, semente: 71 }, N);
    porta(g, 21, 107, 15, 18 + n * 0.3, N); janela(g, 25, 75 - n * 1.25, 8, 8, N); janela(g, 58, 90 - n * 0.75, 8, 8, N); if (n >= 2) janela(g, 76, 86.4 - n * 0.75, 8, 8, N);
    // Lua na placa: aqui se dorme.
    if (n >= 3) { linha(g, [[196, 318], [232, 312]], 6); linha(g, [[196, 318], [232, 312]], 3, "#9a6434"); const p = new Path2D(); p.roundRect(203, 322, 34, 34, 7); forma(g, p, "#34507a", { volume: 4, traco: 3.6 }); forma(g, new Path2D("M224 327A13 13 0 1 0 231 347A11 11 0 0 1 224 327Z"), "#ffe9a0", { volume: 2, traco: 2 }); }
    // Varal de roupa, que enche com a casa.
    if (n >= 4) { cabo(g, 312, 456, 312, 382, 3.4); cabo(g, 424, 452, 424, 376, 3.4); linha(g, [[312, 386], [368, 395], [424, 380]], 3); const q = Math.min(5, n - 2); for (let i = 0; i < q; i++) { const x = 326 + (i * 84) / Math.max(1, q - 1), y = 388 - Math.abs(2 - i) * 1.2; forma(g, i % 2 ? reta([[x - 9, y], [x + 11, y], [x + 13, y + 34], [x + 2, y + 32], [x + 1, y + 14], [x - 2, y + 34], [x - 12, y + 32]]) : curva([[x - 12, y], [x + 12, y], [x + 13, y + 26], [x, y + 30], [x - 13, y + 26]]), ["#fff3dc", "#d9829a", "#8fb8d0", "#e9b53a", "#fff3dc"][i], { volume: 4, traco: 3 }); } }
    else { const p = curva([[196, 446], [186, 428], [204, 420], [248, 422], [262, 432], [250, 448]]); forma(g, p, "#f6efdf", { volume: 7, traco: 4 }); linha(g, [[206, 428], [226, 434], [244, 430]], 3, "#c9bda6"); }
    barril(g, 112, 111, 0.95); if (n >= 5) { for (let i = 0; i < 5; i++) { const x = 206 + i * 18; forma(g, tubo([[x, 450], [x, 436], [x + 2, 424]], [2.4, 2.4, 2]).p, "#6f9a3c", { volume: 1, traco: 2 }); for (let k = 0; k < 5; k++) forma(g, oval(...pol(x + 2, 420, k * 1.257, 6), 4.6, 4.6), ["#ff8a78", "#fff0b8", "#d9a0d0"][i % 3], { volume: 1, traco: 1.8 }); g.fillStyle = OURO; g.fill(oval(x + 2, 420, 3.6, 3.6)); } }
    if (n >= 8) { forma(g, reta([[c.topo[0] + 90, c.topo[1] + 20], [c.topo[0] + 90, c.topo[1] - 6], [c.topo[0] + 112, c.topo[1] - 26], [c.topo[0] + 134, c.topo[1] - 10], [c.topo[0] + 134, c.topo[1] + 34]]), mistura("#efe6d0", N.telha, 0.15), { volume: 6, traco: 4.4 }); janela(g, (c.topo[0] + 101) / 4, (c.topo[1] - 2) / 4, 5.4, 6, N, { flores: false }); }
    matinho(g, [4, 40, 60]); return { fumaca: f };
  },
};
/** O que muda em cada nível: parede, telhado e a cor da telha. */
function materiaisDo(id, n) {
  const cor = COR_DO_PREDIO[id], claro = [0, 0, 0, 0, 0, -0.1, 0.05, 0, 0.04, 0.02][n - 1];
  return { n, cor, parede: PAREDE_DO_NIVEL[n - 1], telhado: TELHADO_DO_NIVEL[n - 1], telha: claro < 0 ? mistura(cor, "#2b1430", -claro) : mistura(cor, "#ffffff", claro) };
}
function desenharPredio(g, id, nivel) { return PREDIO[id](g, materiaisDo(id, nivel)); }

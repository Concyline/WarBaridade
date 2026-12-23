// Pincel das artes do jogo: formas com luz, sombra, textura e contorno de tinta. Roda no Chromium (canvas 2D).
const TINTA = "#2a180d";

/** Sorteio com semente: o mesmo pelo sai igual em todos os quadros, e o bicho não "ferve". */
function sorteio(semente) {
  let s = (semente * 7919 + 13) % 2147483647 || 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** Curva fechada que passa pelos pontos (Catmull-Rom). */
function curva(pontos, fechada = true) {
  const p = new Path2D(), n = pontos.length;
  const em = (i) => (fechada ? pontos[(i + n) % n] : pontos[Math.max(0, Math.min(n - 1, i))]);
  p.moveTo(...pontos[0]);
  for (let i = 0; i < (fechada ? n : n - 1); i++) {
    const [a, b, c, d] = [em(i - 1), em(i), em(i + 1), em(i + 2)];
    p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (fechada) p.closePath();
  return p;
}
const reta = (pontos) => { const p = new Path2D(); pontos.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
const oval = (x, y, rx, ry, giro = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, giro, 0, 7); return p; };

/** Amostra a espinha de um tubo: posição e direção de 0 a 1. */
function espinha(pontos, passos = 24) {
  const n = pontos.length, em = (i) => pontos[Math.max(0, Math.min(n - 1, i))], saida = [];
  for (let k = 0; k <= passos; k++) {
    const t = (k / passos) * (n - 1), i = Math.min(n - 2, Math.floor(t)), u = t - i;
    const [a, b, c, d] = [em(i - 1), em(i), em(i + 1), em(i + 2)];
    const f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u);
    saida.push([f(0), f(1)]);
  }
  return saida.map((p, k) => {
    const a = saida[Math.max(0, k - 1)], b = saida[Math.min(passos, k + 1)];
    return { x: p[0], y: p[1], a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  });
}
/** Membro, pescoço ou rabo: uma linha com largura que muda pelo caminho. `redondo`: pontas arredondadas. */
function tubo(pontos, larguras, redondo = true) {
  const e = espinha(pontos), n = e.length - 1;
  const larg = (k) => { const t = (k / n) * (larguras.length - 1), i = Math.min(larguras.length - 2, Math.floor(t)), u = t - i, s = u * u * (3 - 2 * u); return larguras[i] * (1 - s) + larguras[i + 1] * s; };
  const cima = [], baixo = [];
  e.forEach((p, k) => {
    const l = larg(k);
    cima.push([p.x + Math.sin(p.a) * l, p.y - Math.cos(p.a) * l]);
    baixo.push([p.x - Math.sin(p.a) * l, p.y + Math.cos(p.a) * l]);
  });
  const p = new Path2D();
  p.moveTo(...cima[0]);
  cima.forEach((q) => p.lineTo(...q));
  if (redondo) p.arc(e[n].x, e[n].y, larg(n), e[n].a - Math.PI / 2, e[n].a + Math.PI / 2);
  baixo.reverse().forEach((q) => p.lineTo(...q));
  if (redondo) p.arc(e[0].x, e[0].y, larg(0), e[0].a + Math.PI / 2, e[0].a + Math.PI * 1.5);
  p.closePath();
  return { p, em: (t, lado = 0) => { const k = Math.max(0, Math.min(n, Math.round(t * n))), q = e[k], l = larg(k) * lado; return [q.x - Math.sin(q.a) * l, q.y + Math.cos(q.a) * l, q.a, larg(k)]; } };
}

const mistura = (a, b, k) => {
  const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = n(a), y = n(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, "0")).join("");
};
/** Três tons de uma cor: luz puxa para o creme e sombra puxa para o roxo escuro. */
const tons = (cor) => ({ base: cor, luz: mistura(cor, "#fff1cf", 0.42), sombra: mistura(cor, "#2b1430", 0.45) });

/**
 * A forma pintada: cor, volume, textura e contorno.
 * o.luz: de onde vem a luz (padrão: cima e esquerda). o.volume: tamanho da sombra. o.dentro(g): pinta recortado na forma.
 */
function forma(g, caminho, cor, o = {}) {
  const c = typeof cor === "string" ? tons(cor) : cor, v = o.volume ?? 14, traco = o.traco ?? 4.2;
  const [lx, ly] = o.luz ?? [-0.62, -0.78];
  g.save();
  g.fillStyle = c.base;
  g.fill(caminho);
  g.save();
  g.clip(caminho);
  if (o.dentro) o.dentro(g, c);
  if (v) {
    // Sombra própria: o que sobra da forma quando ela anda na direção da luz.
    const lua = (quanto, estilo, alfa, borra) => {
      const p = new Path2D();
      p.rect(-900, -900, 1800, 1800);
      p.addPath(caminho, new DOMMatrix().translate(lx * quanto, ly * quanto));
      g.save();
      g.filter = `blur(${borra}px)`;
      g.globalAlpha = alfa;
      g.fillStyle = estilo;
      g.fill(p, "evenodd");
      g.restore();
    };
    lua(v, c.sombra, 0.62, v * 0.42);
    lua(v * 0.45, c.sombra, 0.45, v * 0.16);
    lua(-v * 0.5, c.luz, 0.6, v * 0.3);
  }
  if (o.porCima) o.porCima(g, c);
  g.restore();
  if (traco) {
    g.lineJoin = g.lineCap = "round";
    g.strokeStyle = o.tinta ?? TINTA;
    g.lineWidth = traco;
    g.stroke(caminho);
  }
  g.restore();
}

/** Tufos de pelo numa caixa [x, y, largura, altura]. `ang(x, y)`: para onde o pelo cai. */
function pelo(g, c, caixa, o = {}) {
  const r = sorteio(o.semente ?? 1), [x, y, w, h] = caixa, n = o.n ?? 90, l = o.tamanho ?? 13;
  g.save();
  g.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h, a = (typeof o.ang === "function" ? o.ang(px, py) : o.ang ?? Math.PI / 2) + (r() - 0.5) * 0.7, t = l * (0.6 + r() * 0.8), claro = r() < 0.5;
    const ex = px + Math.cos(a) * t, ey = py + Math.sin(a) * t, d = (r() - 0.5) * t * 0.5;
    g.globalAlpha = (o.forca ?? 0.5) * (0.4 + r() * 0.6);
    g.fillStyle = claro ? c.luz : c.sombra;
    const lar = (o.grosso ?? 2.2) * (0.6 + r() * 0.7);
    g.beginPath(); // tufo: grosso na raiz e fino na ponta
    g.moveTo(px - Math.sin(a) * lar, py + Math.cos(a) * lar);
    g.quadraticCurveTo((px + ex) / 2 + d * Math.sin(a), (py + ey) / 2 - d * Math.cos(a), ex, ey);
    g.quadraticCurveTo((px + ex) / 2 + d * Math.sin(a), (py + ey) / 2 - d * Math.cos(a), px + Math.sin(a) * lar, py - Math.cos(a) * lar);
    g.fill();
  }
  g.restore();
}
/** Pelo que segue um tubo. */
function peloNoTubo(g, c, t, o = {}) {
  const r = sorteio(o.semente ?? 1), n = o.n ?? 40;
  g.save();
  for (let i = 0; i < n; i++) {
    const [x, y, a] = t.em(r(), (r() - 0.5) * 1.9), l = (o.tamanho ?? 11) * (0.6 + r() * 0.8), b = a + (r() - 0.5) * 0.7, w = (o.grosso ?? 1.9) * (0.6 + r() * 0.6);
    g.globalAlpha = (o.forca ?? 0.5) * (0.4 + r() * 0.6);
    g.fillStyle = r() < 0.5 ? c.luz : c.sombra;
    g.beginPath();
    g.moveTo(x - Math.sin(b) * w, y + Math.cos(b) * w);
    g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l);
    g.lineTo(x + Math.sin(b) * w, y - Math.cos(b) * w);
    g.fill();
  }
  g.restore();
}
function linha(g, pontos, largura = 3, cor = TINTA, alfa = 1) {
  g.save();
  g.globalAlpha *= alfa;
  g.strokeStyle = cor;
  g.lineWidth = largura;
  g.lineCap = g.lineJoin = "round";
  g.stroke(curva(pontos, false));
  g.restore();
}
/** Madeira: veios ao longo de um tubo. */
function veios(g, t, semente = 3, cor = "#5a3216") {
  const r = sorteio(semente);
  for (let i = 0; i < 9; i++) {
    const l = (r() - 0.5) * 1.7, a = r() * 0.6, b = a + 0.2 + r() * 0.4, q = [];
    for (let k = 0; k <= 5; k++) { const [x, y] = t.em(a + ((b - a) * k) / 5, l + Math.sin(k + i) * 0.08); q.push([x, y]); }
    linha(g, q, 1.6, cor, 0.55);
  }
}
const metal = { base: "#8d949c", luz: "#e3e9ec", sombra: "#4a4f5c" };
function rebite(g, x, y, r = 4) { forma(g, oval(x, y, r, r), metal, { volume: 2.5, traco: 2 }); }

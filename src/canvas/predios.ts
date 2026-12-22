/**
 * Prédios da aldeia, desenhados em SVG: três quartos de frente, contorno de tinta, pedra, tábua, palha e telha.
 * Crescem em três fases (níveis 1 a 3, 4 a 6 e 7 a 10) e ganham enfeites pelo caminho.
 * Para usar arte pronta (img/novas/predio-*.png), troque o corpo de `fonteDoPredio`.
 */
import type { BuildingId } from "../core/game";

type P = readonly [number, number];
const n1 = (v: number) => Math.round(v * 10) / 10;
const poli = (...ps: P[]) => `M${ps.map(([x, y]) => `${n1(x)} ${n1(y)}`).join("L")}Z`;

/** Sorteio fixo: o mesmo prédio sai sempre igual. */
function dado(semente: number) {
  let s = semente * 7_919 + 13;
  return () => ((s = (s * 16_807) % 2_147_483_647) / 2_147_483_647);
}

const TINTA = "#2a180d";
let serie = 0;

/** Mostra `dentro` só no que cabe em `forma`; depois passa o contorno. */
function recorte(forma: string, cor: string, dentro: string, traco = 1.5): string {
  const id = `r${serie++}`;
  return `<clipPath id="${id}"><path d="${forma}"/></clipPath><path d="${forma}" fill="${cor}" stroke="none"/><g clip-path="url(#${id})" stroke="none">${dentro}</g><path d="${forma}" fill="none" stroke-width="${traco}"/>`;
}

/** Ponto dentro de um paralelogramo: `u` anda na largura e `v` na altura, de 0 a 1. */
const no = (a: P, b: P, d: P, u: number, v: number): P => [a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (d[1] - a[1]) * v];
type Material = "pedra" | "tabua" | "reboco" | "celeiro";
const COR_PAREDE: Record<Material, readonly [string, string, string]> = {
  pedra: ["#b9ad97", "#d2c7b0", "#8f8472"], tabua: ["#b57c43", "#cf9756", "#845527"],
  reboco: ["#ecd9b0", "#f8ebca", "#cdb383"], celeiro: ["#b9402f", "#d3573f", "#86281d"],
};

/** Parede em paralelogramo. a = pé esquerdo, b = pé direito, d = alto esquerdo. */
function parede(a: P, b: P, d: P, m: Material, sombra: number, semente: number, bico?: P): string {
  const r = dado(semente);
  const larg = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const alt = Math.hypot(d[0] - a[0], d[1] - a[1]);
  const topo = bico ? 1.9 : 1;
  const [base, luz, escuro] = COR_PAREDE[m];
  let s = "";
  if (m === "pedra") {
    const linhas = Math.max(3, Math.round(alt / 5));
    for (let j = 0; j < linhas * topo; j++) {
      let u = -((j % 2) * 0.5 * 8) / larg;
      while (u < 1) {
        const w = (6 + r() * 5) / larg;
        const v = j / linhas;
        const k = 1 / linhas;
        const g = 0.5 / larg;
        const gv = 0.45 / alt;
        const tom = r();
        s += `<path d="${poli(no(a, b, d, u + g, v + gv), no(a, b, d, u + w - g, v + gv), no(a, b, d, u + w - g, v + k - gv), no(a, b, d, u + g, v + k - gv))}" fill="${tom < 0.3 ? luz : tom > 0.78 ? escuro : base}" fill-opacity="${n1(0.55 + r() * 0.45)}"/>`;
        s += `<path d="${poli(no(a, b, d, u + g, v + k - gv * 2.6), no(a, b, d, u + w - g, v + k - gv * 2.6), no(a, b, d, u + w - g, v + k - gv), no(a, b, d, u + g, v + k - gv))}" fill="#fff" fill-opacity=".28"/>`;
        u += w;
      }
    }
  } else if (m === "reboco") {
    for (let i = 0; i < 9; i++) {
      const [x, y] = no(a, b, d, r(), r());
      s += `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(3 + r() * 5)}" ry="${n1(1.5 + r() * 2)}" fill="${r() < 0.5 ? luz : escuro}" fill-opacity=".45"/>`;
    }
    // Enxaimel: vigas em volta e um X no meio.
    const viga = (u1: number, v1: number, u2: number, v2: number) => {
      const p = no(a, b, d, u1, v1);
      const q = no(a, b, d, u2, v2);
      return `<path d="M${n1(p[0])} ${n1(p[1])}L${n1(q[0])} ${n1(q[1])}" stroke="${TINTA}" stroke-width="4"/><path d="M${n1(p[0])} ${n1(p[1])}L${n1(q[0])} ${n1(q[1])}" stroke="#8a5429" stroke-width="2.5"/>`;
    };
    s += viga(0, 0, 0, topo) + viga(1, 0, 1, topo) + viga(0, 0.03, 1, 0.03) + viga(0, 1, 1, 1) + (larg > 30 ? viga(0.5, 0, 0.5, topo) : "");
    if (bico) s += viga(0.05, 1, 0.5, 1.7) + viga(0.95, 1, 0.5, 1.7);
  } else {
    const n = Math.max(3, Math.round(larg / 4.6));
    for (let i = 0; i < n; i++) {
      const q = [no(a, b, d, i / n, 0), no(a, b, d, (i + 1) / n, 0), no(a, b, d, (i + 1) / n, topo), no(a, b, d, i / n, topo)] as const;
      s += `<path d="${poli(...q)}" fill="${[base, luz, base, escuro][Math.floor(r() * 4)]}" fill-opacity=".6"/>`;
      s += `<path d="M${n1(q[0][0])} ${n1(q[0][1])}L${n1(q[3][0])} ${n1(q[3][1])}" stroke="${TINTA}" stroke-opacity=".55" stroke-width=".9"/>`;
      if (r() < 0.6) {
        const [x, y] = no(a, b, d, (i + 0.5) / n, r());
        s += `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx=".9" ry="1.7" fill="${TINTA}" fill-opacity=".35"/>`;
      }
    }
  }
  // Luz de cima, sombra do beiral e pé sujo de terra.
  const c: P = [b[0] + d[0] - a[0], b[1] + d[1] - a[1]];
  s += `<path d="${poli(no(a, b, d, 0, 0.8), no(a, b, d, 1, 0.8), c, d)}" fill="#2a120a" fill-opacity=".3"/><path d="${poli(a, b, no(a, b, d, 1, 0.14), no(a, b, d, 0, 0.14))}" fill="#4a3316" fill-opacity=".35"/>`;
  if (sombra) s += `<path d="M-60-80h300v300h-300z" fill="#2b1430" fill-opacity="${sombra}"/>`;
  return recorte(bico ? poli(a, b, c, bico, d) : poli(a, b, c, d), base, s);
}

type Cobertura = "palha" | "vermelha" | "verde" | "roxa";
const COR_TELHADO: Record<Cobertura, readonly [string, string, string]> = {
  palha: ["#dca640", "#f6cf6c", "#a36f22"], vermelha: ["#c4442c", "#e46a45", "#85251b"],
  verde: ["#6f8f3c", "#93b355", "#46602a"], roxa: ["#80589f", "#a67cc4", "#533870"],
};

/** Uma água do telhado. a = beiral esquerdo, b = beiral direito, d = cumeeira esquerda. */
function telhado(a: P, b: P, d: P, m: Cobertura, sombra: number, semente: number): string {
  const r = dado(semente);
  const larg = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const alt = Math.hypot(d[0] - a[0], d[1] - a[1]);
  const [base, luz, escuro] = COR_TELHADO[m];
  const c: P = [b[0] + d[0] - a[0], b[1] + d[1] - a[1]];
  let s = "";
  let forma = poli(a, b, c, d);
  if (m === "palha") {
    // Beiral desfiado.
    const pontas = Math.round(larg / 3);
    const beira: P[] = [];
    for (let i = 0; i <= pontas; i++) {
      const [x, y] = no(a, b, d, i / pontas, i % 2 ? -0.09 - r() * 0.05 : 0.02);
      beira.push([x, y]);
    }
    forma = poli(...beira, c, d);
    for (let j = 0; j < 4; j++) {
      const v = j / 4;
      s += `<path d="${poli(no(a, b, d, 0, v - 0.1), no(a, b, d, 1, v - 0.1), no(a, b, d, 1, v + 0.06), no(a, b, d, 0, v + 0.06))}" fill="${escuro}" fill-opacity=".5"/>`;
      for (let i = 0; i < larg * 0.8; i++) {
        const u = r();
        const p = no(a, b, d, u, v - 0.06 + r() * 0.05);
        const q = no(a, b, d, u + (r() - 0.5) * 0.03, v + 0.14 + r() * 0.12);
        s += `<path d="M${n1(p[0])} ${n1(p[1])}L${n1(q[0])} ${n1(q[1])}" stroke="${r() < 0.55 ? luz : r() < 0.5 ? escuro : base}" stroke-width="${n1(0.7 + r() * 0.8)}" stroke-opacity=".85"/>`;
      }
    }
  } else {
    const linhas = Math.max(4, Math.round(alt / 4.6));
    const n = Math.max(4, Math.round(larg / 5));
    for (let j = linhas; j >= 0; j--) {
      for (let i = -1; i <= n; i++) {
        const u = (i + (j % 2) * 0.5) / n;
        const [x0, y0] = no(a, b, d, u, (j + 1) / linhas);
        const [x1, y1] = no(a, b, d, u + 1 / n, (j + 1) / linhas);
        const [x2, y2] = no(a, b, d, u + 1 / n, (j + 0.25) / linhas);
        const [x3, y3] = no(a, b, d, u + 0.5 / n, (j - 0.3) / linhas);
        const [x4, y4] = no(a, b, d, u, (j + 0.25) / linhas);
        const tom = r();
        s += `<path d="M${n1(x0)} ${n1(y0)}L${n1(x1)} ${n1(y1)}L${n1(x2)} ${n1(y2)}Q${n1(x3)} ${n1(y3)} ${n1(x4)} ${n1(y4)}Z" fill="${tom < 0.25 ? luz : tom > 0.8 ? escuro : base}" stroke="${escuro}" stroke-width=".7"/>`;
      }
    }
  }
  s += `<path d="${poli(no(a, b, d, 0, 0.72), no(a, b, d, 1, 0.72), c, d)}" fill="#fff3c0" fill-opacity=".22"/>`;
  if (sombra) s += `<path d="M-60-80h300v300h-300z" fill="#2b1430" fill-opacity="${sombra}"/>`;
  return recorte(forma, base, s);
}

interface Casa { x: number; y: number; frente: number; lado: number; h: number; bico: number; par: Material; tel: Cobertura; semente: number }

/** Casa em três quartos: oitão à esquerda, lado comprido à direita. */
function casa(c: Casa): string {
  const cai = c.lado * 0.2;
  const a: P = [c.x, c.y - 3];
  const b: P = [c.x + c.frente, c.y];
  const e: P = [b[0] + c.lado, c.y - cai];
  const cima = (p: P, h: number): P => [p[0], p[1] - h];
  const bico: P = [c.x + c.frente / 2, c.y - 1.5 - c.h - c.bico];
  const fora = 3.6; // o telhado passa da parede
  const incl = c.bico / (c.frente / 2);
  const beiral: P = [b[0] + fora, b[1] - c.h + fora * incl];
  const beiralE: P = [a[0] - fora, a[1] - c.h + fora * incl];
  const frenteDoBico: P = [bico[0] - 3, bico[1] + 0.6];
  const fim: P = [beiral[0] + c.lado, beiral[1] - cai];
  const [cor, luz, escuro] = COR_TELHADO[c.tel];
  const espessura = 4.4;
  const tabeira = (p: P, q: P, claro: string) =>
    `<path d="${poli(p, q, [q[0], q[1] + espessura], [p[0], p[1] + espessura])}" fill="${claro}" stroke-width="1.4"/>`;
  return parede(b, e, cima(b, c.h), c.par, 0.24, c.semente)
    + parede(a, b, cima(a, c.h), c.par, 0, c.semente + 1, bico)
    + `<path d="${poli([a[0], a[1] - c.h], bico, [b[0], b[1] - c.h], [b[0], b[1] - c.h + 5], [bico[0], bico[1] + 7], [a[0], a[1] - c.h + 5])}" fill="#2a120a" fill-opacity=".3" stroke="none"/>`
    + telhado([beiral[0] - 3, beiral[1]], fim, frenteDoBico, c.tel, 0.05, c.semente + 2)
    + tabeira(beiralE, frenteDoBico, luz) + tabeira(frenteDoBico, [beiral[0] - 1, beiral[1]], cor)
    + `<path d="M${n1(frenteDoBico[0])} ${n1(frenteDoBico[1])}l${n1(c.lado)} ${n1(-cai)}" stroke="${TINTA}" stroke-width="4.4"/><path d="M${n1(frenteDoBico[0])} ${n1(frenteDoBico[1])}l${n1(c.lado)} ${n1(-cai)}" stroke="${c.tel === "palha" ? luz : escuro}" stroke-width="2.4"/>`;
}

const porta = (x: number, y: number, w: number, h: number): string =>
  `<path d="M${x} ${y}v${n1(-h * 0.62)}q${w / 2} ${n1(-h * 0.62)} ${w} 0v${n1(h * 0.62)}z" fill="#6b3f1e" stroke-width="1.5"/><path d="M${x + w / 3} ${y}v${n1(-h * 0.84)}M${n1(x + (w * 2) / 3)} ${y}v${n1(-h * 0.84)}" stroke-width=".8" stroke-opacity=".6"/><path d="M${x + 0.6} ${n1(y - h * 0.25)}h${w - 1.2}M${x + 0.6} ${n1(y - h * 0.6)}h${w - 1.2}" stroke="#3a3a42" stroke-width="1.6"/><circle cx="${n1(x + w * 0.78)}" cy="${n1(y - h * 0.42)}" r="1" fill="#f2c14e" stroke-width=".5"/>`;
const janela = (x: number, y: number, w = 7, h = 8): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="#ffd873" stroke-width="1.5"/><path d="M${x} ${y}h${w}l-${w} ${h}z" fill="#fff6cf" fill-opacity=".7" stroke="none"/><path d="M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}" stroke-width="1"/><path d="M${x - 1.5} ${y + h + 1}h${w + 3}" stroke-width="2.2"/><path d="M${x - 1} ${y + h + 0.7}h${w + 2}" stroke="#a8703a" stroke-width="1"/>`;
const mastro = (x: number, y: number, cor: string, alto = 18): string =>
  `<path d="M${x} ${y}v-${alto}" stroke-width="3"/><path d="M${x} ${y}v-${alto}" stroke="#a8703a" stroke-width="1.4"/><circle cx="${x}" cy="${y - alto}" r="1.6" fill="#f2c14e" stroke-width=".8"/><path d="M${x + 1} ${y - alto + 1}q7-4 14 0t0 9q-7-4-14 0z" fill="${cor}" stroke-width="1.3"/><path d="M${x + 1} ${y - alto + 7}q7-4 14 0v2q-7-4-14 0z" fill="#000" fill-opacity=".2" stroke="none"/>`;
const PATA = `<path d="M50 82L50 60M50 62L24 34Q32 34 37 26Q44 32 50 20Q56 32 63 26Q68 34 76 34Z" fill="#b97a10" stroke="#8a560a" stroke-width="4"/>`;
const estandarte = (x: number, y: number, w: number, h: number): string =>
  `<path d="M${x} ${y}h${w}v${h}l-${w / 2}-${w / 2.4}l-${w / 2} ${w / 2.4}z" fill="#bd2f25" stroke-width="1.3"/><path d="M${x} ${y}h${w * 0.3}v${h - 1}l-${w * 0.3} 1z" fill="#fff" fill-opacity=".16" stroke="none"/><path d="M${x - 1.5} ${y}h${w + 3}" stroke-width="2.6"/><g transform="translate(${x + w * 0.5 - 6.5 * (w / 13)} ${y + h * 0.12}) scale(${n1(w / 13) * 0.13})">${PATA.replace("#b97a10", "#ffd257").replace("#8a560a", "#8a560a")}</g>`;
const toco = (x: number, y: number, r = 4.4): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#dcaa66" stroke-width="1.4"/><circle cx="${x}" cy="${y}" r="${n1(r * 0.6)}" fill="none" stroke="#9a6430" stroke-width=".8"/><circle cx="${x}" cy="${y}" r="${n1(r * 0.25)}" fill="#9a6430" stroke="none"/>`;
const barril = (x: number, y: number, s = 1): string =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-5 0q-2-6 0-12h10q2 6 0 12z" fill="#a86a34" stroke-width="1.4"/><path d="M-2-12q-1 6 0 12M2-12q1 6 0 12" stroke-width=".6" stroke-opacity=".6"/><path d="M-6-3.4h12M-6-8.6h12" stroke="#5c6068" stroke-width="1.6"/><ellipse cx="0" cy="-12" rx="5" ry="1.7" fill="#c98a4c" stroke-width="1.1"/></g>`;
const saco = (x: number, y: number): string =>
  `<path d="M${x - 5} ${y}q-3-7 2-10l-1.5-3h8l-1.500 3q6 3 3 10z" fill="#d9bd86" stroke-width="1.3"/><path d="M${x - 2.5} ${y - 10}h5" stroke="#8a5a2c" stroke-width="1.5"/><path d="M${x + 2} ${y - 8}q3 3 1 7" stroke="#a8864e" stroke-width="1"/>`;
const moedas = (x: number, y: number, n: number): string =>
  Array.from({ length: n }, (_, i) => `<ellipse cx="${n1(x + ((i * 5.3) % 13) - 6)}" cy="${n1(y - Math.floor(i / 3) * 2.6)}" rx="3.8" ry="2" fill="${i % 2 ? "#ffd257" : "#f6b92e"}" stroke-width=".9"/>`).join("");

/** Torre redonda de pedra: base larga, luz à esquerda e ameias ou chapéu de telha. */
function torre(x: number, y: number, w: number, h: number, semente: number, chapeu: Cobertura | null = null, altoDoChapeu = 20): string {
  const r = dado(semente);
  const forma = `M${x} ${y - 2}L${x + 1} ${y - h}h${w - 2}L${x + w} ${y - 2}Q${x + w / 2} ${y + 3} ${x} ${y - 2}Z`;
  const [base, luz, escuro] = COR_PAREDE.pedra;
  let s = "";
  const linhas = Math.round(h / 4.8);
  for (let j = 0; j < linhas; j++) {
    let p = x - (j % 2) * 3;
    while (p < x + w) {
      const l = 5 + r() * 4;
      const yy = y - (j + 1) * (h / linhas);
      const tom = r();
      s += `<rect x="${n1(p + 0.4)}" y="${n1(yy + 0.4)}" width="${n1(l - 0.8)}" height="${n1(h / linhas - 0.8)}" rx="1" fill="${tom < 0.3 ? luz : tom > 0.8 ? escuro : base}" fill-opacity="${n1(0.6 + r() * 0.4)}"/><rect x="${n1(p + 0.6)}" y="${n1(yy + 0.4)}" width="${n1(l - 1.2)}" height=".9" fill="#fff" fill-opacity=".3"/>`;
      p += l;
    }
  }
  s += `<rect x="${n1(x + w * 0.62)}" y="${y - h}" width="${w}" height="${h + 6}" fill="#2b1430" fill-opacity=".27"/><rect x="${n1(x + w * 0.82)}" y="${y - h}" width="${w}" height="${h + 6}" fill="#2b1430" fill-opacity=".2"/><rect x="${n1(x + w * 0.12)}" y="${y - h}" width="${n1(w * 0.14)}" height="${h}" fill="#fff" fill-opacity=".16"/><rect x="${x}" y="${y - h}" width="${w}" height="5" fill="#2a120a" fill-opacity=".35"/>`;
  let alto = "";
  if (chapeu) {
    const [c, l, e] = COR_TELHADO[chapeu];
    const topo = y - h - altoDoChapeu;
    let telhas = "";
    for (let j = 0; j < 5; j++) {
      const yy = y - h + 3 - j * (altoDoChapeu / 5);
      for (let i = -5; i <= 5; i++) telhas += `<path d="M${n1(x + w / 2 + i * 4 + (j % 2) * 2)} ${n1(yy - 4)}h4v2.500q-2 3-4 0z" fill="${r() < 0.3 ? l : r() < 0.25 ? e : c}" stroke="${e}" stroke-width=".6"/>`;
    }
    alto = recorte(`M${x - 4} ${y - h + 2}Q${x + w / 2} ${y - h + 7} ${x + w + 4} ${y - h + 2}Q${x + w * 0.62} ${y - h - altoDoChapeu * 0.45} ${x + w / 2} ${topo}Q${x + w * 0.38} ${y - h - altoDoChapeu * 0.45} ${x - 4} ${y - h + 2}Z`, c,
      `${telhas}<path d="M${x + w * 0.58} ${topo}h${w}v${altoDoChapeu + 9}h-${w * 0.9}z" fill="#2b1430" fill-opacity=".28"/>`);
  } else {
    const d = (w + 6) / 7;
    let ameia = `M${x - 3} ${y - h + 2}v-9`;
    for (let i = 0; i < 7; i++) ameia += `h${n1(d)}${i < 6 ? (i % 2 ? "v-4.500" : "v4.500") : ""}`;
    ameia += `V${y - h + 2}Z`;
    alto = recorte(ameia, luz, `<rect x="${n1(x + w * 0.62)}" y="${y - h - 14}" width="${w}" height="20" fill="#2b1430" fill-opacity=".28"/><rect x="${x - 4}" y="${y - h - 1}" width="${w + 8}" height="4" fill="${escuro}" fill-opacity=".5"/>`);
  }
  return recorte(forma, base, s) + alto;
}
const seteira = (x: number, y: number): string => `<path d="M${x} ${y}v-7q1.500-2.500 3 0v7z" fill="#3a2414" stroke-width="1"/>`;

const PREDIO: Record<BuildingId, (nivel: number) => string> = {
  commandCenter: (n) => {
    const grande = n > 6;
    const medio = n > 3;
    let s = "";
    if (grande) s += torre(42, 74, 34, 58, 3, "vermelha", 22) + mastro(59, -4, "#f2b632", 0.1) + seteira(57, 40);
    else s += torre(44, 76, 30, medio ? 48 : 34, 3, medio ? "vermelha" : null, 18) + (medio ? seteira(57, 46) : mastro(59, 34, "#c8322a", 16));
    s += torre(24, 108, 72, medio ? 46 : 38, 5);
    s += torre(6, 111, 24, medio ? 62 : 44, 7, medio ? "vermelha" : null, 20) + torre(90, 111, 24, medio ? 62 : 44, 9, medio ? "vermelha" : null, 20);
    if (medio) s += seteira(16, 72) + seteira(100, 72) + estandarte(33, 72, 11, 23) + estandarte(76, 72, 11, 23);
    else s += estandarte(35, 78, 9, 17) + estandarte(76, 78, 9, 17);
    s += `<path d="M46 111V92q14-19 28 0v19z" fill="#8f8472" stroke-width="1.5"/>` + porta(49.500, 111, 21, 23);
    s += `<path d="M16 111v-9" stroke-width="2.6"/><path d="M104 111v-9" stroke-width="2.6"/><path d="M13 102q3-9 6 0zM101 102q3-9 6 0z" fill="#ffb02e" stroke-width="1"/>`;
    return s;
  },
  barracks: (n) => {
    let s = n > 6 ? torre(86, 98, 22, 62, 21, "vermelha", 20) + seteira(95.500, 62) : n > 3 ? torre(88, 98, 19, 44, 21) : "";
    s += casa({ x: 10, y: 108, frente: 40, lado: 48, h: n > 3 ? 36 : 28, bico: 25, par: n > 3 ? "pedra" : "tabua", tel: "vermelha", semente: 31 });
    s += porta(21, 107, 17, 22);
    const topo = n > 3 ? 64 : 72;
    s += `<g transform="translate(29.500 ${topo})"><path d="M-9-9L9 9M9-9L-9 9" stroke-width="5"/><path d="M-9-9L6 6M9-9L-6 6" stroke="#e6ebf0" stroke-width="3"/><path d="M5 8l4-4M-5 8l-4-4" stroke="#f2b632" stroke-width="2.6"/><circle r="4.200" fill="#bd2f25" stroke-width="1.3"/><circle r="1.500" fill="#ffd257" stroke-width=".7"/></g>`;
    s += janela(62, n > 3 ? 74 : 82, 7, 8) + janela(78, n > 3 ? 71 : 79, 7, 8);
    // Boneco de treino, que já apanhou bastante.
    s += `<path d="M108 111V88" stroke-width="4"/><path d="M108 111V88" stroke="#a8703a" stroke-width="2"/><path d="M99 94h18" stroke-width="4.400"/><path d="M99 94h18" stroke="#e8c67c" stroke-width="2.600"/><path d="M103 91h10l1 11h-12z" fill="#e8c67c" stroke-width="1.300"/><circle cx="108" cy="85" r="5.500" fill="#f0d592" stroke-width="1.300"/><path d="M105 84l2 2m0-2l-2 2M110 84l2 2m0-2l-2 2" stroke-width=".9"/>`;
    if (n > 1) s += `<path d="M4 111L9 88M9 111L6 88" stroke-width="2.600"/><path d="M4 111L9 88M9 111L6 88" stroke="#b9834a" stroke-width="1.200"/><path d="M9 88l1-5 2 5zM6 88l-1-5-1.500 5z" fill="#dfe5ea" stroke-width=".9"/>`;
    return s + (n > 3 ? mastro(29.500, 41, "#c8322a", 16) : "");
  },
  farm: (n) => {
    let s = "";
    if (n > 2) {
      // Só o corpo do moinho: as pás giram na cena (veja PECAS).
      s += recorte(`M76 100L82 52h16l6 48Q90 104 76 100Z`, "#efe0bd", `<path d="M92 50h20v56H92z" fill="#2b1430" fill-opacity=".25"/>${[58, 68, 78, 88].map((y, i) => `<path d="M${80 - i} ${y}h${6 + i}M${88 + i} ${y + 5}h6" stroke="#b99a62" stroke-width="1.200"/>`).join("")}<rect x="74" y="92" width="34" height="10" fill="#8f8472" fill-opacity=".6"/>`)
        + recorte(`M78 54Q90 30 102 54Q90 58 78 54Z`, "#c4442c", `<path d="M91 30h20v30H91z" fill="#2b1430" fill-opacity=".28"/><path d="M80 50q10 4 20 0" stroke="#85251b"/>`) + janela(86.500, 70, 6, 7);
    }
    s += casa({ x: 8, y: 106, frente: 38, lado: 34, h: 27, bico: 22, par: "celeiro", tel: "palha", semente: 41 });
    s += `<path d="M17 104.500V84h20v21.500z" fill="#8a2d20" stroke-width="1.600"/><path d="M17 104.500L37 84M17 84l20 21.500M17 84h20v21.500M17 104.500V84" stroke="#f6e8c8" stroke-width="2.200"/><rect x="22.500" y="65" width="9" height="8" fill="#4a2214" stroke="#f6e8c8" stroke-width="1.800"/>`;
    s += saco(60, 110) + (n > 1 ? saco(70, 111) : "") + (n > 6 ? saco(65, 103) : "");
    // Horta na frente.
    s += `<path d="M78 112q16-8 38-4l2 5q-20 5-40 1z" fill="#7a4d26" stroke-width="1.300"/>${[0, 1, 2, 3, 4].slice(0, n > 3 ? 5 : 3).map((i) => `<g transform="translate(${83 + i * 7} ${111 - (i % 2) * 2})"><path d="M0 0q-5-3-4-6 3 1 4 5 0-6 2-8 2 3 0 8 3-4 5-4-1 4-5 5z" fill="#6fa83c" stroke-width=".9"/><circle cx="0" cy="1" r="2" fill="${i % 2 ? "#f08a2e" : "#e2513a"}" stroke-width=".8"/></g>`).join("")}`;
    return s;
  },
  sawmill: (n) => {
    let s = n > 6 ? casa({ x: 66, y: 96, frente: 26, lado: 22, h: 26, bico: 16, par: "tabua", tel: "verde", semente: 55 }) : "";
    s += casa({ x: 8, y: 106, frente: 44, lado: 40, h: n > 3 ? 34 : 28, bico: 23, par: "tabua", tel: "verde", semente: 51 });
    s += `<path d="M15 105V${n > 3 ? 76 : 82}h30v24.500z" fill="#38200f" stroke-width="1.600"/><path d="M13 ${n > 3 ? 76 : 82}h34" stroke-width="4.500"/><path d="M13 ${n > 3 ? 76 : 82}h34" stroke="#c98a4c" stroke-width="2.600"/>`;
    s += `<path d="M10 104h42v5H10z" fill="#c98a4c" stroke-width="1.400"/>`; // bancada; a serra gira na cena
    s += janela(70, n > 3 ? 74 : 80, 7, 7);
    s += toco(82, 107) + toco(92, 107) + toco(102, 107) + (n > 1 ? toco(87, 99) + toco(97, 99) : "") + (n > 3 ? toco(92, 91) + toco(112, 107) : "") + (n > 6 ? toco(107, 99) + toco(102, 91) : "");
    s += `<path d="M58 111l12-3M60 113l14-2" stroke-width="3.400"/><path d="M58 111l12-3M60 113l14-2" stroke="#e7bd7e" stroke-width="1.800"/>`;
    return s;
  },
  mint: (n) => {
    let s = n > 3 ? torre(82, 100, 24, n > 6 ? 62 : 46, 61, "roxa", 20) + seteira(92.500, n > 6 ? 58 : 72) : "";
    s += torre(14, 109, 66, 46, 63, "roxa", n > 6 ? 40 : 32);
    s += `<circle cx="47" cy="${n > 6 ? 22 : 30}" r="3.500" fill="#ffd257" stroke-width="1.300"/>`;
    // A moeda gigante da fachada.
    s += `<circle cx="47" cy="78" r="15.500" fill="#b97a10" stroke-width="1.700"/><circle cx="46.300" cy="77.300" r="13.800" fill="#ffc83d" stroke="#8a560a" stroke-width="1"/><circle cx="46.300" cy="77.300" r="10.800" fill="#ffdc75" stroke="#d9951c" stroke-width="1.200"/><path d="M37 71q4-7 12-6" stroke="#fff8dc" stroke-width="2.200"/><g transform="translate(36.300 66.500) scale(.2)">${PATA}</g>`;
    s += porta(40, 110, 14, 15) + janela(21, 74, 6, 8) + janela(67, 74, 6, 8);
    s += moedas(88, 111, n > 6 ? 15 : n > 3 ? 9 : 4) + (n > 1 ? `<g transform="translate(106 112)"><path d="M-9 0v-9h18v9z" fill="#a8703a" stroke-width="1.400"/><path d="M-9-9q9-9 18 0z" fill="#c98a4c" stroke-width="1.400"/><path d="M-5 0v-12M5 0v-12" stroke="#5c6068" stroke-width="1.800"/><rect x="-1.800" y="-8" width="3.600" height="4" fill="#ffd257" stroke-width=".8"/></g>` : "");
    return s;
  },
  housing: (n) => {
    let s = n > 6 ? casa({ x: 62, y: 92, frente: 30, lado: 24, h: 34, bico: 20, par: "reboco", tel: "palha", semente: 75 }) + janela(73, 62, 7, 8) : "";
    s += `<path d="M66 60V${n > 3 ? 26 : 34}h9v28z" fill="#a89b86" stroke-width="1.500"/><path d="M71 ${n > 3 ? 27 : 35}h4v28h-4z" fill="#2b1430" fill-opacity=".28" stroke="none"/><path d="M64.500 ${n > 3 ? 26 : 34}h12" stroke-width="3.600"/><path d="M64.500 ${n > 3 ? 26 : 34}h12" stroke="#c9bda6" stroke-width="1.800"/>`;
    s += casa({ x: 8, y: 108, frente: 42, lado: 52, h: n > 3 ? 32 : 26, bico: 28, par: "reboco", tel: "palha", semente: 71 });
    s += porta(21, 107, 15, 20) + janela(24.500, n > 3 ? 62 : 69, 8, 8) + janela(58, n > 3 ? 78 : 83, 8, 8) + janela(76, n > 3 ? 74.500 : 79.500, 8, 8);
    // Travesseiro na porta: aqui se dorme.
    s += barril(110, 109) + (n > 1 ? `<path d="M46 111q-3-6 3-7h12q5 1 3 7z" fill="#f6efdf" stroke-width="1.300"/><path d="M50 106q5 2 10 0" stroke="#c9bda6"/>` : "");
    return s;
  },
};

/** Largura / altura do desenho. */
export const PROPORCAO = 120 / 124;

/** Onde ficam as peças que se mexem, em partes da largura e da altura do desenho (0 a 1, a partir do canto de cima). */
export interface Pecas { fumaca?: readonly [number, number]; moinho?: readonly [number, number]; serra?: readonly [number, number] }
const em = (x: number, y: number) => [x / 120, (y + 8) / 124] as const;
export function pecasDo(id: BuildingId, nivel: number): Pecas {
  switch (id) {
    case "housing": return { fumaca: em(70, nivel > 3 ? 24 : 32) };
    case "farm": return nivel > 2 ? { moinho: em(90, 50) } : {};
    case "sawmill": return { serra: em(30, 103) };
    default: return {};
  }
}

const fontes = new Map<string, string>();
/** Endereço do desenho, para <img> ou para o canvas. */
export function fonteDoPredio(id: BuildingId, nivel: number): string {
  const chave = `${id}:${nivel}`;
  let fonte = fontes.get(chave);
  if (!fonte) {
    serie = 0;
    fonte = "data:image/svg+xml," + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -8 120 124" width="720" height="744">'
      + `<g stroke="${TINTA}" fill="none" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${PREDIO[id](nivel)}</g></svg>`,
    );
    fontes.set(chave, fonte);
  }
  return fonte;
}

const prontas = new Map<string, HTMLImageElement>();
/** Devolve null no primeiro quadro, enquanto o navegador ainda monta a imagem. */
export function imagemDoPredio(id: BuildingId, nivel: number): HTMLImageElement | null {
  const chave = `${id}:${nivel}`;
  let im = prontas.get(chave);
  if (!im) {
    im = new Image();
    im.src = fonteDoPredio(id, nivel);
    prontas.set(chave, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

/**
 * Prédios da aldeia em SVG, vindos do protótipo. Cada um ganha torres, anexos e bandeiras com o nível.
 * Desenho provisório: para usar arte pronta, troque o corpo de `imagemDoPredio`.
 */
import type { BuildingId } from "../core/game";

const casa = (x: number, y: number, w: number, h: number, par: string, tel: string, b = 0): string => `<path d="M${x} ${y}h${w}v${h}h${-w}z" fill="${par}"/><path d="M${x + w * 0.62} ${y}h${w * 0.38}v${h}h${-w * 0.38}z" fill="#00000022" stroke="none"/><path d="M${x - 7} ${y + 2}L${x + w / 2} ${y - h * (b || 0.75)}L${x + w + 7} ${y + 2}Z" fill="${tel}"/><path d="M${x + w / 2} ${y - h * (b || 0.75)}L${x + w + 7} ${y + 2}H${x + w * 0.62}Z" fill="#0000001f" stroke="none"/>`;
const bandeira = (x: number, y: number, c = "#c8322a"): string => `<path d="M${x} ${y}v-20" stroke-width="3"/><path d="M${x} ${y - 20}q8-5 16 0v9q-8-4-16 1z" fill="${c}" stroke-width="2"/>`;
const torre = (x: number, y: number, w: number, h: number, c = "#a89f8d"): string => `<path d="M${x} ${y}h${w}v${h}h${-w}z" fill="${c}"/><path d="M${x + w * 0.6} ${y}h${w * 0.4}v${h}h${-w * 0.4}z" fill="#0000001f" stroke="none"/><path d="M${x - 3} ${y - 9}h${(w + 6) / 5}v5h${(w + 6) / 5}v-5h${(w + 6) / 5}v5h${(w + 6) / 5}v-5h${(w + 6) / 5}v12h${-w - 6}z" fill="${c}"/>`;
const PATA = `<path d="M50 78L50 60M50 62L24 34Q32 34 37 26Q44 32 50 20Q56 32 63 26Q68 34 76 34Z" fill="#b97a10" stroke="#8a560a" stroke-width="4"/>`;

const PREDIO: Record<BuildingId, (nivel: number) => string> = {
  commandCenter: (n) => `${n > 3 ? torre(8, 52, 22, 58) + torre(90, 52, 22, 58) : ""}${n > 6 ? bandeira(19, 44, "#f2b632") + bandeira(101, 44, "#f2b632") : ""}${torre(30, 44, 60, 66, "#bab09c")}${n > 1 ? torre(46, 22, 28, 24, "#a89f8d") : ""}${bandeira(60, n > 1 ? 14 : 36)}<path d="M50 110V88Q60 74 70 88V110Z" fill="#5a3519"/><path d="M38 58h10v24l-5-4-5 4zM72 58h10v24l-5-4-5 4z" fill="#c8322a" stroke-width="2"/>`,
  barracks: (n) => `${n > 5 ? casa(78, 72, 32, 38, "#9a6a3a", "#8f2a20") : ""}${casa(18, 62, 64, 48, "#b9834a", "#b5362a")}<path d="M42 110V88h18v22z" fill="#5a3519"/><path d="M34 52L66 78M66 52L34 78" stroke="#dfe3e8" stroke-width="6"/><path d="M34 52L66 78M66 52L34 78" stroke-width="1.5"/>${n > 2 ? `<path d="M100 110V84M90 90h20" stroke="#8a5a2c" stroke-width="6"/><circle cx="100" cy="78" r="8" fill="#e8c67c"/>` : ""}${n > 3 ? bandeira(20, 58) : ""}${n > 7 ? bandeira(80, 58) : ""}`,
  farm: (n) => `<path d="M2 110Q30 92 60 98T118 110Z" fill="#c9a23c" stroke-width="2"/>${n > 4 ? casa(82, 78, 28, 28, "#b9834a", "#8f5a2c") : ""}${casa(16, 62, 40, 44, "#c4463a", "#6e4526")}<path d="M26 106V84h20v22zM26 84l20 22M46 84l-20 22" fill="#f1e2bd" stroke-width="2.4"/>${n > 2 ? `<path d="M74 106L78 58h12l4 48z" fill="#efe2c4"/><path d="M84 56l-26-14M84 56l14-26M84 56l26 14M84 56l-14 26" stroke="#efe2c4" stroke-width="9"/><path d="M84 56l-26-14M84 56l14-26M84 56l26 14M84 56l-14 26" stroke-width="2"/><circle cx="84" cy="56" r="4" fill="#6e4526"/>` : ""}<path d="M8 112v-10M14 112v-12M64 112v-12M70 112v-10" stroke="#8a6a14"/>`,
  sawmill: (n) => `${casa(22, 58, 62, 48, "#a9743c", "#5f7d3a")}<path d="M30 106V72h46v34z" fill="#4a2c16"/><circle cx="53" cy="90" r="17" fill="#cfd4da"/><path d="M53 73l4 5 7-2-1 7 7 3-5 5 4 6-7 1-1 7-6-3-5 5-3-6-7 1 1-7-6-3 5-5-4-6 7-1 1-7 6 3z" fill="#e6e9ed" stroke-width="2"/><circle cx="53" cy="90" r="4" fill="#5a5349"/><g fill="#e7bd7e"><circle cx="94" cy="104" r="7"/><circle cx="108" cy="104" r="7"/>${n > 2 ? `<circle cx="101" cy="92" r="7"/>` : ""}${n > 5 ? `<circle cx="10" cy="104" r="7"/><circle cx="94" cy="80" r="7"/><circle cx="108" cy="80" r="7"/>` : ""}</g>${n > 3 ? bandeira(24, 54, "#5f7d3a") : ""}`,
  mint: (n) => `${n > 3 ? torre(86, 66, 22, 44) : ""}<path d="M16 110V60Q50 34 84 60V110Z" fill="#b3aa97"/><path d="M62 47Q74 51 84 60V110H64Z" fill="#0000001f" stroke="none"/><path d="M10 62Q50 28 90 62L90 54Q50 18 10 54Z" fill="#7d5a9a"/><circle cx="50" cy="78" r="20" fill="#d9951c"/><circle cx="50" cy="77" r="15" fill="#ffd257" stroke-width="2"/><g transform="translate(37 64) scale(.26)">${PATA}</g>${n > 1 ? `<path d="M90 110q2-10 10-10t10 10z" fill="#ffd257"/>` : ""}${n > 5 ? `<path d="M2 110q2-12 12-12t10 12z" fill="#ffd257"/>` : ""}${n > 6 ? bandeira(50, 36, "#f2b632") : ""}`,
  housing: (n) => `${n > 4 ? casa(76, 70, 36, 40, "#b9834a", "#caa04a") : ""}${casa(12, 64, 70, 46, "#c08a50", "#d9b35a", 1)}<path d="M38 110V88Q47 78 56 88V110Z" fill="#5a3519"/><rect x="20" y="76" width="12" height="12" fill="#ffdf7e"/><rect x="62" y="76" width="12" height="12" fill="#ffdf7e"/>${n > 2 ? `<path d="M66 44v-20h11v32z" fill="#9b9283"/>` : ""}<text x="84" y="34" font-family="sans-serif" font-size="20" font-weight="900" fill="#fff" stroke-width="4" paint-order="stroke">z${n > 5 ? "zZ" : ""}</text>`,
};

/** Largura / altura do desenho. */
export const PROPORCAO = 120 / 124;

const prontas = new Map<string, HTMLImageElement>();

/** Devolve null no primeiro quadro, enquanto o navegador ainda monta a imagem. */
export function imagemDoPredio(id: BuildingId, nivel: number): HTMLImageElement | null {
  const chave = `${id}:${nivel}`;
  let im = prontas.get(chave);
  if (!im) {
    im = new Image();
    im.src = "data:image/svg+xml," + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -8 120 124" width="480" height="496">'
      + `<g stroke="#2a180d" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${PREDIO[id](nivel)}</g></svg>`,
    );
    prontas.set(chave, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

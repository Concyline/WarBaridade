// Desenha os seis prédios nos dez níveis e grava img/predios/<prédio>-<nível>.webp e src/canvas/predios-data.ts.
//   node tools/artes/gerar-predios.cjs      (precisa do playwright com o Chromium)
const fs = require("node:fs"), path = require("node:path");
let playwright; try { playwright = require("playwright"); } catch { playwright = require("/opt/node-tools/node_modules/playwright"); }
const RAIZ = path.join(__dirname, "..", ".."), PASTA = path.join(RAIZ, "img", "predios");
const IDS = ["commandCenter", "barracks", "farm", "sawmill", "mint", "housing"], NIVEIS = 10, ESCALA = 1.25;
(async () => {
  const b = await playwright.chromium.launch();
  fs.mkdirSync(PASTA, { recursive: true });
  const linhas = await Promise.all(IDS.map(async (id) => {
    const p = await b.newPage();
    p.on("pageerror", (e) => { console.error(e.stack); process.exitCode = 1; });
    await p.setContent("<p></p>");
    for (const f of ["pincel.js", "inimigos.js", "predios.js"]) await p.addScriptTag({ path: path.join(__dirname, f) });
    const niveis = [];
    let soma = 0;
    for (let n = 1; n <= NIVEIS; n++) {
      const r = await p.evaluate(async ([id, n, E]) => {
        const c = new OffscreenCanvas(480 * E, 496 * E), g = c.getContext("2d");
        g.scale(E, E); g.translate(0, 32);
        const pecas = desenharPredio(g, id, n), u = new Uint8Array(await (await c.convertToBlob({ type: "image/webp", quality: 0.84 })).arrayBuffer());
        let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
        return { d: btoa(s), pecas };
      }, [id, n, ESCALA]);
      const d = Buffer.from(r.d, "base64"); soma += d.length;
      fs.writeFileSync(path.join(PASTA, `${id}-${n}.webp`), d);
      const pecas = Object.entries(r.pecas).map(([k, [x, y]]) => `, ${k}: [${(x / 120).toFixed(4)}, ${((y + 8) / 124).toFixed(4)}]`).join("");
      niveis.push(`    { url: new URL("../../img/predios/${id}-${n}.webp", import.meta.url).href${pecas} },`);
    }
    console.log(id, Math.round(soma / 1024), "KB");
    return `  ${id}: [\n${niveis.join("\n")}\n  ],`;
  }));
  fs.writeFileSync(path.join(RAIZ, "src", "canvas", "predios-data.ts"), `/** GERADO por tools/artes/gerar-predios.cjs, junto com img/predios: não edite à mão. Um desenho por nível, do 1 ao 10. */
import type { BuildingId } from "../core/game";

/** Ponto no desenho, em partes da largura e da altura (0 a 1, a partir do canto de cima). */
export type NoDesenho = readonly [number, number];
export interface DesenhoDoPredio { url: string; fumaca?: NoDesenho; moinho?: NoDesenho; serra?: NoDesenho }

export const DESENHOS_DOS_PREDIOS: Record<BuildingId, readonly DesenhoDoPredio[]> = {
${linhas.join("\n")}
};
`);
  await b.close();
})();

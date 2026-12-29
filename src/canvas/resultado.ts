/** A foto do fim da luta: quem ficou em pé festeja e quem caiu vê estrelas (e pintinhos, e abelhas). */
import type { SpeciesId } from "../core/game";
import type { Terreno } from "../core/tropa";
import { climaDe } from "./campo";
import { bandeirinha, carrossel, DERROTA, galo } from "./derrota";
import { criarCache } from "./desenho";
import { ALTURA, cabecaDoTonto, carregarMovimentos, duraMovimento, quadroEm } from "./movimentos";
import { criarPalco } from "./palco";
import { mata, nuvemRica, pinceladas, serra, sombra, tufo } from "./pintura";
import { carregarSprites } from "./sprites";
import { pintarHeroi } from "./tabuleiro";

export interface NaFoto { heroi: SpeciesId; caiu: boolean }

export function criarCenaDoResultado(canvas: HTMLCanvasElement, bando: readonly NaFoto[], venceu: boolean, terreno: Terreno): { destruir(): void } {
  void carregarSprites(bando.map((m) => m.heroi));
  void carregarMovimentos(bando.map((m) => m.heroi));
  const fundo = criarCache();
  const clima = climaDe(terreno);
  const palco = criarPalco(canvas, {
    desenhar({ ctx: g, largura: w, altura: h, densidade, t, calmo }) {
      fundo(g, terreno, w, h, densidade, (f) => {
        const c = clima.tinta;
        const linha = h * 0.42;
        const ceu = f.createLinearGradient(0, 0, 0, linha);
        c.ceu.forEach((cor, i) => ceu.addColorStop(i / 2, cor));
        f.fillStyle = ceu;
        f.fillRect(0, 0, w, h);
        nuvemRica(f, w * 0.18, h * 0.14, h / 420, c, 0.9);
        nuvemRica(f, w * 0.78, h * 0.1, h / 520, c, 0.8);
        serra(f, w, linha + 6, h * 0.24, c, 4);
        mata(f, w, linha + 10, 16, c, 2, h / 330);
        const chao = f.createLinearGradient(0, linha, 0, h);
        chao.addColorStop(0, clima.topo[1]!);
        chao.addColorStop(1, clima.topo[2]!);
        f.fillStyle = chao;
        f.fillRect(0, linha + 8, w, h);
        pinceladas(f, 0, linha + 12, w, h - linha, Math.round((w * h) / 700), clima.topo, 9, 4, 0.35);
        for (let i = 0; i < 16; i++) tufo(f, (i * 97) % w, linha + 26 + ((i * 53) % Math.max(1, h - linha - 34)), 1.1, c, i);
      });
      // Foto estreita com muita gente: duas fileiras, a de trás um pouco mais alta.
      const fileiras = bando.length > 3 && w / h < bando.length * 0.42 ? 2 : 1;
      const n = Math.ceil(bando.length / fileiras);
      const tam = Math.min(h / (fileiras === 2 ? 265 : 215), w / (n * 104));
      const vao = Math.min(150 * tam, (w - (fileiras === 2 ? 190 : 135) * tam) / Math.max(1, n - 1));
      bando.forEach((m, i) => {
        const daFrente = Math.floor(i / n) === fileiras - 1;
        const passo = fileiras === 2 ? (daFrente ? 0.2 : -0.2) : 0;
        const x = w / 2 + ((i % n) - (n - 1) / 2 + passo) * vao;
        const y = h - ((i % 2 ? 24 : 40) + (daFrente ? 0 : 76)) * tam;
        const altura = ALTURA[m.heroi] * tam;
        const parado = calmo ? 0 : t + i * 230;
        sombra(g, x, y, 34 * tam, 10 * tam);
        if (!m.caiu) {
          const faz = venceu ? "festa" : "tonto";
          return pintarHeroi(g, m.heroi, faz, quadroEm(m.heroi, faz, parado), x, y, altura, { densidade });
        }
        const tombo = calmo ? 1_400 : t + 400;
        const cabeca = cabecaDoTonto(m.heroi, altura);
        carrossel(g, m.heroi, x + cabeca.x, y + cabeca.y, tombo, false, tam);
        bandeirinha(g, x, y, tombo, false, tam);
        const caindo = duraMovimento(m.heroi, "cair") - 90;
        const cai = tombo < Math.min(caindo, DERROTA.cai);
        pintarHeroi(g, m.heroi, cai ? "cair" : "tonto", cai ? quadroEm(m.heroi, "cair", tombo + 90) : quadroEm(m.heroi, "tonto", parado), x, y, altura, { densidade });
        galo(g, x + cabeca.x, y + cabeca.y, tombo, false, tam);
        carrossel(g, m.heroi, x + cabeca.x, y + cabeca.y, tombo, true, tam);
      });
    },
  });
  return palco;
}

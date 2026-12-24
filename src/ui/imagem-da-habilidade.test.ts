import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SPECIES_IDS } from "../core/game";
import { habilidadesDe } from "../core/habilidades";
import { SERVO_IDS, VILAO_IDS } from "../core/viloes";
import { TEM_CENA } from "./CenaDaHabilidade";
import { ICONES, ImagemDaHabilidade, jeitoDe } from "./ImagemDaHabilidade";

const fichas = [...SPECIES_IDS, ...VILAO_IDS, ...SERVO_IDS].flatMap((id) => habilidadesDe(id));
const desenho = (id: string) => renderToStaticMarkup(createElement(ImagemDaHabilidade, { id, nome: "Nome" }));

/** Largura e altura escritas no começo de um WebP com perda (VP8). */
function medidas(b: Buffer): [number, number] {
  expect(b.toString("latin1", 0, 4) + b.toString("latin1", 8, 16)).toBe("RIFFWEBPVP8 ");
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

describe("imagem das habilidades", () => {
  test("toda habilidade tem ícone ou, enquanto ele faltar, a cena antiga", () => {
    for (const h of fichas) expect([h.id, Boolean(ICONES[h.id]) || TEM_CENA(h.id)]).toEqual([h.id, true]);
  });
  test("todo ícone é de uma habilidade que existe, com arquivo quadrado e leve", () => {
    const ids = new Set(fichas.map((h) => h.id));
    for (const id of Object.keys(ICONES)) {
      expect([id, ids.has(id)]).toEqual([id, true]);
      expect(ICONES[id]!.endsWith(`/icone-${id}.webp`)).toBe(true);
      const arquivo = readFileSync(`img/icones/icone-${id}.webp`);
      expect([id, ...medidas(arquivo)]).toEqual([id, 512, 512]);
      expect(arquivo.length).toBeLessThan(120_000);
    }
    expect(readdirSync("img/icones").sort()).toEqual(Object.keys(ICONES).map((id) => `icone-${id}.webp`).sort());
  });
  test("a cor da moldura segue o jeito de sair que está na ficha", () => {
    for (const h of fichas) expect([h.id, jeitoDe(h.id)]).toEqual([h.id, h.sai]);
  });
  test("mostra o ícone quando existe e a cena quando não existe", () => {
    const [id, url] = Object.entries(ICONES)[0]!;
    expect(desenho(id)).toContain("wb-icone-hab grito");
    delete ICONES[id];
    expect(desenho(id)).toContain("wb-cena-hab");
    ICONES[id] = url;
    expect(desenho("nao-existe")).toBe("");
  });
});

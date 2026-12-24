import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { SPECIES_IDS } from "../core/game";
import { habilidadesDe } from "../core/habilidades";
import { SERVO_IDS, VILAO_IDS } from "../core/viloes";
import { CONTATO_DA_FOLHA, DURA_A_FOLHA, FOLHA, FOLHAS_DE_HABILIDADE, quadroDaFolha, TEMPOS_DA_FOLHA } from "./folhas";

const todas = [...SPECIES_IDS, ...VILAO_IDS, ...SERVO_IDS].flatMap((id) => habilidadesDe(id)).map((h) => h.id);
/** Estes já têm quadros próprios em img/herois, feitos da pose de superpoder da arte original. */
const DA_ARTE_ORIGINAL = ["poder-galinha", "poder-coruja", "poder-javali", "poder-lobo"];

/** Largura e altura de um WebP com transparência (VP8X). */
function medidas(arquivo: string): [number, number] {
  const b = readFileSync(arquivo);
  expect([arquivo, b.toString("latin1", 12, 16)]).toEqual([arquivo, "VP8X"]);
  return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
}

describe("folhas das habilidades", () => {
  test("toda habilidade tem folha pintada ou a pose de poder da arte original", () => {
    expect([...Object.keys(FOLHAS_DE_HABILIDADE), ...DA_ARTE_ORIGINAL].sort()).toEqual([...todas].sort());
  });
  test("toda folha tem a versão cheia e a leve, no tamanho da grade, e a pasta não tem sobra", () => {
    const ids = Object.keys(FOLHAS_DE_HABILIDADE);
    for (const id of ids) {
      expect(medidas(`img/habilidades/${id}.webp`)).toEqual([FOLHA.colunas * FOLHA.quadro, FOLHA.linhas * FOLHA.quadro]);
      expect(medidas(`img/habilidades/${id}-leve.webp`)).toEqual([(FOLHA.colunas * FOLHA.quadro) / 2, (FOLHA.linhas * FOLHA.quadro) / 2]);
    }
    expect(readdirSync("img/habilidades").sort()).toEqual(ids.flatMap((id) => [`${id}.webp`, `${id}-leve.webp`]).sort());
  });
  test("o tempo passa por todos os quadros, e o contato cai no quadro que acerta", () => {
    expect<number>(TEMPOS_DA_FOLHA.length).toBe(FOLHA.colunas * FOLHA.linhas);
    expect([0, CONTATO_DA_FOLHA - 1, CONTATO_DA_FOLHA, DURA_A_FOLHA - 1, DURA_A_FOLHA + 999].map(quadroDaFolha)).toEqual([0, 2, FOLHA.contato, 5, 5]);
  });
});

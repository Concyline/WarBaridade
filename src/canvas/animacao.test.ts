import { describe, expect, test } from "bun:test";
import { SPECIES_IDS } from "../core/game";
import { andar, apanhar, cair, festejar, golpear, PARADO, respirar, trocar, type Movimento } from "./animacao";

const valido = (m: Movimento) => {
  for (const v of Object.values(m)) expect(Number.isFinite(v)).toBe(true);
  expect(m.esticaX).toBeGreaterThan(0.6);
  expect(m.esticaX).toBeLessThan(1.5);
  expect(m.esticaY).toBeGreaterThan(0.6);
  expect(m.esticaY).toBeLessThan(1.5);
  expect(m.dy).toBeLessThanOrEqual(0); // ninguém afunda no chão
};

describe("animação dos bichos", () => {
  test("nenhum movimento deforma demais nem afunda no chão", () => {
    for (const id of SPECIES_IDS) {
      for (let i = 0; i <= 100; i++) {
        const k = i / 100;
        for (const m of [andar(id, k), respirar(id, k * 9_000, i), golpear(id, k), apanhar(k), cair(k), festejar(id, k * 3_000, i)]) valido(m);
      }
    }
  });

  test("o ciclo de andar fecha sem tranco", () => {
    for (const id of SPECIES_IDS) {
      const a = andar(id, 0);
      const b = andar(id, 1);
      for (const c of Object.keys(a) as Array<keyof Movimento>) expect(a[c]).toBeCloseTo(b[c], 5);
    }
  });

  test("golpe recua antes, avança depois e volta ao lugar", () => {
    for (const id of SPECIES_IDS) {
      expect(golpear(id, 0.15).dx).toBeLessThan(0);
      expect(golpear(id, 0.42).dx).toBeGreaterThan(0.2);
      expect(golpear(id, 1).dx).toBeCloseTo(0, 5);
      // Sem salto entre um quadro e outro.
      for (let i = 1; i <= 200; i++) expect(Math.abs(golpear(id, i / 200).dx - golpear(id, (i - 1) / 200).dx)).toBeLessThan(0.05);
    }
  });

  test("trocar de pose começa e termina sem deformar", () => {
    expect(trocar(PARADO, 1).esticaX).toBeCloseTo(1, 5);
    expect(trocar(PARADO, 0).esticaX).toBeCloseTo(1, 5);
    expect(trocar(PARADO, 0.5).esticaY).toBeLessThan(1);
  });
});

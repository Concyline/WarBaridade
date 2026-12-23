import { describe, expect, test } from "bun:test";
import { SPECIES_IDS } from "../core/game";
import { TODAS_AS_CASAS } from "../core/tabuleiro";
import { casaNoPonto, CENARIO, centroDaCasa } from "./campo";
import { avancoDoGolpe, contatoMs, distanciaDoGolpe, duraMovimento, quadroEm } from "./movimentos";
import { MOVIMENTOS } from "./movimentos-data";

describe("campo", () => {
  test("tocar no meio de uma casa acha a casa, também em cima do morro", () => {
    for (const casa of TODAS_AS_CASAS) for (const terra of [{ morro: [] }, { morro: [casa] }]) expect(casaNoPonto(centroDaCasa(terra, casa), terra)).toBe(casa);
  });

  test("todas as casas cabem no cenário e fora do campo não tem casa", () => {
    for (const casa of TODAS_AS_CASAS) {
      const { x, y } = centroDaCasa({ morro: [casa] }, casa);
      expect(x > 0 && x < CENARIO.largura && y > 0 && y < CENARIO.altura).toBe(true);
    }
    expect(casaNoPonto({ x: -200, y: -200 })).toBeNull();
  });
});

describe("o golpe encosta no alvo", () => {
  test.each([...SPECIES_IDS])("%s chega junto com o contato e depois volta para a casa dele", (id) => {
    const contato = contatoMs(id);
    expect(quadroEm(id, "bater", contato)).toBe(MOVIMENTOS[id].contato);
    expect(avancoDoGolpe(id, 0)).toBeCloseTo(0);
    expect(avancoDoGolpe(id, contato - 60)).toBeLessThan(1);
    expect(avancoDoGolpe(id, contato)).toBe(1);
    expect(avancoDoGolpe(id, duraMovimento(id, "bater"))).toBeCloseTo(0);
    for (const alvo of SPECIES_IDS) expect(distanciaDoGolpe(id, alvo)).toBeGreaterThan(0);
  });

  test("movimento que não repete para no último quadro", () => {
    for (const id of SPECIES_IDS) expect(quadroEm(id, "cair", 1e6)).toBe(MOVIMENTOS[id].quadros.cair.length - 1);
  });
});

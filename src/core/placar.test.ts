import { describe, expect, test } from "bun:test";
import { comHerois } from "./base";
import { createInitialGameState } from "./game";
import { pontosDoJogador } from "./placar";
import { JOGADOR, type WorldState } from "./world";

describe("pontos do jogador", () => {
  test("recursos, prédios e tropas somam com os pesos do placar", () => {
    const base = pontosDoJogador(createInitialGameState());
    const editado = structuredClone(createInitialGameState());
    editado.resources.patacas += 37;
    editado.buildings.commandCenter += 2;
    editado.troops.galinha.count += 3;

    const depois = pontosDoJogador(editado);
    expect(depois.total - base.total).toBe(37 + 200 + 30);
    expect(depois.recursos - base.recursos).toBe(37);
    expect(depois.predios - base.predios).toBe(2);
    expect(depois.tropas - base.tropas).toBe(3);
  });

  test("treino de herói, terras conquistadas e reputação entram na conta", () => {
    const base = pontosDoJogador(createInitialGameState());
    const editado = structuredClone(createInitialGameState());
    comHerois(editado).herois.galinha.vida = 2;
    editado.world = {
      territorios: [
        { dono: JOGADOR, capital: false },
        { dono: JOGADOR, capital: true },
        { dono: "ia-1", capital: false },
      ],
      reputacao: { [JOGADOR]: 80 },
    } as unknown as WorldState;

    const depois = pontosDoJogador(editado);
    expect(depois.herois - base.herois).toBe(2);
    expect(depois.terras).toBe(1);
    expect(depois.reputacao).toBe(80);
    expect(depois.total - base.total).toBe(2 * 20 + 250 + 80 * 5);
  });
});

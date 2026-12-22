import { describe, expect, test } from "bun:test";
import { SPECIES_IDS } from "../core/game";
import { Audio } from "./audio";
import { duracao, SONS_EFEITO, SONS_ESPECIE, type Som } from "./sons";

const todos: Array<[string, Som]> = [...Object.entries(SONS_ESPECIE), ...Object.entries(SONS_EFEITO)];

describe("receitas de som", () => {
  test("toda espécie tem som-assinatura e nenhum é igual ao outro", () => {
    expect(Object.keys(SONS_ESPECIE).sort()).toEqual([...SPECIES_IDS].sort());
    expect(new Set(Object.values(SONS_ESPECIE).map((s) => JSON.stringify(s))).size).toBe(SPECIES_IDS.length);
  });

  test("bicho forte soa mais grave: urso e javali abaixo de galinha e ovelha", () => {
    const base = (id: keyof typeof SONS_ESPECIE) => SONS_ESPECIE[id].find((n) => n.curva)!.curva![0]![1];
    expect(Math.max(base("urso"), base("javali"))).toBeLessThan(Math.min(base("galinha"), base("ovelha"), base("coruja")));
  });

  test("toda nota é válida para o Web Audio", () => {
    for (const [nome, som] of todos) {
      expect(som.length, nome).toBeGreaterThan(0);
      for (const n of som) {
        expect(n.volume, nome).toBeGreaterThan(0);
        expect(n.volume, nome).toBeLessThanOrEqual(1);
        expect(n.dura, nome).toBeGreaterThan(0);
        // Ramp exponencial não aceita zero, e os pontos precisam estar em ordem.
        let antes = -1;
        for (const [t, hz] of n.curva ?? []) {
          expect(hz, nome).toBeGreaterThan(20);
          expect(t, nome).toBeGreaterThan(antes);
          antes = t;
        }
        if (n.onda !== "ruido") expect(n.curva?.[0]?.[0], nome).toBe(0);
      }
      expect(duracao(som), nome).toBeLessThan(2.2);
    }
  });
});

describe("mudo e falta de áudio", () => {
  test("sem Web Audio, nada quebra e nada toca", () => {
    const a = new Audio();
    a.ligar();
    expect(a.especie("lobo")).toBe(false);
    expect(a.efeito("vitoria")).toBe(false);
  });

  test("alternarMudo avisa quem ouve e para de avisar quem saiu", () => {
    const a = new Audio();
    const vistos: boolean[] = [];
    const sair = a.aoMudarMudo((m) => vistos.push(m));
    const inicial = a.mudo;
    expect(a.alternarMudo()).toBe(!inicial);
    a.definirMudo(!inicial); // igual: não avisa de novo
    a.alternarMudo();
    sair();
    a.alternarMudo();
    expect(vistos).toEqual([!inicial, inicial]);
  });
});

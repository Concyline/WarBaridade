import { describe, expect, test } from "bun:test";
import { SPECIES_IDS } from "../core/game";
import { Audio } from "./audio";
import { FINS, hz, lerSecao, MOTIVOS, MUSICAS, tempos, TOQUES, type Secao } from "./musica";

const secoes = (grupo: Record<string, { secoes: readonly Secao[] }>): Array<[string, Secao]> =>
  Object.entries(grupo).flatMap(([id, f]) => f.secoes.map((s, i): [string, Secao] => [`${id} ${i}`, s]));
const todas = [...secoes(MUSICAS), ...secoes(FINS), ...secoes(MOTIVOS), ...secoes(TOQUES)];

describe("a trilha", () => {
  test("toda nota é válida, audível e tem volume", () => {
    expect(hz("A4")).toBe(440);
    expect(hz("A3", 1)).toBe(440);
    expect(() => hz("H4")).toThrow();
    for (const [nome, secao] of todas) {
      const { notas } = lerSecao(secao);
      expect(notas.length, nome).toBeGreaterThan(0);
      for (const n of notas) {
        expect(n.hz, nome).toBeGreaterThan(30);
        expect(n.hz, nome).toBeLessThan(5_000);
        expect(n.d, nome).toBeGreaterThan(0);
        expect(n.vol, nome).toBeGreaterThan(0);
        expect(n.vol, nome).toBeLessThanOrEqual(1);
      }
    }
  });

  test("nas faixas que repetem, os compassos fecham e as partes acabam juntas", () => {
    for (const [id, { secoes: lista, repeteDe }] of Object.entries(MUSICAS)) {
      expect(lista[repeteDe], id).toBeDefined();
      for (const secao of lista.slice(repeteDe)) {
        const total = Math.max(...secao.partes.map((p) => tempos(p.notas)));
        expect(total % 4, id).toBeCloseTo(0);
        for (const p of secao.partes) expect(tempos(p.notas), `${id} ${p.inst}`).toBeCloseTo(total);
      }
    }
  });

  test("a batalha tem as quatro camadas, e cada herói tem o motivo dele", () => {
    expect(new Set(MUSICAS.batalha.secoes[0]!.partes.map((p) => p.camada))).toEqual(new Set([1, 2, 3, 4]));
    expect(new Set(SPECIES_IDS.map((id) => JSON.stringify(MOTIVOS[id]))).size).toBe(SPECIES_IDS.length);
  });
});

describe("tocador sem Web Audio", () => {
  test("guarda a faixa pedida e não quebra", () => {
    const a = new Audio();
    a.musica("aldeia");
    a.intensidade(3);
    a.motivo("lobo");
    a.toque("obra");
    expect(a.faixa).toBe("aldeia");
    a.fimDeLuta("vitoria");
    expect(a.faixa).toBeNull();
  });

  test("o mudo da música não mexe no dos efeitos", () => {
    const a = new Audio();
    const vistos: boolean[] = [];
    const sair = a.aoMudarMudoMusica((m) => vistos.push(m));
    const efeitos = a.mudo;
    const antes = a.musicaMuda;
    a.alternarMudoMusica();
    a.alternarMudoMusica();
    sair();
    expect(vistos).toEqual([!antes, antes]);
    expect(a.mudo).toBe(efeitos);
  });
});

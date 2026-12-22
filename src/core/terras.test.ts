import { describe, expect, test } from "bun:test";
import { createWorld } from "./ai";
import { BALANCE } from "./balance";
import { SPECIES_IDS, type SpeciesId } from "./game";
import { casaDoJogador, casaEm, CASAS, colunaDe, criarLuta, proximoLance, vizinhas, type TerraDeLuta } from "./tabuleiro";
import { tabuleiroDaTerra } from "./terras";
import { getTerritory, type Territorio, type WorldState } from "./world";

const G = BALANCE.tabuleiro.terras;
const AGORA = new Date("2026-12-22T12:00:00.000Z");
const mundos = Array.from({ length: 12 }, (_, seed) => createWorld(seed, AGORA));
const deLuta = (w: WorldState) => w.territorios.filter((t) => !t.capital);
const todas: Array<{ w: WorldState; t: Territorio; b: TerraDeLuta }> = mundos.flatMap((w) =>
  deLuta(w).map((t) => ({ w, t, b: tabuleiroDaTerra(w, t.id) })));
const chaoDe = ({ morro, mata, lama, pedra, mel }: TerraDeLuta) => ({ morro, mata, lama, pedra, mel });
const primeiraDe = (terreno: Territorio["terreno"], passagem = false) =>
  todas.filter(({ t }) => t.terreno === terreno && !!t.passagem === passagem);

/** Muda uma terra sem mexer no mundo original. */
function com(w: WorldState, id: string, mudanca: Partial<Territorio>): WorldState {
  return { ...w, territorios: w.territorios.map((t) => (t.id === id ? { ...t, ...mudanca } : t)) };
}

describe("tabuleiro de cada terra", () => {
  test("toda terra de 12 mapas tem tabuleiro válido", () => {
    for (const { t, b } of todas) {
      expect(b.nome).toBe(t.nome);
      const chao = Object.values(chaoDe(b)).flat();
      expect(new Set(chao).size).toBe(chao.length);
      expect(chao.every((c) => Number.isInteger(c) && c >= 0 && c < CASAS)).toBe(true);
      const casas = b.inimigos.map((i) => i.casa);
      expect(new Set(casas).size).toBe(casas.length);
      expect(casas.every((c) => colunaDe(c) >= G.colunaDosInimigos && !b.pedra.includes(c) && !b.lama.includes(c))).toBe(true);
      expect(b.inimigos.filter((i) => i.capitao)).toHaveLength(1);
      expect(b.inimigos).toHaveLength(G.inimigos[t.nivel - 1]!);
    }
  });

  test("pedra não fecha o caminho, e o lado do jogador fica livre", () => {
    for (const { b } of todas) {
      const vistas = new Set([casaEm(3, 0)]);
      for (const c of vistas) for (const v of vizinhas(c)) if (!b.pedra.includes(v)) vistas.add(v);
      expect(vistas.size).toBe(CASAS - b.pedra.length);
      const minhas = Array.from({ length: CASAS }, (_, c) => c).filter((c) => casaDoJogador(b, c));
      expect(minhas).toHaveLength(21);
      expect(minhas.some((c) => b.lama.includes(c) || b.mel.includes(c))).toBe(false);
    }
  });

  test("mesmo mundo dá o mesmo tabuleiro, também depois de salvar, e montar não mexe no mundo", () => {
    const w = mundos[0]!;
    const antes = JSON.stringify(w);
    const copia = JSON.parse(antes) as WorldState;
    for (const t of deLuta(w)) expect(tabuleiroDaTerra(copia, t.id)).toEqual(tabuleiroDaTerra(w, t.id));
    expect(JSON.stringify(w)).toBe(antes);
  });

  test("as terras são diferentes entre si, e mudam em outro mapa", () => {
    const desenhos = deLuta(mundos[0]!).map((t) => JSON.stringify(chaoDe(tabuleiroDaTerra(mundos[0]!, t.id))));
    expect(new Set(desenhos).size).toBe(desenhos.length);
    const t = deLuta(mundos[0]!)[0]!;
    const outra = tabuleiroDaTerra({ ...mundos[0]!, seed: 999 }, t.id);
    expect(chaoDe(outra)).not.toEqual(chaoDe(tabuleiroDaTerra(mundos[0]!, t.id)));
  });

  test("cada terreno tem a sua cara", () => {
    for (const { b } of primeiraDe("campo")) expect(b.mel.length + b.lama.length).toBe(0);
    for (const { b } of primeiraDe("floresta")) expect(b.mata.length).toBe(G.chao.floresta.mata);
    for (const { b } of primeiraDe("mel")) expect(b.mel.length).toBe(G.chao.mel.mel);
    for (const { b } of primeiraDe("forte")) {
      const muro = b.pedra.filter((c) => colunaDe(c) === G.muroDoForte.coluna).length;
      expect(muro).toBe(7 - G.muroDoForte.portoes);
    }
    for (const { t, b } of todas) if (t.passagem) for (const [l, c] of G.passagem) expect(b.pedra).toContain(casaEm(l!, c!));
  });
});

describe("guarnição no tabuleiro", () => {
  const { w, t } = todas.find((x) => x.t.nivel === 3 && x.t.terreno === "campo")!;
  const especies = (b: TerraDeLuta) => b.inimigos.map((i) => i.especie);

  test("só luta quem está na guarnição, e manda o bicho mais forte dela", () => {
    for (const { t: terra, b } of todas) {
      for (const e of especies(b)) expect(terra.guarnicao[e] ?? 0).toBeGreaterThan(0);
      const forca = (id: SpeciesId) => (terra.guarnicao[id] ?? 0) * BALANCE.especies[id].forca;
      expect(forca(b.inimigos[0]!.especie)).toBe(Math.max(...SPECIES_IDS.map(forca)));
    }
  });

  test("trocar a guarnição troca os inimigos, mas não o chão", () => {
    const b = tabuleiroDaTerra(com(w, t.id, { guarnicao: { lobo: 8, ovelha: 4 } }), t.id);
    expect(chaoDe(b)).toEqual(chaoDe(tabuleiroDaTerra(w, t.id)));
    expect(b.inimigos[0]!.especie).toBe("lobo");
    expect(new Set(especies(b))).toEqual(new Set<SpeciesId>(["lobo", "ovelha", "galinha"]));
  });

  test("guarnição fraca luta com menos força, e terra quase vazia tem poucas peças sem virar gigante", () => {
    const cheia = tabuleiroDaTerra(com(w, t.id, { guarnicao: { galinha: 10, ovelha: 10, coruja: 10 } }), t.id);
    const meia = tabuleiroDaTerra(com(w, t.id, { guarnicao: { galinha: 5, ovelha: 5, coruja: 5 } }), t.id);
    expect(especies(meia)).toEqual(especies(cheia));
    expect(meia.peso.vida).toBeLessThan(cheia.peso.vida);
    const sozinha = tabuleiroDaTerra(com(w, t.id, { guarnicao: { galinha: 1 }, nivel: 5 }), t.id);
    expect(especies(sozinha)).toEqual(["galinha"]);
    expect(sozinha.peso.vida).toBeLessThanOrEqual(G.pesoMaximo);
  });

  test("na defesa, quem vem no tabuleiro é a marcha, no chão da mesma terra", () => {
    const b = tabuleiroDaTerra(w, t.id, { tropa: { urso: 5, coruja: 4 }, nivel: 2 });
    expect(chaoDe(b)).toEqual(chaoDe(tabuleiroDaTerra(w, t.id)));
    expect(b.inimigos[0]!.especie).toBe("urso");
    expect(b.inimigos).toHaveLength(G.inimigos[1]!);
  });

  test("a dica fala do capitão certo", () => {
    const b = tabuleiroDaTerra(com(w, t.id, { guarnicao: { urso: 9 } }), t.id);
    expect(b.dica).toContain("um urso");
    expect(b.dica).toContain("Dona Crista");
    for (const x of todas) expect(x.b.dica).not.toContain("undefined");
  });
});

test("quanto maior o nível da terra, mais difícil a luta de um bando sem treino", () => {
  // Bandos e casas de uma lista fixa, todos em Avançar e sem gritos.
  const times = Array.from({ length: 63 }, (_, n) => SPECIES_IDS.filter((_, i) => ((n + 1) >> i) & 1)).filter((l) => l.length === 4);
  const soma = [0, 0, 0, 0, 0];
  const lutas = [0, 0, 0, 0, 0];
  todas.forEach(({ t, b }, i) => {
    for (let k = 0; k < 8; k++) {
      const time = times[(i * 7 + k * 4) % times.length]!;
      const luta = criarLuta(b, time.map((heroi, j) => ({ heroi, casa: casaEm((j * 2 + i + k) % 7, (j + k) % 3), plano: "avancar" as const })));
      while (!luta.fim) proximoLance(luta);
      lutas[t.nivel - 1]!++;
      if (luta.fim.venceu) soma[t.nivel - 1]!++;
    }
  });
  const taxa = soma.map((v, i) => v / lutas[i]!);
  for (let i = 1; i < 5; i++) expect(taxa[i]!).toBeLessThan(taxa[i - 1]!);
  expect(taxa[0]!).toBeGreaterThan(0.85);
  expect(taxa[2]!).toBeGreaterThan(0.3);
  expect(taxa[2]!).toBeLessThan(0.55);
  expect(taxa[4]!).toBeLessThan(0.2);
});

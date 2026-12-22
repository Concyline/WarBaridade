import { describe, expect, test } from "bun:test";
import { createInitialGameState } from "../core/game";
import { motorLocal } from "./servico";

function cofre() {
  const dados = new Map<string, string>();
  return { dados, getItem: (k: string) => dados.get(k) ?? null, setItem: (k: string, v: string) => void dados.set(k, v) };
}

describe("modo local, enquanto o servidor não tem as rotas", () => {
  test("joga com as regras de verdade e continua depois de recarregar", async () => {
    const c = cofre();
    const r = await motorLocal(7, createInitialGameState(), c).agir({ tipo: "renomear", nome: "Vila Mel" }, 0);
    expect(r.ok).toBe(true);
    const depois = await motorLocal(7, createInitialGameState(), c).ler();
    expect(depois.state.villageName).toBe("Vila Mel");
    expect(depois.state.world).toEqual(r.state.world);
    expect((await motorLocal(8, createInitialGameState(), c).ler()).state.villageName).toBeNull(); // outra conta
  });
  test("armazenamento estragado ou bloqueado não derruba o jogo", async () => {
    const c = cofre();
    c.dados.set("warbaridade:local:7", "{quebrado");
    expect((await motorLocal(7, createInitialGameState(), c).ler()).state.resources.patacas).toBeGreaterThan(0);
    const cheio = { getItem: () => null, setItem: () => { throw new Error("cheio"); } };
    const m = motorLocal(7, createInitialGameState(), cheio);
    await m.agir({ tipo: "renomear", nome: "Vila Mel" }, 0);
    expect((await m.ler()).state.villageName).toBe("Vila Mel");
  });
});

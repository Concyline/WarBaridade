import { Database } from "bun:sqlite";
import { beforeEach, describe, expect, test } from "bun:test";
import { createInitialGameState, type GameState } from "../src/core/game";
import { bandoSugerido, terraDaLuta } from "../src/core/invasao";
import { alvoDoTutorial } from "../src/core/jogada";
import type { GameWithWorld } from "../src/core/diplomacy";
import { handleGameRequest, PEDIDOS_POR_MINUTO, type GameDeps } from "./jogo";

const T0 = Date.parse("2026-12-22T12:00:00.000Z");
let db: Database;
let agora: number;
let deps: GameDeps;
type Linha = { state: string; version: number };

beforeEach(() => {
  agora = T0;
  db = new Database(":memory:");
  db.run("CREATE TABLE saves (player TEXT PRIMARY KEY, state TEXT NOT NULL, version INTEGER NOT NULL)");
  db.query("INSERT INTO saves VALUES ('ana', ?, 1)").run(JSON.stringify(createInitialGameState(new Date(T0))));
  deps = {
    playerId: (r) => r.headers.get("x-teste"),
    async load(player) {
      const l = db.query<Linha, [string]>("SELECT state, version FROM saves WHERE player = ?").get(player);
      return l && { state: JSON.parse(l.state), version: l.version };
    },
    async save(player, state, version) {
      return db.query("UPDATE saves SET state = ?, version = version + 1 WHERE player = ? AND version = ?")
        .run(JSON.stringify(state), player, version).changes === 1;
    },
    now: () => new Date(agora),
  };
});

const versao = () => db.query<Linha, []>("SELECT state, version FROM saves").get()!.version;
async function pedir(method: string, path: string, body?: unknown, player = "ana") {
  const r = await handleGameRequest(new Request(`http://jogo${path}`, {
    method, headers: { ...(player ? { "x-teste": player } : {}), "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), deps);
  return { status: r?.status, dados: (r ? await r.json() : null) as { state: GameState; version: number; ok: boolean } & Record<string, any> };
}
const agir = async (acao: unknown, version = versao()) => pedir("POST", "/api/jogo/acoes", { version, acao });

describe("rotas do jogo", () => {
  test("o que não é do jogo passa direto; aldeia.ts continua atendendo", async () => {
    expect(await handleGameRequest(new Request("http://jogo/api/auth/me"), deps)).toBeNull();
    expect((await pedir("GET", "/api/aldeia")).status).toBe(200);
  });
  test("sem sessão, sem vila, método errado e pedido sem versão", async () => {
    expect((await pedir("GET", "/api/jogo", undefined, "")).status).toBe(401);
    expect((await pedir("GET", "/api/jogo", undefined, "bia")).status).toBe(404);
    expect((await pedir("DELETE", "/api/jogo")).status).toBe(405);
    expect((await pedir("POST", "/api/jogo/acoes", { acao: {} })).status).toBe(400);
  });
  test("nomear cria o mundo e grava; ler de novo mostra o mesmo mundo", async () => {
    const r = await agir({ tipo: "renomear", nome: "Vila Mel" });
    expect(r.dados.state.world!.territorios.length).toBeGreaterThan(10);
    expect((await pedir("GET", "/api/jogo")).dados.state.world).toEqual(r.dados.state.world);
    expect(versao()).toBe(2);
  });
  test("o tempo só anda com passarTurno, e o pedido repetido não passa dois", async () => {
    const nome = await agir({ tipo: "renomear", nome: "Vila Mel" });
    agora += 45 * 60_000;
    expect((await pedir("GET", "/api/jogo")).dados).toMatchObject({ version: nome.dados.version, state: { world: { turno: 0 } } });
    const pedido = { version: versao(), id: "turno-0001", acao: { tipo: "passarTurno" } };
    expect((await pedir("POST", "/api/jogo/acoes", pedido)).dados.state.world!.turno).toBe(1);
    expect((await pedir("POST", "/api/jogo/acoes", pedido)).dados.state.world!.turno).toBe(1);
    expect((await pedir("GET", "/api/jogo")).dados.state.world!.turno).toBe(1);
  });
  test("versão velha não faz nada e devolve o estado atual", async () => {
    await agir({ tipo: "renomear", nome: "Vila Mel" });
    const r = await agir({ tipo: "construir", predio: "farm" }, 1);
    expect(r.status).toBe(409);
    expect(r.dados.version).toBe(2);
    expect(r.dados.state.queues!.build).toEqual([]);
  });
  test("dois cliques ao mesmo tempo gastam uma vez só", async () => {
    await agir({ tipo: "renomear", nome: "Vila Mel" });
    const v = versao();
    const rs = await Promise.all([1, 2].map(() => agir({ tipo: "treinarHeroi", heroi: "galinha", atributo: "forca" }, v)));
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409]);
  });
  test("batalha inteira pelo servidor", async () => {
    const { state } = (await agir({ tipo: "renomear", nome: "Vila Mel" })).dados;
    const alvo = alvoDoTutorial(state as GameWithWorld)!;
    const onde = { territorio: alvo.id, marcha: null };
    const bando = bandoSugerido(state as GameWithWorld, terraDaLuta(state as GameWithWorld, onde), 4);
    const comecou = (await agir({ tipo: "atacar", territorio: alvo.id, bando })).dados;
    expect(comecou.ok).toBe(true);
    const { desde } = comecou.state.battle!;
    const gritos = [{ tipo: "poder", heroi: bando[0]!.heroi, lance: 6 }];
    expect((await agir({ tipo: "luta", desde, gritos, lance: 8 })).dados.state.battle).toMatchObject({ visto: 8, gritos });
    const r = await agir({ tipo: "fecharBatalha", gritos });
    expect(r.dados.desfecho).toMatchObject({ venceu: true, territorio: alvo.id });
    expect(r.dados.state.world!.territorios.find((t) => t.id === alvo.id)!.dono).toBe("jogador");
  });
  test("resposta perdida e reenviada não vale duas vezes", async () => {
    await agir({ tipo: "renomear", nome: "Vila Mel" });
    const pedido = { version: versao(), id: "pedido-0001", acao: { tipo: "treinarHeroi", heroi: "galinha", atributo: "forca" } };
    expect((await pedir("POST", "/api/jogo/acoes", pedido)).dados.ok).toBe(true);
    const v = versao();
    const de_novo = await pedir("POST", "/api/jogo/acoes", pedido);
    expect(de_novo).toMatchObject({ status: 200, dados: { ok: true, version: v } });
    expect(de_novo.dados.state.herois!.galinha.forca).toBe(1);
    const outro = await pedir("POST", "/api/jogo/acoes", { ...pedido, version: v, id: "pedido-0002" });
    expect(outro.dados.state.herois!.galinha.forca).toBe(outro.dados.ok ? 2 : 1);
  });
  test("pedido recusado que não mudou nada não grava", async () => {
    await agir({ tipo: "renomear", nome: "Vila Mel" });
    const v = versao();
    for (const acao of [null, { tipo: "xis" }, { tipo: "construir", predio: "castelo" }]) {
      expect(await agir(acao)).toMatchObject({ status: 200, dados: { ok: false, version: v } });
    }
    expect(versao()).toBe(v);
  });
  test("pedido demais por minuto leva 429, e no minuto seguinte volta ao normal", async () => {
    agora += 3_600_000;
    let status: number | undefined;
    for (let i = 0; i <= PEDIDOS_POR_MINUTO; i++) status = (await pedir("GET", "/api/jogo", undefined, "robo")).status;
    expect(status).toBe(429);
    agora += 60_000;
    expect((await pedir("GET", "/api/jogo", undefined, "robo")).status).toBe(404); // sem vila, mas atendido
  });
});

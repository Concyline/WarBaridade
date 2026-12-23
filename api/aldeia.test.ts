import { Database } from "bun:sqlite";
import { beforeEach, describe, expect, test } from "bun:test";
import { createInitialGameState, type GameState } from "../src/core/game";
import { handleVillageRequest, type VillageDeps } from "./aldeia";

const T0 = Date.parse("2026-12-22T12:00:00.000Z");
let db: Database;
let agora: number;
let deps: VillageDeps;

beforeEach(() => {
  agora = T0;
  // Banco só em memória: nada de Turso nem do arquivo local.
  db = new Database(":memory:");
  db.run("CREATE TABLE saves (player TEXT PRIMARY KEY, state TEXT NOT NULL, version INTEGER NOT NULL)");
  gravar("ana", createInitialGameState(new Date(T0)));
  deps = {
    playerId: (r) => r.headers.get("x-teste"),
    async load(player) {
      const linha = db.query<{ state: string; version: number }, [string]>("SELECT state, version FROM saves WHERE player = ?").get(player);
      return linha && { state: JSON.parse(linha.state), version: linha.version };
    },
    async save(player, state, version) {
      return db.query("UPDATE saves SET state = ?, version = version + 1 WHERE player = ? AND version = ?")
        .run(JSON.stringify(state), player, version).changes === 1;
    },
    now: () => new Date(agora),
  };
});

function gravar(player: string, state: unknown, version = 1) {
  db.query("INSERT OR REPLACE INTO saves VALUES (?, ?, ?)").run(player, JSON.stringify(state), version);
}
const noBanco = (player = "ana") => {
  const l = db.query<{ state: string; version: number }, [string]>("SELECT state, version FROM saves WHERE player = ?").get(player)!;
  return { state: JSON.parse(l.state) as GameState, version: l.version };
};
async function pedir(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const r = await handleVillageRequest(new Request(`http://jogo${path}`, {
    method,
    headers: { "x-teste": "ana", ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  }), deps);
  return { status: r?.status, dados: (r ? await r.json() : null) as any };
}

describe("rotas da aldeia", () => {
  test("outras rotas passam direto para o server.ts", async () => {
    for (const p of ["/", "/api/login", "/api/aldeias", "/api/aldeia/outra"]) {
      expect(await handleVillageRequest(new Request(`http://jogo${p}`), deps)).toBeNull();
    }
  });
  test("GET mostra a vila, e o tempo não anda sozinho", async () => {
    agora = T0 + 10 * 60_000;
    const { status, dados } = await pedir("GET", "/api/aldeia");
    expect(status).toBe(200);
    expect(dados.version).toBe(1);
    expect(dados.state.resources.patacas).toBe(120);
    expect(dados.aldeia.housing.total).toBe(24);
  });
  test("GET de save antigo soma o que ele produziu, sem gravar", async () => {
    const { ritmo: _, ...velho } = createInitialGameState(new Date(T0));
    gravar("ana", velho);
    agora = T0 + 10 * 60_000;
    expect((await pedir("GET", "/api/aldeia")).dados.state.resources.patacas).toBeGreaterThan(120);
    expect(noBanco().state.resources.patacas).toBe(120);
  });
  test("treinar cobra, entra na fila, sobe a versão e não fica pronto só de esperar", async () => {
    const r = await pedir("POST", "/api/aldeia/treinos", { version: 1, species: "galinha", quantity: 2 });
    expect(r.status).toBe(200);
    expect(r.dados.version).toBe(2);
    expect(noBanco().version).toBe(2);
    expect(noBanco().state.resources.patacas).toBe(0);
    expect(noBanco().state.queues!.train).toHaveLength(2);
    agora += 6 * 60_000;
    expect((await pedir("GET", "/api/aldeia")).dados.state.troops.galinha.count).toBe(8);
  });
  test("construir e cancelar", async () => {
    const r = await pedir("POST", "/api/aldeia/obras", { version: 1, building: "housing" });
    expect(r.dados.aldeia.buildQueue.jobs[0].building).toBe("housing");
    const c = await pedir("POST", "/api/aldeia/filas/cancelar", { version: 2, id: r.dados.aldeia.buildQueue.jobs[0].id });
    expect(c.status).toBe(200);
    expect(noBanco().state.resources).toEqual({ patacas: 120, madeira: 60, comida: 80 });
    expect(noBanco().version).toBe(3);
  });
  test("regra do jogo recusa com texto para a tela e nada é gravado", async () => {
    const r = await pedir("POST", "/api/aldeia/treinos", { version: 1, species: "urso" });
    expect(r.status).toBe(422);
    expect(r.dados.error).toContain("Quartel");
    expect(noBanco().version).toBe(1);
  });
  test("o cliente não inventa estado, recurso nem relógio", async () => {
    await pedir("POST", "/api/aldeia/treinos", {
      version: 1, species: "galinha", now: "2030-01-01", state: { resources: { patacas: 9e5 } }, resources: { patacas: 9e5 },
    });
    expect(noBanco().state.resources.patacas).toBe(60);
    expect(noBanco().state.lastTickAt).toBe(new Date(T0).toISOString());
  });
});

describe("concorrência por version", () => {
  test("versão velha recebe 409 com o estado atual", async () => {
    await pedir("POST", "/api/aldeia/treinos", { version: 1, species: "galinha" });
    const r = await pedir("POST", "/api/aldeia/treinos", { version: 1, species: "galinha" });
    expect(r.status).toBe(409);
    expect(r.dados.version).toBe(2);
    expect(r.dados.state.queues.train).toHaveLength(1);
  });
  test("dois pedidos ao mesmo tempo: só um grava e só um paga", async () => {
    // Segura os dois na leitura, para ambos verem a versão 1.
    const { load } = deps;
    let lidos = 0;
    let soltar!: () => void;
    const juntos = new Promise<void>((ok) => (soltar = ok));
    deps.load = async (p) => {
      const l = await load(p);
      if (++lidos === 2) soltar();
      await juntos;
      return l;
    };
    const pedido = () => pedir("POST", "/api/aldeia/treinos", { version: 1, species: "galinha" });
    const rs = await Promise.all([pedido(), pedido()]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(rs.find((r) => r.status === 409)!.dados.version).toBe(2);
    expect(noBanco().state.queues!.train).toHaveLength(1);
    expect(noBanco().state.resources.patacas).toBe(60);
  });
});

describe("pedidos tortos e saves", () => {
  test("sem sessão, sem vila, método errado", async () => {
    expect((await pedir("GET", "/api/aldeia", undefined, { "x-teste": "" })).status).toBe(401);
    expect((await pedir("GET", "/api/aldeia", undefined, { "x-teste": "bia" })).status).toBe(404);
    expect((await pedir("POST", "/api/aldeia", {})).status).toBe(405);
    expect((await pedir("GET", "/api/aldeia/obras")).status).toBe(405);
  });
  test("corpo inválido", async () => {
    const p = "/api/aldeia/treinos";
    expect((await pedir("POST", p, "{oi")).status).toBe(400);
    expect((await pedir("POST", p, [1])).status).toBe(400);
    expect((await pedir("POST", p, { species: "galinha" })).status).toBe(400);
    expect((await pedir("POST", p, { version: 1, x: "a".repeat(3_000) })).status).toBe(413);
    expect((await pedir("POST", p, { version: 1 }, { "content-type": "text/plain" })).status).toBe(415);
    expect((await pedir("POST", p, { version: 1, species: "__proto__" })).status).toBe(422);
    expect((await pedir("POST", p, { version: 1, species: "galinha", quantity: -5 })).status).toBe(422);
    expect(noBanco().version).toBe(1);
  });
  test("save antigo é migrado e gravado na primeira ação", async () => {
    const velho = JSON.parse(JSON.stringify(createInitialGameState(new Date(T0))));
    delete velho.queues;
    delete velho.buildings.barracks;
    delete velho.buildings.housing;
    gravar("ana", velho, 7);
    expect((await pedir("POST", "/api/aldeia/treinos", { version: 7, species: "ovelha" })).status).toBe(200);
    expect(noBanco().state.buildings).toMatchObject({ barracks: 1, housing: 1 });
    expect(noBanco().version).toBe(8);
  });
  test("save ilegível dá erro e não é sobrescrito", async () => {
    gravar("ana", { lixo: true });
    expect((await pedir("POST", "/api/aldeia/obras", { version: 1, building: "farm" })).status).toBe(500);
    expect(noBanco().state as unknown).toEqual({ lixo: true });
  });
});

/** O servidor de verdade, num processo à parte e com um banco temporário. Nunca usa o Turso nem data/. */
import { Database } from "bun:sqlite";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

let pasta: string;
let processo: ReturnType<typeof iniciar>;
let base: string;
let db: Database;

// A pasta temporária é o cwd: assim o Bun também não carrega o .env.local do projeto.
function iniciar(cwd: string) {
  return Bun.spawn([process.execPath, resolve(import.meta.dir, "server.ts")], {
    cwd,
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: "0",
      DATABASE_URL: "file:teste.db",
      WARBARIDADE_USE_TURSO: "0",
      TURSO_DATABASE_URL: "",
      TURSO_AUTH_TOKEN: "",
      LIBSQL_AUTH_TOKEN: "",
      WEB_ORIGIN: "",
      SESSION_COOKIE_SAMESITE: "Lax",
    },
    stdout: "pipe",
    stderr: "inherit",
  });
}

beforeAll(async () => {
  pasta = mkdtempSync(join(tmpdir(), "warbaridade-teste-"));
  processo = iniciar(pasta);
  const leitor = processo.stdout.getReader();
  let saida = "";
  while (!/localhost:\d+/.test(saida)) {
    const { done, value } = await leitor.read();
    if (done) throw new Error("O servidor de teste não subiu.");
    saida += new TextDecoder().decode(value);
  }
  leitor.releaseLock();
  base = `http://localhost:${saida.match(/localhost:(\d+)/)![1]}`;
  const saude = (await (await fetch(`${base}/api/health`)).json()) as { storage: string };
  if (saude.storage !== "local-dev") throw new Error("O teste só pode rodar com banco local.");
  db = new Database(join(pasta, "teste.db"));
  db.run("PRAGMA busy_timeout = 2000");
}, 30_000);

afterAll(async () => {
  db?.close();
  processo?.kill();
  await processo?.exited;
  if (pasta) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

const SENHA = "senha-de-teste";

async function pedir(method: string, path: string, cookie = "", body?: unknown, headers: Record<string, string> = {}) {
  const r = await fetch(base + path, {
    method,
    headers: { ...(cookie ? { cookie } : {}), ...(body ? { "content-type": "application/json" } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, headers: r.headers, dados: (await r.json()) as Record<string, any> };
}

async function cadastrar(nickname: string) {
  const r = await pedir("POST", "/api/auth/register", "", { nickname, password: SENHA });
  expect(r.status).toBe(200);
  return { id: r.dados.user.id as number, cookie: r.headers.get("set-cookie")!.split(";")[0]! };
}

const renomear = (cookie: string, version: number, nome: string) =>
  pedir("POST", "/api/jogo/acoes", cookie, { version, acao: { tipo: "renomear", nome } });
const linha = (id: number) =>
  db.query<{ state_json: string; updated_at: string; version: number }, [number]>(
    "SELECT state_json, updated_at, version FROM game_states WHERE user_id = ?",
  ).get(id);
const sessoes = (id: number) =>
  db.query<{ n: number }, [number]>("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?").get(id)!.n;

describe("servidor: jogo ligado à conta", () => {
  test("cadastro, leitura, ação e novo login: a vila fica salva", async () => {
    const { id, cookie } = await cadastrar("ana_teste");
    const antes = await pedir("GET", "/api/jogo", cookie);
    expect(antes.status).toBe(200);

    const acao = await renomear(cookie, antes.dados.version, "Vila Mel");
    expect(acao.status).toBe(200);
    expect(acao.dados.ok).toBe(true);

    const login = await pedir("POST", "/api/auth/login", "", { nickname: "ana_teste", password: SENHA });
    const depois = await pedir("GET", "/api/jogo", login.headers.get("set-cookie")!.split(";")[0]!);
    expect(depois.dados.state.villageName).toBe("Vila Mel");
    expect(depois.dados.state.world).toEqual(acao.dados.state.world);
    expect(depois.dados.version).toBe(acao.dados.version);
    expect(linha(id)!.version).toBe(acao.dados.version);
    expect((await pedir("GET", "/api/aldeia", cookie)).status).toBe(200);
  });

  test("rota antiga não apaga o mundo salvo pelo jogo novo", async () => {
    const { id, cookie } = await cadastrar("gil_teste");
    const { dados } = await renomear(cookie, linha(id)!.version, "Vila Lobo");
    expect((await pedir("PUT", "/api/game/village", cookie, { name: "Vila Urso" })).status).toBe(200);
    const salvo = JSON.parse(linha(id)!.state_json);
    expect(salvo.villageName).toBe("Vila Urso");
    expect(salvo.world).toEqual(dados.state.world);
    expect(salvo.tutorial).toEqual(dados.state.tutorial);
  });

  test("os atalhos antigos de obra e tropa não existem mais", async () => {
    const { id, cookie } = await cadastrar("leo_teste");
    const antes = linha(id);
    expect((await pedir("POST", "/api/game/buildings/farm/upgrade", cookie)).status).toBe(404);
    expect((await pedir("PUT", "/api/game/troops", cookie, { troops: JSON.parse(antes!.state_json).troops })).status).toBe(404);
    expect(linha(id)).toEqual(antes);
  });

  test("sem sessão: 401", async () => {
    expect((await pedir("GET", "/api/jogo")).status).toBe(401);
    expect((await renomear("", 1, "Vila Mel")).status).toBe(401);
  });

  test("versão velha: 409 com a vila atual, sem gravar", async () => {
    const { id, cookie } = await cadastrar("bia_teste");
    const velha = linha(id)!.version;
    await renomear(cookie, velha, "Vila Nova");
    const gravada = linha(id);
    const r = await renomear(cookie, velha, "Vila Velha");
    expect(r.status).toBe(409);
    expect(r.dados.state.villageName).toBe("Vila Nova");
    expect(linha(id)).toEqual(gravada);
  });

  test("uma conta não enxerga nem altera a vila da outra", async () => {
    const caio = await cadastrar("caio_teste");
    const duda = await cadastrar("duda_teste");
    await renomear(caio.cookie, linha(caio.id)!.version, "Vila do Caio");
    expect((await pedir("GET", "/api/jogo", duda.cookie)).dados.state.villageName).toBeNull();
    const doCaio = linha(caio.id);
    await renomear(duda.cookie, linha(duda.id)!.version, "Vila da Duda");
    expect(linha(caio.id)).toEqual(doCaio);
  });

  test("cabeçalhos e checagem de origem valem nas rotas do jogo", async () => {
    const { id, cookie } = await cadastrar("eva_teste");
    const r = await pedir("GET", "/api/jogo", cookie, undefined, { origin: "http://localhost:5173" });
    expect(r.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
    expect(r.headers.get("access-control-allow-credentials")).toBe("true");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.headers.get("cache-control")).toBe("no-store");
    const invasor = await pedir("POST", "/api/jogo/acoes", cookie,
      { version: linha(id)!.version, acao: { tipo: "renomear", nome: "Vila Invasora" } }, { origin: "http://outro.example" });
    expect(invasor.status).toBe(403);
    expect(JSON.parse(linha(id)!.state_json).villageName).toBeNull();
  });
});

describe("servidor: save ilegível", () => {
  for (const [caso, nick, estragado] of [
    ["JSON quebrado", "fia_teste", '{"villageName": "Vila'],
    ["JSON que não é uma vila", "hugo_teste", '{"resources":{}}'],
  ] as const) {
    test(`${caso}: dá 500, não muda a linha e mantém a sessão`, async () => {
      const { id, cookie } = await cadastrar(nick);
      db.query("UPDATE game_states SET state_json = ? WHERE user_id = ?").run(estragado, id);
      const antes = linha(id);

      const respostas = [
        await pedir("GET", "/api/jogo", cookie),
        await renomear(cookie, antes!.version, "Vila Mel"),
        await pedir("GET", "/api/aldeia", cookie),
        await pedir("GET", "/api/auth/me", cookie),
        await pedir("GET", "/api/game", cookie),
        await pedir("PUT", "/api/game/village", cookie, { name: "Vila Mel" }),
        await pedir("POST", "/api/auth/login", "", { nickname: nick, password: SENHA }),
      ];
      for (const r of respostas) {
        expect(r.status).toBe(500);
        expect(r.dados.error).toContain("Nada foi apagado");
      }
      expect(linha(id)).toEqual(antes);
      expect(sessoes(id)).toBe(1);
      expect((await pedir("GET", "/api/health")).status).toBe(200);
    });
  }

  test("conta sem linha ganha uma vila nova", async () => {
    const { id, cookie } = await cadastrar("ivo_teste");
    db.query("DELETE FROM game_states WHERE user_id = ?").run(id);
    expect((await pedir("GET", "/api/auth/me", cookie)).status).toBe(200);
    expect(linha(id)!.version).toBe(1);
  });
});

import { Readable } from "node:stream";
import { handleApiRequest } from "../server/server.ts";

/**
 * Função serverless única da Vercel para toda a API.
 *
 * O `vercel.json` reescreve `/api/:path*` para cá (`/api/index?path=...`),
 * então o caminho real da rota vem do parâmetro `path` da query — é ele
 * que este adaptador restaura antes de chamar o handler compartilhado
 * (`server/server.ts`, o mesmo do dev local em Bun).
 *
 * O runtime entrega a requisição em estilo Node (`headers` como objeto
 * simples, URL relativa) — ou, conforme a versão, já em estilo fetch.
 * `paraRequest` normaliza os dois casos para o `Request` padrão.
 */

// A entrada varia com o runtime (Node ou fetch): tratada como `any` aqui na
// fronteira e normalizada para o `Request` padrão logo abaixo.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function paraRequest(entrada: any): Request {
  const method = (entrada.method ?? "GET").toUpperCase();
  const temGet = typeof entrada.headers?.get === "function";

  const cabeca = (nome: string): string | undefined =>
    temGet
      ? (entrada.headers.get(nome) ?? undefined)
      : (entrada.headers?.[nome] as string | string[] | undefined)?.toString();

  const proto = cabeca("x-forwarded-proto")?.split(",").at(-1)?.trim() || "https";
  const host = cabeca("x-forwarded-host") ?? cabeca("host") ?? "localhost";
  const url = new URL(entrada.url ?? "/", `${proto}://${host}`);

  // O rewrite manda tudo para /api/index?path=<resto do caminho>: restaura.
  const caminho = url.searchParams.get("path");
  if (caminho !== null && (url.pathname === "/api/index" || url.pathname === "/api/[...path]")) {
    url.pathname = "/api/" + caminho.replace(/^\/+/, "");
  }

  if (temGet && url.href === entrada.url) return entrada;

  const headers = new Headers();
  if (temGet) {
    entrada.headers.forEach((valor: string, nome: string) => headers.set(nome, valor));
  } else {
    for (const [nome, valor] of Object.entries(entrada.headers ?? {})) {
      if (valor) headers.set(nome, Array.isArray(valor) ? valor.join(", ") : String(valor));
    }
  }

  let corpo: BodyInit | undefined;
  let duplex: "half" | undefined;
  if (method !== "GET" && method !== "HEAD") {
    if (typeof entrada.pipe === "function") {
      corpo = Readable.toWeb(entrada) as unknown as BodyInit;
      duplex = "half";
    } else if (entrada.body !== undefined && entrada.body !== null) {
      corpo = typeof entrada.body === "string" || entrada.body instanceof Uint8Array
        ? (entrada.body as BodyInit)
        : JSON.stringify(entrada.body);
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
    } else if (temGet && entrada.body) {
      corpo = entrada.body as BodyInit;
      duplex = "half";
    }
  }
  return new Request(url, { method, headers, body: corpo, ...(duplex ? { duplex } : {}) });
}

// Assinatura oficial deste runtime: `(req, res) => void` — o retorno é
// ignorado, então a resposta do handler padrão é escrita no `res`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default async function handler(req: any, res: any): Promise<void> {
  const response = await handleApiRequest(paraRequest(req));
  res.statusCode = response.status;
  response.headers.forEach((valor, nome) => {
    if (nome.toLowerCase() !== "set-cookie") res.setHeader(nome, valor);
  });
  const cookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  if (cookies.length > 0) res.setHeader("set-cookie", cookies);
  else {
    const unico = response.headers.get("set-cookie");
    if (unico) res.setHeader("set-cookie", unico);
  }
  if (response.body) {
    Readable.fromWeb(response.body as never).pipe(res);
  } else {
    res.end();
  }
}

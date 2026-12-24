import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const apiProxyTarget =
  process.env.API_PROXY_TARGET ?? `http://localhost:${process.env.PORT ?? 3000}`;

// Versão do jogo para o usuário ver: fonte única é o package.json.
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };

export default defineConfig({
  define: {
    __WARBARIDADE_VERSAO__: JSON.stringify(pkg.version),
  },
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    watch: {
      // Arquivos fora do app não devem recarregar a página do jogo no browser.
      ignored: ["**/dist/**", "**/docs/**", "**/warbaridade.html", "**/node_modules/**"],
    },
    proxy: {
      "/api": { target: apiProxyTarget, ws: true },
    },
  },
});

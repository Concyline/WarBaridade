import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./styles.css";

// Logs de avaliação no console do navegador (F12 → Console): erros que
// derrubam a tela aparecem aqui com o prefixo [WarBaridade].
window.addEventListener("error", (event) => {
  console.error("[WarBaridade][erro]", event.message, `${event.filename}:${event.lineno}`);
});
window.addEventListener("unhandledrejection", (event) => {
  console.error("[WarBaridade][promise rejeitada]", event.reason);
});
console.info("[WarBaridade] cliente iniciado em", window.location.href);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// PWA: service worker só no build de produção (em dev ele serviria cache velho).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.warn("[WarBaridade] service worker não registrou:", error);
    });
  });
}

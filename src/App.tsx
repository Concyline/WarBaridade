import { useEffect, useState } from "react";
import { audio } from "./audio/audio.ts";
import { parseGameState, type GameState } from "./core/game.ts";
import { AuthScreen } from "./ui/Entrada.tsx";
import { Jogo } from "./ui/Jogo.tsx";
import { MenuInicial } from "./ui/MenuInicial.tsx";
import { api, ApiError, type GameResponse, type PublicUser } from "./ui/servico.ts";
import keyArt from "../img/key-art-01-principal-menor.jpg";

interface Sessao {
  user: PublicUser;
  game: GameState;
}

/** Cuida só da sessão: menu, entrar na conta e sair. O jogo em si mora em src/ui/Jogo.tsx. */
export default function App() {
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [noMenu, setNoMenu] = useState(true);

  // Navegador só libera som depois de um toque ou tecla.
  useEffect(() => audio.ligarNoPrimeiroToque(), []);

  // Save antigo chega sem Quartel, Alojamento e filas: parseGameState completa.
  const entrar = (user: PublicUser, game: GameState) => {
    const lido = parseGameState(game);
    if (lido) setSessao({ user, game: lido });
    else setBootError("Não consegui ler a sua vila. Nada foi apagado. Tente de novo daqui a pouco.");
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await api<{ user: PublicUser } & GameResponse>("/api/auth/me");
        if (!cancelled) entrar(data.user, data.game);
      } catch (error) {
        if (!cancelled && error instanceof ApiError && error.status === 0) setBootError(error.message);
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      // Mesmo se a rede falhar, sai da tela local.
    }
    setSessao(null);
    setNoMenu(true);
  }

  if (booting) {
    return (
      <div className="boot-screen" style={{ backgroundImage: `url(${keyArt})` }}>
        <div className="boot-card">
          <span className="logo-mark">W</span>
          <p>Acordando os bárbaros-animais…</p>
        </div>
      </div>
    );
  }

  if (bootError && !sessao) {
    return (
      <div className="boot-screen" style={{ backgroundImage: `url(${keyArt})` }}>
        <div className="boot-card boot-error">
          <span className="logo-mark">W</span>
          <div>
            <strong>A API não respondeu</strong>
            <p>{bootError}</p>
            <button type="button" className="primary-button small" onClick={() => window.location.reload()}>
              Tentar de novo
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (sessao) {
    return (
      <Jogo
        key={sessao.user.id}
        user={sessao.user}
        doLogin={sessao.game}
        noMenu={noMenu}
        onMenu={setNoMenu}
        onLogout={() => void logout()}
        onSessionExpired={() => setSessao(null)}
      />
    );
  }

  if (noMenu) {
    return <MenuInicial vila={null} logado={false} onJogar={() => setNoMenu(false)} onSair={() => undefined} />;
  }
  return <AuthScreen onAuthenticated={entrar} />;
}

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BUILDINGS,
  MAX_BUILDING_LEVEL,
  SPECIES,
  buildingCost,
  calculateRates,
  canAfford,
  parseGameState,
  villageNameError,
  validateVillageName,
  type BuildingId,
  type GameState,
  type Resources,
  type SpeciesId,
  type TroopGroup,
  type TroopMap,
} from "./core/game.ts";
import { audio } from "./audio/audio.ts";
import { AldeiaViva } from "./ui/AldeiaViva.tsx";
import { BotaoSom } from "./ui/BotaoSom.tsx";
import { MapaDeGuerra } from "./ui/MapaDeGuerra.tsx";
import keyArt from "../img/key-art-01-principal-menor.jpg";
import patacaCoin from "../img/pataca-icone.png";

const speciesImages = import.meta.glob("../img/bicho-*-movimentos*.jpg", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

interface PublicUser {
  id: number;
  nickname: string;
  createdAt: string;
}

interface GameResponse {
  game: GameState;
}

class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;

  constructor(status: number, message: string, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15_000);
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      ...init,
      signal: init?.signal ?? controller.signal,
      // Content-Type só com corpo: GET sem corpo não força preflight CORS.
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(0, "Não consegui falar com a API. O servidor Bun está rodando?");
  } finally {
    window.clearTimeout(timeout);
  }

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    fields?: Record<string, string>;
  };
  if (!response.ok) {
    throw new ApiError(response.status, data.error ?? "Algo deu errado. Tente de novo.", data.fields);
  }
  return data as T;
}

const numberFormatter = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

function formatNumber(value: number): string {
  return numberFormatter.format(Math.floor(value));
}

function formatRate(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const sign = rounded > 0 ? "+" : "";
  return `${sign}${rounded.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}/min`;
}

function costSummary(cost: Resources): string {
  const parts: string[] = [];
  if (cost.patacas) parts.push(`${cost.patacas} Patacas`);
  if (cost.madeira) parts.push(`${cost.madeira} Madeira`);
  if (cost.comida) parts.push(`${cost.comida} Comida`);
  return parts.join(" · ") || "Grátis";
}

function nicknameClientError(value: string): string | null {
  return /^[A-Za-z0-9_]{3,16}$/.test(value.trim())
    ? null
    : "Nickname de 3 a 16 caracteres: letras, números ou underscore.";
}

function stars(count: number): string {
  return "★".repeat(count) + "☆".repeat(5 - count);
}

/** Leva a página até um cartão e acende a borda dele por um instante. */
function showCard(id: string) {
  const card = document.getElementById(id);
  if (!card) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  card.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
  card.classList.add("cena-destaque");
  window.setTimeout(() => card.classList.remove("cena-destaque"), 1_600);
}

const showBuilding = (id: BuildingId) => showCard(`building-${id}`);
const showSpecies = (id: SpeciesId) => showCard(`troop-${id}`);

export default function App() {
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const gameRef = useRef<GameState | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const savePending = useRef(false);
  const mutationSeq = useRef(0);
  const mutationChain = useRef<Promise<unknown>>(Promise.resolve());
  const mutationsInFlight = useRef(0);

  // Navegador só libera som depois de um toque ou tecla.
  useEffect(() => audio.ligarNoPrimeiroToque(), []);

  function applyGame(raw: GameState) {
    // Save antigo chega sem Quartel, Alojamento e filas: parseGameState completa.
    const next = parseGameState(raw) ?? raw;
    gameRef.current = next;
    setGame(next);
  }

  function clearSessionLocal() {
    mutationSeq.current += 1;
    window.clearTimeout(saveTimer.current);
    savePending.current = false;
    gameRef.current = null;
    setUser(null);
    setGame(null);
    setSyncError(null);
  }

  function handleSessionError(error: unknown): boolean {
    if (error instanceof ApiError && error.status === 401) {
      clearSessionLocal();
      return true;
    }
    return false;
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api<{ user: PublicUser } & GameResponse>("/api/auth/me");
        if (!cancelled) {
          setUser(data.user);
          applyGame(data.game);
        }
      } catch (error) {
        if (!cancelled) {
          setUser(null);
          setGame(null);
          gameRef.current = null;
          if (error instanceof ApiError && error.status === 0) setBootError(error.message);
        }
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
      window.clearTimeout(saveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recarrega o estado autoritativo do servidor (produção por tempo).
  useEffect(() => {
    if (!user || !game?.villageName) return;
    const timer = window.setInterval(async () => {
      if (savePending.current || mutationsInFlight.current > 0 || document.visibilityState !== "visible") return;
      const seqAtStart = mutationSeq.current;
      try {
        const data = await api<GameResponse>("/api/game");
        if (mutationSeq.current !== seqAtStart || savePending.current || mutationsInFlight.current > 0) return;
        applyGame(data.game);
        setSyncError(null);
      } catch (error) {
        handleSessionError(error);
      }
    }, 15_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, game?.villageName]);

  function acceptSession(nextUser: PublicUser, nextGame: GameState) {
    setUser(nextUser);
    applyGame(nextGame);
    setSyncError(null);
  }

  // Serializa as mutações do cliente (tropas, prédios, renomear) numa fila só:
  // respostas chegam na ordem em que foram pedidas, sem uma apagar a outra.
  function runMutation<T>(task: () => Promise<T>): Promise<T | undefined> {
    mutationsInFlight.current += 1;
    const run = mutationChain.current.then(task, task).then(
      (value) => {
        mutationsInFlight.current -= 1;
        setSyncError(null);
        return value;
      },
      (error) => {
        mutationsInFlight.current -= 1;
        throw error;
      },
    );
    mutationChain.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      // Mesmo se a rede falhar, sai da tela local.
    }
    clearSessionLocal();
  }

  function queueTroopsSave(troops: TroopMap) {
    window.clearTimeout(saveTimer.current);
    savePending.current = true;
    const seq = ++mutationSeq.current;
    saveTimer.current = window.setTimeout(async () => {
      try {
        const data = await runMutation(() =>
          api<GameResponse>("/api/game/troops", {
            method: "PUT",
            body: JSON.stringify({ troops }),
          }),
        );
        if (!data || mutationSeq.current !== seq) return;
        applyGame(data.game);
        setSyncError(null);
      } catch (error) {
        if (handleSessionError(error)) return;
        if (mutationSeq.current !== seq) return;
        setSyncError("Não consegui salvar a alocação da tropa. Buscando o estado do servidor…");
        try {
          const refreshed = await api<GameResponse>("/api/game");
          if (mutationSeq.current === seq) {
            applyGame(refreshed.game);
            setSyncError(null);
          }
        } catch (refreshError) {
          handleSessionError(refreshError);
        }
      } finally {
        if (mutationSeq.current === seq) savePending.current = false;
      }
    }, 450);
  }

  function updateTroop(id: SpeciesId, patch: Partial<TroopGroup>) {
    const current = gameRef.current;
    if (!current) return;
    const group = current.troops[id];
    const nextGroup: TroopGroup = {
      ...group,
      ...patch,
      working: Math.min(group.count, Math.max(0, Math.floor(patch.working ?? group.working))),
    };
    const troops = { ...current.troops, [id]: nextGroup };
    const next = { ...current, troops };
    applyGame(next);
    queueTroopsSave(troops);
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

  if (bootError && !user) {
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

  if (!user || !game) {
    return <AuthScreen onAuthenticated={acceptSession} />;
  }

  if (!game.villageName) {
    return <NameVillageScreen user={user} onNamed={applyGame} onLogout={logout} onSessionExpired={clearSessionLocal} />;
  }

  return (
    <VillageScreen
      user={user}
      game={game}
      syncError={syncError}
      runMutation={runMutation}
      onGameChange={applyGame}
      onTroopChange={updateTroop}
      onLogout={logout}
      onSessionExpired={clearSessionLocal}
    />
  );
}

function AuthScreen({
  onAuthenticated,
}: {
  onAuthenticated: (user: PublicUser, game: GameState) => void;
}) {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const registerTabRef = useRef<HTMLButtonElement>(null);
  const loginTabRef = useRef<HTMLButtonElement>(null);

  function onTabsKeyDown(event: React.KeyboardEvent) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = mode === "register" ? "login" : "register";
    switchMode(next);
    window.requestAnimationFrame(() => {
      (next === "register" ? registerTabRef : loginTabRef).current?.focus();
    });
  }

  function switchMode(next: "login" | "register") {
    setMode(next);
    setFieldErrors({});
    setFormError(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    const nicknameError = nicknameClientError(nickname);
    if (nicknameError) errors.nickname = nicknameError;
    if (password.length < 8) errors.password = "A senha precisa de pelo menos 8 caracteres.";
    if (password.length > 128) errors.password = "A senha pode ter no máximo 128 caracteres.";
    if (mode === "register" && confirmPassword !== password) {
      errors.confirmPassword = "A confirmação não bate com a senha.";
    }
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length) return;

    setBusy(true);
    try {
      const data = await api<{ user: PublicUser } & GameResponse>(
        mode === "register" ? "/api/auth/register" : "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ nickname: nickname.trim(), password }),
        },
      );
      onAuthenticated(data.user, data.game);
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fields ?? {});
        setFormError(error.message);
      } else {
        setFormError("Algo deu errado. Tente de novo.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page" style={{ backgroundImage: `url(${keyArt})` }}>
      <div className="auth-shade" />
      <section className="auth-hero">
        <div className="brand-row">
          <span className="logo-mark">W</span>
          <div>
            <strong>WarBaridade</strong>
            <span>Em busca da batalha perfeita</span>
          </div>
        </div>
        <h1>Estratégia, diplomacia e muita guerra — com bárbaros que são animais engraçados.</h1>
        <p>
          Galinha guerreira, ovelha escudeira, urso apaixonado por mel: cada espécie luta e
          trabalha do seu jeito atrapalhado. Vence a inteligência e a união, não só a força.
        </p>
        <ul className="hero-list">
          <li>Tropa que trabalha para enriquecer a vila</li>
          <li>6 espécies, 6 superpoderes, zero gore</li>
          <li>Humor slapstick como mecânica</li>
        </ul>
      </section>

      <section
        className="auth-card"
        role="tabpanel"
        id={`auth-panel-${mode}`}
        aria-labelledby={mode === "register" ? "auth-tab-register" : "auth-tab-login"}
        tabIndex={0}
      >
        <div className="auth-tabs" role="tablist" aria-label="Acesso" onKeyDown={onTabsKeyDown}>
          <button
            type="button"
            ref={registerTabRef}
            id="auth-tab-register"
            role="tab"
            aria-selected={mode === "register"}
            aria-controls="auth-panel-register"
            tabIndex={mode === "register" ? 0 : -1}
            className={mode === "register" ? "active" : ""}
            onClick={() => switchMode("register")}
          >
            Criar conta
          </button>
          <button
            type="button"
            ref={loginTabRef}
            id="auth-tab-login"
            role="tab"
            aria-selected={mode === "login"}
            aria-controls="auth-panel-login"
            tabIndex={mode === "login" ? 0 : -1}
            className={mode === "login" ? "active" : ""}
            onClick={() => switchMode("login")}
          >
            Entrar
          </button>
        </div>

        <h2>{mode === "register" ? "Crie seu nickname" : "Bom retorno, chefe!"}</h2>
        <p className="muted">
          {mode === "register"
            ? "Seu nickname é a conta. Depois você nomeia sua vila."
            : "Use o nickname e a senha da sua conta."}
        </p>

        <form onSubmit={submit} noValidate>
          <label htmlFor="nickname">Nickname</label>
          <input
            id="nickname"
            name="nickname"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="ex.: AureoBravo_7"
            aria-invalid={Boolean(fieldErrors.nickname)}
            aria-describedby={fieldErrors.nickname ? "nickname-error" : "nickname-hint"}
          />
          {fieldErrors.nickname ? (
            <p className="field-error" id="nickname-error">{fieldErrors.nickname}</p>
          ) : (
            <p className="field-hint" id="nickname-hint">3–16 caracteres: letras, números ou _.</p>
          )}

          <label htmlFor="password">Senha</label>
          <div className="password-row">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Mínimo de 8 caracteres"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? "password-error" : "password-hint"}
            />
            <button type="button" className="ghost-button" onClick={() => setShowPassword((v) => !v)}>
              {showPassword ? "Ocultar" : "Mostrar"}
            </button>
          </div>
          {fieldErrors.password ? (
            <p className="field-error" id="password-error">{fieldErrors.password}</p>
          ) : (
            <p className="field-hint" id="password-hint">A senha valida no servidor (API Bun) e nunca volta para o navegador.</p>
          )}

          {mode === "register" && (
            <>
              <label htmlFor="confirmPassword">Confirmar senha</label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={fieldErrors.confirmPassword ? "confirmPassword-error" : undefined}
              />
              {fieldErrors.confirmPassword && (
                <p className="field-error" id="confirmPassword-error">{fieldErrors.confirmPassword}</p>
              )}
            </>
          )}

          {formError && <p className="form-error" role="alert">{formError}</p>}

          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? "Validando no servidor…" : mode === "register" ? "Criar conta e continuar" : "Entrar na vila"}
          </button>
        </form>
        <p className="auth-footnote">Grátis, sem pay-to-win. Família 10+, sem gore.</p>
      </section>
    </main>
  );
}

const VILLAGE_SUGGESTIONS = ["Vila Pataca Feroz", "Sossego dos Bichos", "Morro do Cacarejo", "Vila Mel & Lã"];

function NameVillageScreen({
  user,
  onNamed,
  onLogout,
  onSessionExpired,
}: {
  user: PublicUser;
  onNamed: (game: GameState) => void;
  onLogout: () => void;
  onSessionExpired: () => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const clientError = villageNameError(name);
    if (clientError) {
      setError(clientError);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await api<GameResponse>("/api/game/village", {
        method: "PUT",
        body: JSON.stringify({ name: validateVillageName(name) }),
      });
      onNamed(data.game);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onSessionExpired();
        return;
      }
      setError(caught instanceof ApiError ? (caught.fields?.villageName ?? caught.message) : "Não consegui salvar o nome.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="naming-page" style={{ backgroundImage: `url(${keyArt})` }}>
      <div className="auth-shade" />
      <section className="naming-card">
        <p className="eyebrow">Conta pronta, {user.nickname}</p>
        <h1>Nomeie sua vila fraquinha</h1>
        <p className="muted">
          O nome é a sua identidade no mundo: aparece no mapa, na diplomacia e nos placares — e
          continua o mesmo quando a vila virar cidade e império.
        </p>
        <form onSubmit={submit} noValidate>
          <label htmlFor="villageName">Nome da vila</label>
          <input
            id="villageName"
            value={name}
            maxLength={24}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            placeholder="Ex.: Vila Pataca Feroz"
            aria-invalid={Boolean(error)}
          />
          <div className="suggestion-row">
            {VILLAGE_SUGGESTIONS.map((suggestion) => (
              <button key={suggestion} type="button" className="chip" onClick={() => { setName(suggestion); setError(null); }}>
                {suggestion}
              </button>
            ))}
          </div>
          {error && <p className="field-error" role="alert">{error}</p>}
          <button className="primary-button" type="submit" disabled={busy || !name.trim()}>
            {busy ? "Fundando a vila…" : "Fundar minha vila"}
          </button>
        </form>
        <button type="button" className="link-button" onClick={onLogout}>Sair com outra conta</button>
      </section>
    </main>
  );
}

function VillageScreen({
  user,
  game,
  syncError,
  runMutation,
  onGameChange,
  onTroopChange,
  onLogout,
  onSessionExpired,
}: {
  user: PublicUser;
  game: GameState;
  syncError: string | null;
  runMutation: <T>(task: () => Promise<T>) => Promise<T | undefined>;
  onGameChange: (game: GameState) => void;
  onTroopChange: (id: SpeciesId, patch: Partial<TroopGroup>) => void;
  onLogout: () => void;
  onSessionExpired: () => void;
}) {
  const rates = useMemo(() => calculateRates(game), [game]);
  const [upgradingId, setUpgradingId] = useState<BuildingId | null>(null);
  const [buildingError, setBuildingError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(game.villageName ?? "");
  const [nameError, setNameError] = useState<string | null>(null);

  async function upgradeBuilding(id: BuildingId) {
    if (upgradingId) return;
    setUpgradingId(id);
    setBuildingError(null);
    try {
      const data = await runMutation(() =>
        api<GameResponse>(`/api/game/buildings/${id}/upgrade`, { method: "POST" }),
      );
      if (data) onGameChange(data.game);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onSessionExpired();
        return;
      }
      audio.efeito("negado");
      setBuildingError(error instanceof ApiError ? error.message : "Não consegui evoluir a construção.");
    } finally {
      setUpgradingId(null);
    }
  }

  async function saveVillageName() {
    if (savingName) return;
    const clientError = villageNameError(nameDraft);
    if (clientError) {
      setNameError(clientError);
      return;
    }
    setSavingName(true);
    try {
      const data = await runMutation(() =>
        api<GameResponse>("/api/game/village", {
          method: "PUT",
          body: JSON.stringify({ name: validateVillageName(nameDraft) }),
        }),
      );
      if (!data) return;
      onGameChange(data.game);
      setRenaming(false);
      setNameError(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onSessionExpired();
        return;
      }
      setNameError(error instanceof ApiError ? (error.fields?.villageName ?? error.message) : "Não consegui renomear.");
    } finally {
      setSavingName(false);
    }
  }

  return (
    <main className="game-page">
      <header className="topbar">
        <div className="brand-row compact">
          <span className="logo-mark">W</span>
          <div>
            <strong>WarBaridade</strong>
            <span>Em busca da batalha perfeita</span>
          </div>
        </div>

        <div className="resource-bar" aria-label="Recursos da vila">
          <span className="resource-pill coin-pill">
            <img src={patacaCoin} alt="" />
            <span><strong>{formatNumber(game.resources.patacas)}</strong><small>Patacas · {formatRate(rates.patacas)}</small></span>
          </span>
          <span className="resource-pill"><span><strong>{formatNumber(game.resources.madeira)}</strong><small>Madeira · {formatRate(rates.madeira)}</small></span></span>
          <span className={`resource-pill ${rates.hunger ? "danger" : ""}`}>
            <span><strong>{formatNumber(game.resources.comida)}</strong><small>Comida · {formatRate(rates.comida)}</small></span>
          </span>
        </div>

        <div className="user-box">
          <span>{user.nickname}</span>
          <BotaoSom />
          <button type="button" className="ghost-button light" onClick={onLogout}>Sair</button>
        </div>
      </header>

      {syncError && (
        <p className="hunger-alert" role="alert">{syncError}</p>
      )}

      {rates.hunger && (
        <p className="hunger-alert" role="alert">
          A tropa está faminta: enquanto a comida estiver zerada, a produção da tropa cai pela metade. Deixe mais bichos trabalhando ou evolua a Fazenda.
        </p>
      )}

      <section className="village-hero" style={{ backgroundImage: `url(${keyArt})` }}>
        <div className="village-title">
          {renaming ? (
            <div className="rename-row">
              <input
                value={nameDraft}
                maxLength={24}
                onChange={(event) => { setNameDraft(event.target.value); setNameError(null); }}
                aria-label="Novo nome da vila"
              />
              <button type="button" className="primary-button small" disabled={savingName} onClick={saveVillageName}>{savingName ? "Salvando…" : "Salvar"}</button>
              <button type="button" className="ghost-button light" onClick={() => { setRenaming(false); setNameDraft(game.villageName ?? ""); }}>Cancelar</button>
            </div>
          ) : (
            <div className="rename-title">
              <h1>{game.villageName}</h1>
              <button type="button" className="ghost-button light" onClick={() => setRenaming(true)}>Renomear</button>
            </div>
          )}
          {nameError && <p className="field-error light">{nameError}</p>}
          <p>Vila → Cidade → Império → Rei do Mundo. Começa fraquinha, chefe.</p>
          <p className="save-note">Progresso salvo na sua conta (API Bun + Turso). A produção continua mesmo com a tela fechada, até 8h.</p>
        </div>
      </section>

      <section className="section-block" aria-label="Sua vila ao vivo">
        <AldeiaViva game={game} onBuilding={showBuilding} onSpecies={showSpecies} />
      </section>

      <section className="section-block" aria-labelledby="buildings-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Fantasia central</p>
            <h2 id="buildings-title">Construir e evoluir a vila</h2>
          </div>
          <p>A tropa trabalhando paga a evolução. Fazenda, Serraria e Armazém aumentam a produção; o Centro do Chefe sobe o prestígio da vila.</p>
        </div>
        {buildingError && <p className="form-error" role="alert">{buildingError}</p>}
        <div className="building-grid">
          {BUILDINGS.map((building) => {
            const level = game.buildings[building.id];
            const cost = buildingCost(building.id, level);
            const affordable = canAfford(game.resources, cost);
            const maxed = level >= MAX_BUILDING_LEVEL;
            return (
              <article className="building-card" id={`building-${building.id}`} key={building.id}>
                <div className="building-top">
                  <h3>{building.name}</h3>
                  <span className="level-badge">Nv. {level}</span>
                </div>
                <p>{building.description}</p>
                <p className="effect">{building.effect}</p>
                <button
                  type="button"
                  className="primary-button"
                  disabled={maxed || !affordable || upgradingId !== null}
                  onClick={() => void upgradeBuilding(building.id)}
                >
                  {maxed ? "Nível máximo" : upgradingId === building.id ? "Evoluindo…" : `Evoluir · ${costSummary(cost)}`}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section-block" aria-labelledby="troops-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Trabalhar × lutar</p>
            <h2 id="troops-title">Sua tropa é exército e força de trabalho</h2>
          </div>
          <p>Deslize quantos trabalham. Quem não trabalha fica pronto para lutar ou de reserva.</p>
        </div>

        <div className="troop-grid">
          {SPECIES.map((species) => {
            const group = game.troops[species.id];
            const readyCount = group.count - group.working;
            const image = speciesImages[`../img/${species.image}`];
            return (
              <article className="troop-card" id={`troop-${species.id}`} key={species.id}>
                {image && <img className="troop-image" src={image} alt={`Arte de movimento: ${species.name}`} loading="lazy" />}
                <div className="troop-body">
                  <div className="troop-heading">
                    <h3>{species.name}</h3>
                    <span className="stars" aria-label={`${species.stars} de 5 de força`}>{stars(species.stars)}</span>
                  </div>
                  <p className="troop-role">{species.role} · {species.speedLabel}</p>
                  <p><strong>{species.power}:</strong> {species.powerDescription}</p>
                  <p className="weakness">{species.weakness}</p>

                  <label htmlFor={`work-${species.id}`}>
                    Trabalhando: <strong>{group.working}</strong> de {group.count}
                  </label>
                  <input
                    id={`work-${species.id}`}
                    type="range"
                    min={0}
                    max={group.count}
                    step={1}
                    value={group.working}
                    onChange={(event) => onTroopChange(species.id, { working: Number(event.target.value) })}
                  />
                  <div className="quick-row">
                    <button type="button" onClick={() => onTroopChange(species.id, { working: group.count })}>Trabalhar todos</button>
                    <button type="button" onClick={() => onTroopChange(species.id, { working: 0, standbyMode: "ready" })}>Prontos p/ lutar</button>
                    <button type="button" onClick={() => onTroopChange(species.id, { working: 0, standbyMode: "reserve" })}>Reserva</button>
                  </div>
                  <p className="standby-note">
                    {readyCount === 0
                      ? "Ninguém de prontidão: todo mundo trabalhando."
                      : group.standbyMode === "ready"
                        ? `${readyCount} prontos para a próxima batalha.`
                        : `${readyCount} de reserva, descansando e comendo metade.`}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <MapaDeGuerra game={game} contaId={user.id} />

      <section className="soon-panel" aria-label="Próximas etapas">
        <h2>A seguir: batalha valendo</h2>
        <p>
          O treino já roda no mapa. A próxima fatia grava conquista, saque e perdas na sua conta e
          abre a diplomacia com os players de IA.
        </p>
      </section>
    </main>
  );
}

import { useRef, useState } from "react";
import { villageNameError, type GameState } from "../core/game";
import keyArt from "../../img/key-art-01-principal-menor.jpg";
import { api, ApiError, type GameResponse, type PublicUser } from "./servico";

function nicknameClientError(value: string): string | null {
  return /^[A-Za-z0-9_]{3,16}$/.test(value.trim())
    ? null
    : "Nickname de 3 a 16 caracteres: letras, números ou underscore.";
}

export function AuthScreen({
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

const VILLAGE_SUGGESTIONS = ["Vila Pataca Feroz", "Sossego dos Bichos", "Morro do Cacarejo", "Vila Mel e Lã"];

export function NameVillageScreen({ user, onName, onLogout }: {
  user: PublicUser;
  /** Devolve o motivo se o nome não valeu. */
  onName(nome: string): Promise<string | null>;
  onLogout(): void;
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
    setError(await onName(name));
    setBusy(false);
  }

  return (
    <main className="naming-page" style={{ backgroundImage: `url(${keyArt})` }}>
      <div className="auth-shade" />
      <section className="naming-card">
        <p className="eyebrow">Passo 1 de 6 · Conta pronta, {user.nickname}</p>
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

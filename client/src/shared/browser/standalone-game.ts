import { loadStoredLanguage, saveLanguage, t, type AppLanguage } from "../i18n.js";
import { platformRequest, platformRequestResult, type PlatformResult } from "./platform-session.js";
import { consumeMondriaSignIn, startMondriaSignIn } from "./cross-site-login.js";
import { consumeLauncherEntry } from "./launcher-entry.js";

interface GoogleIdentity {
  initialize(config: { client_id: string; callback: (response: { credential: string }) => void }): void;
  renderButton(node: HTMLElement, options: { theme: string; size: string; shape?: "rectangular" | "pill" }): void;
}

function googleIdentity(): GoogleIdentity | undefined {
  return (window as unknown as { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id;
}

interface GameOptions {
  enter: (game: StandaloneGame) => void | Promise<void>;
  settings?: (language: AppLanguage) => void;
  localizeLogin?: (login: HTMLElement, language: AppLanguage) => void;
  styleLogin?: (login: HTMLElement) => void;
  playIntro?: () => void;
  requireIntroGesture?: boolean;
  finishIntro?: (returningFromSignIn: boolean) => Promise<boolean>;
  googleButton?: { theme: "outline" | "filled_blue" | "filled_black"; shape?: "rectangular" | "pill" };
  showReadyLogin?: boolean;
  introLabel?: (language: AppLanguage) => string;
  googleOnly?: boolean;
  collapsibleLocalAccount?: boolean;
}

export interface StandaloneGame {
  readonly language: AppLanguage;
  showLogin(message?: string): void;
  showTitle(message?: string): void;
  showGame(): void;
  signOut(): Promise<void>;
  setLanguage(language: AppLanguage): void;
}

export function mountStandaloneGame(options: GameOptions): void {
  const intro = document.querySelector<HTMLElement>("#intro")!;
  const start = document.querySelector<HTMLButtonElement>("#intro-start")!;
  const loading = document.querySelector<HTMLElement>("#intro-loading")!;
  const login = document.querySelector<HTMLElement>("#login")!;
  const status = document.querySelector<HTMLElement>("#login-status")!;
  const google = document.querySelector<HTMLElement>("#google-signin-root")!;
  const app = document.querySelector<HTMLElement>("#app")!;
  let language: AppLanguage = "es";
  try { language = loadStoredLanguage(localStorage); } catch { /* storage is optional */ }
  let busy = false;
  let googleLoaded = false;
  const translate = (key: Parameters<typeof t>[1]) => t(language, key);
  const settings = document.getElementById("login-settings");
  const switchLanguage = document.getElementById("language-button");
  const localToggle = options.collapsibleLocalAccount && !options.googleOnly ? document.createElement("button") : null;
  const copy = (): void => {
    document.documentElement.lang = language;
    if (localToggle) localToggle.textContent = ({ es: "Cuenta local", en: "Local account", "pt-BR": "Conta local" })[language];
    const label = start.querySelector(".intro-start__label");
    const introLabel = options.introLabel?.(language) ?? translate("introStart");
    if (label) label.textContent = introLabel;
    const hint = start.querySelector(".intro-start__hint");
    if (hint) hint.textContent = translate("introHint");
    start.setAttribute("aria-label", introLabel);
    const languageLabel = switchLanguage?.querySelectorAll("span")[1];
    if (languageLabel) languageLabel.textContent = ({ es: "ESP", en: "ENG", "pt-BR": "POR" })[language];
    options.localizeLogin?.(login, language);
  };

  async function authenticate(request: Promise<PlatformResult>, provider: "google" | "local"): Promise<void> {
    busy = true;
    try {
      const result = await request;
      if (result === "ok") await options.enter(game);
      else status.textContent = translate(result === "rejected" ? (provider === "google" ? "platformGoogleRejected" : "platformLocalRejected") : "platformUnavailable");
    } finally { busy = false; }
  }

  function showGoogle(): void {
    if (googleLoaded) return;
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
    if (!clientId) {
      google.hidden = true;
      if (options.googleOnly) status.textContent = translate("googleLoadError");
      return;
    }
    googleLoaded = true;
    const render = () => {
      const identity = googleIdentity();
      if (!identity) { googleLoaded = false; status.textContent = translate("googleLoadError"); return; }
      identity.initialize({ client_id: clientId, callback: response => {
        if (!busy && !login.hidden && response.credential)
          void authenticate(platformRequestResult("google", { credential: response.credential }), "google");
      } });
      google.replaceChildren();
      identity.renderButton(google, { theme: "outline", size: "large", ...options.googleButton });
    };
    if (googleIdentity()) { render(); return; }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = render;
    script.onerror = () => { googleLoaded = false; script.remove(); status.textContent = translate("googleLoadError"); };
    document.head.append(script);
  }

  const game: StandaloneGame = {
    get language() { return language; },
    showLogin(message) {
      if (localToggle) {
        form.reset();
        mode(false);
        form.hidden = true;
        localToggle.setAttribute("aria-expanded", "false");
      }
      intro.hidden = true; app.hidden = true; login.hidden = false;
      status.textContent = message ?? (options.showReadyLogin === false ? "" : translate("readyLogin"));
      showGoogle();
    },
    showTitle(message) {
      app.hidden = true; login.hidden = true; intro.hidden = false;
      start.hidden = false; start.disabled = false; loading.hidden = !message;
      const text = loading.querySelector("span:last-child");
      if (text) text.textContent = message ?? translate("loading");
    },
    showGame() { login.hidden = true; intro.hidden = true; app.hidden = false; },
    async signOut() {
      const ok = await platformRequest("logout");
      game.showLogin(ok ? undefined : translate("platformUnavailable"));
    },
    setLanguage(value) {
      language = value;
      try { saveLanguage(localStorage, language); } catch { /* storage is optional */ }
      copy();
    },
  };

  const form = document.createElement("form");
  form.id = "mondria-local-account-form";
  form.className = "mondria-local-auth__form";
  const makeField = (caption: string, type: string, autocomplete: string) => {
    const label = document.createElement("label");
    label.className = "mondria-local-auth__field";
    const name = document.createElement("span");
    name.textContent = caption;
    const input = document.createElement("input");
    input.type = type;
    input.setAttribute("autocomplete", autocomplete);
    input.required = true;
    input.minLength = type === "password" ? 10 : 3;
    input.maxLength = type === "password" ? 128 : 24;
    label.append(name, input);
    return { label, input };
  };
  const user = makeField("Usuario", "text", "username");
  user.input.pattern = "[A-Za-z0-9_]{3,24}";
  const password = makeField("Contraseña", "password", "current-password");
  const confirmation = makeField("Confirmar contraseña", "password", "new-password");
  const submit = document.createElement("button");
  submit.className = "mondria-local-auth__primary";
  submit.type = "submit";
  const change = document.createElement("button");
  change.className = "mondria-local-auth__switch";
  change.type = "button";
  const mode = (register: boolean): void => {
    form.dataset.arenaRegister = String(register);
    password.input.autocomplete = register ? "new-password" : "current-password";
    confirmation.label.hidden = !register;
    confirmation.input.disabled = !register;
    confirmation.input.value = "";
    if (!options.localizeLogin || !submit.querySelector("[data-arena-login-primary]"))
      submit.textContent = register ? "Crear cuenta" : "Iniciar sesión";
    change.textContent = register ? "Volver a iniciar sesión" : "Crear cuenta";
    options.localizeLogin?.(login, language);
  };
  form.append(user.label, password.label, confirmation.label, submit, change);
  if (!options.googleOnly) google.after(form);
  if (localToggle) {
    localToggle.type = "button";
    localToggle.className = "mondria-local-auth__toggle";
    localToggle.setAttribute("aria-controls", form.id);
    localToggle.setAttribute("aria-expanded", "false");
    form.hidden = true;
    form.before(localToggle);
    localToggle.onclick = () => {
      form.hidden = !form.hidden;
      localToggle.setAttribute("aria-expanded", String(!form.hidden));
      if (!form.hidden) user.input.focus();
    };
  }
  mode(false);
  options.styleLogin?.(login);
  mode(false);
  change.onclick = () => mode(form.dataset.arenaRegister !== "true");
  form.onsubmit = event => {
    event.preventDefault();
    if (busy) return;
    const register = form.dataset.arenaRegister === "true";
    if (register && confirmation.input.value !== password.input.value) {
      status.textContent = "Las contraseñas no coinciden.";
      confirmation.input.focus();
      return;
    }
    const body = { username: user.input.value, password: password.input.value, register };
    password.input.value = "";
    confirmation.input.value = "";
    void authenticate(platformRequestResult("local", body), "local");
  };

  const startGame = (returningFromSignIn = false): void => {
    if (busy) return;
    busy = true;
    options.playIntro?.();
    start.hidden = true; start.disabled = true; loading.hidden = false;
    const text = loading.querySelector("span:last-child");
    if (text) text.textContent = translate("loading");
    void (async () => {
      if (options.finishIntro && !await options.finishIntro(returningFromSignIn)) {
        game.showTitle();
        return;
      }
      if (pendingLauncherSignIn) {
        openLauncherSignIn();
        return;
      }
      const result = await platformRequestResult("session");
      if (result === "ok") await options.enter(game);
      else if (result === "rejected") {
        if (returningFromSignIn || !startMondriaSignIn(document.documentElement.dataset.mondriaEntryGame ?? ""))
          game.showLogin();
      }
      else game.showTitle(translate("platformUnavailable"));
    })().finally(() => { busy = false; });
  };
  start.onclick = () => startGame();
  settings?.addEventListener("click", () => options.settings?.(language));
  switchLanguage?.addEventListener("click", () => game.setLanguage(
    language === "es" ? "en" : language === "en" ? "pt-BR" : "es"));
  copy();
  const entryGame = document.documentElement.dataset.mondriaEntryGame ?? "";
  const returning = consumeMondriaSignIn(entryGame);
  const launch = consumeLauncherEntry();
  let pendingLauncherSignIn = launch === "sso" && !returning;
  function openLauncherSignIn(): void {
    pendingLauncherSignIn = false;
    if (!startMondriaSignIn(entryGame))
      game.showTitle("No se pudo iniciar la sesión compartida de Mondria. Revisa la configuración SSO.");
  }
  if (returning) startGame(true);
  else if (!options.requireIntroGesture) {
    if (launch === "resume" || (pendingLauncherSignIn && options.finishIntro)) startGame();
    else if (pendingLauncherSignIn) openLauncherSignIn();
  }
}

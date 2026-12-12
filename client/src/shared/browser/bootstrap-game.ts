/**
 * Tiny first-paint boundary. HTML/CSS/intro image are usable before the large
 * world/battle module graph is requested. Idle-time load warms the session
 * without making a cold Vite graph a prerequisite for the first screen.
 */
/**
 * The asset cache is an enhancement, never a prerequisite for signing in.
 * Register only in production and after the first page has loaded so that
 * service-worker installation does not contend with the critical intro image.
 */
import { mountGamepadShell } from "./gamepad/gamepad-shell.js";
import { GAME_TITLES, type MondriaGame } from "./mondria-game-entry.js";
declare const __MONDRIA_ASSET_BUILD_ID__: string;
/** Neutral startup orchestration. The application supplies its sole gameplay loader. */
export function bootstrapGame(entryGame: MondriaGame, loadEntry: () => Promise<unknown>,
  options: { registerCache?: boolean; onIntroStart?: () => void } = {}): void {
  // Align semantic markup before warming the heavy module graph.
  document.documentElement.dataset.mondriaEntryGame = entryGame;
  if (entryGame !== "chronicles") {
    const title = GAME_TITLES[entryGame];
    const logoSrc = entryGame === "arena" ? "/assets/battle-arena/title/arena-logo.webp"
      : "/ui/mystery-dungeon/title/explorers-logo.webp";
    document.title = title;
    for (const logo of document.querySelectorAll<HTMLImageElement>(".intro-logo,.login-hero-logo")) {
      logo.src = logoSrc;
      logo.alt = title;
    }
    document.getElementById("intro")?.setAttribute("aria-label", title);
    document.getElementById("login")?.setAttribute("aria-label", title);
  }

  function registerAssetCache(): void {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost") return;
    const register = (): void => {
      const version = encodeURIComponent(__MONDRIA_ASSET_BUILD_ID__);
      void navigator.serviceWorker.register("/asset-sw.js?v=" + version, {
        scope: "/",
        updateViaCache: "none",
      }).catch(() => {
        // Storage restrictions and private browsing must not block the game.
      });
    };
    const whenIdle = (): void => {
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(register, { timeout: 6000 });
      } else {
        globalThis.setTimeout(register, 1500);
      }
    };
    if (document.readyState === "complete") whenIdle();
    else window.addEventListener("load", whenIdle, { once: true });
  }

  // The same-origin integrated asset worker may otherwise replace assets of
  // a separately deployed transitional shell on another port/path.
  // These entries intentionally do not register a new root-scoped worker.
  if (options.registerCache) registerAssetCache();

  /** Development does not register an asset SW. A worker installed by a
   * previous local preview can still control localhost:5173 and intercept
   * images, including the login logo. Unregister only Mondria's known workers;
   * never remove unrelated registrations or touch production's cache. */
  function cleanupStaleDevelopmentWorkers(): void {
    if (!import.meta.env.DEV || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.getRegistrations().then(async registrations => {
      for (const registration of registrations) {
        const scriptUrl = registration.active?.scriptURL ??
          registration.waiting?.scriptURL ?? registration.installing?.scriptURL;
        if (!scriptUrl) continue;
        const url = new URL(scriptUrl);
        if (url.origin !== location.origin ||
            (url.pathname !== "/asset-sw.js" &&
             url.pathname !== "/asset-bootstrap-sw.js")) continue;
        await registration.unregister();
      }
    }).catch(() => { /* Storage policies must not prevent the game from starting. */ });
  }
  cleanupStaleDevelopmentWorkers();

  const startedAt = performance.now();
  const introStart = document.getElementById("intro-start") as HTMLButtonElement | null;
  const introLoading = document.getElementById("intro-loading");
  mountGamepadShell(introStart, () => {
    if (entryGame === "chronicles") return null;
    const login = document.getElementById("login");
    return login && !login.hidden ? login : null;
  });
  let mainReady = false;
  let pendingStart = false;
  let loading: Promise<void> | null = null;

  function loadMain(): Promise<void> {
    if (loading) return loading;
    performance.mark("mondria:game-import-start");
    loading = loadEntry().then(() => {
      mainReady = true;
      performance.mark("mondria:game-ready");
      if (import.meta.env.DEV) {
        const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        const importStarted = performance.getEntriesByName("mondria:game-import-start", "mark")[0]?.startTime ?? startedAt;
        const readyAt = performance.now();
        console.info("[Mondria startup]", {
          bootstrapMs: Math.round(startedAt - (navigation?.startTime ?? 0)),
          importDelayMs: Math.round(importStarted - startedAt),
          gameGraphMs: Math.round(readyAt - importStarted),
          readyFromNavigationMs: Math.round(readyAt - (navigation?.startTime ?? 0)),
          navigationResponseMs: navigation ? Math.round(navigation.responseStart) : null,
        });
      }
      if (pendingStart && introStart) {
        // The full game now owns the intro sequence and its existing event handler.
        pendingStart = false;
        introStart.disabled = false;
        introStart.hidden = false;
        introLoading?.setAttribute("hidden", "");
        introStart.click();
      }
    }).catch(error => {
      console.error("[Mondria startup] The game module failed to load:", error);
      pendingStart = false;
      loading = null;
      if (introStart) {
        introStart.disabled = false;
        introStart.hidden = false;
      }
      if (introLoading) {
        introLoading.hidden = false;
        introLoading.textContent = "Error al cargar el cliente. Revisa la consola y recarga la página.";
      }
      throw error;
    });
    return loading;
  }

  // A mobile browser only permits fullscreen in a trusted gesture. Request it
  // before asynchronous loading removes transient activation; synthetic clicks
  // used by the bootstrap intentionally do not trigger this request.
  const mobileView = () => window.matchMedia("(pointer: coarse) and (max-width: 1280px)").matches;
  const isStandalone = () => window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const fullscreenButton = document.getElementById("mobile-fullscreen") as HTMLButtonElement | null;
  const updateFullscreenButton = (): void => {
    if (!fullscreenButton) return;
    const introVisible = !document.getElementById("intro")?.hidden;
    fullscreenButton.hidden = !mobileView() || isStandalone() || !!document.fullscreenElement ||
      typeof document.documentElement.requestFullscreen !== "function" || introVisible;
  };
  const enterMobileFullscreen = (): void => {
    if (!mobileView() || isStandalone() || document.fullscreenElement) return;
    const request = document.documentElement.requestFullscreen;
    if (typeof request !== "function") return;
    try {
      void request.call(document.documentElement, { navigationUI: "hide" })
        .catch(updateFullscreenButton);
    } catch { updateFullscreenButton(); }
  };
  introStart?.addEventListener("click", event => {
    if (!pendingStart) options.onIntroStart?.();
    if (event.isTrusted) enterMobileFullscreen();
  }, { capture: true });
  fullscreenButton?.addEventListener("click", event => {
    if (event.isTrusted) enterMobileFullscreen();
  });
  document.addEventListener("fullscreenchange", updateFullscreenButton);
  window.addEventListener("resize", updateFullscreenButton, { passive: true });
  window.addEventListener("pageshow", updateFullscreenButton);
  const introSection = document.getElementById("intro");
  if (entryGame !== "chronicles" && introStart) {
    introSection?.addEventListener("click", event => {
      if (event.target instanceof Element && event.target.closest("button,input,select,a")) return;
      introStart.click();
    });
  }
  if (introSection && typeof MutationObserver !== "undefined") {
    new MutationObserver(updateFullscreenButton).observe(introSection, { attributes: true, attributeFilter: ["hidden"] });
  }
  updateFullscreenButton();

  // A fast user can press Start before Vite has transformed the world/battle graph.
  // Capture that request rather than dropping the click; do not start a second import.
  introStart?.addEventListener("click", event => {
    if (mainReady) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (pendingStart) return;
    pendingStart = true;
    introStart.disabled = true;
    introStart.hidden = true;
    if (introLoading) introLoading.hidden = false;
    void loadMain().catch(() => { /* The loading error is visible above and remains in console. */ });
  }, { capture: true });

  // Anticipate interaction without blocking HTML parsing or the first paint.
  introStart?.addEventListener("pointerenter", () => { void loadMain().catch(() => {}); }, { once: true, passive: true });
  introStart?.addEventListener("focus", () => { void loadMain().catch(() => {}); }, { once: true });

  // The lightweight cover is already preloaded by HTML. Do not make the game
  // graph wait for the multi-megabyte original PNG on slow Cloudflare tunnels.
  // Start the original download at low priority AFTER the first paint. Switch
  // both intro/login backgrounds atomically only after decoding succeeds.
  const titleArt = new Image();
  titleArt.fetchPriority = "low";
  titleArt.decoding = "async";
  let fullTitleRequested = false;
  const upgradeTitleArt = (): void => {
    if (entryGame !== "chronicles" || fullTitleRequested) return;
    fullTitleRequested = true;
    const applyFullQuality = (): void => {
      if (titleArt.complete && titleArt.naturalWidth > 0 && titleArt.naturalHeight > 0)
        document.documentElement.classList.add("mondria-intro-hires-ready");
    };
    // The browser can complete onload before decode() settles, or decode()
    // may reject for reasons other than an invalid downloaded PNG. Either
    // successful path promotes the original; never promote a broken image.
    titleArt.addEventListener("load", applyFullQuality, { once: true });
    titleArt.src = "/assets/intro/mondria-start-screen.png";
    void titleArt.decode().then(applyFullQuality).catch(() => {
      applyFullQuality();
      // Otherwise keep the lightweight image visible.
    });
  };
  /** Warm the heavy game module graph only after the lightweight intro has painted.
   * One idle task per page, never when data saver is enabled or the document is
   * hidden. The Start button still imports immediately; loadMain deduplicates.
   */
  let warmScheduled = false;
  const scheduleWarm = (): void => {
    if (warmScheduled || mainReady || loading !== null) return;
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    if (connection?.saveData || connection?.effectiveType === "slow-2g" ||
        connection?.effectiveType === "2g") return;
    warmScheduled = true;
    const warm = (): void => {
      if (mainReady || loading !== null) return;
      if (document.visibilityState !== "visible") {
        warmScheduled = false;
        return;
      }
      void loadMain().catch(() => {
        // loadMain displays the actionable error when the player actually starts.
      });
    };
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(warm, { timeout: 7000 });
    } else {
      globalThis.setTimeout(warm, 2500);
    }
  };
  const startAfterFirstPaint = (): void => {
    if (document.visibilityState !== "visible") {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") startAfterFirstPaint();
      }, { once: true });
      return;
    }
    // Request full quality promptly after the preview's first paint. This
    // download remains low priority and never gates game/login initialization.
    upgradeTitleArt();
    scheduleWarm();
  };
  requestAnimationFrame(() => requestAnimationFrame(startAfterFirstPaint));
}

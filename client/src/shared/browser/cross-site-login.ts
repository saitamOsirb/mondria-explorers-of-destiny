const key = "mondria.sso.pending";

export function startMondriaSignIn(game: string): boolean {
  if (import.meta.env.VITE_MONDRIA_SSO !== "1") return false;
  try { sessionStorage.setItem(key, game); } catch { return false; }
  const start = new URL("/auth/sso/start", location.origin);
  start.searchParams.set("destination", location.origin);
  start.searchParams.set("game", game);
  location.assign(start);
  return true;
}

export function consumeMondriaSignIn(game: string): boolean {
  const url = new URL(location.href);
  if (url.searchParams.get("mondria-auth") !== "ready") return false;
  url.searchParams.delete("mondria-auth");
  history.replaceState(history.state, "", url);
  try {
    const authorized = sessionStorage.getItem(key) === game;
    sessionStorage.removeItem(key);
    return authorized;
  } catch { return false; }
}

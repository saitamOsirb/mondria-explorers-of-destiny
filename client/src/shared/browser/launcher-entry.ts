/** Launch intent is UX only; it never authenticates a user. */
export type LauncherEntry = "resume" | "sso";
export function launcherEntryUrl(target: string, sourceOrigin: string, ssoEnabled: boolean): string | null {
  try {
    const url = new URL(target);
    const source = new URL(sourceOrigin);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    if (source.protocol === "https:" && url.protocol !== "https:") return null;
    const sharedCookie = source.hostname === url.hostname && source.protocol === url.protocol;
    const trustedTransport = url.protocol === "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (!sharedCookie && (!ssoEnabled || !trustedTransport || url.pathname !== "/")) return null;
    url.searchParams.delete("mondria-auth");
    url.searchParams.set("mondria-launch", sharedCookie ? "resume" : "sso");
    return url.href;
  } catch { return null; }
}
export function consumeLauncherEntry(url = new URL(location.href)): LauncherEntry | null {
  const value = url.searchParams.get("mondria-launch");
  if (value === null) return null;
  url.searchParams.delete("mondria-launch");
  history.replaceState(history.state, "", url);
  return value === "resume" || value === "sso" ? value : null;
}

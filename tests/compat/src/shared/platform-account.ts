import type { IncomingMessage } from "node:http";

export const PLATFORM_COOKIE_NAME = "mondria_session";
export function accountCookie(request: IncomingMessage): string {
  const prefix = PLATFORM_COOKIE_NAME + "=";
  const matches = (request.headers.cookie ?? "").split(";").map(value => value.trim())
    .filter(value => value.startsWith(prefix));
  const token = matches.length === 1 ? matches[0]!.slice(prefix.length) : "";
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : "";
}

export function allowedBrowserOrigin(request: IncomingMessage): boolean {
  const origin = request.headers.origin;
  if (typeof origin !== "string") return false;
  try {
    const url = new URL(origin);
    if (url.origin !== origin) return false;
    const configured = (process.env.MONDRIA_PUBLIC_ORIGINS ?? "").split(",").map(value => value.trim());
    return configured.includes(origin) ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
  } catch {
    return false;
  }
}

export async function verifyPlatformAccount(request: IncomingMessage,
  platform = process.env.MONDRIA_PLATFORM_INTERNAL_URL ?? "http://127.0.0.1:4004",
  requestSession: typeof fetch = fetch): Promise<number | null> {
  const token = accountCookie(request);
  const origin = request.headers.origin;
  if (!token || typeof origin !== "string" || !allowedBrowserOrigin(request)) return null;
  const authority = new URL(platform);
  if (authority.username || authority.password || authority.search || authority.hash ||
      (authority.protocol !== "https:" && (authority.protocol !== "http:" ||
        !["localhost", "127.0.0.1", "[::1]"].includes(authority.hostname))))
    throw new Error("invalid-platform-internal-url");
  const response = await requestSession(new URL("/auth/session", authority).href, {
    method: "POST", headers: { "Content-Type": "application/json", Cookie: PLATFORM_COOKIE_NAME + "=" + token, Origin: origin },
    body: "{}", redirect: "error", signal: AbortSignal.timeout(5000),
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error("platform-unavailable");
  const data = await response.json() as { accountId?: unknown };
  return typeof data.accountId === "number" && Number.isSafeInteger(data.accountId) && data.accountId > 0
    ? data.accountId : null;
}

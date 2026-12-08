import { normalizeOrigin } from "./env";

function hostnameFromAuthority(authority: string | null): string | null {
  if (!authority?.trim()) {
    return null;
  }

  try {
    return new URL(`http://${authority.trim()}`).hostname;
  } catch {
    return null;
  }
}

export function isAllowedRequestOrigin(
  origin: string | null,
  host: string | null,
  allowedOrigins: string[],
): boolean {
  if (!origin) {
    return false;
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  if (
    parsedOrigin.origin !== normalizeOrigin(origin) ||
    (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:")
  ) {
    return false;
  }

  if (allowedOrigins.map(normalizeOrigin).includes(parsedOrigin.origin)) {
    return true;
  }

  const requestHostname = hostnameFromAuthority(host);
  return requestHostname !== null && parsedOrigin.hostname === requestHostname;
}

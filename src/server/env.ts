import { isAbsolute, resolve } from "node:path";

export type ServerConfig = {
  databasePath: string;
  host: string;
  port: number;
  collabPort: number;
  allowedOrigins: string[];
};

function parsePort(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65_535) {
    throw new Error(`Invalid port value: ${value}`);
  }

  return parsed;
}

export function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, "");
}

export function parseAllowedOrigins(value: string | undefined): string[] {
  const origins = (value ?? "http://localhost:3000")
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean);

  for (const origin of origins) {
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`Invalid origin in ALLOWED_ORIGINS: ${origin}`);
    }

    if (parsed.origin !== origin) {
      throw new Error(
        `ALLOWED_ORIGINS entries must be exact origins without paths: ${origin}`,
      );
    }
  }

  return [...new Set(origins)];
}

export function resolveDatabasePath(value = process.env.DATABASE_PATH): string {
  const configured = value?.trim() || "./data/astranote.db";
  if (configured === ":memory:") {
    return configured;
  }

  return isAbsolute(configured)
    ? configured
    : resolve(/* turbopackIgnore: true */ process.cwd(), configured);
}

export function readServerConfig(): ServerConfig {
  return {
    databasePath: resolveDatabasePath(),
    host: process.env.HOST?.trim() || "127.0.0.1",
    port: parsePort(process.env.PORT, 3000),
    collabPort: parsePort(process.env.COLLAB_PORT, 1234),
    allowedOrigins: parseAllowedOrigins(process.env.ALLOWED_ORIGINS),
  };
}

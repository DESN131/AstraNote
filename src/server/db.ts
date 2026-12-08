import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import Database from "better-sqlite3";
import {
  drizzle,
  type BetterSQLite3Database,
} from "drizzle-orm/better-sqlite3";

import { resolveDatabasePath } from "./env";
import * as schema from "./schema";

export type AppDatabase = BetterSQLite3Database<typeof schema> & {
  $client: Database.Database;
};

function ensureDatabaseDirectory(databasePath: string): void {
  if (databasePath === ":memory:") {
    return;
  }

  mkdirSync(dirname(databasePath), { recursive: true });
}

export function createDatabase(databasePath = resolveDatabasePath()): AppDatabase {
  ensureDatabaseDirectory(databasePath);

  const sqlite = new Database(databasePath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("synchronous = NORMAL");

  return drizzle(sqlite, { schema });
}

declare global {
  var __astranoteDatabase: AppDatabase | undefined;
}

let singleton: AppDatabase | null = globalThis.__astranoteDatabase ?? null;

export function getDatabase(): AppDatabase {
  singleton ??= createDatabase();
  globalThis.__astranoteDatabase = singleton;
  return singleton;
}

export function closeDatabase(): void {
  if (!singleton) {
    return;
  }

  singleton.$client.close();
  singleton = null;
  globalThis.__astranoteDatabase = undefined;
}

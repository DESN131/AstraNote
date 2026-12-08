import nextEnv from "@next/env";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

import { closeDatabase, getDatabase, type AppDatabase } from "./db";

export const MIGRATIONS_FOLDER = resolve(process.cwd(), "drizzle");

export function ensureDatabaseMigrated(database: AppDatabase = getDatabase()): void {
  migrate(database, {
    migrationsFolder: MIGRATIONS_FOLDER,
  });
  database.$client.pragma("optimize");
}

async function runCli(): Promise<void> {
  nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

  try {
    ensureDatabaseMigrated();
    console.log(`Database migrations applied from ${MIGRATIONS_FOLDER}`);
  } finally {
    closeDatabase();
  }
}

const invokedPath = process.argv[1];
if (
  invokedPath &&
  pathToFileURL(resolve(invokedPath)).href === import.meta.url
) {
  runCli().catch((error: unknown) => {
    console.error("Database migration failed");
    console.error(error);
    process.exitCode = 1;
  });
}

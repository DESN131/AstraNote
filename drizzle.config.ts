import nextEnv from "@next/env";
import { defineConfig } from "drizzle-kit";

import { resolveDatabasePath } from "./src/server/env";

nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/server/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: resolveDatabasePath(),
  },
  strict: true,
  verbose: true,
});

import nextEnv from "@next/env";
import { createServer } from "node:http";
import next from "next";

import { collaborationControl } from "./src/server/collab";
import { closeDatabase } from "./src/server/db";
import { readServerConfig } from "./src/server/env";
import { ensureDatabaseMigrated } from "./src/server/migrate";

const dev = process.env.NODE_ENV !== "production";
nextEnv.loadEnvConfig(process.cwd(), dev);

async function main(): Promise<void> {
  const config = readServerConfig();
  const hostname = process.env.HOST?.trim() || "0.0.0.0";

  ensureDatabaseMigrated();

  const app = next({
    dev,
    hostname,
    port: config.port,
  });
  const handle = app.getRequestHandler();

  await app.prepare();

  const httpServer = createServer((request, response) => {
    void handle(request, response).catch((error: unknown) => {
      console.error("Next.js request failed");
      console.error(error);
      if (!response.headersSent) {
        response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      }
      response.end("Internal server error");
    });
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(config.port, hostname, () => {
      httpServer.off("error", reject);
      resolve();
    });
  });

  try {
    await collaborationControl.start({
      port: config.collabPort,
      allowedOrigins: config.allowedOrigins,
    });
  } catch (error) {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    closeDatabase();
    throw error;
  }

  console.log(
    `AstraNote listening on http://${hostname}:${config.port} (${dev ? "development" : "production"})`,
  );
  console.log(
    `Collaboration WebSocket listening on ws://${hostname}:${config.collabPort}`,
  );

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`Received ${signal}; shutting down AstraNote`);

    await collaborationControl.stop().catch((error: unknown) => {
      console.error("Failed to stop collaboration server");
      console.error(error);
    });
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    closeDatabase();
  };

  process.once("SIGINT", () => {
    void shutdown("SIGINT").then(() => process.exit(0));
  });
  process.once("SIGTERM", () => {
    void shutdown("SIGTERM").then(() => process.exit(0));
  });
}

main().catch((error: unknown) => {
  console.error("AstraNote failed to start");
  console.error(error);
  closeDatabase();
  process.exitCode = 1;
});

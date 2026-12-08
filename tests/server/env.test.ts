import { afterEach, describe, expect, it, vi } from "vitest";

import { readServerConfig } from "@/server/env";

describe("server host configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("binds to loopback by default", () => {
    vi.stubEnv("HOST", "");
    expect(readServerConfig().host).toBe("127.0.0.1");
  });

  it("allows an explicit LAN bind address", () => {
    vi.stubEnv("HOST", "0.0.0.0");
    expect(readServerConfig().host).toBe("0.0.0.0");
  });
});

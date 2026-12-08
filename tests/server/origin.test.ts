import { describe, expect, it } from "vitest";

import { isAllowedRequestOrigin } from "@/server/origin";

describe("collaboration origin validation", () => {
  const allowedOrigins = ["http://localhost:3000"];

  it("allows an explicitly configured origin", () => {
    expect(
      isAllowedRequestOrigin(
        "http://localhost:3000",
        "localhost:1234",
        allowedOrigins,
      ),
    ).toBe(true);
  });

  it("allows a LAN browser when Origin and WebSocket hosts match", () => {
    expect(
      isAllowedRequestOrigin(
        "http://192.0.2.10:3000",
        "192.0.2.10:1234",
        allowedOrigins,
      ),
    ).toBe(true);
  });

  it("handles IPv6 authorities", () => {
    expect(
      isAllowedRequestOrigin(
        "http://[fe80::1]:3000",
        "[fe80::1]:1234",
        allowedOrigins,
      ),
    ).toBe(true);
  });

  it("rejects another host, malformed origins, and non-HTTP origins", () => {
    expect(
      isAllowedRequestOrigin(
        "http://192.0.2.10:3000",
        "192.0.2.11:1234",
        allowedOrigins,
      ),
    ).toBe(false);
    expect(
      isAllowedRequestOrigin("not-an-origin", "localhost:1234", allowedOrigins),
    ).toBe(false);
    expect(
      isAllowedRequestOrigin(
        "file://localhost",
        "localhost:1234",
        allowedOrigins,
      ),
    ).toBe(false);
    expect(
      isAllowedRequestOrigin(null, "localhost:1234", allowedOrigins),
    ).toBe(false);
  });
});

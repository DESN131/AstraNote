import { describe, expect, it } from "vitest";

import { readRuntimeConfig } from "@/server/runtime-config";

function env(
  value: string | undefined,
): Record<string, string | undefined> {
  return {
    NEXT_PUBLIC_COLLAB_URL: value,
  };
}

describe("runtime configuration", () => {
  it("returns configured ws and wss URLs", () => {
    expect(
      readRuntimeConfig(env("ws://192.168.1.32:1234")),
    ).toEqual({
      collabUrl: "ws://192.168.1.32:1234",
    });
    expect(
      readRuntimeConfig(env("wss://notes.example.com/collaboration")),
    ).toEqual({
      collabUrl: "wss://notes.example.com/collaboration",
    });
  });

  it("returns null for missing or empty values", () => {
    expect(readRuntimeConfig(env(undefined))).toEqual({
      collabUrl: null,
    });
    expect(readRuntimeConfig(env("   "))).toEqual({
      collabUrl: null,
    });
  });

  it("rejects invalid and non-WebSocket URLs", () => {
    expect(readRuntimeConfig(env("not-a-url"))).toEqual({
      collabUrl: null,
    });
    expect(readRuntimeConfig(env("https://notes.example.com"))).toEqual({
      collabUrl: null,
    });
  });
});

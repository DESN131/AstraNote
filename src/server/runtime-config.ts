import type { RuntimeConfig } from "@/lib/types";

type RuntimeEnvironment = Record<string, string | undefined>;

export function readRuntimeConfig(
  env: RuntimeEnvironment = process.env,
): RuntimeConfig {
  const configuredUrl = env["NEXT_PUBLIC_COLLAB_URL"]?.trim();
  if (!configuredUrl) {
    return { collabUrl: null };
  }

  try {
    const parsed = new URL(configuredUrl);
    if (parsed.protocol !== "ws:" && parsed.protocol !== "wss:") {
      return { collabUrl: null };
    }
  } catch {
    return { collabUrl: null };
  }

  return { collabUrl: configuredUrl };
}

import { connection } from "next/server";

import { jsonResponse } from "@/server/api";
import { readRuntimeConfig } from "@/server/runtime-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  await connection();
  return jsonResponse(readRuntimeConfig());
}

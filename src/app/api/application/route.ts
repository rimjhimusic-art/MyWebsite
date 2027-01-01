import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    application: "Goldex Media Network",
    service: "Application API",
    version: "1.0.0",
    endpoint: "/api/application",
    status: "operational",
    timestamp: new Date().toISOString(),
  });
}

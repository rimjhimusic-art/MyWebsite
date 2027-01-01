import { NextResponse } from "next/server";
import { ensureDesktopTables, getSigningKeysStatus } from "@/lib/desktopLicensing";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  let dbOk = false;
  let licenseCount = 0;
  try {
    await ensureDesktopTables();
    licenseCount = await prisma.desktopLicense.count();
    dbOk = true;
  } catch {
    dbOk = false;
  }
  const keys = getSigningKeysStatus();
  return NextResponse.json({
    ok: dbOk,
    application: "Goldex Media Network",
    service: "Application API (XOBDO License Admin Backend)",
    version: "2.0.0",
    route: "/applicationAPI",
    endpoints: {
      activate: "/api/desktop/activate",
      status: "/api/desktop/status",
      consumeCredit: "/api/desktop/consume-credit",
    },
    database: dbOk ? "connected" : "error",
    signingKeysConfigured: keys.configured,
    licenseCount,
    status: dbOk && keys.configured ? "operational" : dbOk ? "awaiting_signing_keys" : "error",
    timestamp: new Date().toISOString(),
  });
}

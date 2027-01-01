import { NextRequest, NextResponse } from "next/server";
import { activateDesktopLicense, DESKTOP_CORS_HEADERS } from "@/lib/desktopLicensing";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: DESKTOP_CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await activateDesktopLicense(
      String(body?.licenseKey || ""),
      String(body?.machineId || "")
    );
    return NextResponse.json({ ok: true, ...result }, { headers: DESKTOP_CORS_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Activation failed." },
      { status: 400, headers: DESKTOP_CORS_HEADERS }
    );
  }
}

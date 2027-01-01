import { NextRequest, NextResponse } from "next/server";
import { EXT_CORS_HEADERS, activateExtensionLicense } from "@/lib/extensionLicensing";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: EXT_CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await activateExtensionLicense({
      licenseKey: String(body?.licenseKey || ""),
      deviceId: String(body?.deviceId || ""),
      email: body?.email ? String(body.email) : undefined,
    });
    return NextResponse.json({ ok: true, ...result }, { headers: EXT_CORS_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Extension activation failed." },
      { status: 400, headers: EXT_CORS_HEADERS }
    );
  }
}

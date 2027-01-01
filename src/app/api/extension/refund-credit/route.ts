import { NextRequest, NextResponse } from "next/server";
import { EXT_CORS_HEADERS, refundExtensionCredit } from "@/lib/extensionLicensing";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: EXT_CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await refundExtensionCredit({
      clientId: body?.clientId,
      licenseId: body?.licenseId,
      deviceId: body?.deviceId,
      idempotencyKey: String(body?.idempotencyKey || ""),
    });
    return NextResponse.json({ ok: true, ...result }, { headers: EXT_CORS_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Credit refund failed." },
      { status: 400, headers: EXT_CORS_HEADERS }
    );
  }
}

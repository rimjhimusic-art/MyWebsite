import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";
import { generateExtensionUpgrade } from "@/lib/extensionLicensing";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(user.role)) return NextResponse.json({ ok: false, error: "Admin role required" }, { status: 403 });
  try {
    const body = await req.json();
    const result = await generateExtensionUpgrade(body || {});
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to generate extension upgrade key." },
      { status: 400 }
    );
  }
}

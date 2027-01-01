import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";
import { readDesktopState } from "@/lib/desktopLicensing";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(user.role)) return NextResponse.json({ ok: false, error: "Admin role required" }, { status: 403 });
  try {
    const state = await readDesktopState();
    return NextResponse.json({ ok: true, ...state });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load state." },
      { status: 500 }
    );
  }
}

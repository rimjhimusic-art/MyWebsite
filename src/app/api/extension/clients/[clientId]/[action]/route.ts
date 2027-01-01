import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";
import { setExtensionLicenseStatus } from "@/lib/extensionLicensing";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ clientId: string; action: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(user.role)) return NextResponse.json({ ok: false, error: "Admin role required" }, { status: 403 });

  const { clientId, action } = await context.params;
  if (action !== "revoke" && action !== "reactivate" && action !== "deauthorize") {
    return NextResponse.json({ ok: false, error: "Invalid action." }, { status: 400 });
  }

  try {
    const result = await setExtensionLicenseStatus(decodeURIComponent(clientId), action);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Action failed." },
      { status: 400 }
    );
  }
}

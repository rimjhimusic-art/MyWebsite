import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ auditId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(user.role)) return NextResponse.json({ ok: false, error: "Admin role required" }, { status: 403 });

  const { auditId } = await context.params;
  try {
    await prisma.desktopAudit.delete({ where: { id: decodeURIComponent(auditId) } });
    return NextResponse.json({ ok: true, deleted: true });
  } catch {
    return NextResponse.json({ ok: false, error: "Audit entry not found." }, { status: 404 });
  }
}

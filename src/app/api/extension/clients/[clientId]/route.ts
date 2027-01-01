import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import {
  appendExtAudit,
  ensureExtensionTables,
  getExtensionCustomerHistory,
  serializeExtensionLicense,
} from "@/lib/extensionLicensing";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ clientId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(user.role)) return NextResponse.json({ ok: false, error: "Admin role required" }, { status: 403 });

  const { clientId } = await context.params;
  const decodedId = decodeURIComponent(clientId);
  try {
    const history = await getExtensionCustomerHistory(decodedId);
    if (!history) {
      return NextResponse.json({ ok: false, error: "Customer license not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, ...history });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load customer history." },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ clientId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(user.role)) return NextResponse.json({ ok: false, error: "Admin role required" }, { status: 403 });

  const { clientId } = await context.params;
  const decodedId = decodeURIComponent(clientId);
  try {
    await ensureExtensionTables();
    const body = await req.json();
    const updated = await prisma.extensionLicense.update({
      where: { clientId: decodedId },
      data: {
        customerName: body.customerName ? String(body.customerName).trim() : undefined,
        customerEmail: body.customerEmail !== undefined ? String(body.customerEmail).trim().toLowerCase() : undefined,
        contactNumber: body.contactNumber !== undefined ? String(body.contactNumber).trim() : undefined,
        notes: body.notes !== undefined ? String(body.notes).trim() : undefined,
      },
    });
    await appendExtAudit("customer_updated", {
      clientId: decodedId,
      licenseId: updated.licenseId,
      deviceId: updated.deviceId,
    });
    return NextResponse.json({ ok: true, record: serializeExtensionLicense(updated) });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to update customer." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ clientId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(user.role)) return NextResponse.json({ ok: false, error: "Admin role required" }, { status: 403 });

  const { clientId } = await context.params;
  const decodedId = decodeURIComponent(clientId);
  try {
    await ensureExtensionTables();
    await prisma.extensionLicense.delete({ where: { clientId: decodedId } });
    await appendExtAudit("license_deleted", { clientId: decodedId });
    return NextResponse.json({ ok: true, deleted: true });
  } catch {
    return NextResponse.json({ ok: false, error: "License not found." }, { status: 404 });
  }
}

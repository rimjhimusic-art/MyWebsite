import crypto from "node:crypto";
import { prisma } from "@/lib/db";

export const DESKTOP_APP_ID = "xobdo-splice-desktop";
export const DESKTOP_KEY_PREFIX = "XOBDO-DESK-";
export const DESKTOP_UPGRADE_PREFIX = "XOBDO-DESK-UPG-";

export const DESKTOP_DURATIONS: Record<
  string,
  { label: string; days: number | null; lifetime: boolean }
> = {
  one_week: { label: "1 Week", days: 7, lifetime: false },
  two_weeks: { label: "2 Weeks", days: 14, lifetime: false },
  one_month: { label: "1 Month", days: 30, lifetime: false },
  two_months: { label: "2 Months", days: 60, lifetime: false },
  three_months: { label: "3 Months", days: 90, lifetime: false },
  six_months: { label: "6 Months", days: 180, lifetime: false },
  one_year: { label: "1 Year", days: 365, lifetime: false },
  two_years: { label: "2 Years", days: 730, lifetime: false },
  three_years: { label: "3 Years", days: 1095, lifetime: false },
  lifetime: { label: "Lifetime", days: null, lifetime: true },
};

export const DESKTOP_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function readPemEnv(name: string): string | null {
  const raw = process.env[name];
  if (!raw || !raw.trim()) return null;
  return raw.replace(/\\n/g, "\n").trim();
}

export function getSigningKeysStatus() {
  const hasPrivate = Boolean(readPemEnv("XOBDO_DESKTOP_PRIVATE_KEY"));
  const hasPublic = Boolean(readPemEnv("XOBDO_DESKTOP_PUBLIC_KEY"));
  return {
    configured: hasPrivate && hasPublic,
    hasPrivate,
    hasPublic,
  };
}

function getPrivateKey(): crypto.KeyObject {
  const pem = readPemEnv("XOBDO_DESKTOP_PRIVATE_KEY");
  if (!pem) {
    throw new Error(
      "Signing key XOBDO_DESKTOP_PRIVATE_KEY is not configured in environment variables."
    );
  }
  return crypto.createPrivateKey(pem);
}

function getPublicKey(): crypto.KeyObject {
  const pem = readPemEnv("XOBDO_DESKTOP_PUBLIC_KEY");
  if (!pem) {
    throw new Error(
      "Verification key XOBDO_DESKTOP_PUBLIC_KEY is not configured in environment variables."
    );
  }
  return crypto.createPublicKey(pem);
}

function canonicalJson(obj: unknown): string {
  if (obj === null || typeof obj !== "object") return JSON.stringify(obj);
  if (Array.isArray(obj)) return `[${obj.map(canonicalJson).join(",")}]`;
  const rec = obj as Record<string, unknown>;
  const keys = Object.keys(rec)
    .filter((k) => rec[k] !== undefined)
    .sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(rec[k])}`)
    .join(",")}}`;
}

function signPayload(prefix: string, payload: Record<string, unknown>): string {
  const privateKey = getPrivateKey();
  const payloadB64u = Buffer.from(canonicalJson(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto.sign(null, Buffer.from(payloadB64u, "utf8"), privateKey);
  return `${prefix}${payloadB64u}.${Buffer.from(sig).toString("base64url")}`;
}

function verifySignedKey(rawKey: string): {
  kind: "license" | "upgrade";
  payload: Record<string, unknown>;
  normalizedKey: string;
} {
  const cleaned = String(rawKey || "").replace(/[\s\r\n]+/g, "");
  if (
    cleaned.startsWith("SPLICE-") ||
    cleaned.startsWith("SPLICE-REFILL-") ||
    cleaned.startsWith("SPLICE-UPDATE-")
  ) {
    throw new Error(
      "This is a Splice Chrome Extension license key and cannot activate Splice Desktop."
    );
  }
  let prefix = "";
  let kind: "license" | "upgrade";
  if (cleaned.startsWith(DESKTOP_UPGRADE_PREFIX)) {
    prefix = DESKTOP_UPGRADE_PREFIX;
    kind = "upgrade";
  } else if (cleaned.startsWith(DESKTOP_KEY_PREFIX)) {
    prefix = DESKTOP_KEY_PREFIX;
    kind = "license";
  } else {
    throw new Error("Invalid Desktop license key prefix.");
  }

  const body = cleaned.slice(prefix.length);
  const parts = body.split(".");
  if (parts.length !== 2) throw new Error("Malformed license key format.");
  const [payloadB64u, sigB64u] = parts;
  const valid = crypto.verify(
    null,
    Buffer.from(payloadB64u, "utf8"),
    getPublicKey(),
    Buffer.from(sigB64u, "base64url")
  );
  if (!valid) throw new Error("License signature verification failed.");

  const payload = JSON.parse(
    Buffer.from(payloadB64u, "base64url").toString("utf8")
  ) as Record<string, unknown>;
  if (payload.app_id !== DESKTOP_APP_ID) {
    throw new Error("License belongs to a different application.");
  }
  return { kind, payload, normalizedKey: cleaned };
}

function normalizeAudioFormat(fmt: unknown): "mp3" | "wav" {
  return String(fmt || "mp3").trim().toLowerCase() === "wav" ? "wav" : "mp3";
}

function computeExpiry(baseDate: Date, durationType: string) {
  const def = DESKTOP_DURATIONS[durationType] || DESKTOP_DURATIONS.one_month;
  if (def.lifetime || def.days === null) {
    return { label: def.label, lifetime: true, expiresAt: null as Date | null };
  }
  const expiresAt = new Date(baseDate.getTime() + def.days * 86400 * 1000);
  return { label: def.label, lifetime: false, expiresAt };
}

export function computeEffectiveStatus(rec: {
  status: string;
  lifetime: boolean;
  expiresAt: Date | null;
  activatedAt: Date | null;
}): "active" | "pending" | "expired" | "revoked" {
  if (rec.status === "revoked") return "revoked";
  if (rec.activatedAt && !rec.lifetime && rec.expiresAt && Date.now() > rec.expiresAt.getTime()) {
    return "expired";
  }
  return rec.status === "pending" ? "pending" : "active";
}

export function serializeLicense(rec: {
  id: string;
  licenseId: string;
  clientId: string;
  customerName: string;
  customerEmail: string;
  contactNumber: string;
  machineId: string;
  activeMachinesJson: string;
  machineHistoryJson: string;
  audioFormat: string;
  entirePackDownload: boolean;
  durationType: string;
  durationLabel: string;
  lifetime: boolean;
  creditsTotal: number;
  creditsUsed: number;
  creditsAvailable: number;
  creditsPurchased?: number;
  creditsAdded?: number;
  unlimitedCredits: boolean;
  status: string;
  licenseKey: string;
  notes: string;
  issuedAt: Date;
  activatedAt: Date | null;
  expiresAt: Date | null;
  lastVerifiedAt?: Date | null;
  lastCreditUsageAt?: Date | null;
  redeemedAt: Date | null;
  redeemedByMachineId: string | null;
}) {
  let activeMachines: string[] = [];
  let machineHistory: Array<{ machineId: string; note?: string; at: string }> = [];
  try { activeMachines = JSON.parse(rec.activeMachinesJson || "[]"); } catch {}
  try { machineHistory = JSON.parse(rec.machineHistoryJson || "[]"); } catch {}

  const creditsPurchased = rec.creditsPurchased ?? (rec.unlimitedCredits ? 0 : rec.creditsTotal);
  const creditsAdded = rec.creditsAdded ?? 0;

  return {
    id: rec.id,
    licenseId: rec.licenseId,
    clientId: rec.clientId,
    productName: "Splice Desktop",
    customerName: rec.customerName,
    customerEmail: rec.customerEmail,
    contactNumber: rec.contactNumber,
    machineId: rec.machineId,
    activeMachines,
    machineHistory,
    audioFormat: normalizeAudioFormat(rec.audioFormat),
    entirePackDownload: rec.entirePackDownload,
    durationType: rec.durationType,
    durationLabel: rec.durationLabel,
    lifetime: rec.lifetime,
    creditsTotal: rec.creditsTotal,
    creditsUsed: rec.creditsUsed,
    creditsAvailable: rec.creditsAvailable,
    creditsPurchased,
    creditsAdded,
    unlimitedCredits: rec.unlimitedCredits,
    status: rec.status,
    effectiveStatus: computeEffectiveStatus(rec),
    licenseKey: rec.licenseKey,
    notes: rec.notes,
    issuedAt: rec.issuedAt.toISOString(),
    activatedAt: rec.activatedAt ? rec.activatedAt.toISOString() : null,
    expiresAt: rec.expiresAt ? rec.expiresAt.toISOString() : null,
    lastVerifiedAt: rec.lastVerifiedAt ? rec.lastVerifiedAt.toISOString() : null,
    lastCreditUsageAt: rec.lastCreditUsageAt ? rec.lastCreditUsageAt.toISOString() : null,
    redeemedAt: rec.redeemedAt ? rec.redeemedAt.toISOString() : null,
    redeemedByMachineId: rec.redeemedByMachineId,
  };
}

const DESKTOP_TABLES_SQL = [
  `CREATE TABLE IF NOT EXISTS "DesktopLicense" (
    "id" TEXT PRIMARY KEY,
    "licenseId" TEXT NOT NULL UNIQUE,
    "clientId" TEXT NOT NULL UNIQUE,
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT NOT NULL DEFAULT '',
    "contactNumber" TEXT NOT NULL DEFAULT '',
    "machineId" TEXT NOT NULL DEFAULT '',
    "activeMachinesJson" TEXT NOT NULL DEFAULT '[]',
    "machineHistoryJson" TEXT NOT NULL DEFAULT '[]',
    "audioFormat" TEXT NOT NULL DEFAULT 'mp3',
    "entirePackDownload" BOOLEAN NOT NULL DEFAULT false,
    "durationType" TEXT NOT NULL DEFAULT 'one_month',
    "durationLabel" TEXT NOT NULL DEFAULT '1 Month',
    "lifetime" BOOLEAN NOT NULL DEFAULT false,
    "creditsTotal" INTEGER NOT NULL DEFAULT 0,
    "creditsUsed" INTEGER NOT NULL DEFAULT 0,
    "creditsAvailable" INTEGER NOT NULL DEFAULT 0,
    "unlimitedCredits" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "licenseKey" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activatedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "redeemedAt" TIMESTAMP(3),
    "redeemedByMachineId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "DesktopRefill" (
    "id" TEXT PRIMARY KEY,
    "clientId" TEXT NOT NULL,
    "licenseId" TEXT NOT NULL,
    "creditsAdded" INTEGER NOT NULL,
    "paymentRef" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "DesktopUpgrade" (
    "id" TEXT PRIMARY KEY,
    "upgradeId" TEXT NOT NULL UNIQUE,
    "clientId" TEXT NOT NULL,
    "licenseId" TEXT NOT NULL,
    "machineId" TEXT NOT NULL DEFAULT '',
    "upgradeKey" TEXT NOT NULL DEFAULT '',
    "payloadJson" TEXT NOT NULL DEFAULT '{}',
    "redeemedAt" TIMESTAMP(3),
    "redeemedByMachineId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "DesktopCreditTxn" (
    "id" TEXT PRIMARY KEY,
    "idempotencyKey" TEXT NOT NULL UNIQUE,
    "clientId" TEXT NOT NULL,
    "licenseId" TEXT NOT NULL,
    "machineId" TEXT NOT NULL DEFAULT '',
    "action" TEXT NOT NULL,
    "sampleUuid" TEXT NOT NULL DEFAULT '',
    "deducted" BOOLEAN NOT NULL DEFAULT false,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `ALTER TABLE "DesktopLicense" ADD COLUMN IF NOT EXISTS "creditsPurchased" INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE "DesktopLicense" ADD COLUMN IF NOT EXISTS "creditsAdded" INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE "DesktopLicense" ADD COLUMN IF NOT EXISTS "lastVerifiedAt" TIMESTAMP(3)`,
  `ALTER TABLE "DesktopLicense" ADD COLUMN IF NOT EXISTS "lastCreditUsageAt" TIMESTAMP(3)`,
  `CREATE TABLE IF NOT EXISTS "DesktopAudit" (
    "id" TEXT PRIMARY KEY,
    "event" TEXT NOT NULL,
    "clientId" TEXT NOT NULL DEFAULT '',
    "licenseId" TEXT NOT NULL DEFAULT '',
    "machineId" TEXT NOT NULL DEFAULT '',
    "detailsJson" TEXT NOT NULL DEFAULT '{}',
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
];

let tablesReadyPromise: Promise<void> | null = null;

/**
 * Safely creates the 5 isolated Desktop* tables in PostgreSQL if they do not exist yet,
 * without touching or modifying any existing Goldex Media Network tables.
 */
export async function ensureDesktopTables(): Promise<void> {
  if (!/^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL || "")) {
    return;
  }
  if (!tablesReadyPromise) {
    tablesReadyPromise = (async () => {
      for (const sql of DESKTOP_TABLES_SQL) {
        await prisma.$executeRawUnsafe(sql);
      }
    })().catch((err) => {
      tablesReadyPromise = null;
      throw err;
    });
  }
  await tablesReadyPromise;
}

export async function generateUniqueClientId(): Promise<string> {
  await ensureDesktopTables();
  for (let i = 0; i < 30; i++) {
    const code = crypto.randomBytes(4).toString("hex").toUpperCase();
    const id = `XOBDO-SPL-${code}`;
    const exists = await prisma.desktopLicense.findUnique({ where: { clientId: id } });
    if (!exists) return id;
  }
  return `XOBDO-SPL-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
}

export async function appendAudit(
  event: string,
  details: {
    clientId?: string;
    licenseId?: string;
    machineId?: string;
    [k: string]: unknown;
  }
) {
  const { clientId = "", licenseId = "", machineId = "", ...rest } = details;
  await prisma.desktopAudit.create({
    data: {
      event,
      clientId,
      licenseId,
      machineId,
      detailsJson: JSON.stringify(rest),
    },
  });
}

export async function readDesktopState() {
  await ensureDesktopTables();
  const [licenses, refills, upgrades, audits] = await Promise.all([
    prisma.desktopLicense.findMany({ orderBy: { issuedAt: "desc" } }),
    prisma.desktopRefill.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.desktopUpgrade.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.desktopAudit.findMany({ orderBy: { at: "desc" }, take: 300 }),
  ]);

  return {
    licenses: licenses.map(serializeLicense),
    refills: refills.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    upgrades: upgrades.map((u) => ({
      ...u,
      payload: (() => { try { return JSON.parse(u.payloadJson); } catch { return {}; } })(),
      redeemedAt: u.redeemedAt ? u.redeemedAt.toISOString() : null,
      createdAt: u.createdAt.toISOString(),
    })),
    audits: audits.map((a) => ({
      id: a.id,
      event: a.event,
      clientId: a.clientId,
      licenseId: a.licenseId,
      machineId: a.machineId,
      at: a.at.toISOString(),
      details: (() => { try { return JSON.parse(a.detailsJson); } catch { return {}; } })(),
    })),
    keysStatus: getSigningKeysStatus(),
  };
}

export async function generateDesktopLicense(body: Record<string, unknown>) {
  await ensureDesktopTables();
  const customerName = String(body.customerName || "").trim();
  const customerEmail = String(body.customerEmail || "").trim();
  const contactNumber = String(body.contactNumber || "").trim();
  const machineId = String(body.machineId || "").trim();
  const durationType = String(body.durationType || "one_month");
  const audioFormat = normalizeAudioFormat(body.audioFormat);
  const entirePackDownload = Boolean(body.entirePackDownload);
  const unlimitedCredits = Boolean(body.unlimitedCredits);
  const creditsNum = unlimitedCredits ? 999999 : Math.max(0, Math.floor(Number(body.credits || 0)));
  const notes = String(body.notes || "").trim();

  if (!customerName) throw new Error("Customer Name is required.");

  const clientId = String(body.clientId || "").trim() || (await generateUniqueClientId());
  const licenseId = `LIC-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  const now = new Date();
  const exp = computeExpiry(now, durationType);

  const payload = {
    app_id: DESKTOP_APP_ID,
    kind: "license",
    license_id: licenseId,
    client_id: clientId,
    customer_name: customerName,
    customer_email: customerEmail,
    contact_number: contactNumber,
    machine_id: machineId,
    audio_format: audioFormat,
    entire_pack_download: entirePackDownload,
    duration_type: durationType,
    duration_label: exp.label,
    lifetime: exp.lifetime,
    credits: creditsNum,
    unlimited_credits: unlimitedCredits,
    issued_at: now.toISOString(),
    expires_at: exp.expiresAt ? exp.expiresAt.toISOString() : null,
  };

  const licenseKey = signPayload(DESKTOP_KEY_PREFIX, payload);

  const rec = await prisma.desktopLicense.create({
    data: {
      licenseId,
      clientId,
      customerName,
      customerEmail,
      contactNumber,
      machineId,
      activeMachinesJson: JSON.stringify(machineId ? [machineId] : []),
      machineHistoryJson: JSON.stringify(
        machineId ? [{ machineId, note: "Assigned at generation", at: now.toISOString() }] : []
      ),
      audioFormat,
      entirePackDownload,
      durationType,
      durationLabel: exp.label,
      lifetime: exp.lifetime,
      creditsTotal: creditsNum,
      creditsUsed: 0,
      creditsAvailable: creditsNum,
      creditsPurchased: unlimitedCredits ? 0 : creditsNum,
      creditsAdded: 0,
      unlimitedCredits,
      status: "pending",
      licenseKey,
      notes,
      issuedAt: now,
      expiresAt: exp.expiresAt,
    },
  });

  await appendAudit("license_generated", {
    clientId,
    licenseId,
    machineId,
    customerName,
    audioFormat,
    credits: unlimitedCredits ? "Unlimited" : creditsNum,
    durationLabel: exp.label,
    entirePackDownload,
  });

  return { record: serializeLicense(rec), licenseKey };
}

export async function pushDesktopLicense(body: Record<string, unknown>) {
  await ensureDesktopTables();
  const customerName = String(body.customerName || "").trim();
  const customerEmail = String(body.customerEmail || "").trim();
  const contactNumber = String(body.contactNumber || "").trim();
  const machineId = String(body.machineId || "").trim();
  const durationType = String(body.durationType || "one_month");
  const audioFormat = normalizeAudioFormat(body.audioFormat);
  const entirePackDownload = Boolean(body.entirePackDownload);
  const unlimitedCredits = Boolean(body.unlimitedCredits);
  const creditsNum = unlimitedCredits ? 999999 : Math.max(0, Math.floor(Number(body.credits || 0)));
  const notes = String(body.notes || "").trim();

  if (!customerName) throw new Error("Customer Name is required.");
  if (!machineId) throw new Error("Machine ID is required for Direct Push.");

  const now = new Date();
  const exp = computeExpiry(now, durationType);

  const existing = await prisma.desktopLicense.findFirst({
    where: {
      OR: [
        { machineId },
        ...(body.clientId ? [{ clientId: String(body.clientId).trim() }] : []),
      ],
    },
  });

  if (existing) {
    const updated = await prisma.desktopLicense.update({
      where: { id: existing.id },
      data: {
        customerName,
        customerEmail: customerEmail || existing.customerEmail,
        contactNumber: contactNumber || existing.contactNumber,
        machineId,
        activeMachinesJson: JSON.stringify([machineId]),
        audioFormat,
        entirePackDownload,
        durationType,
        durationLabel: exp.label,
        lifetime: exp.lifetime,
        unlimitedCredits,
        creditsTotal: creditsNum,
        creditsUsed: 0,
        creditsAvailable: creditsNum,
        status: "active",
        activatedAt: existing.activatedAt || now,
        expiresAt: exp.expiresAt,
        notes: notes || existing.notes,
      },
    });
    await appendAudit("license_pushed_update", {
      clientId: updated.clientId,
      licenseId: updated.licenseId,
      machineId,
      audioFormat,
      credits: unlimitedCredits ? "Unlimited" : creditsNum,
      durationLabel: exp.label,
    });
    return { record: serializeLicense(updated), isNew: false };
  }

  const clientId = String(body.clientId || "").trim() || (await generateUniqueClientId());
  const licenseId = `LIC-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

  const created = await prisma.desktopLicense.create({
    data: {
      licenseId,
      clientId,
      customerName,
      customerEmail,
      contactNumber,
      machineId,
      activeMachinesJson: JSON.stringify([machineId]),
      machineHistoryJson: JSON.stringify([{ machineId, note: "Direct Push activation", at: now.toISOString() }]),
      audioFormat,
      entirePackDownload,
      durationType,
      durationLabel: exp.label,
      lifetime: exp.lifetime,
      creditsTotal: creditsNum,
      creditsUsed: 0,
      creditsAvailable: creditsNum,
      creditsPurchased: unlimitedCredits ? 0 : creditsNum,
      creditsAdded: 0,
      unlimitedCredits,
      status: "active",
      notes,
      issuedAt: now,
      activatedAt: now,
      expiresAt: exp.expiresAt,
      redeemedAt: now,
      redeemedByMachineId: machineId,
    },
  });

  await appendAudit("license_pushed_new", {
    clientId,
    licenseId,
    machineId,
    customerName,
    audioFormat,
    credits: unlimitedCredits ? "Unlimited" : creditsNum,
    durationLabel: exp.label,
  });

  return { record: serializeLicense(created), isNew: true };
}

export async function activateDesktopLicense(licenseKey: string, machineId: string) {
  await ensureDesktopTables();
  const mId = String(machineId || "").trim();
  if (!mId) throw new Error("Machine ID is required.");

  const { kind, payload } = verifySignedKey(licenseKey);
  const now = new Date();

  if (kind === "upgrade") {
    const upgradeId = String(payload.upgrade_id || "");
    const clientId = String(payload.client_id || "");
    const upg = await prisma.desktopUpgrade.findUnique({ where: { upgradeId } });
    if (upg?.redeemedAt) {
      await appendAudit("duplicate_redemption_attempt", {
        clientId,
        machineId: mId,
        upgradeId,
      });
      throw new Error("This upgrade key has already been redeemed.");
    }

    const lic = await prisma.desktopLicense.findUnique({ where: { clientId } });
    if (!lic) throw new Error("Customer license not found for upgrade.");
    if (lic.machineId && lic.machineId !== mId) {
      await appendAudit("machine_id_mismatch", { clientId, machineId: mId, expectedMachineId: lic.machineId });
      throw new Error("This upgrade key belongs to a different Machine ID.");
    }

    const newUnlimited = Boolean(payload.unlimited_credits);
    const addCredits = Math.max(0, Math.floor(Number(payload.credits || 0)));
    const newFormat = normalizeAudioFormat(payload.audio_format ?? lic.audioFormat);
    const newEntirePack =
      payload.entire_pack_download !== undefined
        ? Boolean(payload.entire_pack_download)
        : lic.entirePackDownload;

    let creditsTotal = lic.creditsTotal;
    let creditsUsed = lic.creditsUsed;
    let creditsAvailable = lic.creditsAvailable;

    if (newUnlimited) {
      creditsTotal = 999999;
      creditsAvailable = 999999;
    } else if (lic.unlimitedCredits && !newUnlimited) {
      creditsTotal = addCredits;
      creditsUsed = 0;
      creditsAvailable = addCredits;
    } else if (addCredits > 0) {
      creditsTotal += addCredits;
      creditsAvailable = Math.max(0, creditsTotal - creditsUsed);
    }

    const updated = await prisma.desktopLicense.update({
      where: { id: lic.id },
      data: {
        audioFormat: newFormat,
        entirePackDownload: newEntirePack,
        unlimitedCredits: newUnlimited,
        creditsTotal,
        creditsUsed,
        creditsAvailable,
        status: lic.status === "revoked" ? "revoked" : "active",
      },
    });

    if (upg) {
      await prisma.desktopUpgrade.update({
        where: { id: upg.id },
        data: { redeemedAt: now, redeemedByMachineId: mId },
      });
    }

    await appendAudit("upgrade_redeemed", {
      clientId: lic.clientId,
      licenseId: lic.licenseId,
      machineId: mId,
      upgradeId,
      audioFormat: newFormat,
      unlimitedCredits: newUnlimited,
      creditsAvailable,
    });

    return { record: serializeLicense(updated), isFirstActivation: false, kind: "upgrade" as const };
  }

  // Standard License key activation
  const clientId = String(payload.client_id || "");
  const licenseId = String(payload.license_id || "");
  let lic = await prisma.desktopLicense.findFirst({
    where: { OR: [{ licenseId }, { clientId }] },
  });

  if (lic?.redeemedAt) {
    await appendAudit("duplicate_redemption_attempt", {
      clientId: lic.clientId,
      licenseId: lic.licenseId,
      machineId: mId,
    });
    throw new Error("This license key has already been redeemed and cannot be reused.");
  }

  if (lic && lic.machineId && lic.machineId !== mId) {
    await appendAudit("machine_id_mismatch", {
      clientId: lic.clientId,
      licenseId: lic.licenseId,
      machineId: mId,
      expectedMachineId: lic.machineId,
    });
    throw new Error("This license key is bound to a different Machine ID.");
  }

  if (lic) {
    lic = await prisma.desktopLicense.update({
      where: { id: lic.id },
      data: {
        machineId: mId,
        activeMachinesJson: JSON.stringify([mId]),
        status: "active",
        activatedAt: lic.activatedAt || now,
        redeemedAt: now,
        redeemedByMachineId: mId,
      },
    });
  } else {
    // Allow activation of valid pre-existing signed key generated offline before migration
    const issuedAt = payload.issued_at ? new Date(String(payload.issued_at)) : now;
    const expiresAt = payload.expires_at ? new Date(String(payload.expires_at)) : null;
    const unlimited = Boolean(payload.unlimited_credits);
    const credits = unlimited ? 999999 : Math.max(0, Math.floor(Number(payload.credits || 0)));
    lic = await prisma.desktopLicense.create({
      data: {
        licenseId: licenseId || `LIC-${crypto.randomBytes(6).toString("hex").toUpperCase()}`,
        clientId: clientId || (await generateUniqueClientId()),
        customerName: String(payload.customer_name || "Customer"),
        customerEmail: String(payload.customer_email || ""),
        contactNumber: String(payload.contact_number || ""),
        machineId: mId,
        activeMachinesJson: JSON.stringify([mId]),
        machineHistoryJson: JSON.stringify([{ machineId: mId, note: "Activated from signed key", at: now.toISOString() }]),
        audioFormat: normalizeAudioFormat(payload.audio_format),
        entirePackDownload: Boolean(payload.entire_pack_download),
        durationType: String(payload.duration_type || "one_month"),
        durationLabel: String(payload.duration_label || "1 Month"),
        lifetime: Boolean(payload.lifetime),
        creditsTotal: credits,
        creditsUsed: 0,
        creditsAvailable: credits,
        unlimitedCredits: unlimited,
        status: "active",
        issuedAt,
        activatedAt: now,
        expiresAt,
        redeemedAt: now,
        redeemedByMachineId: mId,
      },
    });
  }

  await appendAudit("license_activated", {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    machineId: mId,
  });

  return { record: serializeLicense(lic), isFirstActivation: true, kind: "license" as const };
}

export async function generateDesktopUpgrade(body: Record<string, unknown>) {
  const clientId = String(body.clientId || "").trim();
  const lic = await prisma.desktopLicense.findUnique({ where: { clientId } });
  if (!lic) throw new Error("Customer license not found.");

  const upgradeId = `UPG-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  const audioFormat = normalizeAudioFormat(body.audioFormat ?? lic.audioFormat);
  const entirePackDownload =
    body.entirePackDownload !== undefined
      ? Boolean(body.entirePackDownload)
      : lic.entirePackDownload;
  const unlimitedCredits = Boolean(body.unlimitedCredits);
  const credits = unlimitedCredits ? 999999 : Math.max(0, Math.floor(Number(body.credits || 0)));

  const payload = {
    app_id: DESKTOP_APP_ID,
    kind: "upgrade",
    upgrade_id: upgradeId,
    client_id: lic.clientId,
    license_id: lic.licenseId,
    machine_id: String(body.machineId || lic.machineId || "").trim(),
    audio_format: audioFormat,
    entire_pack_download: entirePackDownload,
    credits,
    unlimited_credits: unlimitedCredits,
    issued_at: new Date().toISOString(),
  };

  const upgradeKey = signPayload(DESKTOP_UPGRADE_PREFIX, payload);
  await prisma.desktopUpgrade.create({
    data: {
      upgradeId,
      clientId: lic.clientId,
      licenseId: lic.licenseId,
      machineId: payload.machine_id,
      upgradeKey,
      payloadJson: JSON.stringify(payload),
    },
  });

  await appendAudit("upgrade_generated", {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    machineId: payload.machine_id,
    upgradeId,
    audioFormat,
    unlimitedCredits,
    credits,
  });

  return { upgradeKey, upgradeId, record: serializeLicense(lic) };
}

export async function pushDesktopUpgrade(body: Record<string, unknown>) {
  const clientId = String(body.clientId || "").trim();
  const lic = await prisma.desktopLicense.findUnique({ where: { clientId } });
  if (!lic) throw new Error("Customer license not found.");

  const audioFormat = normalizeAudioFormat(body.audioFormat ?? lic.audioFormat);
  const entirePackDownload =
    body.entirePackDownload !== undefined
      ? Boolean(body.entirePackDownload)
      : lic.entirePackDownload;
  const unlimitedCredits = Boolean(body.unlimitedCredits);
  const extraCredits = Math.max(0, Math.floor(Number(body.credits || 0)));
  const newDurationType = String(body.durationType || "").trim();
  const newMachineId = String(body.machineId || lic.machineId || "").trim();

  let creditsTotal = lic.creditsTotal;
  let creditsUsed = lic.creditsUsed;
  let creditsAvailable = lic.creditsAvailable;

  if (unlimitedCredits) {
    creditsTotal = 999999;
    creditsAvailable = 999999;
  } else if (lic.unlimitedCredits && !unlimitedCredits) {
    // Explicit downgrade from Unlimited -> Limited
    creditsTotal = extraCredits;
    creditsUsed = 0;
    creditsAvailable = extraCredits;
  } else if (extraCredits > 0) {
    creditsTotal += extraCredits;
    creditsAvailable = Math.max(0, creditsTotal - creditsUsed);
  }

  let durationType = lic.durationType;
  let durationLabel = lic.durationLabel;
  let lifetime = lic.lifetime;
  let expiresAt = lic.expiresAt;
  if (newDurationType && DESKTOP_DURATIONS[newDurationType] && newDurationType !== lic.durationType) {
    const exp = computeExpiry(new Date(), newDurationType);
    durationType = newDurationType;
    durationLabel = exp.label;
    lifetime = exp.lifetime;
    expiresAt = exp.expiresAt;
  }

  const updated = await prisma.desktopLicense.update({
    where: { id: lic.id },
    data: {
      audioFormat,
      entirePackDownload,
      unlimitedCredits,
      creditsTotal,
      creditsUsed,
      creditsAvailable,
      durationType,
      durationLabel,
      lifetime,
      expiresAt,
      machineId: newMachineId,
      activeMachinesJson: JSON.stringify(newMachineId ? [newMachineId] : []),
    },
  });

  await appendAudit("upgrade_pushed", {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    machineId: newMachineId,
    audioFormat,
    entirePackDownload,
    unlimitedCredits,
    creditsAvailable,
  });

  return { record: serializeLicense(updated) };
}

export async function refillDesktopCredits(body: Record<string, unknown>) {
  const clientId = String(body.clientId || "").trim();
  const amount = Math.max(1, Math.floor(Number(body.credits || 0)));
  const paymentRef = String(body.paymentRef || "").trim();
  const note = String(body.note || "").trim();

  const lic = await prisma.desktopLicense.findUnique({ where: { clientId } });
  if (!lic) throw new Error("Customer license not found.");

  const creditsTotal = lic.creditsTotal + amount;
  const creditsAvailable = Math.max(0, creditsTotal - lic.creditsUsed);

  const [updated] = await prisma.$transaction([
    prisma.desktopLicense.update({
      where: { id: lic.id },
      data: {
        unlimitedCredits: false,
        creditsTotal,
        creditsAvailable,
        creditsAdded: (lic.creditsAdded || 0) + amount,
      },
    }),
    prisma.desktopRefill.create({
      data: { clientId: lic.clientId, licenseId: lic.licenseId, creditsAdded: amount, paymentRef, note },
    }),
  ]);

  await appendAudit("credits_refilled", {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    machineId: lic.machineId,
    creditsAdded: amount,
    paymentRef,
    creditsAvailable,
  });

  return { record: serializeLicense(updated) };
}

export async function setDesktopLicenseStatus(
  clientId: string,
  action: "revoke" | "reactivate" | "deauthorize"
) {
  const lic = await prisma.desktopLicense.findUnique({ where: { clientId } });
  if (!lic) throw new Error("Customer license not found.");

  const data =
    action === "revoke"
      ? { status: "revoked" }
      : action === "reactivate"
        ? { status: "active" }
        : { machineId: "", activeMachinesJson: "[]" };

  const updated = await prisma.desktopLicense.update({ where: { id: lic.id }, data });
  await appendAudit(`license_${action}`, {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    machineId: updated.machineId,
    creditsAvailable: updated.creditsAvailable,
  });

  return { record: serializeLicense(updated) };
}

export async function syncDesktopStatus(params: {
  clientId?: string;
  licenseId?: string;
  machineId?: string;
}) {
  await ensureDesktopTables();
  const clientId = String(params.clientId || "").trim();
  const licenseId = String(params.licenseId || "").trim();
  const machineId = String(params.machineId || "").trim();

  let lic = null;
  if (clientId) lic = await prisma.desktopLicense.findUnique({ where: { clientId } });
  if (!lic && licenseId) lic = await prisma.desktopLicense.findUnique({ where: { licenseId } });
  if (!lic && machineId) lic = await prisma.desktopLicense.findFirst({ where: { machineId } });

  if (!lic) return { found: false };

  const updated = await prisma.desktopLicense.update({
    where: { id: lic.id },
    data: { lastVerifiedAt: new Date() },
  });

  let activeMachines: string[] = [];
  try { activeMachines = JSON.parse(updated.activeMachinesJson || "[]"); } catch {}
  const machineAuthorized =
    !machineId || activeMachines.length === 0 || activeMachines.includes(machineId);

  return {
    found: true,
    machineAuthorized,
    record: serializeLicense(updated),
  };
}

export async function consumeDesktopCredit(params: {
  clientId?: string;
  licenseId?: string;
  machineId?: string;
  action: string;
  sampleUuid?: string;
  idempotencyKey: string;
}) {
  await ensureDesktopTables();
  const idempotencyKey = String(params.idempotencyKey || "").trim();
  if (!idempotencyKey) throw new Error("Missing idempotencyKey.");

  const existingTxn = await prisma.desktopCreditTxn.findUnique({
    where: { idempotencyKey },
  });

  let lic = null;
  if (params.clientId) {
    lic = await prisma.desktopLicense.findUnique({ where: { clientId: params.clientId } });
  }
  if (!lic && params.licenseId) {
    lic = await prisma.desktopLicense.findUnique({ where: { licenseId: params.licenseId } });
  }
  if (!lic && params.machineId) {
    lic = await prisma.desktopLicense.findFirst({ where: { machineId: params.machineId } });
  }
  if (!lic) return { found: false, deducted: false };

  if (existingTxn) {
    return { found: true, deducted: false, duplicate: true, record: serializeLicense(lic) };
  }

  const effective = computeEffectiveStatus(lic);
  if (effective !== "active") {
    throw new Error(`License is ${effective}.`);
  }

  if (lic.unlimitedCredits) {
    await prisma.desktopCreditTxn.create({
      data: {
        idempotencyKey,
        clientId: lic.clientId,
        licenseId: lic.licenseId,
        machineId: params.machineId || lic.machineId,
        action: params.action || "download",
        sampleUuid: params.sampleUuid || "",
        deducted: false,
      },
    });
    return { found: true, deducted: false, record: serializeLicense(lic) };
  }

  if (lic.creditsAvailable < 1) {
    throw new Error("Insufficient credits remaining.");
  }

  const creditsUsed = lic.creditsUsed + 1;
  const creditsAvailable = Math.max(0, lic.creditsTotal - creditsUsed);

  const now = new Date();
  const [updated] = await prisma.$transaction([
    prisma.desktopLicense.update({
      where: { id: lic.id },
      data: { creditsUsed, creditsAvailable, lastCreditUsageAt: now, lastVerifiedAt: now },
    }),
    prisma.desktopCreditTxn.create({
      data: {
        idempotencyKey,
        clientId: lic.clientId,
        licenseId: lic.licenseId,
        machineId: params.machineId || lic.machineId,
        action: params.action || "download",
        sampleUuid: params.sampleUuid || "",
        deducted: true,
        at: now,
      },
    }),
  ]);

  await appendAudit("credits_deducted", {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    machineId: params.machineId || lic.machineId,
    action: params.action,
    sampleUuid: params.sampleUuid || "",
    creditsAvailable,
  });

  return { found: true, deducted: true, record: serializeLicense(updated) };
}

export async function getDesktopCustomerHistory(clientId: string) {
  await ensureDesktopTables();
  const lic = await prisma.desktopLicense.findUnique({ where: { clientId } });
  if (!lic) return null;

  const [refills, upgrades, creditTxns, audits] = await Promise.all([
    prisma.desktopRefill.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.desktopUpgrade.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.desktopCreditTxn.findMany({
      where: { clientId },
      orderBy: { at: "desc" },
      take: 200,
    }),
    prisma.desktopAudit.findMany({
      where: { clientId },
      orderBy: { at: "desc" },
      take: 200,
    }),
  ]);

  return {
    product: "Splice Desktop",
    appId: DESKTOP_APP_ID,
    customer: serializeLicense(lic),
    refills: refills.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    upgrades: upgrades.map((u) => ({
      ...u,
      redeemedAt: u.redeemedAt ? u.redeemedAt.toISOString() : null,
      createdAt: u.createdAt.toISOString(),
    })),
    creditTxns: creditTxns.map((t) => ({ ...t, at: t.at.toISOString() })),
    audits: audits.map((a) => ({
      id: a.id,
      event: a.event,
      clientId: a.clientId,
      licenseId: a.licenseId,
      machineId: a.machineId,
      at: a.at.toISOString(),
      details: (() => { try { return JSON.parse(a.detailsJson); } catch { return {}; } })(),
    })),
  };
}

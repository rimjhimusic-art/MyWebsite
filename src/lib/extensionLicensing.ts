import crypto from "node:crypto";
import { prisma } from "@/lib/db";

export const EXT_APP_ID = "xobdo-splice-extension";
export const EXT_PRODUCT_NAME = "Splice by Shabdo — Splice Chrome Extension";
export const EXT_LICENSE_PREFIX = "SPLICE-";
export const EXT_REFILL_PREFIX = "SPLICE-REFILL-";
export const EXT_UPDATE_PREFIX = "SPLICE-UPDATE-";
export const EXT_LICENSE_VERSION = 2;

// Embedded Ed25519 PUBLIC verification key ONLY (matches dist/splice-license.js).
// Private signing key is NEVER stored in code — set XOBDO_EXTENSION_PRIVATE_KEY in Vercel env vars.
const EXT_EMBEDDED_PUBLIC_KEY_RAW_B64U =
  "J-qhpPRp00droLRioVX9e70w3aztlpY3muqkODmo3Dc";

export const EXT_DURATIONS: Record<
  string,
  { label: string; days: number | null; lifetime: boolean }
> = {
  one_week: { label: "1 Week", days: 7, lifetime: false },
  one_month: { label: "1 Month", days: 30, lifetime: false },
  two_months: { label: "2 Months", days: 60, lifetime: false },
  three_months: { label: "3 Months", days: 90, lifetime: false },
  four_months: { label: "4 Months", days: 120, lifetime: false },
  five_months: { label: "5 Months", days: 150, lifetime: false },
  six_months: { label: "6 Months", days: 180, lifetime: false },
  one_year: { label: "1 Year", days: 365, lifetime: false },
  two_years: { label: "2 Years", days: 730, lifetime: false },
  three_years: { label: "3 Years", days: 1095, lifetime: false },
  lifetime: { label: "Lifetime", days: null, lifetime: true },
  never_expire: { label: "Never Expire", days: null, lifetime: true },
};

export const EXT_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function readPemEnv(name: string): string | null {
  const raw = process.env[name];
  if (!raw || !raw.trim()) return null;
  return raw.replace(/\\n/g, "\n").trim();
}

export function getExtensionSigningKeysStatus() {
  const hasPrivate = Boolean(readPemEnv("XOBDO_EXTENSION_PRIVATE_KEY"));
  const hasPublicEnv = Boolean(readPemEnv("XOBDO_EXTENSION_PUBLIC_KEY"));
  return {
    configured: hasPrivate,
    hasPrivate,
    hasPublic: true,
    hasPublicEnv,
    publicKeySource: hasPublicEnv ? "env" : "embedded",
  };
}

function getPrivateKey(): crypto.KeyObject {
  const pem = readPemEnv("XOBDO_EXTENSION_PRIVATE_KEY");
  if (!pem) {
    throw new Error(
      "Signing key XOBDO_EXTENSION_PRIVATE_KEY is not configured in Vercel environment variables. Direct Push activation works immediately; add the matching Ed25519 private key in Vercel to generate signed offline SPLICE- keys."
    );
  }
  return crypto.createPrivateKey(pem);
}

function getPublicKey(): crypto.KeyObject {
  const pem = readPemEnv("XOBDO_EXTENSION_PUBLIC_KEY");
  if (pem) {
    return crypto.createPublicKey(pem);
  }
  // Wrap the raw 32-byte Ed25519 public key into a standard SPKI DER structure
  const raw = Buffer.from(EXT_EMBEDDED_PUBLIC_KEY_RAW_B64U, "base64url");
  const spkiPrefix = Buffer.from("302a300506032b6570032100", "hex");
  return crypto.createPublicKey({
    key: Buffer.concat([spkiPrefix, raw]),
    format: "der",
    type: "spki",
  });
}

function signPayload(prefix: string, payload: Record<string, unknown>): string {
  const privateKey = getPrivateKey();
  const payloadB64u = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto.sign(null, Buffer.from(payloadB64u, "utf8"), privateKey);
  return `${prefix}${payloadB64u}.${Buffer.from(sig).toString("base64url")}`;
}

export function verifySignedExtensionToken(rawKey: string): {
  kind: "license" | "refill" | "update";
  payload: Record<string, unknown>;
  normalizedKey: string;
} {
  const cleaned = String(rawKey || "").replace(/[\s\r\n]+/g, "");
  if (cleaned.startsWith("XOBDO-DESK-")) {
    throw new Error(
      "This is a Splice Desktop license key and cannot activate Splice Chrome Extension."
    );
  }

  let prefix = "";
  let kind: "license" | "refill" | "update";
  if (cleaned.startsWith(EXT_UPDATE_PREFIX)) {
    prefix = EXT_UPDATE_PREFIX;
    kind = "update";
  } else if (cleaned.startsWith(EXT_REFILL_PREFIX)) {
    prefix = EXT_REFILL_PREFIX;
    kind = "refill";
  } else if (cleaned.startsWith(EXT_LICENSE_PREFIX)) {
    prefix = EXT_LICENSE_PREFIX;
    kind = "license";
  } else {
    throw new Error(
      "Invalid Splice Chrome Extension key prefix. Expected SPLICE-, SPLICE-REFILL-, or SPLICE-UPDATE-."
    );
  }

  const body = cleaned.slice(prefix.length);
  const parts = body.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error("Malformed extension license key format.");
  }
  const [payloadB64u, sigB64u] = parts;
  const valid = crypto.verify(
    null,
    Buffer.from(payloadB64u, "utf8"),
    getPublicKey(),
    Buffer.from(sigB64u, "base64url")
  );
  if (!valid) {
    throw new Error("Extension license signature verification failed.");
  }

  const payload = JSON.parse(
    Buffer.from(payloadB64u, "base64url").toString("utf8")
  ) as Record<string, unknown>;

  if (payload.app_id !== EXT_APP_ID) {
    throw new Error(
      "This license belongs to a different application and cannot activate Splice Chrome Extension."
    );
  }

  return { kind, payload, normalizedKey: cleaned };
}

export function normalizeFeatures(input: unknown): string[] {
  let list: string[] = [];
  if (Array.isArray(input)) {
    list = input.map((f) => String(f).trim().toLowerCase());
  } else if (typeof input === "string") {
    const trimmed = input.trim().toLowerCase();
    if (trimmed === "both" || trimmed === "mp3+wav" || trimmed === "mp3 + wav") {
      list = ["mp3", "wav"];
    } else if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          list = parsed.map((f) => String(f).trim().toLowerCase());
        }
      } catch {}
    } else if (trimmed) {
      list = trimmed.split(/[\s,+]+/).filter(Boolean);
    }
  }
  const cleaned = [...new Set(list.filter((f) => f === "mp3" || f === "wav"))];
  return cleaned.length > 0 ? cleaned : ["mp3"];
}

export function formatSubscriptionLabel(features: string[]): string {
  const hasMp3 = features.includes("mp3");
  const hasWav = features.includes("wav");
  if (hasMp3 && hasWav) return "MP3 + WAV";
  if (hasWav) return "WAV";
  if (hasMp3) return "MP3";
  return "MP3";
}

function computeExpiry(baseDate: Date, durationType: string) {
  const def = EXT_DURATIONS[durationType] || EXT_DURATIONS.one_month;
  if (def.lifetime || def.days === null) {
    return {
      label: def.label,
      days: null as number | null,
      lifetime: true,
      expiresAt: null as Date | null,
    };
  }
  const expiresAt = new Date(baseDate.getTime() + def.days * 86400 * 1000);
  return {
    label: def.label,
    days: def.days,
    lifetime: false,
    expiresAt,
  };
}

export function computeEffectiveExtStatus(rec: {
  status: string;
  lifetime: boolean;
  expiresAt: Date | null;
  activatedAt: Date | null;
}): "active" | "pending" | "expired" | "revoked" {
  if (rec.status === "revoked") return "revoked";
  if (
    rec.activatedAt &&
    !rec.lifetime &&
    rec.expiresAt &&
    Date.now() > rec.expiresAt.getTime()
  ) {
    return "expired";
  }
  return rec.status === "pending" ? "pending" : "active";
}

export function serializeExtensionLicense(rec: {
  id: string;
  licenseId: string;
  clientId: string;
  appId: string;
  customerName: string;
  customerEmail: string;
  contactNumber: string;
  deviceId: string;
  activeDevicesJson: string;
  deviceHistoryJson: string;
  featuresJson: string;
  subscriptionLabel: string;
  durationType: string;
  durationLabel: string;
  lifetime: boolean;
  creditsLifetime: boolean;
  creditsPurchased: number;
  creditsAdded: number;
  creditsTotal: number;
  creditsUsed: number;
  creditsRemaining: number;
  status: string;
  licenseKey: string;
  notes: string;
  issuedAt: Date;
  activatedAt: Date | null;
  expiresAt: Date | null;
  lastVerifiedAt: Date | null;
  lastCreditUsageAt: Date | null;
  redeemedAt: Date | null;
  redeemedByDeviceId: string | null;
}) {
  let features: string[] = ["mp3"];
  let activeDevices: string[] = [];
  let deviceHistory: Array<{ deviceId: string; note?: string; at: string }> = [];
  try {
    features = normalizeFeatures(JSON.parse(rec.featuresJson || '["mp3"]'));
  } catch {}
  try {
    activeDevices = JSON.parse(rec.activeDevicesJson || "[]");
  } catch {}
  try {
    deviceHistory = JSON.parse(rec.deviceHistoryJson || "[]");
  } catch {}

  const computedTotal = rec.creditsLifetime
    ? 0
    : Math.max(0, rec.creditsTotal);
  const computedRemaining = rec.creditsLifetime
    ? 0
    : Math.max(0, computedTotal - Math.max(0, rec.creditsUsed));

  return {
    id: rec.id,
    licenseId: rec.licenseId,
    clientId: rec.clientId,
    appId: rec.appId || EXT_APP_ID,
    productName: EXT_PRODUCT_NAME,
    customerName: rec.customerName,
    customerEmail: rec.customerEmail,
    contactNumber: rec.contactNumber,
    deviceId: rec.deviceId,
    activeDevices,
    deviceHistory,
    features,
    allowMp3: features.includes("mp3"),
    allowWav: features.includes("wav"),
    subscriptionLabel: rec.subscriptionLabel || formatSubscriptionLabel(features),
    durationType: rec.durationType,
    durationLabel: rec.durationLabel,
    lifetime: rec.lifetime,
    creditsLifetime: rec.creditsLifetime,
    creditsPurchased: rec.creditsPurchased,
    creditsAdded: rec.creditsAdded,
    creditsTotal: computedTotal,
    creditsUsed: Math.max(0, rec.creditsUsed),
    creditsRemaining: computedRemaining,
    status: rec.status,
    effectiveStatus: computeEffectiveExtStatus(rec),
    licenseKey: rec.licenseKey,
    notes: rec.notes,
    issuedAt: rec.issuedAt.toISOString(),
    activatedAt: rec.activatedAt ? rec.activatedAt.toISOString() : null,
    expiresAt: rec.expiresAt ? rec.expiresAt.toISOString() : null,
    lastVerifiedAt: rec.lastVerifiedAt ? rec.lastVerifiedAt.toISOString() : null,
    lastCreditUsageAt: rec.lastCreditUsageAt
      ? rec.lastCreditUsageAt.toISOString()
      : null,
    redeemedAt: rec.redeemedAt ? rec.redeemedAt.toISOString() : null,
    redeemedByDeviceId: rec.redeemedByDeviceId,
  };
}

const EXTENSION_TABLES_SQL = [
  `CREATE TABLE IF NOT EXISTS "ExtensionLicense" (
    "id" TEXT PRIMARY KEY,
    "licenseId" TEXT NOT NULL UNIQUE,
    "clientId" TEXT NOT NULL UNIQUE,
    "appId" TEXT NOT NULL DEFAULT 'xobdo-splice-extension',
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT NOT NULL DEFAULT '',
    "contactNumber" TEXT NOT NULL DEFAULT '',
    "deviceId" TEXT NOT NULL DEFAULT '',
    "activeDevicesJson" TEXT NOT NULL DEFAULT '[]',
    "deviceHistoryJson" TEXT NOT NULL DEFAULT '[]',
    "featuresJson" TEXT NOT NULL DEFAULT '["mp3"]',
    "subscriptionLabel" TEXT NOT NULL DEFAULT 'MP3',
    "durationType" TEXT NOT NULL DEFAULT 'one_month',
    "durationLabel" TEXT NOT NULL DEFAULT '1 Month',
    "lifetime" BOOLEAN NOT NULL DEFAULT false,
    "creditsLifetime" BOOLEAN NOT NULL DEFAULT false,
    "creditsPurchased" INTEGER NOT NULL DEFAULT 0,
    "creditsAdded" INTEGER NOT NULL DEFAULT 0,
    "creditsTotal" INTEGER NOT NULL DEFAULT 0,
    "creditsUsed" INTEGER NOT NULL DEFAULT 0,
    "creditsRemaining" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "licenseKey" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activatedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "lastVerifiedAt" TIMESTAMP(3),
    "lastCreditUsageAt" TIMESTAMP(3),
    "redeemedAt" TIMESTAMP(3),
    "redeemedByDeviceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "ExtensionRefill" (
    "id" TEXT PRIMARY KEY,
    "refillId" TEXT NOT NULL UNIQUE,
    "clientId" TEXT NOT NULL,
    "licenseId" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT 'Credit Refill',
    "creditsAdded" INTEGER NOT NULL DEFAULT 0,
    "paymentRef" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "newFeaturesJson" TEXT,
    "newDurationType" TEXT,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "ExtensionUpdate" (
    "id" TEXT PRIMARY KEY,
    "updateId" TEXT NOT NULL UNIQUE,
    "clientId" TEXT NOT NULL,
    "licenseId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL DEFAULT '',
    "purpose" TEXT NOT NULL DEFAULT 'Authorized License Update',
    "creditsAdd" INTEGER NOT NULL DEFAULT 0,
    "featuresJson" TEXT,
    "durationType" TEXT,
    "durationLabel" TEXT,
    "lifetime" BOOLEAN,
    "updateKey" TEXT NOT NULL DEFAULT '',
    "payloadJson" TEXT NOT NULL DEFAULT '{}',
    "redeemedAt" TIMESTAMP(3),
    "redeemedByDeviceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "ExtensionCreditTxn" (
    "id" TEXT PRIMARY KEY,
    "idempotencyKey" TEXT NOT NULL UNIQUE,
    "clientId" TEXT NOT NULL,
    "licenseId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL DEFAULT '',
    "action" TEXT NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "balanceAfter" INTEGER NOT NULL DEFAULT 0,
    "sampleId" TEXT NOT NULL DEFAULT '',
    "format" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "ExtensionAudit" (
    "id" TEXT PRIMARY KEY,
    "event" TEXT NOT NULL,
    "clientId" TEXT NOT NULL DEFAULT '',
    "licenseId" TEXT NOT NULL DEFAULT '',
    "deviceId" TEXT NOT NULL DEFAULT '',
    "detailsJson" TEXT NOT NULL DEFAULT '{}',
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
];

let extTablesReadyPromise: Promise<void> | null = null;

export async function ensureExtensionTables(): Promise<void> {
  if (!/^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL || "")) {
    return;
  }
  if (!extTablesReadyPromise) {
    extTablesReadyPromise = (async () => {
      for (const sql of EXTENSION_TABLES_SQL) {
        await prisma.$executeRawUnsafe(sql);
      }
    })().catch((err) => {
      extTablesReadyPromise = null;
      throw err;
    });
  }
  await extTablesReadyPromise;
}

export async function generateUniqueExtClientId(): Promise<string> {
  await ensureExtensionTables();
  for (let i = 0; i < 30; i++) {
    const code = crypto.randomBytes(4).toString("hex").toUpperCase();
    const id = `XOBDO-EXT-${code}`;
    const exists = await prisma.extensionLicense.findUnique({
      where: { clientId: id },
    });
    if (!exists) return id;
  }
  return `XOBDO-EXT-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
}

export async function appendExtAudit(
  event: string,
  details: {
    clientId?: string;
    licenseId?: string;
    deviceId?: string;
    [k: string]: unknown;
  }
) {
  const { clientId = "", licenseId = "", deviceId = "", ...rest } = details;
  await prisma.extensionAudit.create({
    data: {
      event,
      clientId,
      licenseId,
      deviceId,
      detailsJson: JSON.stringify(rest),
    },
  });
}

async function logExtCreditTxn(params: {
  idempotencyKey?: string;
  clientId: string;
  licenseId: string;
  deviceId?: string;
  action: string;
  amount: number;
  balanceAfter: number;
  sampleId?: string;
  format?: string;
  note?: string;
}) {
  const key =
    params.idempotencyKey ||
    `${params.action}-${crypto.randomBytes(8).toString("hex")}`;
  await prisma.extensionCreditTxn.create({
    data: {
      idempotencyKey: key,
      clientId: params.clientId,
      licenseId: params.licenseId,
      deviceId: params.deviceId || "",
      action: params.action,
      amount: params.amount,
      balanceAfter: params.balanceAfter,
      sampleId: params.sampleId || "",
      format: params.format || "",
      note: params.note || "",
    },
  });
}

export async function readExtensionState() {
  await ensureExtensionTables();
  const [licenses, refills, updates, creditTxns, audits] = await Promise.all([
    prisma.extensionLicense.findMany({ orderBy: { issuedAt: "desc" } }),
    prisma.extensionRefill.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.extensionUpdate.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.extensionCreditTxn.findMany({ orderBy: { at: "desc" }, take: 300 }),
    prisma.extensionAudit.findMany({ orderBy: { at: "desc" }, take: 300 }),
  ]);

  return {
    product: EXT_PRODUCT_NAME,
    appId: EXT_APP_ID,
    licenses: licenses.map(serializeExtensionLicense),
    refills: refills.map((r) => ({
      ...r,
      appliedAt: r.appliedAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
    })),
    updates: updates.map((u) => ({
      ...u,
      payload: (() => {
        try {
          return JSON.parse(u.payloadJson);
        } catch {
          return {};
        }
      })(),
      redeemedAt: u.redeemedAt ? u.redeemedAt.toISOString() : null,
      createdAt: u.createdAt.toISOString(),
    })),
    creditTxns: creditTxns.map((t) => ({
      ...t,
      at: t.at.toISOString(),
    })),
    audits: audits.map((a) => ({
      id: a.id,
      event: a.event,
      clientId: a.clientId,
      licenseId: a.licenseId,
      deviceId: a.deviceId,
      at: a.at.toISOString(),
      details: (() => {
        try {
          return JSON.parse(a.detailsJson);
        } catch {
          return {};
        }
      })(),
    })),
    keysStatus: getExtensionSigningKeysStatus(),
  };
}

export async function getExtensionCustomerHistory(clientId: string) {
  await ensureExtensionTables();
  const lic = await prisma.extensionLicense.findUnique({ where: { clientId } });
  if (!lic) return null;

  const [refills, updates, creditTxns, audits] = await Promise.all([
    prisma.extensionRefill.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.extensionUpdate.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.extensionCreditTxn.findMany({
      where: { clientId },
      orderBy: { at: "desc" },
      take: 200,
    }),
    prisma.extensionAudit.findMany({
      where: { clientId },
      orderBy: { at: "desc" },
      take: 200,
    }),
  ]);

  return {
    product: EXT_PRODUCT_NAME,
    appId: EXT_APP_ID,
    customer: serializeExtensionLicense(lic),
    refills: refills.map((r) => ({
      ...r,
      appliedAt: r.appliedAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
    })),
    updates: updates.map((u) => ({
      ...u,
      redeemedAt: u.redeemedAt ? u.redeemedAt.toISOString() : null,
      createdAt: u.createdAt.toISOString(),
    })),
    creditTxns: creditTxns.map((t) => ({
      ...t,
      at: t.at.toISOString(),
    })),
    audits: audits.map((a) => ({
      id: a.id,
      event: a.event,
      clientId: a.clientId,
      licenseId: a.licenseId,
      deviceId: a.deviceId,
      at: a.at.toISOString(),
      details: (() => {
        try {
          return JSON.parse(a.detailsJson);
        } catch {
          return {};
        }
      })(),
    })),
  };
}

export async function generateExtensionLicense(body: Record<string, unknown>) {
  await ensureExtensionTables();
  const customerName = String(body.customerName || "").trim();
  const customerEmail = String(body.customerEmail || "").trim().toLowerCase();
  const contactNumber = String(body.contactNumber || "").trim();
  const deviceId = String(body.deviceId || "").trim().toLowerCase();
  const durationType = String(body.durationType || "one_month");
  const features = normalizeFeatures(body.features ?? body.subscriptionType);
  const subscriptionLabel = formatSubscriptionLabel(features);
  const creditsLifetime = Boolean(body.creditsLifetime);
  const creditsNum = creditsLifetime
    ? 0
    : Math.max(1, Math.floor(Number(body.credits || 0)));
  const notes = String(body.notes || "").trim();

  if (!customerName) throw new Error("Customer Name is required.");
  if (!customerEmail || !customerEmail.includes("@")) {
    throw new Error("Valid Customer Email is required for Splice Chrome Extension.");
  }
  if (!deviceId || !UUID_V4_RE.test(deviceId)) {
    throw new Error("Valid UUID v4 Device ID is required for Splice Chrome Extension.");
  }

  const clientId =
    String(body.clientId || "").trim() || (await generateUniqueExtClientId());
  const licenseId = `EXTLIC-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  const now = new Date();
  const exp = computeExpiry(now, durationType);

  const payload: Record<string, unknown> = {
    app_id: EXT_APP_ID,
    type: "license",
    ver: EXT_LICENSE_VERSION,
    license_id: licenseId,
    customer_id: clientId,
    customer_name: customerName,
    customer_email: customerEmail,
    customer_contact: contactNumber,
    device_id: deviceId,
    features,
    duration_type: durationType,
    duration_days: exp.days,
    lifetime: exp.lifetime,
    credits: creditsLifetime ? null : creditsNum,
    credits_lifetime: creditsLifetime,
    issued_at: now.toISOString(),
    expires_at: exp.expiresAt ? exp.expiresAt.toISOString() : null,
  };

  const licenseKey = signPayload(EXT_LICENSE_PREFIX, payload);

  const rec = await prisma.extensionLicense.create({
    data: {
      licenseId,
      clientId,
      appId: EXT_APP_ID,
      customerName,
      customerEmail,
      contactNumber,
      deviceId,
      activeDevicesJson: JSON.stringify([deviceId]),
      deviceHistoryJson: JSON.stringify([
        { deviceId, note: "Assigned at generation", at: now.toISOString() },
      ]),
      featuresJson: JSON.stringify(features),
      subscriptionLabel,
      durationType,
      durationLabel: exp.label,
      lifetime: exp.lifetime,
      creditsLifetime,
      creditsPurchased: creditsLifetime ? 0 : creditsNum,
      creditsAdded: 0,
      creditsTotal: creditsLifetime ? 0 : creditsNum,
      creditsUsed: 0,
      creditsRemaining: creditsLifetime ? 0 : creditsNum,
      status: "pending",
      licenseKey,
      notes,
      issuedAt: now,
      expiresAt: exp.expiresAt,
    },
  });

  if (!creditsLifetime && creditsNum > 0) {
    await logExtCreditTxn({
      clientId,
      licenseId,
      deviceId,
      action: "purchase",
      amount: creditsNum,
      balanceAfter: creditsNum,
      note: `Initial license allocation (${subscriptionLabel}, ${exp.label})`,
    });
  }

  await appendExtAudit("license_generated", {
    clientId,
    licenseId,
    deviceId,
    customerName,
    customerEmail,
    subscriptionLabel,
    credits: creditsLifetime ? "Lifetime" : creditsNum,
    durationLabel: exp.label,
  });

  return { record: serializeExtensionLicense(rec), licenseKey };
}

export async function pushExtensionLicense(body: Record<string, unknown>) {
  await ensureExtensionTables();
  const customerName = String(body.customerName || "").trim();
  const customerEmail = String(body.customerEmail || "").trim().toLowerCase();
  const contactNumber = String(body.contactNumber || "").trim();
  const deviceId = String(body.deviceId || "").trim().toLowerCase();
  const durationType = String(body.durationType || "one_month");
  const features = normalizeFeatures(body.features ?? body.subscriptionType);
  const subscriptionLabel = formatSubscriptionLabel(features);
  const creditsLifetime = Boolean(body.creditsLifetime);
  const creditsNum = creditsLifetime
    ? 0
    : Math.max(0, Math.floor(Number(body.credits || 0)));
  const notes = String(body.notes || "").trim();

  if (!customerName) throw new Error("Customer Name is required.");
  if (!deviceId) throw new Error("Device ID is required for Direct Push.");

  const now = new Date();
  const exp = computeExpiry(now, durationType);

  const orConditions: Array<Record<string, string>> = [{ deviceId }];
  if (body.clientId) orConditions.push({ clientId: String(body.clientId).trim() });

  const existing = await prisma.extensionLicense.findFirst({
    where: { OR: orConditions },
  });

  if (existing) {
    const newTotal = creditsLifetime ? 0 : creditsNum;
    const prevPurchased = existing.creditsPurchased;
    const updated = await prisma.extensionLicense.update({
      where: { id: existing.id },
      data: {
        customerName,
        customerEmail: customerEmail || existing.customerEmail,
        contactNumber: contactNumber || existing.contactNumber,
        deviceId,
        activeDevicesJson: JSON.stringify([deviceId]),
        featuresJson: JSON.stringify(features),
        subscriptionLabel,
        durationType,
        durationLabel: exp.label,
        lifetime: exp.lifetime,
        creditsLifetime,
        creditsPurchased: creditsLifetime ? prevPurchased : newTotal,
        creditsAdded: existing.creditsAdded,
        creditsTotal: newTotal,
        creditsUsed: existing.creditsUsed,
        creditsRemaining: creditsLifetime
          ? 0
          : Math.max(0, newTotal - existing.creditsUsed),
        status: "active",
        activatedAt: existing.activatedAt || now,
        expiresAt: exp.expiresAt,
        lastVerifiedAt: now,
        notes: notes || existing.notes,
      },
    });

    await logExtCreditTxn({
      clientId: updated.clientId,
      licenseId: updated.licenseId,
      deviceId,
      action: "purchase",
      amount: creditsLifetime ? 0 : newTotal - existing.creditsTotal,
      balanceAfter: creditsLifetime
        ? 0
        : Math.max(0, newTotal - existing.creditsUsed),
      note: `Direct Push update (${subscriptionLabel}, ${exp.label})`,
    });

    await appendExtAudit("license_pushed_update", {
      clientId: updated.clientId,
      licenseId: updated.licenseId,
      deviceId,
      subscriptionLabel,
      credits: creditsLifetime ? "Lifetime" : newTotal,
      durationLabel: exp.label,
    });

    return { record: serializeExtensionLicense(updated), isNew: false };
  }

  const clientId =
    String(body.clientId || "").trim() || (await generateUniqueExtClientId());
  const licenseId = `EXTLIC-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

  const created = await prisma.extensionLicense.create({
    data: {
      licenseId,
      clientId,
      appId: EXT_APP_ID,
      customerName,
      customerEmail,
      contactNumber,
      deviceId,
      activeDevicesJson: JSON.stringify([deviceId]),
      deviceHistoryJson: JSON.stringify([
        { deviceId, note: "Direct Push activation", at: now.toISOString() },
      ]),
      featuresJson: JSON.stringify(features),
      subscriptionLabel,
      durationType,
      durationLabel: exp.label,
      lifetime: exp.lifetime,
      creditsLifetime,
      creditsPurchased: creditsLifetime ? 0 : creditsNum,
      creditsAdded: 0,
      creditsTotal: creditsLifetime ? 0 : creditsNum,
      creditsUsed: 0,
      creditsRemaining: creditsLifetime ? 0 : creditsNum,
      status: "active",
      notes,
      issuedAt: now,
      activatedAt: now,
      expiresAt: exp.expiresAt,
      lastVerifiedAt: now,
      redeemedAt: now,
      redeemedByDeviceId: deviceId,
    },
  });

  if (!creditsLifetime && creditsNum > 0) {
    await logExtCreditTxn({
      clientId,
      licenseId,
      deviceId,
      action: "purchase",
      amount: creditsNum,
      balanceAfter: creditsNum,
      note: `Direct Push initial allocation (${subscriptionLabel}, ${exp.label})`,
    });
  }

  await appendExtAudit("license_pushed_new", {
    clientId,
    licenseId,
    deviceId,
    customerName,
    customerEmail,
    subscriptionLabel,
    credits: creditsLifetime ? "Lifetime" : creditsNum,
    durationLabel: exp.label,
  });

  return { record: serializeExtensionLicense(created), isNew: true };
}

export async function activateExtensionLicense(params: {
  licenseKey: string;
  deviceId: string;
  email?: string;
}) {
  await ensureExtensionTables();
  const deviceId = String(params.deviceId || "").trim().toLowerCase();
  const email = String(params.email || "").trim().toLowerCase();
  if (!deviceId) throw new Error("Device ID is required.");

  const { kind, payload, normalizedKey } = verifySignedExtensionToken(
    params.licenseKey
  );
  const now = new Date();

  if (kind === "refill") {
    const refillId = String(payload.refill_id || "");
    const clientId = String(payload.customer_id || "");
    const existingRefill = await prisma.extensionRefill.findUnique({
      where: { refillId },
    });
    if (existingRefill) {
      throw new Error("This refill code has already been redeemed.");
    }
    const lic = await prisma.extensionLicense.findUnique({
      where: { clientId },
    });
    if (!lic) throw new Error("Customer license not found for refill.");
    if (lic.deviceId && lic.deviceId.toLowerCase() !== deviceId) {
      throw new Error("This refill code is bound to a different Device ID.");
    }
    if (lic.status === "revoked") {
      throw new Error("Your license is revoked and cannot be refilled.");
    }
    const creditsAdd = Math.max(0, Math.floor(Number(payload.credits_add || 0)));
    const newTotal = lic.creditsTotal + creditsAdd;
    const newRemaining = Math.max(0, newTotal - lic.creditsUsed);

    const [updated] = await prisma.$transaction([
      prisma.extensionLicense.update({
        where: { id: lic.id },
        data: {
          creditsAdded: lic.creditsAdded + creditsAdd,
          creditsTotal: newTotal,
          creditsRemaining: newRemaining,
          lastVerifiedAt: now,
        },
      }),
      prisma.extensionRefill.create({
        data: {
          refillId,
          clientId: lic.clientId,
          licenseId: lic.licenseId,
          purpose: String(payload.purpose || "Credit Refill"),
          creditsAdded: creditsAdd,
          note: "Redeemed via extension",
          appliedAt: now,
        },
      }),
    ]);

    await logExtCreditTxn({
      idempotencyKey: `refill-${refillId}`,
      clientId: lic.clientId,
      licenseId: lic.licenseId,
      deviceId,
      action: "refill",
      amount: creditsAdd,
      balanceAfter: newRemaining,
      note: `Refill code redeemed (${refillId})`,
    });

    await appendExtAudit("refill_redeemed", {
      clientId: lic.clientId,
      licenseId: lic.licenseId,
      deviceId,
      refillId,
      creditsAdded: creditsAdd,
      creditsRemaining: newRemaining,
    });

    return {
      record: serializeExtensionLicense(updated),
      kind: "refill" as const,
      creditsAdded: creditsAdd,
    };
  }

  if (kind === "update") {
    const updateId = String(payload.update_id || "");
    const clientId = String(payload.customer_id || "");
    const upg = await prisma.extensionUpdate.findUnique({ where: { updateId } });
    if (upg?.redeemedAt) {
      throw new Error("This update code has already been redeemed.");
    }
    const lic = await prisma.extensionLicense.findUnique({
      where: { clientId },
    });
    if (!lic) throw new Error("Customer license not found for update.");
    if (lic.deviceId && lic.deviceId.toLowerCase() !== deviceId) {
      throw new Error("This update code is bound to a different Device ID.");
    }

    const creditsAdd = Math.max(0, Math.floor(Number(payload.credits_add || 0)));
    const newFeatures = Array.isArray(payload.features)
      ? normalizeFeatures(payload.features)
      : null;
    const newDurationType = payload.duration_type
      ? String(payload.duration_type)
      : null;
    const exp = newDurationType ? computeExpiry(now, newDurationType) : null;

    const newTotal = lic.creditsTotal + creditsAdd;
    const newRemaining = lic.creditsLifetime
      ? 0
      : Math.max(0, newTotal - lic.creditsUsed);

    const updated = await prisma.extensionLicense.update({
      where: { id: lic.id },
      data: {
        featuresJson: newFeatures ? JSON.stringify(newFeatures) : lic.featuresJson,
        subscriptionLabel: newFeatures
          ? formatSubscriptionLabel(newFeatures)
          : lic.subscriptionLabel,
        durationType: newDurationType || lic.durationType,
        durationLabel: exp ? exp.label : lic.durationLabel,
        lifetime:
          typeof payload.lifetime === "boolean"
            ? payload.lifetime
            : exp
              ? exp.lifetime
              : lic.lifetime,
        expiresAt:
          typeof payload.lifetime === "boolean" && payload.lifetime
            ? null
            : exp
              ? exp.expiresAt
              : lic.expiresAt,
        creditsAdded: lic.creditsAdded + creditsAdd,
        creditsTotal: newTotal,
        creditsRemaining: newRemaining,
        lastVerifiedAt: now,
      },
    });

    if (upg) {
      await prisma.extensionUpdate.update({
        where: { id: upg.id },
        data: { redeemedAt: now, redeemedByDeviceId: deviceId },
      });
    }

    if (creditsAdd > 0) {
      await logExtCreditTxn({
        idempotencyKey: `update-${updateId}`,
        clientId: lic.clientId,
        licenseId: lic.licenseId,
        deviceId,
        action: "upgrade",
        amount: creditsAdd,
        balanceAfter: newRemaining,
        note: `Update code redeemed (${updateId})`,
      });
    }

    await appendExtAudit("update_redeemed", {
      clientId: lic.clientId,
      licenseId: lic.licenseId,
      deviceId,
      updateId,
      creditsAdded: creditsAdd,
    });

    return {
      record: serializeExtensionLicense(updated),
      kind: "update" as const,
      creditsAdded: creditsAdd,
    };
  }

  // Main license activation
  const licenseId = String(payload.license_id || "");
  const clientId = String(payload.customer_id || "");
  const licensedEmail = String(payload.customer_email || "").trim().toLowerCase();
  const licensedDevice = String(payload.device_id || "").trim().toLowerCase();

  if (licensedDevice && licensedDevice !== deviceId) {
    await appendExtAudit("device_id_mismatch", {
      clientId,
      licenseId,
      deviceId,
      expectedDeviceId: licensedDevice,
    });
    throw new Error("This license key is bound to a different Device ID.");
  }

  if (email && licensedEmail && licensedEmail !== email) {
    throw new Error(
      `This license belongs to ${licensedEmail}, not ${email}.`
    );
  }

  let lic = await prisma.extensionLicense.findFirst({
    where: { OR: [{ licenseId }, { clientId }] },
  });

  if (lic?.status === "revoked") {
    throw new Error("This license has been revoked by the administrator.");
  }

  if (lic?.redeemedByDeviceId && lic.redeemedByDeviceId.toLowerCase() !== deviceId) {
    throw new Error("This license has already been activated on another device.");
  }

  if (lic) {
    lic = await prisma.extensionLicense.update({
      where: { id: lic.id },
      data: {
        deviceId,
        activeDevicesJson: JSON.stringify([deviceId]),
        status: "active",
        activatedAt: lic.activatedAt || now,
        redeemedAt: lic.redeemedAt || now,
        redeemedByDeviceId: deviceId,
        lastVerifiedAt: now,
      },
    });
  } else {
    // Allow online registration of valid pre-existing offline-signed SPLICE- keys
    const features = normalizeFeatures(payload.features);
    const subscriptionLabel = formatSubscriptionLabel(features);
    const durationType = String(payload.duration_type || "one_month");
    const exp = computeExpiry(now, durationType);
    const creditsLifetime = Boolean(payload.credits_lifetime);
    const creditsNum = creditsLifetime
      ? 0
      : Math.max(0, Math.floor(Number(payload.credits || 0)));

    lic = await prisma.extensionLicense.create({
      data: {
        licenseId:
          licenseId ||
          `EXTLIC-${crypto.randomBytes(6).toString("hex").toUpperCase()}`,
        clientId: clientId || (await generateUniqueExtClientId()),
        appId: EXT_APP_ID,
        customerName: String(payload.customer_name || "Customer"),
        customerEmail: licensedEmail || email,
        contactNumber: String(payload.customer_contact || ""),
        deviceId,
        activeDevicesJson: JSON.stringify([deviceId]),
        deviceHistoryJson: JSON.stringify([
          {
            deviceId,
            note: "Activated from offline-signed key",
            at: now.toISOString(),
          },
        ]),
        featuresJson: JSON.stringify(features),
        subscriptionLabel,
        durationType,
        durationLabel: exp.label,
        lifetime: Boolean(payload.lifetime),
        creditsLifetime,
        creditsPurchased: creditsNum,
        creditsAdded: 0,
        creditsTotal: creditsNum,
        creditsUsed: 0,
        creditsRemaining: creditsNum,
        status: "active",
        licenseKey: normalizedKey,
        issuedAt: payload.issued_at ? new Date(String(payload.issued_at)) : now,
        activatedAt: now,
        expiresAt: Boolean(payload.lifetime) ? null : exp.expiresAt,
        lastVerifiedAt: now,
        redeemedAt: now,
        redeemedByDeviceId: deviceId,
      },
    });

    if (!creditsLifetime && creditsNum > 0) {
      await logExtCreditTxn({
        clientId: lic.clientId,
        licenseId: lic.licenseId,
        deviceId,
        action: "purchase",
        amount: creditsNum,
        balanceAfter: creditsNum,
        note: "Initial credits registered from signed key",
      });
    }
  }

  await appendExtAudit("license_activated", {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    deviceId,
    customerEmail: lic.customerEmail,
  });

  return {
    record: serializeExtensionLicense(lic),
    kind: "license" as const,
  };
}

export async function refillExtensionCredits(body: Record<string, unknown>) {
  await ensureExtensionTables();
  const clientId = String(body.clientId || "").trim();
  const rawAmount = Math.floor(Number(body.credits || 0));
  const mode = String(body.mode || "add").toLowerCase(); // "add" or "adjust"
  const paymentRef = String(body.paymentRef || "").trim();
  const note = String(body.note || "").trim();

  if (mode === "add" && rawAmount <= 0) {
    throw new Error("Credit amount to add must be greater than 0.");
  }
  if (mode === "adjust" && rawAmount === 0) {
    throw new Error("Adjustment amount cannot be 0.");
  }

  const lic = await prisma.extensionLicense.findUnique({ where: { clientId } });
  if (!lic) throw new Error("Customer license not found.");

  const refillId = `EXTREF-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  const now = new Date();
  const creditsTotal = Math.max(0, lic.creditsTotal + rawAmount);
  const creditsRemaining = Math.max(0, creditsTotal - lic.creditsUsed);
  const creditsAdded =
    rawAmount > 0 ? lic.creditsAdded + rawAmount : lic.creditsAdded;

  const [updated] = await prisma.$transaction([
    prisma.extensionLicense.update({
      where: { id: lic.id },
      data: {
        creditsLifetime: false,
        creditsAdded,
        creditsTotal,
        creditsRemaining,
      },
    }),
    prisma.extensionRefill.create({
      data: {
        refillId,
        clientId: lic.clientId,
        licenseId: lic.licenseId,
        purpose: mode === "adjust" ? "Credit Adjustment" : "Credit Refill",
        creditsAdded: rawAmount,
        paymentRef,
        note,
        appliedAt: now,
      },
    }),
  ]);

  await logExtCreditTxn({
    idempotencyKey: `admin-${refillId}`,
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    deviceId: lic.deviceId,
    action: mode === "adjust" ? "adjustment" : "refill",
    amount: rawAmount,
    balanceAfter: creditsRemaining,
    note: note || (mode === "adjust" ? "Admin credit adjustment" : `Admin credit refill${paymentRef ? ` (${paymentRef})` : ""}`),
  });

  await appendExtAudit(mode === "adjust" ? "credits_adjusted" : "credits_refilled", {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    deviceId: lic.deviceId,
    amount: rawAmount,
    paymentRef,
    creditsRemaining,
  });

  return { record: serializeExtensionLicense(updated), refillId };
}

export async function generateExtensionUpgrade(body: Record<string, unknown>) {
  await ensureExtensionTables();
  const clientId = String(body.clientId || "").trim();
  const lic = await prisma.extensionLicense.findUnique({ where: { clientId } });
  if (!lic) throw new Error("Customer license not found.");

  const updateId = `EXTUPG-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  const features = body.features ? normalizeFeatures(body.features) : null;
  const creditsAdd = Math.max(0, Math.floor(Number(body.credits || 0)));
  const durationType = body.durationType ? String(body.durationType) : null;
  const exp = durationType ? computeExpiry(new Date(), durationType) : null;
  const purpose = String(body.purpose || "Authorized License Update").trim();

  const payload: Record<string, unknown> = {
    app_id: EXT_APP_ID,
    type: "update",
    ver: EXT_LICENSE_VERSION,
    update_id: updateId,
    customer_id: lic.clientId,
    customer_email: lic.customerEmail,
    parent_license_id: lic.licenseId,
    device_id: String(body.deviceId || lic.deviceId || "").trim().toLowerCase(),
    purpose,
    credits_add: creditsAdd,
    ...(features ? { features } : {}),
    ...(durationType && exp
      ? {
          duration_type: durationType,
          duration_days: exp.days,
          lifetime: exp.lifetime,
        }
      : {}),
    issued_at: new Date().toISOString(),
  };

  const updateKey = signPayload(EXT_UPDATE_PREFIX, payload);
  await prisma.extensionUpdate.create({
    data: {
      updateId,
      clientId: lic.clientId,
      licenseId: lic.licenseId,
      deviceId: String(payload.device_id || ""),
      purpose,
      creditsAdd,
      featuresJson: features ? JSON.stringify(features) : null,
      durationType,
      durationLabel: exp ? exp.label : null,
      lifetime: exp ? exp.lifetime : null,
      updateKey,
      payloadJson: JSON.stringify(payload),
    },
  });

  await appendExtAudit("upgrade_generated", {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    deviceId: String(payload.device_id || ""),
    updateId,
    creditsAdd,
    features,
    durationType,
  });

  return { updateKey, updateId, record: serializeExtensionLicense(lic) };
}

export async function pushExtensionUpgrade(body: Record<string, unknown>) {
  await ensureExtensionTables();
  const clientId = String(body.clientId || "").trim();
  const lic = await prisma.extensionLicense.findUnique({ where: { clientId } });
  if (!lic) throw new Error("Customer license not found.");

  const features = body.features
    ? normalizeFeatures(body.features)
    : normalizeFeatures(JSON.parse(lic.featuresJson || '["mp3"]'));
  const subscriptionLabel = formatSubscriptionLabel(features);
  const creditsLifetime =
    body.creditsLifetime !== undefined
      ? Boolean(body.creditsLifetime)
      : lic.creditsLifetime;
  const extraCredits = Math.max(0, Math.floor(Number(body.credits || 0)));
  const newDurationType = String(body.durationType || "").trim();
  const newDeviceId = String(body.deviceId || lic.deviceId || "")
    .trim()
    .toLowerCase();

  let creditsTotal = lic.creditsTotal;
  let creditsAdded = lic.creditsAdded;
  const creditsUsed = lic.creditsUsed;
  let creditsRemaining = lic.creditsRemaining;

  if (creditsLifetime) {
    creditsTotal = 0;
    creditsRemaining = 0;
  } else if (extraCredits > 0) {
    creditsTotal = lic.creditsTotal + extraCredits;
    creditsAdded = lic.creditsAdded + extraCredits;
    creditsRemaining = Math.max(0, creditsTotal - creditsUsed);
  } else {
    creditsRemaining = Math.max(0, creditsTotal - creditsUsed);
  }

  let durationType = lic.durationType;
  let durationLabel = lic.durationLabel;
  let lifetime = lic.lifetime;
  let expiresAt = lic.expiresAt;
  if (
    newDurationType &&
    EXT_DURATIONS[newDurationType] &&
    newDurationType !== lic.durationType
  ) {
    const exp = computeExpiry(new Date(), newDurationType);
    durationType = newDurationType;
    durationLabel = exp.label;
    lifetime = exp.lifetime;
    expiresAt = exp.expiresAt;
  }

  const updated = await prisma.extensionLicense.update({
    where: { id: lic.id },
    data: {
      featuresJson: JSON.stringify(features),
      subscriptionLabel,
      creditsLifetime,
      creditsAdded,
      creditsTotal,
      creditsUsed,
      creditsRemaining,
      durationType,
      durationLabel,
      lifetime,
      expiresAt,
      deviceId: newDeviceId,
      activeDevicesJson: JSON.stringify(newDeviceId ? [newDeviceId] : []),
    },
  });

  if (!creditsLifetime && extraCredits > 0) {
    await logExtCreditTxn({
      clientId: lic.clientId,
      licenseId: lic.licenseId,
      deviceId: newDeviceId,
      action: "upgrade",
      amount: extraCredits,
      balanceAfter: creditsRemaining,
      note: `Direct Push upgrade (${subscriptionLabel}, ${durationLabel})`,
    });
  }

  await appendExtAudit("upgrade_pushed", {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    deviceId: newDeviceId,
    subscriptionLabel,
    creditsLifetime,
    extraCredits,
    creditsRemaining,
    durationLabel,
  });

  return { record: serializeExtensionLicense(updated) };
}

export async function setExtensionLicenseStatus(
  clientId: string,
  action: "revoke" | "reactivate" | "deauthorize"
) {
  await ensureExtensionTables();
  const lic = await prisma.extensionLicense.findUnique({ where: { clientId } });
  if (!lic) throw new Error("Customer license not found.");

  const data =
    action === "revoke"
      ? { status: "revoked" }
      : action === "reactivate"
        ? { status: "active" }
        : { deviceId: "", activeDevicesJson: "[]" };

  const updated = await prisma.extensionLicense.update({
    where: { id: lic.id },
    data,
  });

  await appendExtAudit(`license_${action}`, {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    deviceId: updated.deviceId,
    creditsRemaining: updated.creditsRemaining,
  });

  return { record: serializeExtensionLicense(updated) };
}

export async function syncExtensionStatus(params: {
  clientId?: string;
  licenseId?: string;
  deviceId?: string;
  email?: string;
  creditsUsed?: number;
}) {
  await ensureExtensionTables();
  const clientId = String(params.clientId || "").trim();
  const licenseId = String(params.licenseId || "").trim();
  const deviceId = String(params.deviceId || "").trim().toLowerCase();
  const email = String(params.email || "").trim().toLowerCase();

  let lic = null;
  if (licenseId) {
    lic = await prisma.extensionLicense.findUnique({ where: { licenseId } });
  }
  if (!lic && clientId) {
    lic = await prisma.extensionLicense.findUnique({ where: { clientId } });
  }
  if (!lic && deviceId) {
    lic = await prisma.extensionLicense.findFirst({ where: { deviceId } });
  }
  if (!lic && email && deviceId) {
    lic = await prisma.extensionLicense.findFirst({
      where: { customerEmail: email, deviceId },
    });
  }

  if (!lic) return { found: false };

  const now = new Date();
  let creditsUsed = lic.creditsUsed;
  if (
    typeof params.creditsUsed === "number" &&
    Number.isFinite(params.creditsUsed) &&
    params.creditsUsed > lic.creditsUsed
  ) {
    creditsUsed = Math.floor(params.creditsUsed);
  }
  const creditsRemaining = lic.creditsLifetime
    ? 0
    : Math.max(0, lic.creditsTotal - creditsUsed);

  const updated = await prisma.extensionLicense.update({
    where: { id: lic.id },
    data: {
      lastVerifiedAt: now,
      creditsUsed,
      creditsRemaining,
    },
  });

  let activeDevices: string[] = [];
  try {
    activeDevices = JSON.parse(updated.activeDevicesJson || "[]");
  } catch {}
  const deviceAuthorized =
    !deviceId ||
    activeDevices.length === 0 ||
    activeDevices.map((d) => d.toLowerCase()).includes(deviceId);

  return {
    found: true,
    revoked: updated.status === "revoked",
    deviceAuthorized,
    record: serializeExtensionLicense(updated),
  };
}

export async function consumeExtensionCredit(params: {
  clientId?: string;
  licenseId?: string;
  deviceId?: string;
  sampleId?: string;
  format?: string;
  idempotencyKey: string;
}) {
  await ensureExtensionTables();
  const idempotencyKey = String(params.idempotencyKey || "").trim();
  if (!idempotencyKey) throw new Error("Missing idempotencyKey.");

  const existingTxn = await prisma.extensionCreditTxn.findUnique({
    where: { idempotencyKey },
  });

  let lic = null;
  if (params.licenseId) {
    lic = await prisma.extensionLicense.findUnique({
      where: { licenseId: params.licenseId },
    });
  }
  if (!lic && params.clientId) {
    lic = await prisma.extensionLicense.findUnique({
      where: { clientId: params.clientId },
    });
  }
  if (!lic && params.deviceId) {
    lic = await prisma.extensionLicense.findFirst({
      where: { deviceId: params.deviceId.toLowerCase() },
    });
  }
  if (!lic) return { found: false, deducted: false };

  if (existingTxn) {
    return {
      found: true,
      deducted: false,
      duplicate: true,
      record: serializeExtensionLicense(lic),
    };
  }

  const effective = computeEffectiveExtStatus(lic);
  if (effective !== "active") {
    throw new Error(`License is ${effective}.`);
  }

  const now = new Date();
  if (lic.creditsLifetime) {
    await prisma.$transaction([
      prisma.extensionLicense.update({
        where: { id: lic.id },
        data: {
          creditsUsed: lic.creditsUsed + 1,
          lastCreditUsageAt: now,
          lastVerifiedAt: now,
        },
      }),
      prisma.extensionCreditTxn.create({
        data: {
          idempotencyKey,
          clientId: lic.clientId,
          licenseId: lic.licenseId,
          deviceId: (params.deviceId || lic.deviceId).toLowerCase(),
          action: "download",
          amount: 0,
          balanceAfter: 0,
          sampleId: params.sampleId || "",
          format: params.format || "",
          note: "Unlimited credits download",
          at: now,
        },
      }),
    ]);
    const refreshed = await prisma.extensionLicense.findUnique({
      where: { id: lic.id },
    });
    return {
      found: true,
      deducted: false,
      record: serializeExtensionLicense(refreshed || lic),
    };
  }

  if (lic.creditsRemaining < 1) {
    throw new Error("Insufficient credits remaining.");
  }

  const creditsUsed = lic.creditsUsed + 1;
  const creditsRemaining = Math.max(0, lic.creditsTotal - creditsUsed);

  const [updated] = await prisma.$transaction([
    prisma.extensionLicense.update({
      where: { id: lic.id },
      data: {
        creditsUsed,
        creditsRemaining,
        lastCreditUsageAt: now,
        lastVerifiedAt: now,
      },
    }),
    prisma.extensionCreditTxn.create({
      data: {
        idempotencyKey,
        clientId: lic.clientId,
        licenseId: lic.licenseId,
        deviceId: (params.deviceId || lic.deviceId).toLowerCase(),
        action: "download",
        amount: -1,
        balanceAfter: creditsRemaining,
        sampleId: params.sampleId || "",
        format: params.format || "",
        note: `Sample download (${(params.format || "wav").toUpperCase()})`,
        at: now,
      },
    }),
  ]);

  await appendExtAudit("credits_deducted", {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    deviceId: (params.deviceId || lic.deviceId).toLowerCase(),
    sampleId: params.sampleId || "",
    format: params.format || "",
    creditsRemaining,
  });

  return {
    found: true,
    deducted: true,
    record: serializeExtensionLicense(updated),
  };
}

export async function refundExtensionCredit(params: {
  clientId?: string;
  licenseId?: string;
  deviceId?: string;
  idempotencyKey: string;
}) {
  await ensureExtensionTables();
  const key = String(params.idempotencyKey || "").trim();
  if (!key) throw new Error("Missing idempotencyKey.");

  const refundKey = `refund-${key}`;
  const alreadyRefunded = await prisma.extensionCreditTxn.findUnique({
    where: { idempotencyKey: refundKey },
  });
  if (alreadyRefunded) {
    return { refunded: false, duplicate: true };
  }

  const origTxn = await prisma.extensionCreditTxn.findUnique({
    where: { idempotencyKey: key },
  });
  if (!origTxn || origTxn.amount >= 0) {
    return { refunded: false };
  }

  const lic = await prisma.extensionLicense.findUnique({
    where: { licenseId: origTxn.licenseId },
  });
  if (!lic) return { refunded: false };

  const creditsUsed = Math.max(0, lic.creditsUsed - 1);
  const creditsRemaining = lic.creditsLifetime
    ? 0
    : Math.max(0, lic.creditsTotal - creditsUsed);

  const [updated] = await prisma.$transaction([
    prisma.extensionLicense.update({
      where: { id: lic.id },
      data: { creditsUsed, creditsRemaining },
    }),
    prisma.extensionCreditTxn.create({
      data: {
        idempotencyKey: refundKey,
        clientId: lic.clientId,
        licenseId: lic.licenseId,
        deviceId: (params.deviceId || lic.deviceId).toLowerCase(),
        action: "refund",
        amount: 1,
        balanceAfter: creditsRemaining,
        sampleId: origTxn.sampleId,
        format: origTxn.format,
        note: "Download interrupted — credit refunded",
      },
    }),
  ]);

  await appendExtAudit("credits_refunded", {
    clientId: lic.clientId,
    licenseId: lic.licenseId,
    deviceId: lic.deviceId,
    creditsRemaining,
  });

  return { refunded: true, record: serializeExtensionLicense(updated) };
}

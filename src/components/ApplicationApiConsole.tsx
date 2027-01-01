"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  History,
  KeyRound,
  Layers,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  Zap,
} from "lucide-react";

type AppProductKey = "desktop" | "extension";

interface DesktopLicenseRow {
  id: string;
  licenseId: string;
  clientId: string;
  productName?: string;
  customerName: string;
  customerEmail: string;
  contactNumber: string;
  machineId: string;
  audioFormat: "mp3" | "wav";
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
  effectiveStatus: "active" | "pending" | "expired" | "revoked";
  licenseKey: string;
  issuedAt: string;
  activatedAt: string | null;
  expiresAt: string | null;
  lastVerifiedAt?: string | null;
  lastCreditUsageAt?: string | null;
}

interface ExtensionLicenseRow {
  id: string;
  licenseId: string;
  clientId: string;
  appId: string;
  productName?: string;
  customerName: string;
  customerEmail: string;
  contactNumber: string;
  deviceId: string;
  features: string[];
  allowMp3: boolean;
  allowWav: boolean;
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
  effectiveStatus: "active" | "pending" | "expired" | "revoked";
  licenseKey: string;
  issuedAt: string;
  activatedAt: string | null;
  expiresAt: string | null;
  lastVerifiedAt: string | null;
  lastCreditUsageAt: string | null;
}

interface AuditRow {
  id: string;
  event: string;
  clientId: string;
  licenseId?: string;
  machineId?: string;
  deviceId?: string;
  at: string;
  details: Record<string, unknown>;
}

interface CustomerHistoryPayload {
  product: string;
  appId: string;
  customer: DesktopLicenseRow | ExtensionLicenseRow;
  refills: Array<{
    id: string;
    refillId?: string;
    purpose?: string;
    creditsAdded: number;
    paymentRef?: string;
    note?: string;
    createdAt: string;
  }>;
  upgrades: Array<{
    id: string;
    upgradeId?: string;
    updateId?: string;
    purpose?: string;
    creditsAdd?: number;
    redeemedAt: string | null;
    createdAt: string;
  }>;
  creditTxns: Array<{
    id: string;
    action: string;
    amount?: number;
    balanceAfter?: number;
    sampleUuid?: string;
    sampleId?: string;
    format?: string;
    deducted?: boolean;
    note?: string;
    at: string;
  }>;
  audits: AuditRow[];
}

const DESKTOP_DURATIONS = [
  { key: "one_week", label: "1 Week" },
  { key: "two_weeks", label: "2 Weeks" },
  { key: "one_month", label: "1 Month" },
  { key: "two_months", label: "2 Months" },
  { key: "three_months", label: "3 Months" },
  { key: "six_months", label: "6 Months" },
  { key: "one_year", label: "1 Year" },
  { key: "two_years", label: "2 Years" },
  { key: "three_years", label: "3 Years" },
  { key: "lifetime", label: "Lifetime" },
];

const EXT_DURATIONS = [
  { key: "one_week", label: "1 Week" },
  { key: "one_month", label: "1 Month" },
  { key: "two_months", label: "2 Months" },
  { key: "three_months", label: "3 Months" },
  { key: "four_months", label: "4 Months" },
  { key: "five_months", label: "5 Months" },
  { key: "six_months", label: "6 Months" },
  { key: "one_year", label: "1 Year" },
  { key: "two_years", label: "2 Years" },
  { key: "three_years", label: "3 Years" },
  { key: "lifetime", label: "Lifetime" },
  { key: "never_expire", label: "Never Expire" },
];

function fmtDate(val?: string | null) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
}

function statusBadgeClasses(status: string) {
  if (status === "active") return "bg-emerald-500/20 text-emerald-300 border-emerald-500/30";
  if (status === "revoked") return "bg-rose-500/20 text-rose-300 border-rose-500/30";
  if (status === "expired") return "bg-orange-500/20 text-orange-300 border-orange-500/30";
  return "bg-amber-500/20 text-amber-300 border-amber-500/30";
}

export function ApplicationApiConsole({ userRole }: { userRole: string }) {
  const [selectedApp, setSelectedApp] = useState<AppProductKey>("desktop");
  const [tab, setTab] = useState<"generator" | "upgrade" | "customers" | "audit">("customers");

  // Desktop state
  const [desktopLicenses, setDesktopLicenses] = useState<DesktopLicenseRow[]>([]);
  const [desktopAudits, setDesktopAudits] = useState<AuditRow[]>([]);
  const [desktopKeysConfigured, setDesktopKeysConfigured] = useState(true);

  // Extension state
  const [extLicenses, setExtLicenses] = useState<ExtensionLicenseRow[]>([]);
  const [extAudits, setExtAudits] = useState<AuditRow[]>([]);
  const [extKeysConfigured, setExtKeysConfigured] = useState(true);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [generatedKey, setGeneratedKey] = useState("");
  const [copied, setCopied] = useState(false);

  // Desktop generator state
  const [genClientId, setGenClientId] = useState("");
  const [genName, setGenName] = useState("");
  const [genEmail, setGenEmail] = useState("");
  const [genContact, setGenContact] = useState("");
  const [genMachineId, setGenMachineId] = useState("");
  const [genDuration, setGenDuration] = useState("one_month");
  const [genEntirePack, setGenEntirePack] = useState(false);
  const [genFormat, setGenFormat] = useState<"mp3" | "wav">("mp3");
  const [genCredits, setGenCredits] = useState("500");
  const [genUnlimited, setGenUnlimited] = useState(false);

  // Extension generator state
  const [extGenClientId, setExtGenClientId] = useState("");
  const [extGenName, setExtGenName] = useState("");
  const [extGenEmail, setExtGenEmail] = useState("");
  const [extGenContact, setExtGenContact] = useState("");
  const [extGenDeviceId, setExtGenDeviceId] = useState("");
  const [extGenDuration, setExtGenDuration] = useState("one_month");
  const [extGenMp3, setExtGenMp3] = useState(true);
  const [extGenWav, setExtGenWav] = useState(true);
  const [extGenCredits, setExtGenCredits] = useState("500");
  const [extGenCreditsLifetime, setExtGenCreditsLifetime] = useState(false);

  // Desktop upgrade state
  const [upgClientId, setUpgClientId] = useState("");
  const [upgFormat, setUpgFormat] = useState<"mp3" | "wav">("mp3");
  const [upgCredits, setUpgCredits] = useState("0");
  const [upgUnlimited, setUpgUnlimited] = useState(false);
  const [upgEntirePack, setUpgEntirePack] = useState(false);
  const [upgDuration, setUpgDuration] = useState("");
  const [upgMachineId, setUpgMachineId] = useState("");

  // Extension upgrade state
  const [extUpgClientId, setExtUpgClientId] = useState("");
  const [extUpgMp3, setExtUpgMp3] = useState(true);
  const [extUpgWav, setExtUpgWav] = useState(false);
  const [extUpgCredits, setExtUpgCredits] = useState("0");
  const [extUpgCreditsLifetime, setExtUpgCreditsLifetime] = useState(false);
  const [extUpgDuration, setExtUpgDuration] = useState("");
  const [extUpgDeviceId, setExtUpgDeviceId] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "pending" | "expired" | "revoked">("all");

  // Customer History Modal
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyData, setHistoryData] = useState<CustomerHistoryPayload | null>(null);
  const [creditAdjustAmt, setCreditAdjustAmt] = useState("100");
  const [creditAdjustNote, setCreditAdjustNote] = useState("");
  const [creditAdjustRef, setCreditAdjustRef] = useState("");
  const [creditAdjustBusy, setCreditAdjustBusy] = useState(false);

  const loadState = useCallback(async (app: AppProductKey = selectedApp) => {
    setLoading(true);
    try {
      const endpoint = app === "desktop" ? "/api/desktop/state" : "/api/extension/state";
      const resp = await fetch(endpoint, { cache: "no-store" });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || "Failed to load licensing state.");
      }
      if (app === "desktop") {
        setDesktopLicenses(data.licenses || []);
        setDesktopAudits(data.audits || []);
        setDesktopKeysConfigured(Boolean(data.keysStatus?.configured));
      } else {
        setExtLicenses(data.licenses || []);
        setExtAudits(data.audits || []);
        setExtKeysConfigured(Boolean(data.keysStatus?.configured));
      }
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed to load state." });
    } finally {
      setLoading(false);
    }
  }, [selectedApp]);

  const fetchNextClientId = useCallback(async (app: AppProductKey = selectedApp) => {
    try {
      const endpoint =
        app === "desktop"
          ? "/api/desktop/next-customer-id"
          : "/api/extension/next-customer-id";
      const resp = await fetch(endpoint, { cache: "no-store" });
      const data = await resp.json();
      if (data.ok && data.clientId) {
        if (app === "desktop") setGenClientId(data.clientId);
        else setExtGenClientId(data.clientId);
      }
    } catch {}
  }, [selectedApp]);

  useEffect(() => {
    setMsg(null);
    setGeneratedKey("");
    setSearch("");
    setStatusFilter("all");
    loadState(selectedApp);
    fetchNextClientId(selectedApp);
  }, [selectedApp, loadState, fetchNextClientId]);

  const openCustomerHistory = async (clientId: string) => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    setHistoryData(null);
    try {
      const base = selectedApp === "desktop" ? "/api/desktop/clients" : "/api/extension/clients";
      const resp = await fetch(`${base}/${encodeURIComponent(clientId)}`, { cache: "no-store" });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || "Failed to load customer history.");
      }
      setHistoryData(data);
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed to load history." });
      setHistoryOpen(false);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleAdjustCredits = async (mode: "add" | "adjust") => {
    if (!historyData) return;
    const amt = Math.floor(Number(creditAdjustAmt || 0));
    if (!amt) return;
    setCreditAdjustBusy(true);
    setMsg(null);
    try {
      const endpoint =
        selectedApp === "desktop" ? "/api/desktop/refill" : "/api/extension/refill";
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: historyData.customer.clientId,
          credits: amt,
          mode,
          paymentRef: creditAdjustRef,
          note: creditAdjustNote,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "Credit update failed.");
      setCreditAdjustNote("");
      setCreditAdjustRef("");
      setMsg({
        kind: "ok",
        text: `Credits updated for ${historyData.customer.clientId} (${amt > 0 ? `+${amt}` : amt}).`,
      });
      await loadState(selectedApp);
      await openCustomerHistory(historyData.customer.clientId);
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Credit update failed." });
    } finally {
      setCreditAdjustBusy(false);
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSelectDesktopUpgrade = (clientId: string) => {
    setUpgClientId(clientId);
    const lic = desktopLicenses.find((l) => l.clientId === clientId);
    if (lic) {
      setUpgFormat(lic.audioFormat);
      setUpgUnlimited(lic.unlimitedCredits);
      setUpgEntirePack(lic.entirePackDownload);
      setUpgDuration(lic.durationType);
      setUpgMachineId(lic.machineId || "");
      setUpgCredits("0");
    }
  };

  const handleSelectExtUpgrade = (clientId: string) => {
    setExtUpgClientId(clientId);
    const lic = extLicenses.find((l) => l.clientId === clientId);
    if (lic) {
      setExtUpgMp3(lic.allowMp3);
      setExtUpgWav(lic.allowWav);
      setExtUpgCreditsLifetime(lic.creditsLifetime);
      setExtUpgDuration(lic.durationType);
      setExtUpgDeviceId(lic.deviceId || "");
      setExtUpgCredits("0");
    }
  };

  const submitDesktopGenerator = async (mode: "generate" | "push") => {
    if (mode === "push") {
      const ok = window.confirm(
        `Direct Push activation (Splice Desktop)?\nCustomer: ${genClientId}\nMachine ID: ${genMachineId || "(required)"}\nFormat: ${genFormat.toUpperCase()}\nCredits: ${genUnlimited ? "Unlimited" : genCredits}`
      );
      if (!ok) return;
    }
    setBusy(true);
    setMsg(null);
    setGeneratedKey("");
    try {
      const resp = await fetch(
        mode === "generate" ? "/api/desktop/generate" : "/api/desktop/push",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: genClientId,
            customerName: genName,
            customerEmail: genEmail,
            contactNumber: genContact,
            machineId: genMachineId,
            durationType: genDuration,
            entirePackDownload: genEntirePack,
            audioFormat: genFormat,
            credits: Number(genCredits || 0),
            unlimitedCredits: genUnlimited,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "Operation failed.");
      if (data.licenseKey) setGeneratedKey(data.licenseKey);
      setMsg({
        kind: "ok",
        text:
          mode === "generate"
            ? `Desktop license generated for ${data.record.clientId}.`
            : `Desktop license directly pushed & activated on ${data.record.machineId}!`,
      });
      await loadState("desktop");
      await fetchNextClientId("desktop");
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed." });
    } finally {
      setBusy(false);
    }
  };

  const submitExtGenerator = async (mode: "generate" | "push") => {
    const features = [
      ...(extGenMp3 ? ["mp3"] : []),
      ...(extGenWav ? ["wav"] : []),
    ];
    if (features.length === 0) {
      setMsg({ kind: "err", text: "Select at least one format (MP3 or WAV)." });
      return;
    }
    if (mode === "push") {
      const ok = window.confirm(
        `Direct Push activation (Splice Chrome Extension)?\nCustomer: ${extGenClientId}\nDevice ID: ${extGenDeviceId || "(required)"}\nFormats: ${features.join(" + ").toUpperCase()}\nCredits: ${extGenCreditsLifetime ? "Lifetime Unlimited" : extGenCredits}`
      );
      if (!ok) return;
    }
    setBusy(true);
    setMsg(null);
    setGeneratedKey("");
    try {
      const resp = await fetch(
        mode === "generate" ? "/api/extension/generate" : "/api/extension/push",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: extGenClientId,
            customerName: extGenName,
            customerEmail: extGenEmail,
            contactNumber: extGenContact,
            deviceId: extGenDeviceId,
            durationType: extGenDuration,
            features,
            credits: Number(extGenCredits || 0),
            creditsLifetime: extGenCreditsLifetime,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "Operation failed.");
      if (data.licenseKey) setGeneratedKey(data.licenseKey);
      setMsg({
        kind: "ok",
        text:
          mode === "generate"
            ? `Chrome Extension license generated for ${data.record.clientId}.`
            : `Chrome Extension license directly pushed & activated on ${data.record.deviceId}!`,
      });
      await loadState("extension");
      await fetchNextClientId("extension");
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed." });
    } finally {
      setBusy(false);
    }
  };

  const submitDesktopUpgrade = async (mode: "generate" | "push") => {
    if (!upgClientId) {
      setMsg({ kind: "err", text: "Select a Customer ID first." });
      return;
    }
    if (mode === "push") {
      if (
        !window.confirm(
          `Direct Push upgrade?\nCustomer: ${upgClientId}\nFormat: ${upgFormat.toUpperCase()}\nCredits: ${upgUnlimited ? "Unlimited" : upgCredits}`
        )
      ) {
        return;
      }
    }
    setBusy(true);
    setMsg(null);
    setGeneratedKey("");
    try {
      const resp = await fetch(
        mode === "generate"
          ? "/api/desktop/upgrade/generate"
          : "/api/desktop/upgrade/push",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: upgClientId,
            audioFormat: upgFormat,
            credits: Number(upgCredits || 0),
            unlimitedCredits: upgUnlimited,
            entirePackDownload: upgEntirePack,
            durationType: upgDuration,
            machineId: upgMachineId,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "Upgrade failed.");
      if (data.upgradeKey) setGeneratedKey(data.upgradeKey);
      setMsg({
        kind: "ok",
        text:
          mode === "generate"
            ? `Upgrade key generated for ${upgClientId}.`
            : `Upgrade pushed directly to ${upgClientId}!`,
      });
      await loadState("desktop");
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed." });
    } finally {
      setBusy(false);
    }
  };

  const submitExtUpgrade = async (mode: "generate" | "push") => {
    if (!extUpgClientId) {
      setMsg({ kind: "err", text: "Select a Customer ID first." });
      return;
    }
    const features = [
      ...(extUpgMp3 ? ["mp3"] : []),
      ...(extUpgWav ? ["wav"] : []),
    ];
    if (features.length === 0) {
      setMsg({ kind: "err", text: "Select at least one format (MP3 or WAV)." });
      return;
    }
    if (mode === "push") {
      if (
        !window.confirm(
          `Direct Push upgrade (Chrome Extension)?\nCustomer: ${extUpgClientId}\nFormats: ${features.join(" + ").toUpperCase()}\nCredits to add: ${extUpgCreditsLifetime ? "Lifetime Unlimited" : extUpgCredits}`
        )
      ) {
        return;
      }
    }
    setBusy(true);
    setMsg(null);
    setGeneratedKey("");
    try {
      const resp = await fetch(
        mode === "generate"
          ? "/api/extension/upgrade/generate"
          : "/api/extension/upgrade/push",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: extUpgClientId,
            features,
            credits: Number(extUpgCredits || 0),
            creditsLifetime: extUpgCreditsLifetime,
            durationType: extUpgDuration,
            deviceId: extUpgDeviceId,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "Upgrade failed.");
      if (data.updateKey) setGeneratedKey(data.updateKey);
      setMsg({
        kind: "ok",
        text:
          mode === "generate"
            ? `Extension update key generated for ${extUpgClientId}.`
            : `Extension upgrade pushed directly to ${extUpgClientId}!`,
      });
      await loadState("extension");
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed." });
    } finally {
      setBusy(false);
    }
  };

  const runClientAction = async (
    clientId: string,
    action: "revoke" | "reactivate" | "deauthorize"
  ) => {
    if (!window.confirm(`Confirm ${action} for ${clientId}?`)) return;
    const base = selectedApp === "desktop" ? "/api/desktop/clients" : "/api/extension/clients";
    try {
      const resp = await fetch(`${base}/${encodeURIComponent(clientId)}/${action}`, {
        method: "POST",
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "Action failed.");
      setMsg({ kind: "ok", text: `${action.toUpperCase()} completed for ${clientId}.` });
      await loadState(selectedApp);
      if (historyOpen && historyData?.customer.clientId === clientId) {
        await openCustomerHistory(clientId);
      }
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed." });
    }
  };

  const deleteClient = async (clientId: string) => {
    if (!window.confirm(`Permanently delete license record ${clientId}?`)) return;
    const base = selectedApp === "desktop" ? "/api/desktop/clients" : "/api/extension/clients";
    try {
      const resp = await fetch(`${base}/${encodeURIComponent(clientId)}`, {
        method: "DELETE",
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "Delete failed.");
      setMsg({ kind: "ok", text: `Deleted ${clientId}.` });
      if (historyOpen && historyData?.customer.clientId === clientId) {
        setHistoryOpen(false);
      }
      await loadState(selectedApp);
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed." });
    }
  };

  const activeLicenses = selectedApp === "desktop" ? desktopLicenses : extLicenses;
  const activeAudits = selectedApp === "desktop" ? desktopAudits : extAudits;
  const activeKeysConfigured = selectedApp === "desktop" ? desktopKeysConfigured : extKeysConfigured;

  const stats = useMemo(() => {
    if (selectedApp === "desktop") {
      const total = desktopLicenses.length;
      const active = desktopLicenses.filter((l) => l.effectiveStatus === "active").length;
      const totalCredits = desktopLicenses.reduce((s, l) => s + (l.unlimitedCredits ? 0 : l.creditsTotal), 0);
      const usedCredits = desktopLicenses.reduce((s, l) => s + l.creditsUsed, 0);
      const remainingCredits = desktopLicenses.reduce((s, l) => s + (l.unlimitedCredits ? 0 : l.creditsAvailable), 0);
      return { total, active, totalCredits, usedCredits, remainingCredits };
    }
    const total = extLicenses.length;
    const active = extLicenses.filter((l) => l.effectiveStatus === "active").length;
    const totalCredits = extLicenses.reduce((s, l) => s + (l.creditsLifetime ? 0 : l.creditsTotal), 0);
    const usedCredits = extLicenses.reduce((s, l) => s + l.creditsUsed, 0);
    const remainingCredits = extLicenses.reduce((s, l) => s + (l.creditsLifetime ? 0 : l.creditsRemaining), 0);
    return { total, active, totalCredits, usedCredits, remainingCredits };
  }, [selectedApp, desktopLicenses, extLicenses]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeLicenses.filter((l) => {
      if (statusFilter !== "all" && l.effectiveStatus !== statusFilter) return false;
      if (!q) return true;
      const hwId = "machineId" in l ? l.machineId : l.deviceId;
      return (
        l.clientId.toLowerCase().includes(q) ||
        l.customerName.toLowerCase().includes(q) ||
        l.customerEmail.toLowerCase().includes(q) ||
        (hwId || "").toLowerCase().includes(q) ||
        l.licenseId.toLowerCase().includes(q)
      );
    });
  }, [activeLicenses, search, statusFilter]);

  const productDisplayName =
    selectedApp === "desktop"
      ? "Splice Desktop"
      : "Splice by Shabdo — Splice Chrome Extension";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header + Application Switching Dropdown */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#c19f62]/40 bg-[#c19f62]/10 text-[#c19f62] text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            Splice — Live Online Backend Support Admin ({userRole})
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">
            Application <span className="text-[#c19f62]">API</span>
          </h1>
          <p className="text-xs text-[#94a3b8] font-mono">
            Production Endpoint:{" "}
            {selectedApp === "desktop"
              ? "https://www.goldexmedianetwork.com/api/desktop/*"
              : "https://www.goldexmedianetwork.com/api/extension/*"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Application Switcher Dropdown */}
          <div className="relative">
            <label htmlFor="splice-app-switcher" className="sr-only">
              Select Splice Application
            </label>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#c19f62]/50 bg-black/60">
              <Layers className="w-4 h-4 text-[#c19f62] shrink-0" />
              <select
                id="splice-app-switcher"
                value={selectedApp}
                onChange={(e) => setSelectedApp(e.target.value as AppProductKey)}
                className="appearance-none bg-transparent text-white text-sm font-semibold pr-6 py-1 focus:outline-none cursor-pointer"
              >
                <option value="desktop" className="bg-[#111] text-white">
                  Splice Desktop
                </option>
                <option value="extension" className="bg-[#111] text-white">
                  Splice by Shabdo — Splice Chrome Extension
                </option>
              </select>
              <ChevronDown className="w-4 h-4 text-[#c19f62] pointer-events-none -ml-5" />
            </div>
          </div>

          <button
            onClick={() => loadState(selectedApp)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-sm text-white cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Product KPI Dashboard */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Total Customers", value: stats.total.toLocaleString(), accent: "text-white" },
          { label: "Active Subscriptions", value: stats.active.toLocaleString(), accent: "text-emerald-300" },
          { label: "Total Credits Issued", value: stats.totalCredits.toLocaleString(), accent: "text-[#c19f62]" },
          { label: "Credits Used", value: stats.usedCredits.toLocaleString(), accent: "text-amber-300" },
          { label: "Remaining Credits", value: stats.remainingCredits.toLocaleString(), accent: "text-sky-300" },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
          >
            <div className="text-[11px] uppercase tracking-wider text-[#94a3b8]">
              {card.label}
            </div>
            <div className={`text-2xl font-extrabold tabular-nums mt-1 ${card.accent}`}>
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {!activeKeysConfigured && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-start gap-3 text-sm text-amber-200">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            {selectedApp === "desktop" ? (
              <>
                Signing keys (<code className="font-mono">XOBDO_DESKTOP_PRIVATE_KEY</code> /{" "}
                <code className="font-mono">XOBDO_DESKTOP_PUBLIC_KEY</code>) are not configured on
                Vercel yet. Direct Push works now; add both keys in Vercel Environment Variables to
                sign &amp; verify license keys.
              </>
            ) : (
              <>
                Extension signing key (<code className="font-mono">XOBDO_EXTENSION_PRIVATE_KEY</code>)
                is not configured on Vercel yet. Direct Push activation, online verification, credit
                sync, refills, revocations, and customer history all work immediately! Add the
                matching Ed25519 private key in Vercel Environment Variables to also sign offline{" "}
                <code className="font-mono">SPLICE-</code> keys from the admin panel.
              </>
            )}
          </div>
        </div>
      )}

      {msg && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            msg.kind === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {msg.text}
        </div>
      )}

      {generatedKey && (
        <div className="rounded-xl border border-[#c19f62]/40 bg-[#c19f62]/10 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#c19f62]">
              Generated Signed Key ({productDisplayName})
            </span>
            <button
              onClick={() => copyText(generatedKey)}
              className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-[#c19f62] text-black font-semibold cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied" : "Copy Key"}
            </button>
          </div>
          <textarea
            readOnly
            value={generatedKey}
            rows={3}
            className="w-full rounded-lg bg-black/60 border border-white/10 p-3 font-mono text-xs text-emerald-300"
          />
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          { id: "customers", label: `Customer History (${activeLicenses.length})` },
          { id: "generator", label: "License Generator" },
          { id: "upgrade", label: "Upgrade / Refill" },
          { id: "audit", label: `Audit History (${activeAudits.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors cursor-pointer ${
              tab === t.id
                ? "bg-[#c19f62] text-black"
                : "bg-white/5 text-[#94a3b8] hover:text-white hover:bg-white/10"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ===== CUSTOMER HISTORY DASHBOARD (BOTH PRODUCTS) ===== */}
      {tab === "customers" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${selectedApp === "desktop" ? "Desktop" : "Extension"} customer ID, name, email, license, or device ID...`}
              className="flex-1 min-w-[260px] max-w-md rounded-lg bg-black/50 border border-white/10 px-4 py-2 text-sm text-white"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="expired">Expired</option>
              <option value="revoked">Revoked</option>
            </select>
            <div className="text-xs text-[#94a3b8] ml-auto">
              Showing <strong className="text-white">{filteredRows.length}</strong> of{" "}
              {activeLicenses.length} · Click any row for full history
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02]">
            <table className="w-full text-sm text-left">
              <thead className="bg-black/50 text-xs uppercase text-[#94a3b8]">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3 text-right">Total Credits</th>
                  <th className="px-4 py-3 text-right">Used</th>
                  <th className="px-4 py-3 text-right">Remaining</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredRows.map((row) => {
                  const isDesk = selectedApp === "desktop";
                  const dRow = row as DesktopLicenseRow;
                  const eRow = row as ExtensionLicenseRow;
                  const unlimited = isDesk ? dRow.unlimitedCredits : eRow.creditsLifetime;
                  const remaining = isDesk ? dRow.creditsAvailable : eRow.creditsRemaining;
                  const planLabel = isDesk
                    ? `${dRow.audioFormat.toUpperCase()} · ${dRow.durationLabel}`
                    : `${eRow.subscriptionLabel} · ${eRow.durationLabel}`;

                  return (
                    <tr
                      key={row.clientId}
                      onClick={() => openCustomerHistory(row.clientId)}
                      className="hover:bg-white/[0.05] cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white">{row.customerName}</div>
                        <div className="text-xs text-[#94a3b8]">{row.customerEmail || "—"}</div>
                        <div className="text-[11px] font-mono text-[#c19f62]">{row.clientId}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[11px] text-[#e2e8f0]">
                          {isDesk ? "Splice Desktop" : "Chrome Extension"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-white font-medium whitespace-nowrap">
                        {planLabel}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-white">
                        {unlimited ? "Unlimited" : row.creditsTotal.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-amber-300">
                        {row.creditsUsed.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-bold text-sky-300">
                        {unlimited ? "Unlimited" : remaining.toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full border text-xs font-semibold capitalize ${statusBadgeClasses(
                            row.effectiveStatus
                          )}`}
                        >
                          {row.effectiveStatus}
                        </span>
                      </td>
                      <td
                        className="px-4 py-3 text-right space-x-2 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => openCustomerHistory(row.clientId)}
                          className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded bg-[#c19f62]/15 text-[#c19f62] hover:bg-[#c19f62]/25 cursor-pointer"
                          title="View full history"
                        >
                          <History className="w-3.5 h-3.5" />
                          History
                        </button>
                        {row.effectiveStatus === "revoked" ? (
                          <button
                            onClick={() => runClientAction(row.clientId, "reactivate")}
                            className="text-xs px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 cursor-pointer"
                          >
                            Reactivate
                          </button>
                        ) : (
                          <button
                            onClick={() => runClientAction(row.clientId, "revoke")}
                            className="text-xs px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 cursor-pointer"
                          >
                            Revoke
                          </button>
                        )}
                        <button
                          onClick={() => deleteClient(row.clientId)}
                          className="inline-flex items-center p-1 rounded text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-[#94a3b8]">
                      No {selectedApp === "desktop" ? "Splice Desktop" : "Splice Chrome Extension"}{" "}
                      customer records match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===== LICENSE GENERATOR ===== */}
      {tab === "generator" && selectedApp === "desktop" && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">1. Customer ID (Auto-generated)</span>
              <input
                value={genClientId}
                onChange={(e) => setGenClientId(e.target.value)}
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-[#c19f62] font-mono"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">2. Customer Name *</span>
              <input
                value={genName}
                onChange={(e) => setGenName(e.target.value)}
                placeholder="Full Name"
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">3. Customer Email</span>
              <input
                value={genEmail}
                onChange={(e) => setGenEmail(e.target.value)}
                placeholder="customer@example.com"
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">4. Customer Contact</span>
              <input
                value={genContact}
                onChange={(e) => setGenContact(e.target.value)}
                placeholder="Phone number"
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">5. Machine ID</span>
              <input
                value={genMachineId}
                onChange={(e) => setGenMachineId(e.target.value)}
                placeholder="XOBDO-MCH-XXXXXXXXXXXX"
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white font-mono"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">6. License Duration</span>
              <select
                value={genDuration}
                onChange={(e) => setGenDuration(e.target.value)}
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
              >
                {DESKTOP_DURATIONS.map((d) => (
                  <option key={d.key} value={d.key}>{d.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">Credits</span>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  disabled={genUnlimited}
                  value={genCredits}
                  onChange={(e) => setGenCredits(e.target.value)}
                  className="flex-1 rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white disabled:opacity-40"
                />
                <label className="inline-flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={genUnlimited}
                    onChange={(e) => setGenUnlimited(e.target.checked)}
                  />
                  Unlimited
                </label>
              </div>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">7. Entire Pack Download</span>
              <div className="pt-2">
                <label className="inline-flex items-center gap-2 text-sm text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={genEntirePack}
                    onChange={(e) => setGenEntirePack(e.target.checked)}
                  />
                  Enabled
                </label>
              </div>
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs text-[#94a3b8]">8. Audio Format (Select ONE)</span>
            <div className="flex gap-3">
              {(["mp3", "wav"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setGenFormat(fmt)}
                  className={`px-6 py-2.5 rounded-xl border text-sm font-bold uppercase cursor-pointer ${
                    genFormat === fmt
                      ? "border-[#c19f62] bg-[#c19f62]/20 text-[#c19f62]"
                      : "border-white/10 bg-black/40 text-[#94a3b8]"
                  }`}
                >
                  {genFormat === fmt ? `✓ ${fmt}` : fmt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              disabled={busy}
              onClick={() => submitDesktopGenerator("generate")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              Generate License Key
            </button>
            <button
              disabled={busy}
              onClick={() => submitDesktopGenerator("push")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#c19f62] hover:bg-[#d4b375] text-black font-bold text-sm cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              Direct Push Activate
            </button>
          </div>
        </div>
      )}

      {tab === "generator" && selectedApp === "extension" && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">1. Customer ID (Auto-generated)</span>
              <input
                value={extGenClientId}
                onChange={(e) => setExtGenClientId(e.target.value)}
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-[#c19f62] font-mono"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">2. Customer Name *</span>
              <input
                value={extGenName}
                onChange={(e) => setExtGenName(e.target.value)}
                placeholder="Full Name"
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">3. Splice Account Email *</span>
              <input
                value={extGenEmail}
                onChange={(e) => setExtGenEmail(e.target.value)}
                placeholder="customer@example.com"
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">4. Customer Contact</span>
              <input
                value={extGenContact}
                onChange={(e) => setExtGenContact(e.target.value)}
                placeholder="Phone number"
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">5. Device ID (UUID v4 from Extension) *</span>
              <input
                value={extGenDeviceId}
                onChange={(e) => setExtGenDeviceId(e.target.value)}
                placeholder="xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx"
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white font-mono"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">6. License Duration</span>
              <select
                value={extGenDuration}
                onChange={(e) => setExtGenDuration(e.target.value)}
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
              >
                {EXT_DURATIONS.map((d) => (
                  <option key={d.key} value={d.key}>{d.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">7. Credits</span>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  disabled={extGenCreditsLifetime}
                  value={extGenCredits}
                  onChange={(e) => setExtGenCredits(e.target.value)}
                  className="flex-1 rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white disabled:opacity-40"
                />
                <label className="inline-flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={extGenCreditsLifetime}
                    onChange={(e) => setExtGenCreditsLifetime(e.target.checked)}
                  />
                  Lifetime Unlimited
                </label>
              </div>
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs text-[#94a3b8]">8. Allowed Formats (Select MP3, WAV, or Both)</span>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setExtGenMp3((v) => !v)}
                className={`px-6 py-2.5 rounded-xl border text-sm font-bold uppercase cursor-pointer ${
                  extGenMp3
                    ? "border-[#c19f62] bg-[#c19f62]/20 text-[#c19f62]"
                    : "border-white/10 bg-black/40 text-[#94a3b8]"
                }`}
              >
                {extGenMp3 ? "✓ MP3" : "MP3"}
              </button>
              <button
                type="button"
                onClick={() => setExtGenWav((v) => !v)}
                className={`px-6 py-2.5 rounded-xl border text-sm font-bold uppercase cursor-pointer ${
                  extGenWav
                    ? "border-[#c19f62] bg-[#c19f62]/20 text-[#c19f62]"
                    : "border-white/10 bg-black/40 text-[#94a3b8]"
                }`}
              >
                {extGenWav ? "✓ WAV" : "WAV"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              disabled={busy}
              onClick={() => submitExtGenerator("generate")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              Generate License Key
            </button>
            <button
              disabled={busy}
              onClick={() => submitExtGenerator("push")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#c19f62] hover:bg-[#d4b375] text-black font-bold text-sm cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              Direct Push Activate
            </button>
          </div>
        </div>
      )}

      {/* ===== UPGRADE / REFILL ===== */}
      {tab === "upgrade" && selectedApp === "desktop" && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs text-[#94a3b8]">Select Customer ID</span>
              <select
                value={upgClientId}
                onChange={(e) => handleSelectDesktopUpgrade(e.target.value)}
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white font-mono"
              >
                <option value="">-- Select Customer --</option>
                {desktopLicenses.map((l) => (
                  <option key={l.clientId} value={l.clientId}>
                    {l.clientId} — {l.customerName} ({l.audioFormat.toUpperCase()},{" "}
                    {l.unlimitedCredits ? "Unlimited" : `${l.creditsAvailable} credits`})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">Machine ID</span>
              <input
                value={upgMachineId}
                onChange={(e) => setUpgMachineId(e.target.value)}
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white font-mono"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">Duration</span>
              <select
                value={upgDuration}
                onChange={(e) => setUpgDuration(e.target.value)}
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
              >
                {DESKTOP_DURATIONS.map((d) => (
                  <option key={d.key} value={d.key}>{d.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">Credits (Add or set on downgrade)</span>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  disabled={upgUnlimited}
                  value={upgCredits}
                  onChange={(e) => setUpgCredits(e.target.value)}
                  className="flex-1 rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white disabled:opacity-40"
                />
                <label className="inline-flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={upgUnlimited}
                    onChange={(e) => setUpgUnlimited(e.target.checked)}
                  />
                  Unlimited
                </label>
              </div>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">Entire Pack Download</span>
              <div className="pt-2">
                <label className="inline-flex items-center gap-2 text-sm text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={upgEntirePack}
                    onChange={(e) => setUpgEntirePack(e.target.checked)}
                  />
                  Enabled
                </label>
              </div>
            </label>
          </div>
          <div className="flex gap-3">
            {(["mp3", "wav"] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setUpgFormat(fmt)}
                className={`px-6 py-2.5 rounded-xl border text-sm font-bold uppercase cursor-pointer ${
                  upgFormat === fmt
                    ? "border-[#c19f62] bg-[#c19f62]/20 text-[#c19f62]"
                    : "border-white/10 bg-black/40 text-[#94a3b8]"
                }`}
              >
                {upgFormat === fmt ? `✓ ${fmt}` : fmt}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              disabled={busy}
              onClick={() => submitDesktopUpgrade("generate")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              Generate Upgrade Key
            </button>
            <button
              disabled={busy}
              onClick={() => submitDesktopUpgrade("push")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#c19f62] hover:bg-[#d4b375] text-black font-bold text-sm cursor-pointer disabled:opacity-50"
            >
              <Zap className="w-4 h-4" />
              Direct Push Upgrade
            </button>
          </div>
        </div>
      )}

      {tab === "upgrade" && selectedApp === "extension" && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs text-[#94a3b8]">Select Customer ID</span>
              <select
                value={extUpgClientId}
                onChange={(e) => handleSelectExtUpgrade(e.target.value)}
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white font-mono"
              >
                <option value="">-- Select Customer --</option>
                {extLicenses.map((l) => (
                  <option key={l.clientId} value={l.clientId}>
                    {l.clientId} — {l.customerName} ({l.subscriptionLabel},{" "}
                    {l.creditsLifetime ? "Unlimited" : `${l.creditsRemaining} credits`})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">Device ID</span>
              <input
                value={extUpgDeviceId}
                onChange={(e) => setExtUpgDeviceId(e.target.value)}
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white font-mono"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">Duration</span>
              <select
                value={extUpgDuration}
                onChange={(e) => setExtUpgDuration(e.target.value)}
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
              >
                {EXT_DURATIONS.map((d) => (
                  <option key={d.key} value={d.key}>{d.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#94a3b8]">Credits to Add</span>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  disabled={extUpgCreditsLifetime}
                  value={extUpgCredits}
                  onChange={(e) => setExtUpgCredits(e.target.value)}
                  className="flex-1 rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white disabled:opacity-40"
                />
                <label className="inline-flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={extUpgCreditsLifetime}
                    onChange={(e) => setExtUpgCreditsLifetime(e.target.checked)}
                  />
                  Lifetime Unlimited
                </label>
              </div>
            </label>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setExtUpgMp3((v) => !v)}
              className={`px-6 py-2.5 rounded-xl border text-sm font-bold uppercase cursor-pointer ${
                extUpgMp3
                  ? "border-[#c19f62] bg-[#c19f62]/20 text-[#c19f62]"
                  : "border-white/10 bg-black/40 text-[#94a3b8]"
              }`}
            >
              {extUpgMp3 ? "✓ MP3" : "MP3"}
            </button>
            <button
              type="button"
              onClick={() => setExtUpgWav((v) => !v)}
              className={`px-6 py-2.5 rounded-xl border text-sm font-bold uppercase cursor-pointer ${
                extUpgWav
                  ? "border-[#c19f62] bg-[#c19f62]/20 text-[#c19f62]"
                  : "border-white/10 bg-black/40 text-[#94a3b8]"
              }`}
            >
              {extUpgWav ? "✓ WAV" : "WAV"}
            </button>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              disabled={busy}
              onClick={() => submitExtUpgrade("generate")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              Generate Update Key
            </button>
            <button
              disabled={busy}
              onClick={() => submitExtUpgrade("push")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#c19f62] hover:bg-[#d4b375] text-black font-bold text-sm cursor-pointer disabled:opacity-50"
            >
              <Zap className="w-4 h-4" />
              Direct Push Upgrade
            </button>
          </div>
        </div>
      )}

      {/* ===== AUDIT HISTORY ===== */}
      {tab === "audit" && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02]">
          <table className="w-full text-xs text-left">
            <thead className="bg-black/50 uppercase text-[#94a3b8]">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">{selectedApp === "desktop" ? "Machine ID" : "Device ID"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {activeAudits.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2.5 text-[#94a3b8] whitespace-nowrap">
                    {new Date(a.at).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#c19f62]">{a.event}</td>
                  <td className="px-4 py-2.5 font-mono text-white">{a.clientId || "—"}</td>
                  <td className="px-4 py-2.5 font-mono text-[#cbd5e1]">
                    {selectedApp === "desktop" ? a.machineId || "—" : a.deviceId || "—"}
                  </td>
                </tr>
              ))}
              {activeAudits.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-[#94a3b8]">
                    No audit events yet for {productDisplayName}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ===== CUSTOMER HISTORY DETAIL MODAL ===== */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0f0f12] p-6 space-y-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#c19f62]">
                  Customer Subscription &amp; Credit History · {productDisplayName}
                </div>
                <h2 className="text-2xl font-extrabold text-white mt-1">
                  {historyLoading ? "Loading..." : historyData?.customer.customerName || "Customer"}
                </h2>
                {historyData && (
                  <p className="text-xs font-mono text-[#94a3b8] mt-0.5">
                    {historyData.customer.clientId} · {historyData.customer.licenseId}
                  </p>
                )}
              </div>
              <button
                onClick={() => setHistoryOpen(false)}
                className="p-2 rounded-lg border border-white/10 hover:bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {historyLoading && (
              <div className="py-12 text-center text-[#94a3b8]">
                Loading complete customer history from production database...
              </div>
            )}

            {!historyLoading && historyData && (() => {
              const c = historyData.customer;
              const isDesk = selectedApp === "desktop";
              const dc = c as DesktopLicenseRow;
              const ec = c as ExtensionLicenseRow;
              const unlimited = isDesk ? dc.unlimitedCredits : ec.creditsLifetime;
              const remaining = isDesk ? dc.creditsAvailable : ec.creditsRemaining;
              const purchased = isDesk
                ? dc.creditsPurchased ?? (unlimited ? 0 : dc.creditsTotal)
                : ec.creditsPurchased;
              const added = isDesk ? dc.creditsAdded ?? 0 : ec.creditsAdded;
              const hwId = isDesk ? dc.machineId : ec.deviceId;
              const planStr = isDesk
                ? `${dc.audioFormat.toUpperCase()} (${dc.durationLabel})`
                : `${ec.subscriptionLabel} (${ec.durationLabel})`;

              return (
                <>
                  {/* 3 Info Sections */}
                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-2 text-xs">
                      <div className="text-[#c19f62] font-bold uppercase tracking-wider mb-2">
                        Customer Information
                      </div>
                      <div><span className="text-[#94a3b8]">Name:</span> <span className="text-white font-semibold">{c.customerName}</span></div>
                      <div><span className="text-[#94a3b8]">Email:</span> <span className="text-white">{c.customerEmail || "—"}</span></div>
                      <div><span className="text-[#94a3b8]">Contact:</span> <span className="text-white">{c.contactNumber || "—"}</span></div>
                      <div><span className="text-[#94a3b8]">{isDesk ? "Machine ID" : "Device ID"}:</span> <span className="text-white font-mono break-all">{hwId || "—"}</span></div>
                      <div><span className="text-[#94a3b8]">Product:</span> <span className="text-white">{historyData.product}</span></div>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-2 text-xs">
                      <div className="text-[#c19f62] font-bold uppercase tracking-wider mb-2">
                        Subscription Information
                      </div>
                      <div><span className="text-[#94a3b8]">Plan:</span> <span className="text-white font-semibold">{planStr}</span></div>
                      <div><span className="text-[#94a3b8]">Purchase Date:</span> <span className="text-white">{fmtDate(c.issuedAt)}</span></div>
                      <div><span className="text-[#94a3b8]">Expiration Date:</span> <span className="text-white">{c.lifetime ? "Lifetime / Never Expire" : fmtDate(c.expiresAt)}</span></div>
                      <div>
                        <span className="text-[#94a3b8]">Status:</span>{" "}
                        <span className={`inline-flex px-2 py-0.5 rounded-full border text-[11px] font-semibold capitalize ${statusBadgeClasses(c.effectiveStatus)}`}>
                          {c.effectiveStatus}
                        </span>
                      </div>
                      <div><span className="text-[#94a3b8]">Activation Date:</span> <span className="text-white">{fmtDate(c.activatedAt)}</span></div>
                      <div><span className="text-[#94a3b8]">Last Verification:</span> <span className="text-white">{fmtDate(c.lastVerifiedAt)}</span></div>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-2 text-xs">
                      <div className="text-[#c19f62] font-bold uppercase tracking-wider mb-2">
                        Credit Information
                      </div>
                      <div><span className="text-[#94a3b8]">Total Purchased:</span> <span className="text-white font-semibold tabular-nums">{unlimited ? "Unlimited" : purchased.toLocaleString()}</span></div>
                      <div><span className="text-[#94a3b8]">Total Added:</span> <span className="text-emerald-300 font-semibold tabular-nums">+{added.toLocaleString()}</span></div>
                      <div><span className="text-[#94a3b8]">Credits Used:</span> <span className="text-amber-300 font-semibold tabular-nums">{c.creditsUsed.toLocaleString()}</span></div>
                      <div><span className="text-[#94a3b8]">Remaining Credits:</span> <span className="text-sky-300 font-bold tabular-nums">{unlimited ? "Unlimited" : remaining.toLocaleString()}</span></div>
                      <div><span className="text-[#94a3b8]">Last Usage:</span> <span className="text-white">{fmtDate(c.lastCreditUsageAt)}</span></div>
                    </div>
                  </div>

                  {/* Quick Credit Refill / Adjustment */}
                  <div className="rounded-xl border border-[#c19f62]/30 bg-[#c19f62]/5 p-4 space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#c19f62]">
                      Add or Adjust Credits (Syncs Immediately to Production DB)
                    </div>
                    <div className="grid sm:grid-cols-4 gap-3">
                      <input
                        type="number"
                        value={creditAdjustAmt}
                        onChange={(e) => setCreditAdjustAmt(e.target.value)}
                        placeholder="Credits (e.g. 100)"
                        className="rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
                      />
                      <input
                        value={creditAdjustRef}
                        onChange={(e) => setCreditAdjustRef(e.target.value)}
                        placeholder="Payment Ref (optional)"
                        className="rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
                      />
                      <input
                        value={creditAdjustNote}
                        onChange={(e) => setCreditAdjustNote(e.target.value)}
                        placeholder="Note (optional)"
                        className="rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white"
                      />
                      <button
                        disabled={creditAdjustBusy}
                        onClick={() => handleAdjustCredits("add")}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#c19f62] hover:bg-[#d4b375] text-black font-bold text-sm px-4 py-2 cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="w-4 h-4" />
                        Add Credits
                      </button>
                    </div>
                  </div>

                  {/* Refill / Subscription Transactions */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-white">
                      Subscription &amp; Refill History ({historyData.refills.length})
                    </h3>
                    <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/30">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-black/60 text-[#94a3b8] uppercase">
                          <tr>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2">Purpose</th>
                            <th className="px-3 py-2 text-right">Credits Added</th>
                            <th className="px-3 py-2">Reference / Note</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {historyData.refills.map((r) => (
                            <tr key={r.id}>
                              <td className="px-3 py-2 text-[#94a3b8] whitespace-nowrap">{fmtDate(r.createdAt)}</td>
                              <td className="px-3 py-2 text-white">{r.purpose || "Credit Refill"}</td>
                              <td className="px-3 py-2 text-right text-emerald-300 font-semibold">
                                {r.creditsAdded >= 0 ? `+${r.creditsAdded}` : r.creditsAdded}
                              </td>
                              <td className="px-3 py-2 text-[#cbd5e1]">{[r.paymentRef, r.note].filter(Boolean).join(" · ") || "—"}</td>
                            </tr>
                          ))}
                          {historyData.refills.length === 0 && (
                            <tr><td colSpan={4} className="px-3 py-4 text-center text-[#94a3b8]">No refill transactions yet.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Credit Consumption History */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-white">
                      Credit Consumption &amp; Transaction History ({historyData.creditTxns.length})
                    </h3>
                    <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/30 max-h-60 overflow-y-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-black/60 text-[#94a3b8] uppercase sticky top-0">
                          <tr>
                            <th className="px-3 py-2">Time</th>
                            <th className="px-3 py-2">Action</th>
                            <th className="px-3 py-2 text-right">Delta</th>
                            <th className="px-3 py-2 text-right">Balance After</th>
                            <th className="px-3 py-2">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {historyData.creditTxns.map((t) => (
                            <tr key={t.id}>
                              <td className="px-3 py-2 text-[#94a3b8] whitespace-nowrap">{fmtDate(t.at)}</td>
                              <td className="px-3 py-2 font-mono text-[#c19f62]">{t.action}</td>
                              <td className={`px-3 py-2 text-right font-semibold tabular-nums ${(t.amount ?? (t.deducted ? -1 : 0)) >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                                {t.amount !== undefined ? (t.amount > 0 ? `+${t.amount}` : t.amount) : (t.deducted ? "-1" : "0")}
                              </td>
                              <td className="px-3 py-2 text-right text-sky-300 tabular-nums">
                                {t.balanceAfter !== undefined ? t.balanceAfter : "—"}
                              </td>
                              <td className="px-3 py-2 text-[#cbd5e1]">{t.note || t.sampleId || t.sampleUuid || "—"}</td>
                            </tr>
                          ))}
                          {historyData.creditTxns.length === 0 && (
                            <tr><td colSpan={5} className="px-3 py-4 text-center text-[#94a3b8]">No credit transactions recorded yet.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

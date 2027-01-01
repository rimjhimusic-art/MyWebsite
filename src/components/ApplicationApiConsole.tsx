"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  KeyRound,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Zap,
} from "lucide-react";

interface LicenseRow {
  id: string;
  licenseId: string;
  clientId: string;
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
  unlimitedCredits: boolean;
  status: string;
  effectiveStatus: "active" | "pending" | "expired" | "revoked";
  licenseKey: string;
  issuedAt: string;
  expiresAt: string | null;
}

interface AuditRow {
  id: string;
  event: string;
  clientId: string;
  machineId: string;
  at: string;
  details: Record<string, unknown>;
}

const DURATIONS = [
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

export function ApplicationApiConsole({ userRole }: { userRole: string }) {
  const [tab, setTab] = useState<"generator" | "upgrade" | "customers" | "audit">("generator");
  const [licenses, setLicenses] = useState<LicenseRow[]>([]);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [keysConfigured, setKeysConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [generatedKey, setGeneratedKey] = useState("");
  const [copied, setCopied] = useState(false);

  // Generator state (exact requested field order)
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

  // Upgrade state
  const [upgClientId, setUpgClientId] = useState("");
  const [upgFormat, setUpgFormat] = useState<"mp3" | "wav">("mp3");
  const [upgCredits, setUpgCredits] = useState("0");
  const [upgUnlimited, setUpgUnlimited] = useState(false);
  const [upgEntirePack, setUpgEntirePack] = useState(false);
  const [upgDuration, setUpgDuration] = useState("");
  const [upgMachineId, setUpgMachineId] = useState("");

  const [search, setSearch] = useState("");

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch("/api/desktop/state", { cache: "no-store" });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || "Failed to load licensing state.");
      }
      setLicenses(data.licenses || []);
      setAudits(data.audits || []);
      setKeysConfigured(Boolean(data.keysStatus?.configured));
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed to load state." });
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchNextClientId = useCallback(async () => {
    try {
      const resp = await fetch("/api/desktop/next-customer-id", { cache: "no-store" });
      const data = await resp.json();
      if (data.ok && data.clientId) setGenClientId(data.clientId);
    } catch {}
  }, []);

  useEffect(() => {
    loadState();
    fetchNextClientId();
  }, [loadState, fetchNextClientId]);

  const handleSelectUpgradeCustomer = (clientId: string) => {
    setUpgClientId(clientId);
    const lic = licenses.find((l) => l.clientId === clientId);
    if (lic) {
      setUpgFormat(lic.audioFormat);
      setUpgUnlimited(lic.unlimitedCredits);
      setUpgEntirePack(lic.entirePackDownload);
      setUpgDuration(lic.durationType);
      setUpgMachineId(lic.machineId || "");
      setUpgCredits("0");
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const submitGenerator = async (mode: "generate" | "push") => {
    if (mode === "push") {
      const ok = window.confirm(
        `Direct Push activation?\nCustomer: ${genClientId}\nMachine ID: ${genMachineId || "(required)"}\nFormat: ${genFormat.toUpperCase()}\nCredits: ${genUnlimited ? "Unlimited" : genCredits}`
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
            ? `License key generated for ${data.record.clientId}.`
            : `License directly pushed & activated on ${data.record.machineId}!`,
      });
      await loadState();
      await fetchNextClientId();
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed." });
    } finally {
      setBusy(false);
    }
  };

  const submitUpgrade = async (mode: "generate" | "push") => {
    if (!upgClientId) {
      setMsg({ kind: "err", text: "Select a Customer ID first." });
      return;
    }
    if (mode === "push") {
      const ok = window.confirm(
        `Direct Push upgrade?\nCustomer: ${upgClientId}\nMachine ID: ${upgMachineId}\nFormat: ${upgFormat.toUpperCase()}\nCredits: ${upgUnlimited ? "Unlimited" : upgCredits}\nEntire Pack: ${upgEntirePack ? "Enabled" : "Disabled"}`
      );
      if (!ok) return;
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
      await loadState();
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed." });
    } finally {
      setBusy(false);
    }
  };

  const runClientAction = async (clientId: string, action: "revoke" | "reactivate" | "deauthorize") => {
    if (!window.confirm(`Confirm ${action} for ${clientId}?`)) return;
    try {
      const resp = await fetch(`/api/desktop/clients/${encodeURIComponent(clientId)}/${action}`, {
        method: "POST",
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "Action failed.");
      setMsg({ kind: "ok", text: `${action.toUpperCase()} completed for ${clientId}.` });
      await loadState();
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed." });
    }
  };

  const deleteClient = async (clientId: string) => {
    if (!window.confirm(`Permanently delete license record ${clientId}?`)) return;
    try {
      const resp = await fetch(`/api/desktop/clients/${encodeURIComponent(clientId)}`, {
        method: "DELETE",
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || "Delete failed.");
      setMsg({ kind: "ok", text: `Deleted ${clientId}.` });
      await loadState();
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Failed." });
    }
  };

  const filteredLicenses = licenses.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      l.clientId.toLowerCase().includes(q) ||
      l.customerName.toLowerCase().includes(q) ||
      l.customerEmail.toLowerCase().includes(q) ||
      l.machineId.toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#c19f62]/40 bg-[#c19f62]/10 text-[#c19f62] text-xs font-semibold uppercase tracking-wider mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Splice by XOBDO · Live Online Backend ({userRole})
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">
            Application <span className="text-[#c19f62]">API</span>
          </h1>
          <p className="text-xs text-[#94a3b8] mt-1 font-mono">
            Production Endpoint: https://www.goldexmedianetwork.com/api/desktop/*
          </p>
        </div>
        <button
          onClick={loadState}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-sm text-white cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {!keysConfigured && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-start gap-3 text-sm text-amber-200">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            Signing keys (<code className="font-mono">XOBDO_DESKTOP_PRIVATE_KEY</code> /{" "}
            <code className="font-mono">XOBDO_DESKTOP_PUBLIC_KEY</code>) are not configured on
            Vercel yet. Direct Push works now; add both keys in Vercel Environment Variables to
            sign &amp; verify license keys.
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
              Generated Signed Key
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

      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          { id: "generator", label: "License Generator" },
          { id: "upgrade", label: "Upgrade License" },
          { id: "customers", label: `Customers (${licenses.length})` },
          { id: "audit", label: `Audit History (${audits.length})` },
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

      {tab === "generator" && (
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
                {DURATIONS.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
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
                  className={`px-6 py-2.5 rounded-xl border text-sm font-bold uppercase cursor-pointer transition-all ${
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
              onClick={() => submitGenerator("generate")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              Generate License Key
            </button>
            <button
              disabled={busy}
              onClick={() => submitGenerator("push")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#c19f62] hover:bg-[#d4b375] text-black font-bold text-sm cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              Direct Push Activate
            </button>
          </div>
        </div>
      )}

      {tab === "upgrade" && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs text-[#94a3b8]">Select Customer ID</span>
              <select
                value={upgClientId}
                onChange={(e) => handleSelectUpgradeCustomer(e.target.value)}
                className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm text-white font-mono"
              >
                <option value="">-- Select Customer --</option>
                {licenses.map((l) => (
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
                {DURATIONS.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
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
              onClick={() => submitUpgrade("generate")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              Generate Upgrade Key
            </button>
            <button
              disabled={busy}
              onClick={() => submitUpgrade("push")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#c19f62] hover:bg-[#d4b375] text-black font-bold text-sm cursor-pointer disabled:opacity-50"
            >
              <Zap className="w-4 h-4" />
              Direct Push Upgrade
            </button>
          </div>
        </div>
      )}

      {tab === "customers" && (
        <div className="space-y-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Customer ID, name, email, or Machine ID..."
            className="w-full max-w-md rounded-lg bg-black/50 border border-white/10 px-4 py-2 text-sm text-white"
          />
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02]">
            <table className="w-full text-sm text-left">
              <thead className="bg-black/50 text-xs uppercase text-[#94a3b8]">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Machine ID</th>
                  <th className="px-4 py-3">Format</th>
                  <th className="px-4 py-3">Credits</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredLicenses.map((l) => (
                  <tr key={l.clientId} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{l.customerName}</div>
                      <div className="text-xs font-mono text-[#c19f62]">{l.clientId}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#cbd5e1]">
                      {l.machineId || "—"}
                    </td>
                    <td className="px-4 py-3 uppercase text-xs font-bold text-white">
                      {l.audioFormat}
                    </td>
                    <td className="px-4 py-3 text-white tabular-nums">
                      {l.unlimitedCredits ? "Unlimited" : l.creditsAvailable}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          l.effectiveStatus === "active"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : l.effectiveStatus === "revoked"
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {l.effectiveStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      {l.effectiveStatus === "revoked" ? (
                        <button
                          onClick={() => runClientAction(l.clientId, "reactivate")}
                          className="text-xs px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 cursor-pointer"
                        >
                          Reactivate
                        </button>
                      ) : (
                        <button
                          onClick={() => runClientAction(l.clientId, "revoke")}
                          className="text-xs px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}
                      <button
                        onClick={() => deleteClient(l.clientId)}
                        className="inline-flex items-center p-1 rounded text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredLicenses.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#94a3b8]">
                      No desktop licenses yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02]">
          <table className="w-full text-xs text-left">
            <thead className="bg-black/50 uppercase text-[#94a3b8]">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Machine</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {audits.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2.5 text-[#94a3b8] whitespace-nowrap">
                    {new Date(a.at).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#c19f62]">{a.event}</td>
                  <td className="px-4 py-2.5 font-mono text-white">{a.clientId || "—"}</td>
                  <td className="px-4 py-2.5 font-mono text-[#cbd5e1]">{a.machineId || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

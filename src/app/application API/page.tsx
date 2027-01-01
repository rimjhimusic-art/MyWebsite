import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";
import { DashboardShell } from "@/components/DashboardShell";
import { getConfiguredBackendUrl } from "@/lib/licenseBackend";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Application API - Goldex Media Network",
  description:
    "Authenticated online license backend and Application API portal for Goldex Media Network.",
};

export default async function ApplicationApiPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/application%20API");
  }

  const admin = isAdminRole(user.role);
  const backend = getConfiguredBackendUrl();

  return (
    <DashboardShell
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      }}
      mode={admin ? "admin" : "creator"}
    >
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#c19f62]/40 bg-[#c19f62]/10 text-[#c19f62] text-xs font-semibold tracking-wider uppercase mb-3">
              <span
                className={`w-2 h-2 rounded-full ${
                  backend.configured ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {backend.configured ? "Online Backend Connected" : "Backend Setup Required"}
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">
              Application <span className="text-[#c19f62]">API</span>
            </h1>
            <p className="text-sm text-[#94a3b8] mt-1">
              Signed in as <span className="text-white font-medium">{user.email}</span>{" "}
              (<span className="text-[#c19f62] font-mono text-xs">{user.role}</span>)
            </p>
          </div>
          <Link
            href="/api/application"
            target="_blank"
            className="px-4 py-2 rounded-full bg-[#c19f62] hover:bg-[#d4b375] text-black font-semibold text-sm transition-colors"
          >
            View JSON Status
          </Link>
        </div>

        {backend.configured && backend.url ? (
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-white/10 bg-black/40">
              <div className="text-xs text-[#94a3b8]">
                Proxied via{" "}
                <span className="font-mono text-emerald-300">
                  /api/application/proxy/
                </span>
              </div>
              <a
                href="/api/application/proxy/"
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-[#c19f62] hover:underline"
              >
                Open Fullscreen
              </a>
            </div>
            <iframe
              title="Goldex Application API Backend"
              src="/api/application/proxy/"
              className="w-full h-[720px] bg-[#0b0b0f] border-0"
            />
          </section>
        ) : (
          <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-white mb-2">
                Online License Backend Not Configured Yet
              </h2>
              <p className="text-sm text-[#cbd5e1] leading-relaxed">
                {backend.reason ||
                  "The local activation backend at 127.0.0.1:8790 runs only on your local computer and cannot be reached by Vercel or online customers."}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/50 p-5 space-y-3 text-sm text-[#cbd5e1]">
              <div className="font-semibold text-white">
                To connect the live online backend (no localhost):
              </div>
              <ol className="list-decimal list-inside space-y-2 text-[#94a3b8]">
                <li>
                  Deploy the License Admin backend service to an online HTTPS host
                  (e.g. Railway, Render, Fly.io, or a VPS with persistent storage for
                  keys and license records).
                </li>
                <li>
                  In Vercel Project Settings &rarr;{" "}
                  <span className="text-white">Environment Variables</span>, add{" "}
                  <code className="text-[#c19f62] bg-white/5 px-1.5 py-0.5 rounded">
                    LICENSE_ADMIN_BACKEND_URL
                  </code>{" "}
                  set to that public HTTPS URL (for example{" "}
                  <code className="text-emerald-300 bg-white/5 px-1.5 py-0.5 rounded">
                    https://license-api.goldexmedianetwork.com
                  </code>
                  ).
                </li>
                <li>
                  Optionally add{" "}
                  <code className="text-[#c19f62] bg-white/5 px-1.5 py-0.5 rounded">
                    LICENSE_ADMIN_BACKEND_TOKEN
                  </code>{" "}
                  so the proxy forwards an authorization header privately from the
                  server.
                </li>
                <li>
                  Redeploy on Vercel &mdash; this{" "}
                  <code className="text-white">/application API</code> page will
                  automatically serve the live backend through the authenticated
                  proxy.
                </li>
              </ol>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl border border-white/10 bg-black/40 p-4">
                <div className="uppercase tracking-wider text-[#94a3b8] mb-1">
                  Access Control
                </div>
                <div className="text-white font-medium">
                  Authenticated Dashboard &amp; Admin Roles Only
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/40 p-4">
                <div className="uppercase tracking-wider text-[#94a3b8] mb-1">
                  Proxy Endpoint
                </div>
                <code className="text-[#c19f62]">/api/application/proxy/*</code>
              </div>
            </div>
          </section>
        )}
      </div>
    </DashboardShell>
  );
}

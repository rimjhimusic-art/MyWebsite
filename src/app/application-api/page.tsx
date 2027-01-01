import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { getCmsSiteData } from "@/lib/cms";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const cms = await getCmsSiteData();
  return {
    title: `Application API - ${cms.settings.siteName}`,
    description:
      "Official Application API portal and live endpoint status for Goldex Media Network.",
  };
}

export default async function ApplicationApiPage() {
  const [user, cms] = await Promise.all([getCurrentUser(), getCmsSiteData()]);

  const sampleResponse = JSON.stringify(
    {
      ok: true,
      application: "Goldex Media Network",
      service: "Application API",
      version: "1.0.0",
      endpoint: "/api/application",
      status: "operational",
    },
    null,
    2
  );

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <Navbar
        user={user}
        settings={cms.settings}
        navItems={cms.headerNav}
        previewActive={cms.previewActive}
      />

      <main className="max-w-4xl mx-auto px-6 pt-32 pb-24">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#c19f62]/40 bg-[#c19f62]/10 text-[#c19f62] text-xs font-semibold tracking-wider uppercase mb-6">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          Operational
        </div>

        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-4">
          Application <span className="text-[#c19f62]">API</span>
        </h1>
        <p className="text-[#94a3b8] text-base sm:text-lg leading-relaxed mb-10 max-w-2xl">
          Goldex Media Network&apos;s official application API provides live
          service metadata and health information for connected applications and
          integrations.
        </p>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-md p-6 sm:p-8 mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-bold text-white mb-1">
                Primary Endpoint
              </h2>
              <p className="text-sm text-[#94a3b8]">
                Returns JSON application status, version, and metadata.
              </p>
            </div>
            <Link
              href="/api/application"
              className="px-4 py-2 rounded-full bg-[#c19f62] hover:bg-[#d4b375] text-black font-semibold text-sm transition-colors"
            >
              Open JSON Endpoint
            </Link>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-black/60 border border-white/10 px-4 py-3 font-mono text-sm mb-6">
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs font-bold">
              GET
            </span>
            <span className="text-white/90">/api/application</span>
          </div>

          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94a3b8] mb-2">
            Example Response
          </h3>
          <pre className="rounded-xl bg-black/70 border border-white/10 p-4 text-xs sm:text-sm text-emerald-300 overflow-x-auto">
            {sampleResponse}
          </pre>
        </section>

        <section className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <div className="text-xs uppercase tracking-wider text-[#94a3b8] mb-1">
              Health Check
            </div>
            <Link
              href="/api/health"
              className="font-mono text-sm text-[#c19f62] hover:underline"
            >
              GET /api/health
            </Link>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <div className="text-xs uppercase tracking-wider text-[#94a3b8] mb-1">
              Back to Home
            </div>
            <Link href="/" className="text-sm text-white hover:text-[#c19f62]">
              goldexmedianetwork.com
            </Link>
          </div>
        </section>
      </main>

      <Footer settings={cms.settings} footerNav={cms.footerNav} />
    </div>
  );
}

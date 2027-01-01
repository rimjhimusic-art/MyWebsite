import { NextResponse } from "next/server";
import { getConfiguredBackendUrl } from "@/lib/licenseBackend";

export const dynamic = "force-dynamic";

export async function GET() {
  const backend = getConfiguredBackendUrl();
  return NextResponse.json({
    ok: true,
    application: "Goldex Media Network",
    service: "Application API",
    version: "1.0.0",
    route: "/application API",
    endpoint: "/api/application",
    proxyEndpoint: "/api/application/proxy/",
    backendConfigured: backend.configured,
    status: backend.configured ? "operational" : "awaiting_backend_url",
    timestamp: new Date().toISOString(),
  });
}

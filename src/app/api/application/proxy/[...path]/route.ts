import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";
import { getConfiguredBackendUrl } from "@/lib/licenseBackend";

export const dynamic = "force-dynamic";

async function handleProxy(
  req: NextRequest,
  context: { params: Promise<{ path?: string[] }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }

  // Only authenticated dashboard users can read status; mutating admin routes require an admin role.
  const isMutation = !["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase());
  if (isMutation && !isAdminRole(user.role)) {
    return NextResponse.json(
      { ok: false, error: "Admin role required for license modification actions." },
      { status: 403 }
    );
  }

  const backend = getConfiguredBackendUrl();
  if (!backend.configured || !backend.url) {
    return NextResponse.json(
      {
        ok: false,
        error: backend.reason || "Online license backend URL is not configured.",
      },
      { status: 503 }
    );
  }

  const { path = [] } = await context.params;
  const subPath = path.map((seg) => encodeURIComponent(seg)).join("/");
  const targetUrl = `${backend.url}/${subPath}${req.nextUrl.search}`;

  const forwardHeaders = new Headers();
  const contentType = req.headers.get("content-type");
  if (contentType) forwardHeaders.set("content-type", contentType);
  if (process.env.LICENSE_ADMIN_BACKEND_TOKEN) {
    forwardHeaders.set(
      "authorization",
      `Bearer ${process.env.LICENSE_ADMIN_BACKEND_TOKEN}`
    );
  }
  forwardHeaders.set("x-goldex-user-id", user.id);
  forwardHeaders.set("x-goldex-user-role", user.role);

  const body =
    req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer();

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body,
      cache: "no-store",
    });

    const respHeaders = new Headers();
    const upstreamCt = upstream.headers.get("content-type");
    if (upstreamCt) respHeaders.set("content-type", upstreamCt);

    const data = await upstream.arrayBuffer();
    return new NextResponse(data, {
      status: upstream.status,
      headers: respHeaders,
    });
  } catch (err) {
    console.error("License backend proxy error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to reach configured online license backend." },
      { status: 502 }
    );
  }
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;

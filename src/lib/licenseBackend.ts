export interface BackendResolution {
  configured: boolean;
  url: string | null;
  reason?: string;
}

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"]);

/**
 * Resolves the deployed online License Admin backend URL from environment variables.
 * Explicitly rejects localhost / 127.0.0.1 in production so Vercel never attempts to
 * connect to a developer's local machine.
 */
export function getConfiguredBackendUrl(): BackendResolution {
  const raw = (process.env.LICENSE_ADMIN_BACKEND_URL || "").trim().replace(/\/+$/, "");
  if (!raw) {
    return {
      configured: false,
      url: null,
      reason:
        "Environment variable LICENSE_ADMIN_BACKEND_URL is not set on Vercel. Deploy the License Admin backend to a public HTTPS host and add its URL in Vercel Environment Variables.",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return {
      configured: false,
      url: null,
      reason: "LICENSE_ADMIN_BACKEND_URL is not a valid URL.",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      configured: false,
      url: null,
      reason: "LICENSE_ADMIN_BACKEND_URL must use https:// (or http:// in local dev).",
    };
  }

  if (
    process.env.NODE_ENV === "production" &&
    LOCAL_HOSTNAMES.has(parsed.hostname.toLowerCase())
  ) {
    return {
      configured: false,
      url: null,
      reason:
        "LICENSE_ADMIN_BACKEND_URL points to localhost/127.0.0.1, which is unreachable from Vercel production. Set it to your deployed public HTTPS backend URL.",
    };
  }

  return { configured: true, url: raw };
}

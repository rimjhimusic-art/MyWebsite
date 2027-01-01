import React from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";
import { DashboardShell } from "@/components/DashboardShell";
import { ApplicationApiConsole } from "@/components/ApplicationApiConsole";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Application API - Goldex Media Network",
  description:
    "Online XOBDO & Splice Desktop License Admin Backend hosted on Goldex Media Network.",
};

export default async function ApplicationApiPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/admin/login?next=/applicationAPI");
  }
  if (!isAdminRole(user.role)) {
    redirect("/dashboard");
  }

  return (
    <DashboardShell
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      }}
      mode="admin"
    >
      <ApplicationApiConsole userRole={user.role} />
    </DashboardShell>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Eye, ArrowLeft } from "lucide-react";

export interface CmsNavLink {
  id?: string;
  label: string;
  href: string;
  isButton?: boolean;
  openNewTab?: boolean;
}

export interface CmsBrandHeaderSettings {
  siteName: string;
  headerLogoUrl: string;
  headerLogoWidth: number;
  headerLogoHeight: number;
  showNewUpdatesBadge?: boolean;
  newUpdatesBadgeText?: string;
  newUpdatesBadgePulse?: boolean;
}

const DEFAULT_NAV: CmsNavLink[] = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/updates", label: "New Updates" },
  { href: "/brand", label: "Brand Solutions" },
  { href: "/services", label: "Services" },
  { href: "/plan", label: "Plan" },
  { href: "/control", label: "Control" },
  { href: "/login", label: "Login / Sign Up", isButton: true },
];

export function Navbar({
  user,
  variant = "dark",
  settings,
  navItems,
  previewActive = false,
}: {
  user?: { name: string; role: string } | null;
  variant?: "dark" | "light-header";
  settings?: Partial<CmsBrandHeaderSettings>;
  navItems?: CmsNavLink[];
  previewActive?: boolean;
}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let raf = 0;
    const updateScroll = () => {
      raf = 0;
      const y = window.scrollY || 0;
      setScrolled(y > 40);
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setScrollProgress(Math.min(1, Math.max(0, y / maxScroll)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(updateScroll);
    };
    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const isAdmin =
    user &&
    ["SUPER_ADMIN", "ADMIN", "EDITOR", "FINANCE_MANAGER", "CONTENT_MANAGER"].includes(
      user.role
    );
  const dashboardHref = isAdmin ? "/admin" : "/dashboard";

  const logoUrl = settings?.headerLogoUrl || "/ref/goldex-logo.svg";
  const logoHeight = settings?.headerLogoHeight || 40;
  const logoWidth = settings?.headerLogoWidth || 210;
  const siteName = settings?.siteName || "Goldex Media Network";

  const items = navItems && navItems.length > 0 ? navItems : DEFAULT_NAV;
  const regularLinks = items.filter((i) => !i.isButton);
  const buttonLink = items.find((i) => i.isButton) || {
    href: "/login",
    label: variant === "light-header" ? "Client Login" : "Login / Sign Up",
    isButton: true,
  };

  const isLightScrolled = variant === "light-header" && scrolled;

  return (
    <>
      {previewActive && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[1500] flex items-center gap-3 px-4 py-2 rounded-full bg-amber-500 text-black font-bold text-xs shadow-2xl border border-amber-300">
          <Eye className="w-4 h-4 shrink-0" />
          <span>CMS PREVIEW MODE (Drafts Visible)</span>
          <Link
            href="/admin/cms"
            className="inline-flex items-center gap-1 bg-black text-white px-3 py-1 rounded-full hover:bg-zinc-800 transition-colors"
          >
            <ArrowLeft className="w-3 h-3" /> Editor
          </Link>
          <Link
            href={pathname || "/"}
            className="bg-white/90 text-black px-3 py-1 rounded-full hover:bg-white transition-colors"
          >
            Exit Preview
          </Link>
        </div>
      )}

      <header
        className={`fixed top-0 inset-x-0 z-[1000] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          scrolled
            ? isLightScrolled
              ? "h-[64px] bg-white/95 backdrop-blur-md border-b border-zinc-200 px-4 sm:px-6 lg:px-10 shadow-sm"
              : "h-[64px] bg-[rgba(10,10,11,0.82)] backdrop-blur-md border-b border-[#2A2A2E] px-4 sm:px-6 lg:px-10 shadow-lg"
            : "h-[78px] sm:h-[81px] bg-transparent border-b border-transparent px-4 sm:px-6 lg:px-10"
        }`}
      >
        {/* Top 2px thin gold scroll-progress bar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 h-[2px] bg-[#F5B70A] origin-left transition-transform duration-100"
          style={{
            width: "100%",
            transform: `scaleX(${scrollProgress})`,
          }}
        />
        <div className="w-full h-full flex items-center justify-between gap-2">
          <Link
            href="/"
            className="shrink-0 mr-auto flex items-center relative overflow-visible py-1"
          >
            <span
              aria-hidden="true"
              data-testid="header-logo-bubbles"
              style={{ contain: "layout style" }}
              className="pointer-events-none absolute -inset-y-1 inset-x-0 overflow-hidden z-[2]"
            >
              <span className="goldex-logo-particle w-2 h-2 left-[6%]" style={{ animationDelay: "0s", animationDuration: "3s" }} />
              <span className="goldex-logo-particle w-2.5 h-2.5 left-[24%]" style={{ animationDelay: "-1.1s", animationDuration: "3.6s" }} />
              <span className="goldex-logo-particle w-1.5 h-1.5 left-[44%]" style={{ animationDelay: "-2.1s", animationDuration: "2.8s" }} />
              <span className="goldex-logo-particle w-2 h-2 left-[66%]" style={{ animationDelay: "-0.7s", animationDuration: "3.4s" }} />
              <span className="goldex-logo-particle w-2.5 h-2.5 left-[86%]" style={{ animationDelay: "-1.8s", animationDuration: "3.9s" }} />
            </span>
            <img
              src={logoUrl}
              alt={siteName}
              style={{
                height: `${Math.min(Math.max(logoHeight, 24), 68)}px`,
                maxWidth: `${Math.min(Math.max(logoWidth, 60), 280)}px`,
              }}
              className={`relative z-[1] w-auto max-w-[132px] sm:max-w-[260px] object-contain transition-all ${
                isLightScrolled ? "brightness-0 opacity-85" : ""
              }`}
            />
          </Link>

          <nav className="hidden lg:flex items-center gap-[18px] xl:gap-[26px] mr-[24px] xl:mr-[32px]">
            {regularLinks.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const isUpdatesItem = item.href === "/updates";
              const showBadge =
                isUpdatesItem && settings?.showNewUpdatesBadge !== false;
              const badgeText = settings?.newUpdatesBadgeText || "NEW";
              const badgePulse = settings?.newUpdatesBadgePulse !== false;
              return (
                <Link
                  key={`${item.href}-${item.label}`}
                  href={item.href}
                  target={item.openNewTab ? "_blank" : undefined}
                  rel={item.openNewTab ? "noopener noreferrer" : undefined}
                  className={`relative inline-flex items-center gap-1.5 font-semibold text-[0.85rem] uppercase tracking-[0.9px] transition-colors whitespace-nowrap after:content-[''] after:absolute after:h-[2px] after:left-1/2 after:-translate-x-1/2 after:bottom-[-6px] after:bg-[#F5B70A] after:transition-all after:duration-300 ${
                    active
                      ? isLightScrolled
                        ? "text-[#D99A00] after:w-full"
                        : "text-white after:w-full"
                      : isLightScrolled
                      ? "text-[#4b5563] hover:text-[#111827] after:w-0 hover:after:w-full"
                      : "text-[#d4d4d8] hover:text-white after:w-0 hover:after:w-full"
                  }`}
                >
                  <span>{item.label}</span>
                  {showBadge && (
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[13px] leading-none font-bold tracking-[0.04em] uppercase border backdrop-blur-md ${
                        isLightScrolled
                          ? "bg-amber-500/15 border-amber-600/40 text-amber-800"
                          : "bg-[#F5B70A]/15 border-[#F5B70A]/45 text-[#F5B70A]"
                      } ${badgePulse ? "goldex-new-badge-pulse" : ""}`}
                    >
                      {badgeText}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {user ? (
              <Link
                href={dashboardHref}
                className={`h-10 sm:h-11 px-3.5 sm:px-6 rounded-full border font-semibold text-[13px] sm:text-[15px] transition-all whitespace-nowrap inline-flex items-center justify-center ${
                  isLightScrolled
                    ? "border-[#D99A00] text-[#0A0A0B] bg-[#F5B70A] hover:bg-[#D99A00]"
                    : "border-[#2A2A2E] text-white bg-white/[0.04] hover:bg-[#F5B70A] hover:text-[#0A0A0B] hover:border-[#F5B70A]"
                }`}
              >
                Dashboard
              </Link>
            ) : (
              <Link
                href={buttonLink.href}
                target={buttonLink.openNewTab ? "_blank" : undefined}
                rel={buttonLink.openNewTab ? "noopener noreferrer" : undefined}
                className={`h-10 sm:h-11 px-3.5 sm:px-6 rounded-full border font-semibold text-[13px] sm:text-[15px] transition-all whitespace-nowrap inline-flex items-center justify-center ${
                  isLightScrolled
                    ? "border-[#D99A00] text-[#0A0A0B] bg-[#F5B70A] hover:bg-[#D99A00]"
                    : "border-[#2A2A2E] text-white bg-white/[0.04] hover:bg-[#F5B70A] hover:text-[#0A0A0B] hover:border-[#F5B70A]"
                }`}
              >
                {buttonLink.label}
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className={`lg:hidden p-2 rounded border cursor-pointer ${
                isLightScrolled
                  ? "border-zinc-300 text-zinc-800 bg-white"
                  : "border-white/30 text-white bg-black/40"
              }`}
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden fixed inset-0 bg-black/55 backdrop-blur-[2px] z-[1005]"
            />
            <div
              data-testid="mobile-nav-drawer"
              className={`lg:hidden fixed inset-x-3 sm:inset-x-6 mx-auto max-w-[460px] max-h-[calc(100vh-92px)] overflow-y-auto rounded-2xl bg-[#0A0A0B]/95 backdrop-blur-xl border border-[#2A2A2E] px-5 py-4 space-y-2 shadow-2xl z-[1010] ${
                scrolled ? "top-[70px]" : "top-[84px]"
              }`}
            >
              <div className="pb-2.5 border-b border-[#2A2A2E] flex items-center justify-between">
                <img src={logoUrl} alt={siteName} className="h-8 w-auto object-contain" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close mobile menu"
                  className="p-1.5 rounded-lg border border-white/15 text-zinc-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            {regularLinks.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={`mob-${item.href}-${item.label}`}
                  href={item.href}
                  target={item.openNewTab ? "_blank" : undefined}
                  rel={item.openNewTab ? "noopener noreferrer" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between py-2.5 text-[13px] font-bold uppercase tracking-[1px] border-b border-[#2A2A2E]/70 ${
                    active ? "text-[#F5B70A]" : "text-zinc-200 hover:text-white"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.href === "/updates" && settings?.showNewUpdatesBadge !== false && (
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[13px] leading-none font-bold uppercase bg-[#F5B70A]/15 border border-[#F5B70A]/45 text-[#F5B70A] backdrop-blur-md ${
                        settings?.newUpdatesBadgePulse !== false ? "goldex-new-badge-pulse" : ""
                      }`}
                    >
                      {settings?.newUpdatesBadgeText || "NEW"}
                    </span>
                  )}
                </Link>
              );
            })}
              <Link
                href={user ? dashboardHref : buttonLink.href}
                onClick={() => setMobileOpen(false)}
                className="mt-2 flex items-center justify-center h-12 rounded-full bg-[#F5B70A] hover:bg-[#D99A00] text-[#0A0A0B] text-[15px] font-semibold"
              >
                {user ? "Open Dashboard" : buttonLink.label}
              </Link>
            </div>
          </>
        )}
      </header>
    </>
  );
}

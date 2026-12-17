"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Globe2,
  Music2,
  Sparkles,
  UploadCloud,
  Wallet,
} from "lucide-react";
import {
  CountUpNumber,
  GoldWaveformBars,
  MagneticGoldButton,
  RevealBlock,
  RevealHeading,
  useSafeReducedMotion,
} from "@/components/HomeMotion";

const GOLDEX_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface HomePlanItem {
  id: string;
  slug: string;
  name: string;
  priceLabel: string;
  billingCycle: string;
  badgeText?: string | null;
  description: string;
  featuresJson: string;
  ctaLabel: string;
  ctaHref: string;
  highlighted: boolean;
}

export interface HomeFaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

interface WhatSecInput {
  title?: string | null;
  subtitle?: string | null;
  bodyHtml?: string | null;
  ctaLabel?: string | null;
  ctaHref?: string | null;
}

interface SeoSecInput {
  title?: string | null;
  subtitle?: string | null;
  bodyHtml?: string | null;
}

export function WhatIsGoldexSection({ whatSec }: { whatSec?: WhatSecInput | null }) {
  const paragraphs = (
    whatSec?.bodyHtml ||
    "Goldex Media Network is a next-generation ecosystem empowering independent artists and creators to build sustainable careers. Powered by Vydia, we provide elite access to global music distribution, advanced content protection, and rights management technology usually reserved for major labels.\nAs a pioneer in the creator economy, Goldex Media Network offers a transparent 90% Revenue Share model with Zero Upfront Fees. We are dedicated to making music distribution accessible, allowing you to keep 100% ownership of your masters while maximizing your reach across 150+ streaming platforms worldwide."
  )
    .split("\n")
    .filter(Boolean);

  const pillars = [
    { label: "Revenue Share", value: "90%", note: "Paid directly to artists" },
    { label: "Upfront Distribution Fee", value: "₹0", note: "Zero paywalls to start" },
    { label: "Master Ownership", value: "100%", note: "You retain full copyrights" },
    { label: "Global Stores & DSPs", value: "150+", note: "Spotify, Apple, JioSaavn & more" },
  ];

  return (
    <section
      id="what-is-goldex"
      className="py-24 md:py-32 px-5 bg-[#0A0A0B] relative z-[3] border-t border-[#2A2A2E]"
    >
      <div className="max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-12 lg:gap-16 items-center">
        <div>
          <RevealHeading>
            <div className="text-[13px] font-bold uppercase tracking-[2.5px] text-[#F5B70A] mb-4 inline-flex items-center gap-2">
              <span className="h-[2px] w-7 bg-[#F5B70A] inline-block" />
              <span>{whatSec?.subtitle || "Your Independent Music & Media Partner"}</span>
            </div>
            <h2 className="goldex-h2 text-white mb-6">
              {whatSec?.title ? (
                whatSec.title
              ) : (
                <>
                  What is{" "}
                  <span className="text-[#F5B70A]">Goldex Media Network?</span>
                </>
              )}
            </h2>
          </RevealHeading>

          <div className="space-y-5">
            {paragraphs.map((para, i) => (
              <RevealBlock key={i} delay={i * 0.08}>
                <p className="text-base sm:text-[17px] leading-[1.75] text-[#D4D4D8]">
                  {para}
                </p>
              </RevealBlock>
            ))}
          </div>

          <RevealBlock delay={0.2} className="mt-8">
            <MagneticGoldButton>
              <Link
                href={whatSec?.ctaHref || "/plan"}
                className="goldex-btn-primary text-sm sm:text-base uppercase tracking-wide"
              >
                <span>{whatSec?.ctaLabel || "See Our Distribution Plans"}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </MagneticGoldButton>
          </RevealBlock>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:gap-5">
          {pillars.map((item, idx) => (
            <RevealBlock key={item.label} delay={idx * 0.08}>
              <div className="h-full rounded-2xl border border-[#2A2A2E] bg-[#141416] p-6 sm:p-7 hover:border-[#F5B70A]/60 transition-colors shadow-[0_14px_32px_rgba(0,0,0,0.35)]">
                <div className="text-3xl sm:text-4xl font-black text-[#F5B70A] mb-2">
                  <CountUpNumber value={item.value} />
                </div>
                <div className="text-sm sm:text-base font-bold text-white mb-1">
                  {item.label}
                </div>
                <div className="text-[13px] text-[#A1A1AA] leading-snug">
                  {item.note}
                </div>
              </div>
            </RevealBlock>
          ))}
        </div>
      </div>
    </section>
  );
}

const DEFAULT_HOW_STEPS = [
  {
    num: "01",
    title: "Upload Your Release",
    desc: "Upload studio WAV masters, cover artwork, ISRC/UPC metadata, and collaborator splits in under 5 minutes.",
    icon: UploadCloud,
  },
  {
    num: "02",
    title: "We Distribute Globally",
    desc: "Our Vydia-powered pipeline delivers cleanly to Spotify, Apple Music, JioSaavn, Instagram Reels, YouTube & VEVO.",
    icon: Globe2,
  },
  {
    num: "03",
    title: "Get Paid Every Rupee",
    desc: "Monitor real-time stream analytics in your dashboard and collect 90% revenue share directly with zero hidden deductions.",
    icon: Wallet,
  },
];

export function HowItWorksSection() {
  const prefersReduced = useSafeReducedMotion();

  return (
    <section
      id="how-it-works"
      data-testid="home-how-it-works"
      className="py-24 md:py-32 px-5 bg-[#0A0A0B] border-t border-[#2A2A2E] relative z-[3]"
    >
      <div className="max-w-[1200px] mx-auto">
        <RevealHeading className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-[13px] font-bold uppercase tracking-[2.5px] text-[#F5B70A] block mb-3">
            Simple 3-Step Release Flow
          </span>
          <h2 className="goldex-h2 text-white mb-4">
            How <span className="text-[#F5B70A]">Goldex Distribution</span> Works
          </h2>
          <p className="text-base text-[#A1A1AA] leading-relaxed">
            Built for independent singers, composers, and regional labels across India &amp; South Asia.
          </p>
        </RevealHeading>

        <div className="relative">
          {/* Animated horizontal gold path connecting the 3 steps on desktop */}
          <div
            aria-hidden="true"
            className="hidden md:block absolute top-11 left-[16%] right-[16%] h-[2px] bg-[#2A2A2E] overflow-hidden rounded-full"
          >
            <motion.div
              className="h-full w-full bg-gradient-to-r from-[#F5B70A]/40 via-[#F5B70A] to-[#D99A00]"
              style={{ transformOrigin: "left" }}
              initial={prefersReduced ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, amount: "some" }}
              transition={{ duration: 1.1, ease: GOLDEX_EASE }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 relative z-10">
            {DEFAULT_HOW_STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <RevealBlock key={step.num} delay={idx * 0.14}>
                  <div className="h-full rounded-2xl border border-[#2A2A2E] bg-[#141416] p-7 sm:p-8 flex flex-col items-start hover:border-[#F5B70A]/65 transition-all hover:-translate-y-1 shadow-[0_12px_30px_rgba(0,0,0,0.35)]">
                    <div className="w-full flex items-center justify-between mb-6">
                      <motion.div
                        initial={prefersReduced ? false : { scale: 0.85, opacity: 0.6 }}
                        whileInView={{ scale: 1, opacity: 1 }}
                        viewport={{ once: true, amount: "some" }}
                        transition={{ duration: 0.5, delay: idx * 0.18 }}
                        className="w-14 h-14 rounded-2xl bg-[#F5B70A]/12 border border-[#F5B70A]/45 flex items-center justify-center text-[#F5B70A] shadow-[0_0_24px_rgba(245,183,10,0.16)]"
                      >
                        <Icon className="w-6 h-6" />
                      </motion.div>
                      <span className="text-3xl font-black text-[#2A2A2E] select-none">
                        {step.num}
                      </span>
                    </div>
                    <h3 className="goldex-h3 text-white mb-3">{step.title}</h3>
                    <p className="text-[15px] leading-relaxed text-[#A1A1AA]">
                      {step.desc}
                    </p>
                  </div>
                </RevealBlock>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

const ARTIST_TESTIMONIALS = [
  {
    name: "Abir Biswas",
    role: "Singer-Songwriter • Kolkata",
    badge: "4.8M+ Streams",
    quote:
      "My Bengali indie releases went live on Spotify and Instagram Reels in 48 hours, and I tracked every rupee cleanly without hidden deductions.",
    initials: "AB",
  },
  {
    name: "Riya Kakoti",
    role: "Independent Vocalist • Guwahati",
    badge: "VEVO Verified",
    quote:
      "Getting an official VEVO channel used to feel impossible for Northeast indie artists. Goldex handled our channel verification end to end.",
    initials: "RK",
  },
  {
    name: "Kabir Verma",
    role: "Music Producer & Label • New Delhi",
    badge: "120+ Catalog Tracks",
    quote:
      "Moving our label catalog to Goldex saved us huge upfront renewal costs while boosting our YouTube Content ID recovery significantly.",
    initials: "KV",
  },
  {
    name: "Suman Lama",
    role: "Folk Fusion Artist • Kathmandu",
    badge: "3.1M+ Streams",
    quote:
      "Transparent royalties, fast Content ID protection, and responsive WhatsApp support made Goldex our long-term distribution home.",
    initials: "SL",
  },
];

export function TestimonialsSection() {
  const [paused, setPaused] = useState(false);

  return (
    <section
      id="testimonials"
      data-testid="home-testimonials"
      className="py-24 md:py-32 bg-[#0d0d10] border-t border-[#2A2A2E] relative z-[3] overflow-hidden"
    >
      <div className="max-w-[1200px] mx-auto px-5 mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <RevealHeading>
          <span className="text-[13px] font-bold uppercase tracking-[2.5px] text-[#F5B70A] block mb-3">
            Trusted By Creators
          </span>
          <h2 className="goldex-h2 text-white">
            What Independent Artists Say
          </h2>
        </RevealHeading>
        <p className="text-sm sm:text-base text-[#A1A1AA] max-w-md">
          Real voices from regional hitmakers, indie labels, and verified VEVO creators scaling across South Asia.
        </p>
      </div>

      <div
        className="w-full overflow-hidden"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div
          data-testid="testimonials-marquee-track"
          className={`flex gap-6 pr-6 w-max artist-marquee-track-reverse ${
            paused ? "artist-marquee-paused" : ""
          }`}
        >
          {[
            ...ARTIST_TESTIMONIALS,
            ...ARTIST_TESTIMONIALS,
            ...ARTIST_TESTIMONIALS,
            ...ARTIST_TESTIMONIALS,
            ...ARTIST_TESTIMONIALS,
            ...ARTIST_TESTIMONIALS,
          ].map((t, i) => (
            <article
              key={`${t.name}-${i}`}
              className="w-[82vw] max-w-[380px] shrink-0 rounded-2xl border border-[#2A2A2E] bg-[#141416] p-7 flex flex-col justify-between shadow-[0_14px_32px_rgba(0,0,0,0.3)] hover:border-[#F5B70A]/60 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#F5B70A] to-[#D99A00] text-[#0A0A0B] font-black text-sm flex items-center justify-center shrink-0">
                      {t.initials}
                    </div>
                    <div>
                      <div className="font-bold text-white text-base">{t.name}</div>
                      <div className="text-[13px] text-[#A1A1AA]">{t.role}</div>
                    </div>
                  </div>
                </div>
                <p className="text-[15px] leading-relaxed text-[#E4E4E7]">
                  &ldquo;{t.quote}&rdquo;
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#2A2A2E] flex items-center justify-between text-[13px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#F5B70A]">
                  <Music2 className="w-3.5 h-3.5" />
                  {t.badge}
                </span>
                <span className="text-[#A1A1AA]">Verified Artist</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function parsePlanFeatures(featuresJson: string): string[] {
  try {
    const parsed = JSON.parse(featuresJson);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean).slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function PricingPreviewSection({ plans }: { plans: HomePlanItem[] }) {
  const [billingMode, setBillingMode] = useState<"yearly" | "monthly">("yearly");

  const displayPlans: HomePlanItem[] =
    plans.length > 0
      ? plans.slice(0, 3)
      : [
          {
            id: "fallback-free",
            slug: "free-artist",
            name: "Starter Free",
            priceLabel: "₹0",
            billingCycle: "Forever Free",
            badgeText: "Most Popular",
            description: "Zero upfront distribution to 150+ global platforms with 90% artist revenue share.",
            featuresJson: JSON.stringify([
              "Unlimited Audio Releases",
              "90% Revenue Share",
              "150+ Streaming Stores",
              "Instagram Reels & YouTube Audio",
            ]),
            ctaLabel: "Start Free",
            ctaHref: "/signup",
            highlighted: true,
          },
          {
            id: "fallback-pro",
            slug: "pro-label",
            name: "Pro Label & VEVO",
            priceLabel: "₹999",
            billingCycle: "Per Year",
            badgeText: "VEVO Ready",
            description: "Priority 24-hour delivery, Official VEVO artist channel setup, and advanced royalty splits.",
            featuresJson: JSON.stringify([
              "Official VEVO Video Distribution",
              "Priority 24h Express Review",
              "Custom Label Name",
              "Content ID + ISRC/UPC Included",
            ]),
            ctaLabel: "Explore Plans",
            ctaHref: "/plan",
            highlighted: false,
          },
        ];

  const formatPlanPrice = (plan: HomePlanItem) => {
    if (billingMode === "yearly") {
      return { price: plan.priceLabel, cycle: plan.billingCycle };
    }
    const rawNum = Number.parseInt(plan.priceLabel.replace(/[^\d]/g, ""), 10);
    if (!Number.isFinite(rawNum) || rawNum === 0) {
      return { price: plan.priceLabel, cycle: "₹0 / month" };
    }
    if (/year|annual/i.test(plan.billingCycle)) {
      const monthlyApprox = Math.max(1, Math.round(rawNum / 12));
      return { price: `₹${monthlyApprox}`, cycle: "approx / month (billed yearly)" };
    }
    return { price: plan.priceLabel, cycle: plan.billingCycle };
  };

  return (
    <section
      id="pricing-preview"
      data-testid="home-pricing-preview"
      className="py-24 md:py-32 px-5 bg-[#0A0A0B] border-t border-[#2A2A2E] relative z-[3]"
    >
      <div className="max-w-[1200px] mx-auto">
        <RevealHeading className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-[13px] font-bold uppercase tracking-[2.5px] text-[#F5B70A] block mb-3">
            Transparent Artist Pricing
          </span>
          <h2 className="goldex-h2 text-white mb-4">
            Distribution Plans Built For Every Stage
          </h2>
          <p className="text-base text-[#A1A1AA]">
            Keep 100% ownership of your masters. Start for ₹0 upfront or scale your catalog with label tools.
          </p>
        </RevealHeading>

        {/* Animated Monthly / Yearly Billing Toggle */}
        <div className="flex justify-center mb-12">
          <div className="inline-flex items-center rounded-full border border-[#2A2A2E] bg-[#141416] p-1">
            {(["yearly", "monthly"] as const).map((mode) => {
              const active = billingMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setBillingMode(mode)}
                  className={`relative px-5 py-2 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                    active ? "text-[#0A0A0B]" : "text-[#A1A1AA] hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="pricing-billing-pill"
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      className="absolute inset-0 rounded-full bg-[#F5B70A]"
                    />
                  )}
                  <span className="relative z-10">
                    {mode === "yearly" ? "Annual View" : "Monthly Breakdown"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={`grid gap-6 mx-auto ${
            displayPlans.length === 2
              ? "grid-cols-1 md:grid-cols-2 max-w-[840px]"
              : "grid-cols-1 md:grid-cols-3"
          }`}
        >
          {displayPlans.map((plan, idx) => {
            const features = parsePlanFeatures(plan.featuresJson);
            const shown = formatPlanPrice(plan);
            return (
              <RevealBlock key={plan.id} delay={idx * 0.1}>
                <div
                  className={`h-full rounded-2xl p-7 sm:p-8 flex flex-col justify-between transition-all ${
                    plan.highlighted
                      ? "bg-[#141416] border-2 border-[#F5B70A] shadow-[0_20px_50px_rgba(245,183,10,0.16)]"
                      : "bg-[#141416] border border-[#2A2A2E] hover:border-[#F5B70A]/50"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <h3 className="text-xl font-bold text-white">{plan.name}</h3>
                      {(plan.badgeText || plan.highlighted) && (
                        <span className="rounded-full bg-[#F5B70A]/15 border border-[#F5B70A]/45 px-3 py-1 text-[13px] font-bold text-[#F5B70A]">
                          {plan.badgeText || "Recommended"}
                        </span>
                      )}
                    </div>

                    <div className="mb-4 flex items-baseline gap-2.5">
                      <span className="text-4xl font-black text-white">
                        {shown.price}
                      </span>
                      <span className="text-sm text-[#A1A1AA]">
                        {shown.cycle}
                      </span>
                    </div>

                    <p className="text-sm text-[#D4D4D8] leading-relaxed mb-6">
                      {plan.description}
                    </p>

                    <ul className="space-y-2.5 mb-8">
                      {features.map((feat, fIdx) => (
                        <li key={fIdx} className="flex items-start gap-2.5 text-sm text-[#E4E4E7]">
                          <Check className="w-4 h-4 text-[#F5B70A] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={plan.ctaHref || "/plan"}
                    className={
                      plan.highlighted
                        ? "goldex-btn-primary w-full text-sm"
                        : "goldex-btn-secondary w-full text-sm"
                    }
                  >
                    <span>{plan.ctaLabel || "Choose Plan"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </RevealBlock>
            );
          })}
        </div>

        <div className="mt-10 text-center">
          <Link
            href="/plan"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#F5B70A] hover:underline"
          >
            <span>Compare full feature matrix on Plans page</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

const DEFAULT_FAQS: HomeFaqItem[] = [
  {
    id: "default-faq-1",
    question: "How much does it cost to release a song on Goldex Media Network?",
    answer:
      "You can distribute your audio releases with ₹0 upfront fees on our starter plan and keep 90% of your net streaming royalties plus 100% ownership of your master recordings.",
    category: "Pricing",
  },
  {
    id: "default-faq-2",
    question: "Which streaming platforms will my music be delivered to?",
    answer:
      "We distribute to 150+ global & Indian DSPs including Spotify, Apple Music, JioSaavn, Gaana, Wynk, Amazon Music, YouTube Music, Instagram Reels, Facebook Audio, and official VEVO video channels.",
    category: "Distribution",
  },
  {
    id: "default-faq-3",
    question: "How do I get an Official VEVO Artist Channel in India?",
    answer:
      "Create your artist account with Goldex Media Network and submit your HD music video alongside your audio release. Our VEVO operations team handles channel provisioning and monetization.",
    category: "VEVO",
  },
  {
    id: "default-faq-4",
    question: "How fast are tracks reviewed and live on stores?",
    answer:
      "Standard releases are reviewed within 24–72 business hours and typically go live across streaming platforms within 2 to 5 days.",
    category: "Timeline",
  },
];

export function FaqAccordionSection({ faqs }: { faqs: HomeFaqItem[] }) {
  const items = faqs.length > 0 ? faqs.slice(0, 6) : DEFAULT_FAQS;
  const [openId, setOpenId] = useState<string>(items[0]?.id || "");

  return (
    <section
      id="faq"
      data-testid="home-faq-section"
      className="py-24 md:py-32 px-5 bg-[#0d0d10] border-t border-[#2A2A2E] relative z-[3]"
    >
      <div className="max-w-[920px] mx-auto">
        <RevealHeading className="text-center mb-14">
          <span className="text-[13px] font-bold uppercase tracking-[2.5px] text-[#F5B70A] block mb-3">
            Frequently Asked Questions
          </span>
          <h2 className="goldex-h2 text-white mb-3">
            Everything Artists Ask Before Releasing
          </h2>
          <p className="text-base text-[#A1A1AA]">
            Clear answers about royalties, master ownership, VEVO channels, and DSP payouts.
          </p>
        </RevealHeading>

        <div className="space-y-3.5">
          {items.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-2xl border transition-colors ${
                  isOpen
                    ? "border-[#F5B70A]/65 bg-[#141416]"
                    : "border-[#2A2A2E] bg-[#141416]/75 hover:border-[#3F3F46]"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? "" : item.id)}
                  className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.category && (
                      <span className="hidden sm:inline-block shrink-0 rounded-full border border-[#2A2A2E] bg-[#1C1C20] px-2.5 py-0.5 text-[13px] font-medium text-[#F5B70A]">
                        {item.category}
                      </span>
                    )}
                    <span className="text-base sm:text-lg font-bold text-white leading-snug">
                      {item.question}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-[#F5B70A] shrink-0 transition-transform duration-300 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.28, ease: GOLDEX_EASE }}
                      className="overflow-hidden"
                    >
                      <div className="px-6 pb-6 pt-1 text-[15px] leading-relaxed text-[#D4D4D8] border-t border-[#2A2A2E]/60">
                        {item.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function FinalCtaBannerSection() {
  return (
    <section
      id="final-cta"
      data-testid="home-final-cta"
      className="py-20 md:py-28 px-5 bg-[#0A0A0B] border-t border-[#2A2A2E] relative z-[3]"
    >
      <div className="max-w-[1140px] mx-auto rounded-[28px] border border-[#F5B70A]/35 bg-gradient-to-br from-[#141416] via-[#12100b] to-[#141416] p-8 sm:p-14 text-center relative overflow-hidden shadow-[0_24px_70px_rgba(245,183,10,0.12)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[260px] rounded-full"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(245, 183, 10, 0.22) 0%, transparent 70%)",
          }}
        />

        <div className="relative z-10 max-w-2xl mx-auto">
          <div className="mb-6">
            <GoldWaveformBars />
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5B70A]/40 bg-[#F5B70A]/10 px-4 py-1 text-[13px] font-bold uppercase tracking-widest text-[#F5B70A] mb-5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Zero Upfront Fees • 90% Revenue Share</span>
          </span>

          <h2 className="goldex-h2 text-white mb-4">
            Release your next track today
          </h2>
          <p className="text-base sm:text-lg text-[#D4D4D8] leading-relaxed mb-8">
            Join 10,000+ independent artists distributing audio &amp; VEVO music videos to 150+ platforms worldwide.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <MagneticGoldButton>
              <Link href="/signup" className="goldex-btn-primary text-base">
                <span>Start Distributing Free</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </MagneticGoldButton>
            <Link href="/plan" className="goldex-btn-secondary text-base">
              View Plans &amp; VEVO
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SeoArticleAccordionSection({ seoSec }: { seoSec?: SeoSecInput | null }) {
  const containerRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });
  const railScaleY = useTransform(scrollYProgress, [0, 1], [0.08, 1]);

  const sections = useMemo(
    () => [
      {
        id: "distribute-online",
        heading: "How to Distribute Music Online?",
        paragraphs: [
          "Are you an artist who is seeking a way to bring your release to the audience? Digital music distribution can be the best way to lead you there. Don't stop reading here; we will reveal many things about music distribution, how to distribute your music, and how free music distribution services work! First of all, music distribution is known as a process where music from many types (mixed and ready to go) is sent to music providers (major streaming services like Spotify, JioSaavn, Wynk, radio channels, etc.) to reach listeners who may become your fanbase later.",
          "Distribution can be a great tool to appeal to listeners to enjoy and fall in love with your great music. You may join this music industry for a while but still keep wondering how to distribute your songs to more countries and platforms; Goldex Media Network is the answer.",
        ],
      },
      {
        id: "why-essential",
        heading: "Why Digital Music Distribution is Essential?",
        paragraphs: [
          "The music distribution trends have changed swiftly, and everyone has been astonished by the changes. Digital distribution via online markets (streaming and download) has now surpassed physical sales in brick-and-mortar stores, even for those wishing to sell physical copies. Digital distributors are the way to go for budding musicians looking for independent music distribution.",
          "One thing for sure is that it is one of the cheapest ways to bring music to the audience, cheaper than using a record label that will take a chunky cut from your royalties or will demand a crippling exclusivity deal. If you have a record label, the label is usually responsible for distribution. It's a large part of why you might sign a record contract.",
        ],
      },
      {
        id: "best-distributor",
        heading:
          "Is Goldex Media Network The Best Music Distribution Service For Independent Artists?",
        paragraphs: [
          "We could be biased, but we believe it! In recent years, the music distribution industry has altered considerably. And in ways, we could never have predicted, democratized the musical environment. If musicians are wise, music distributors will increasingly prioritize artists. When deciding on the finest music distribution service for you, there are several variables to consider.",
          "As an independent artist, you must determine whether or not you wish to pay for digital distribution, pay upfront fees, and/or pay royalties. Don't panic if the answer is no; there are still options accessible! We recognize that we aren't quite objective – of course, we believe Goldex Media Network is the best music distribution service available! Only a few companies will charge you no upfront costs and vow not to charge you royalties in the future. However, it is up to you to decide whether or not you agree with us. What do you have to lose? Try it out right now!",
        ],
      },
    ],
    []
  );

  const [openIds, setOpenIds] = useState<string[]>([sections[0].id]);

  const toggleSection = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <section
      id="seo-article"
      ref={containerRef}
      className="py-24 md:py-32 px-5 bg-[#0A0A0B] border-t border-[#2A2A2E] relative z-[3]"
    >
      <div className="max-w-[980px] mx-auto relative flex gap-6 sm:gap-10">
        {/* Left Vertical Gold Reading Progress Rail */}
        <div
          aria-hidden="true"
          className="hidden sm:block w-[3px] shrink-0 rounded-full bg-[#2A2A2E] overflow-hidden"
        >
          <motion.div
            className="w-full h-full bg-gradient-to-b from-[#F5B70A] via-[#FDE68A] to-[#D99A00]"
            style={{ scaleY: railScaleY, transformOrigin: "top" }}
          />
        </div>

        <div className="flex-1 text-[#D4D4D8]">
          <RevealHeading>
            <span className="text-[13px] font-bold uppercase tracking-[2.5px] text-[#F5B70A] block mb-3">
              Artist Resource Guide
            </span>
            <h2 className="goldex-h2 text-white mb-7">
              {seoSec?.title ||
                "Music Distribution: How Can You Distribute Music With Goldex Media Network?"}
            </h2>
          </RevealHeading>

          {seoSec?.bodyHtml ? (
            <div className="space-y-4 text-base leading-[1.8] whitespace-pre-line text-[#D4D4D8]">
              {seoSec.bodyHtml}
            </div>
          ) : (
            <>
              <p className="text-base sm:text-[17px] leading-[1.8] mb-8 text-[#D4D4D8]">
                <strong className="text-[#F5B70A]">Music distribution</strong> is one
                of the hottest topics for independent artists today. Most artists
                find themselves looking for a music distributor where they can
                distribute their music and cover songs to famous platforms around the
                world. Music distribution plays an important role in the music
                industry. Artists will get profit and fame through the distribution
                of their releases. A great song is not the only thing that artists
                need to be successful; music distribution is vital. Choosing a
                service that can help you distribute your music to the audience is
                the best choice for artists, especially young artists who are on the
                way to find more awareness from the public.
              </p>

              <div className="space-y-4 mb-8">
                {sections.map((sec) => {
                  const isOpen = openIds.includes(sec.id);
                  return (
                    <div
                      key={sec.id}
                      className="rounded-2xl border border-[#2A2A2E] bg-[#141416] overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleSection(sec.id)}
                        className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[#1C1C20]/60 transition-colors"
                      >
                        <h3 className="text-lg sm:text-xl text-white font-bold">
                          {sec.heading}
                        </h3>
                        <ChevronDown
                          className={`w-5 h-5 text-[#F5B70A] shrink-0 transition-transform duration-300 ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      <div
                        className={`px-6 pb-6 space-y-4 text-base leading-[1.8] text-[#A1A1AA] ${
                          isOpen ? "block" : "hidden"
                        }`}
                      >
                        {sec.paragraphs.map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bg-[#141416] border border-[#2A2A2E] border-l-4 border-l-[#F5B70A] p-6 my-8 rounded-xl">
                <h4 className="font-bold text-white text-lg mb-2">
                  Best Music Distribution Services in India
                </h4>
                <p className="text-base leading-[1.8] text-[#D4D4D8]">
                  As an artist, you should remember this one thing: the biggest
                  target when you work and distribute your release is to keep as
                  much as possible with your royalties. You need to deal to get more
                  and more up to 100%. In the past of record company dominance, this
                  would have been a luxury dream. However, it is worth checking the
                  details of different packages. Some distribution packages might
                  have a split, but at{" "}
                  <strong className="text-[#F5B70A]">Goldex Media Network</strong>, we
                  offer a transparent model where you keep 100% of your rights.
                </p>
              </div>
            </>
          )}

          <p className="mt-6 text-sm text-[#A1A1AA]">
            <em>
              {seoSec?.subtitle ||
                "#MusicDistributionService #FreeMusicDistribution #GoldexMediaNetwork #SellMusicOnline"}
            </em>
          </p>
        </div>
      </div>
    </section>
  );
}

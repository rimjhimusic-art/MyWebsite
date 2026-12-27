import React from "react";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { ArrowRight, Video } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getCmsSiteData } from "@/lib/cms";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import {
  ContactFormSection,
  FeaturedArtistsSection,
  HeroBackgroundVideo,
} from "@/components/HomeInteractive";
import { RevolutionMaps } from "@/components/RevolutionMaps";
import {
  CountUpNumber,
  HeroHeadlineReveal,
  HomeMotionProvider,
  MagneticGoldButton,
  RevealBlock,
  RevealHeading,
  VevoIconTile,
} from "@/components/HomeMotion";
import {
  FaqAccordionSection,
  FinalCtaBannerSection,
  HowItWorksSection,
  PricingPreviewSection,
  SeoArticleAccordionSection,
  TestimonialsSection,
  WhatIsGoldexSection,
} from "@/components/HomeNewSections";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const cms = await getCmsSiteData();
  const seo = cms.seoMap["home"];
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://goldexmedianetwork.com";
  if (!seo) {
    return {
      alternates: { canonical: siteUrl },
    };
  }
  return {
    title: seo.metaTitle,
    description: seo.metaDescription,
    alternates: { canonical: siteUrl },
    openGraph: {
      title: seo.ogTitle || seo.metaTitle,
      description: seo.ogDescription || seo.metaDescription,
      images: seo.ogImageUrl ? [seo.ogImageUrl] : undefined,
      url: siteUrl,
    },
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ preview?: string }>;
}) {
  const sp = searchParams ? await searchParams : {};
  const previewRequested = sp.preview === "1";

  const [user, cms] = await Promise.all([
    getCurrentUser(),
    getCmsSiteData({ preview: previewRequested }),
  ]);

  const homeMap = cms.sectionMap["home"] || {};
  const heroSec = homeMap["hero"];
  const pricingSec = homeMap["pricing_banner"];
  const storesSec = homeMap["stores"];
  const revSec = homeMap["revolution"];
  const vevoSec = homeMap["vevo"];
  const whatSec = homeMap["what_is_onetab"];
  const seoSec = homeMap["seo_article"];
  const contactSec = homeMap["contact"];

  const marqueeStores = cms.stores.filter((s) => s.showInMarquee);
  // Build symmetric equal halves wide enough to cover up to 8K/32:9 displays seamlessly
  // without loop jumps (`translate3d(-50%)` shifts by exactly one complete half).
  const repeatsPerHalf = marqueeStores.length > 0 ? Math.max(6, Math.ceil(64 / marqueeStores.length)) : 0;
  const halfOne = Array.from({ length: repeatsPerHalf }, () => marqueeStores).flat();
  const storeRowSingle = [...halfOne, ...halfOne];

  const publishedPlans = (cms.plans || []).filter((p) => p.published);
  const publishedFaqs = (cms.faqs || []).filter((f) => f.published);

  let vevoStats = { viewsStat: "2B+", videosStat: "500K+" };
  if (vevoSec?.extraJson) {
    try {
      vevoStats = { ...vevoStats, ...JSON.parse(vevoSec.extraJson) };
    } catch {
      // ignore
    }
  }

  const faqSchemaItems = (
    publishedFaqs.length > 0
      ? publishedFaqs.slice(0, 6)
      : [
          {
            question: "How much does it cost to release a song on Goldex Media Network?",
            answer:
              "You can distribute your audio releases with ₹0 upfront fees on our starter plan and keep 90% of your net streaming royalties plus 100% ownership of your master recordings.",
          },
          {
            question: "Which streaming platforms will my music be delivered to?",
            answer:
              "We distribute to 150+ global & Indian DSPs including Spotify, Apple Music, JioSaavn, Gaana, Wynk, Amazon Music, YouTube Music, Instagram Reels, Facebook Audio, and official VEVO video channels.",
          },
        ]
  ).map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer,
    },
  }));

  return (
    <HomeMotionProvider>
      <div className="min-h-screen bg-[#0A0A0B] text-white">
        <Navbar
          user={user}
          settings={cms.settings}
          navItems={cms.headerNav}
          previewActive={cms.previewActive}
        />

        {/* 1. HERO SECTION + FEATURED TALENT */}
        {(!heroSec || heroSec.enabled !== false) && (
          <section
            className="min-h-[92vh] flex flex-col items-center justify-center relative pt-[110px] pb-16 px-5 text-center overflow-hidden"
            style={heroSec?.bgColor ? { backgroundColor: heroSec.bgColor } : undefined}
          >
            <HeroBackgroundVideo videoUrl={heroSec?.mediaUrl} />

            <div
              className="absolute inset-0 z-[1]"
              style={{
                background:
                  "radial-gradient(circle at 50% 45%, rgba(10,10,11,0.42), rgba(10,10,11,0.92))",
              }}
            />
            <div
              className="absolute inset-0 z-[2] pointer-events-none opacity-[0.04]"
              style={{
                backgroundImage:
                  "radial-gradient(rgba(255,255,255,0.35) 1px, transparent 0)",
                backgroundSize: "3px 3px",
              }}
            />

            <div className="max-w-[920px] z-[3] mb-12 sm:mb-14 relative">
              <div className="mb-5">
                <HeroHeadlineReveal
                  title={heroSec?.title || "Sell Your Music Worldwide."}
                  accentPhrase="Independent India"
                />
              </div>
              <p className="text-base sm:text-lg text-[#D4D4D8] mx-auto mb-8 leading-relaxed max-w-[640px] drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
                {heroSec?.subtitle ||
                  "Upload your tracks to Spotify, Apple Music, TikTok, and 150+ digital stores. Keep 100% of your rights and receive monthly payouts."}
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                <MagneticGoldButton className="w-full sm:w-auto">
                  <Link
                    href={heroSec?.ctaHref || "/signup"}
                    className="goldex-btn-primary goldex-gold-pulse-cta w-full sm:w-auto text-base"
                  >
                    <span>{heroSec?.ctaLabel || "Distribute Now"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </MagneticGoldButton>
                <a
                  href={heroSec?.cta2Href || "#plans"}
                  className="goldex-btn-secondary w-full sm:w-auto text-base"
                >
                  {heroSec?.cta2Label || "View Plans"}
                </a>
              </div>
            </div>

            <FeaturedArtistsSection
              artists={cms.artists}
              sectionLabel={heroSec?.badgeText || "Featured Talent"}
            />
          </section>
        )}

        {/* 2. UNLIMITED DISTRIBUTION VALUE BANNER */}
        {(!pricingSec || pricingSec.enabled !== false) && (
          <section
            id="plans"
            className="bg-[#0d0d10] py-20 md:py-24 px-5 text-center border-t border-[#2A2A2E] relative z-[4]"
            style={pricingSec?.bgColor ? { backgroundColor: pricingSec.bgColor } : undefined}
          >
            <RevealHeading className="max-w-4xl mx-auto">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#F5B70A]/35 bg-[#F5B70A]/10 px-4 py-1.5 text-[13px] font-bold uppercase tracking-wider text-[#F5B70A] mb-5">
                <del className="text-[#A1A1AA] font-medium">₹999/yr</del>
                <span>→</span>
                <span>₹0* Upfront Distribution</span>
              </div>
              <h2 className="goldex-h2 text-white mb-6">
                {pricingSec?.title ? (
                  pricingSec.title.includes("Unlimited Distribution") ? (
                    <>
                      <span className="text-[#F5B70A]">Unlimited Distribution</span>{" "}
                      {pricingSec.title.replace("Unlimited Distribution", "").trim()}
                    </>
                  ) : (
                    pricingSec.title
                  )
                ) : (
                  <>
                    <span className="text-[#F5B70A]">Unlimited Distribution</span> Starting
                    at ₹0*/year
                  </>
                )}
              </h2>
            </RevealHeading>

            <RevealBlock>
              <p className="text-[#D4D4D8] text-base sm:text-lg max-w-[820px] mx-auto mb-3 leading-relaxed">
                {pricingSec?.subtitle ||
                  "Increase the reach of your music across the most popular stores & platforms like Spotify, Apple Music, YouTube and many more."}
              </p>
              {(pricingSec?.bodyHtml ||
                "Empower yourself with unlimited distribution opportunities, and get your music heard by a global audience.\nKeep 100% ownership of your music, maintaining creative control and authority in your music career.")
                .split("\n")
                .filter(Boolean)
                .map((line, i) => (
                  <p
                    key={i}
                    className={
                      i === 0
                        ? "text-[#D4D4D8] text-base sm:text-lg max-w-[820px] mx-auto mb-3 leading-relaxed"
                        : "mt-4 text-[15px] text-[#A1A1AA] max-w-[820px] mx-auto"
                    }
                  >
                    {line}
                  </p>
                ))}
            </RevealBlock>
          </section>
        )}

        {/* 3. HOW IT WORKS */}
        <HowItWorksSection />

        {/* 4. DIGITAL MUSIC STORE SINGLE LEFT-TO-RIGHT MARQUEE */}
        {(!storesSec || storesSec.enabled !== false) && (
          <section
            aria-label="Digital Music Store Distribution Partners"
            data-testid="home-stores-marquee"
            className="stores-marquee-zone py-14 overflow-hidden relative z-[3] border-y border-[#2A2A2E] text-center bg-[#0A0A0B]"
            style={{
              backgroundColor: storesSec?.bgColor || undefined,
              WebkitMaskImage:
                "linear-gradient(to right, transparent, black 10%, black 90%, transparent)",
              maskImage:
                "linear-gradient(to right, transparent, black 10%, black 90%, transparent)",
            }}
          >
            <div className="w-full overflow-hidden">
              <div className="marquee-track-single" data-testid="stores-marquee-row-1">
                {storeRowSingle.map((store, idx) => {
                  const normalizedUrl = store.logoUrl.trim();
                  const displayLogoUrl =
                    normalizedUrl === "/ref/stores/jiosaavn.png"
                      ? "/ref/stores/jiosaavn-dark.png"
                      : normalizedUrl === "/ref/stores/amazon.png"
                      ? "/ref/stores/amazon-dark.png"
                      : normalizedUrl === "/ref/stores/wynk.png"
                      ? "/ref/stores/wynk-dark.png"
                      : normalizedUrl;
                  const isMonochromeDark =
                    normalizedUrl === "/ref/stores/apple.png" ||
                    store.slug === "apple-music";
                  return (
                    <Image
                      key={`r1-${store.id}-${idx}`}
                      src={displayLogoUrl}
                      alt={store.altText || store.name}
                      title={store.name}
                      width={150}
                      height={44}
                      loading="eager"
                      unoptimized={displayLogoUrl.endsWith(".svg")}
                      className={`store-logo-img h-[36px] sm:h-[44px] w-auto max-w-[160px] object-contain shrink-0 ${
                        isMonochromeDark ? "store-logo-mono" : ""
                      }`}
                    />
                  );
                })}
              </div>
            </div>
            <p className="text-white text-[13px] font-semibold mt-8 tracking-[2.5px] uppercase">
              {storesSec?.subtitle && storesSec.subtitle.includes("150+") ? (
                (() => {
                  const [before, ...rest] = storesSec.subtitle.split("150+");
                  return (
                    <>
                      {before}
                      <span className="text-[var(--gold)] font-extrabold">150+</span>
                      {rest.join("150+")}
                    </>
                  );
                })()
              ) : storesSec?.subtitle ? (
                storesSec.subtitle
              ) : (
                <>
                  and <span className="text-[var(--gold)] font-extrabold">150+</span> Digital
                  Stores Available
                </>
              )}
            </p>
          </section>
        )}

        {/* 5. #GOLDEXREVOLUTION + INDIA / NEPAL / BANGLADESH MAPS */}
        {(!revSec || revSec.enabled !== false) && (
          <section
            className="py-24 md:py-32 px-5 sm:px-10 bg-[#0A0A0B] relative overflow-hidden z-[4]"
            style={revSec?.bgColor ? { backgroundColor: revSec.bgColor } : undefined}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "radial-gradient(ellipse 65% 65% at 28% 50%, rgba(245, 183, 10, 0.09) 0%, transparent 72%)",
              }}
            />
            <div className="max-w-[1280px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-10 lg:gap-12 relative">
              <div className="w-full lg:w-[38%] text-center lg:text-left z-[5]">
                <RevealHeading>
                  <span className="text-[13px] font-bold uppercase tracking-[2.5px] text-[#F5B70A] block mb-3">
                    Pan-South Asia Network
                  </span>
                  <h2 className="goldex-h2 text-white mb-6">
                    {revSec?.title?.includes("#GoldexRevolution") ||
                    revSec?.title?.includes("#OneTabRevolution") ? (
                      <>
                        Join the <br />
                        <span className="text-[#F5B70A]">#GoldexRevolution</span>
                      </>
                    ) : (
                      revSec?.title || (
                        <>
                          Join the <br />
                          <span className="text-[#F5B70A]">#GoldexRevolution</span>
                        </>
                      )
                    )}
                  </h2>
                </RevealHeading>
                <RevealBlock>
                  <p className="text-[#D4D4D8] text-base sm:text-[17px] leading-[1.7] max-w-[95%] mx-auto lg:mx-0">
                    {revSec?.subtitle ||
                      "Why join any label if you can be your own boss! Kick start your journey in the entertainment industry with Goldex Media Network's reliable all-in-one distribution solution to manage and sell your content to digital platforms directly. Just Upload, and we'll do the rest for you at no extra cost. Join #GoldexRevolution and spread the sound of independent music with Goldex Media Network now."}
                  </p>
                </RevealBlock>
              </div>

              <RevolutionMaps mediaUrl={revSec?.mediaUrl} />
            </div>
          </section>
        )}

        {/* 6. OFFICIAL VEVO DISTRIBUTION SECTION (strictly preserves VEVO Red #E3001B) */}
        {(!vevoSec || vevoSec.enabled !== false) && (
          <section
            className="bg-[#121215] py-24 md:py-32 px-5 relative overflow-hidden z-[4] border-t border-[#2A2A2E]"
            style={vevoSec?.bgColor ? { backgroundColor: vevoSec.bgColor } : undefined}
          >
            <div
              aria-hidden="true"
              className="absolute top-1/2 right-0 w-1/2 h-[70%] pointer-events-none -translate-y-1/2"
              style={{
                background:
                  "radial-gradient(circle, rgba(227, 0, 27, 0.14) 0%, transparent 68%)",
              }}
            />
            <div className="max-w-[1140px] mx-auto grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-10 lg:gap-12 items-center relative z-[1]">
              <div className="text-center lg:text-left">
                <RevealHeading>
                  <span className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#E3001B]/15 border border-[#E3001B]/35 text-[#FF5C6C] text-[13px] font-bold rounded-full uppercase tracking-[1px] mb-5">
                    <Video className="w-3.5 h-3.5" />{" "}
                    {vevoSec?.badgeText || "VEVO Distribution"}
                  </span>
                  <h2 className="goldex-h2 leading-[1.1] mb-5 text-white">
                    Official <br />
                    <span
                      className="bg-clip-text text-transparent"
                      style={{
                        backgroundImage: "linear-gradient(45deg, #E3001B, #ff4d4d)",
                      }}
                    >
                      {vevoSec?.title?.replace("Official", "").trim() || "VEVO Channel"}
                    </span>
                  </h2>
                  <p className="text-base sm:text-[17px] text-[#D4D4D8] leading-relaxed mb-8 max-w-[560px] mx-auto lg:mx-0">
                    {vevoSec?.subtitle ||
                      "Distribute your music videos on VEVO and reach a global audience. Join the world's leading premium music video network."}
                  </p>
                </RevealHeading>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center max-w-[600px] mx-auto lg:mx-0">
                  <RevealBlock delay={0.05}>
                    <div className="h-full rounded-2xl border border-[#2A2A2E] bg-[#141416] hover:border-[#E3001B]/45 p-5 transition-all hover:-translate-y-1">
                      <VevoIconTile kind="channel" />
                      <h3 className="text-base font-bold text-white mb-1">
                        Official Channel
                      </h3>
                      <p className="text-[13px] text-[#A1A1AA] leading-snug">
                        Get your verified VEVO artist channel.
                      </p>
                    </div>
                  </RevealBlock>
                  <RevealBlock delay={0.12}>
                    <div className="h-full rounded-2xl border border-[#2A2A2E] bg-[#141416] hover:border-[#E3001B]/45 p-5 transition-all hover:-translate-y-1">
                      <VevoIconTile kind="monetize" />
                      <h3 className="text-base font-bold text-white mb-1">
                        Higher Revenue
                      </h3>
                      <p className="text-[13px] text-[#A1A1AA] leading-snug">
                        Premium VEVO ad rates globally.
                      </p>
                    </div>
                  </RevealBlock>
                  <RevealBlock delay={0.18}>
                    <div className="h-full rounded-2xl border border-[#2A2A2E] bg-[#141416] hover:border-[#E3001B]/45 p-5 transition-all hover:-translate-y-1">
                      <VevoIconTile kind="video" />
                      <h3 className="text-base font-bold text-white mb-1">
                        Global Video Reach
                      </h3>
                      <p className="text-[13px] text-[#A1A1AA] leading-snug">
                        Smart TV &amp; Apple TV placement.
                      </p>
                    </div>
                  </RevealBlock>
                </div>

                <Link
                  href={vevoSec?.ctaHref || "/signup"}
                  className="mt-9 px-8 min-h-[48px] bg-[#E3001B] hover:bg-[#ff1a35] text-white rounded-full font-bold text-base inline-flex items-center justify-center gap-2.5 transition-all hover:-translate-y-0.5 shadow-[0_10px_28px_rgba(227,0,27,0.35)] hover:shadow-[0_15px_36px_rgba(227,0,27,0.5)] w-full sm:w-auto"
                >
                  <span>{vevoSec?.ctaLabel || "Start VEVO Distribution"}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div
                data-testid="vevo-channel-card"
                className="goldex-vevo-float-card rounded-[26px] border border-[#E3001B]/40 p-[42px_30px] text-center relative overflow-hidden shadow-[0_30px_65px_rgba(0,0,0,0.6)]"
                style={{
                  background: "linear-gradient(145deg, #240507, #0A0A0B)",
                }}
              >
                <div
                  className="absolute top-0 left-0 w-full h-1.5"
                  style={{
                    background:
                      "linear-gradient(90deg, #E3001B, #ff4d4d, #E3001B)",
                  }}
                />
                <img
                  src={vevoSec?.mediaUrl || "/ref/vevo-logo.png"}
                  alt="VEVO Logo"
                  loading="lazy"
                  decoding="async"
                  className="h-[36px] w-auto mx-auto mb-6 brightness-0 invert"
                />
                <h3 className="text-[1.8rem] font-extrabold text-white mb-2 leading-[1.2]">
                  Get Your <br />
                  Official Channel
                </h3>
                <p className="text-[13px] text-[#A1A1AA] mb-8 uppercase tracking-[1.5px]">
                  Global Video Distribution
                </p>
                <div className="flex justify-center items-center gap-8 sm:gap-10 border-t border-white/15 pt-6">
                  <div>
                    <div className="text-[1.75rem] font-black text-white mb-1">
                      <CountUpNumber value={vevoStats.viewsStat} />
                    </div>
                    <p className="text-[13px] text-[#A1A1AA] uppercase font-bold tracking-wider">
                      Views
                    </p>
                  </div>
                  <div className="h-10 w-px bg-white/15" aria-hidden="true" />
                  <div>
                    <div className="text-[1.75rem] font-black text-white mb-1">
                      <CountUpNumber value={vevoStats.videosStat} />
                    </div>
                    <p className="text-[13px] text-[#A1A1AA] uppercase font-bold tracking-wider">
                      Videos
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 7. WHAT IS GOLDEX MEDIA NETWORK? */}
        {(!whatSec || whatSec.enabled !== false) && (
          <WhatIsGoldexSection whatSec={whatSec} />
        )}

        {/* 8. ARTIST TESTIMONIALS CAROUSEL */}
        <TestimonialsSection />

        {/* 9. PRICING PREVIEW (synced with CMS plans) */}
        <PricingPreviewSection plans={publishedPlans} />

        {/* 10. FAQ ACCORDION (synced with CMS faqs) */}
        <FaqAccordionSection faqs={publishedFaqs} />

        {/* 11. SEO ARTIST RESOURCE GUIDE */}
        {(!seoSec || seoSec.enabled !== false) && (
          <SeoArticleAccordionSection seoSec={seoSec} />
        )}

        {/* 12. FINAL CTA BANNER */}
        <FinalCtaBannerSection />

        {/* 13. CONTACT SECTION */}
        {(!contactSec || contactSec.enabled !== false) && (
          <ContactFormSection
            title={contactSec?.title || "Get In Touch"}
            subtitle={
              contactSec?.subtitle ||
              "Send a message to inquire about our products and services! We are committed to bringing customer satisfaction by providing quality services."
            }
            contactEmail={cms.settings.contactEmail}
            contactPhone={cms.settings.contactPhone}
            contactAddress={cms.settings.contactAddress}
          />
        )}

        {/* Organization & FAQPage Structured Data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              {
                "@context": "https://schema.org",
                "@type": "Organization",
                name: cms.settings.siteName || "Goldex Media Network",
                legalName: `${
                  cms.settings.copyrightCompanyName ||
                  "Goldex Media Network Private Limited"
                }`,
                url:
                  process.env.NEXT_PUBLIC_SITE_URL ||
                  "https://goldexmedianetwork.com",
                email:
                  cms.settings.contactEmail || "support@goldexmedianetwork.com",
                telephone: cms.settings.contactPhone || "+918724804659",
                address: {
                  "@type": "PostalAddress",
                  addressLocality: "Guwahati",
                  addressRegion: "Assam",
                  addressCountry: "IN",
                },
                sameAs: [
                  cms.settings.instagramEnabled !== false
                    ? cms.settings.instagramUrl
                    : "",
                  cms.settings.facebookEnabled !== false
                    ? cms.settings.facebookUrl
                    : "",
                  cms.settings.youtubeEnabled !== false
                    ? cms.settings.youtubeUrl
                    : "",
                ].filter(Boolean),
              },
              {
                "@context": "https://schema.org",
                "@type": "FAQPage",
                mainEntity: faqSchemaItems,
              },
            ]),
          }}
        />

        <Footer settings={cms.settings} footerNav={cms.footerNav} />
      </div>
    </HomeMotionProvider>
  );
}

"use client";

import React, { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Globe, Loader2, Send, X } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { CountUpNumber, HeroParallaxWrap, useSafeReducedMotion } from "@/components/HomeMotion";
import { useAnimationLifecycle } from "@/components/AnimationLifecycle";
import {
  AppleMusicIcon,
  FacebookIcon,
  InstagramIcon,
  SpotifyIcon,
  VerifiedBadgeIcon,
  YouTubeIcon,
} from "@/components/BrandIcons";

export interface FeaturedArtistItem {
  id: string;
  name: string;
  roleBadge: string;
  bio: string;
  imageUrl: string;
  verified: boolean;
  facebookUrl?: string | null;
  instagramUrl?: string | null;
  youtubeUrl?: string | null;
  spotifyUrl?: string | null;
  appleMusicUrl?: string | null;
  websiteUrl?: string | null;
  otherSocialsJson?: string | null;
}

interface HeroClip {
  video: string;
  poster: string;
}

const DEFAULT_HERO_CLIPS: HeroClip[] = [
  {
    video: "/ref/video/hero-studio-perform.mp4",
    poster: "/ref/video/hero-studio-perform.webp",
  },
  {
    video: "/ref/video/hero-singer-mic.mp4",
    poster: "/ref/video/hero-singer-mic.webp",
  },
  {
    video: "/ref/video/hero-guitar-studio.mp4",
    poster: "/ref/video/hero-guitar-studio.webp",
  },
];

export function HeroBackgroundVideo({ videoUrl }: { videoUrl?: string | null }) {
  const customClip =
    videoUrl &&
    videoUrl.trim() &&
    !DEFAULT_HERO_CLIPS.some((c) => c.video === videoUrl.trim());

  const clips: HeroClip[] = customClip
    ? [{ video: videoUrl.trim(), poster: "/ref/video/hero-studio-perform.webp" }]
    : DEFAULT_HERO_CLIPS;

  const [activeIdx, setActiveIdx] = useState(0);
  const [allowVideo, setAllowVideo] = useState(true);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lifecycle = useAnimationLifecycle();

  useEffect(() => {
    const unregister = lifecycle?.registerEffect("hero-background-video");
    return () => unregister?.();
  }, [lifecycle]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const evaluate = () => {
      const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      const saveData = Boolean(conn?.saveData);
      // Play hero background video on all resolutions unless Save-Data is explicitly enabled
      setAllowVideo(!saveData);
    };
    evaluate();
  }, []);

  useEffect(() => {
    if (clips.length <= 1) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setVideoFailed(false);
      setActiveIdx((prev) => (prev + 1) % clips.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [clips.length]);

  const activeClip = clips[activeIdx] || clips[0];

  const attemptPlay = React.useCallback(() => {
    const vid = videoRef.current;
    if (!vid || !allowVideo) return;
    if (typeof document !== "undefined" && document.hidden) return;
    vid.muted = true;
    vid.defaultMuted = true;
    vid.playsInline = true;
    const p = vid.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        // Autoplay blocked by browser policy; gracefully keep high-res poster visible
      });
    }
  }, [allowVideo]);

  useEffect(() => {
    if (!allowVideo) return;
    const vid = videoRef.current;
    if (vid && activeClip) {
      if (vid.getAttribute("src") !== activeClip.video) {
        vid.src = activeClip.video;
        vid.poster = activeClip.poster;
        vid.load();
      }
      attemptPlay();
    }
    const onRecover = () => attemptPlay();
    window.addEventListener("goldex:anim-recover", onRecover);
    document.addEventListener("visibilitychange", onRecover);
    return () => {
      window.removeEventListener("goldex:anim-recover", onRecover);
      document.removeEventListener("visibilitychange", onRecover);
    };
  }, [allowVideo, activeIdx, activeClip, attemptPlay]);

  return (
    <HeroParallaxWrap className="absolute inset-0 w-full h-full z-0 overflow-hidden bg-[#0A0A0B]">
      {/* Real first-frame WebP posters with gentle Ken-Burns pan/zoom */}
      {clips.map((clip, idx) => (
        <img
          key={clip.poster + idx}
          src={clip.poster}
          alt=""
          aria-hidden="true"
          fetchPriority={idx === 0 ? "high" : "low"}
          loading={idx === 0 ? "eager" : "lazy"}
          decoding="async"
          className={`goldex-ken-burns absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-1000 ${
            idx === activeIdx ? "opacity-100" : "opacity-0"
          }`}
          style={{
            filter: "brightness(0.74) contrast(1.12) saturate(0.9)",
          }}
        />
      ))}

      {/* Persistent muted inline video across all resolutions (1080p, 2K, 4K, 8K, Ultra-Wide, Mobile) */}
      {allowVideo && !videoFailed && activeClip && (
        <video
          ref={videoRef}
          src={activeClip.video}
          poster={activeClip.poster}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          onLoadedMetadata={attemptPlay}
          onLoadedData={attemptPlay}
          onCanPlay={attemptPlay}
          onStalled={attemptPlay}
          onError={() => setVideoFailed(true)}
          className="absolute inset-0 z-[1] w-full h-full object-cover object-center"
          style={{
            filter: "brightness(0.76) contrast(1.12) saturate(0.9)",
          }}
        />
      )}
    </HeroParallaxWrap>
  );
}

function InteractiveArtistCard({
  artist,
  isCarousel,
  onClick,
  index,
}: {
  artist: FeaturedArtistItem;
  isCarousel: boolean;
  onClick: (e: React.MouseEvent<HTMLDivElement>, artist: FeaturedArtistItem) => void;
  index: number;
}) {
  const prefersReduced = useSafeReducedMotion();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = (e.clientX - rect.left) / rect.width;
    const yPct = (e.clientY - rect.top) / rect.height;
    const ry = prefersReduced ? 0 : (xPct - 0.5) * 14;
    const rx = prefersReduced ? 0 : (0.5 - yPct) * 14;
    setTilt({ rx, ry, gx: xPct * 100, gy: yPct * 100, hovering: true });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });
  };

  return (
    <motion.div
      data-testid="featured-artist-card"
      initial={prefersReduced ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.55, delay: (index % 4) * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className={
        isCarousel
          ? "w-[78vw] max-w-[310px] sm:w-[320px] shrink-0 snap-center"
          : "w-[80vw] max-w-[330px] md:w-full md:max-w-none shrink-0 snap-center"
      }
    >
      <div
        onClick={(e) => onClick(e, artist)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          transform: tilt.hovering
            ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-8px)`
            : "perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)",
          transition: tilt.hovering
            ? "transform 120ms ease-out, border-color 250ms ease, box-shadow 250ms ease"
            : "transform 420ms cubic-bezier(0.22,1,0.36,1), border-color 250ms ease, box-shadow 250ms ease",
        }}
        className="group relative h-[330px] w-full rounded-[20px] bg-[#141416] border border-[#2A2A2E] overflow-hidden cursor-pointer text-left hover:border-[#F5B70A] hover:shadow-[0_22px_45px_rgba(245,183,10,0.18)]"
      >
      <div className="w-full h-full absolute inset-0">
        <img
          src={artist.imageUrl || "/ref/abir.jpg"}
          alt={artist.name}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover object-top transition-all duration-500 grayscale-[15%] group-hover:scale-110 group-hover:grayscale-0"
        />
        <div
          className="absolute inset-0 w-full h-full"
          style={{
            background:
              "linear-gradient(to top, #0A0A0B 10%, rgba(10,10,11,0.45) 58%, transparent)",
          }}
        />
        {/* Moving radial glare */}
        {!prefersReduced && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              opacity: tilt.hovering ? 1 : 0,
              background: `radial-gradient(280px circle at ${tilt.gx}% ${tilt.gy}%, rgba(245,183,10,0.22), transparent 65%)`,
            }}
          />
        )}
      </div>
      <div className="absolute bottom-5 left-5 right-5 z-[2]">
        <div className="text-[1.35rem] font-bold text-white mb-1 flex items-center gap-1.5">
          <span className="truncate">{artist.name}</span>
          {artist.verified && (
            <motion.span
              className="inline-flex shrink-0"
              whileHover={prefersReduced ? undefined : { scale: 1.25, rotate: [0, -8, 8, 0] }}
              transition={{ duration: 0.3 }}
            >
              <VerifiedBadgeIcon className="w-[18px] h-[18px]" />
            </motion.span>
          )}
        </div>
        <div className="text-[13px] font-medium text-[#A1A1AA] uppercase tracking-[1px]">
          {artist.roleBadge || "Independent Artist"}
        </div>
      </div>
      </div>
    </motion.div>
  );
}

export function FeaturedArtistsSection({
  artists,
  sectionLabel = "Featured Talent",
}: {
  artists: FeaturedArtistItem[];
  sectionLabel?: string;
}) {
  const [selected, setSelected] = useState<FeaturedArtistItem | null>(null);
  const [paused, setPaused] = useState(false);
  const [mobileIdx, setMobileIdx] = useState(0);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const mobileSnapRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  const isCarousel = artists.length > 3;

  const handleCardClick = (
    e: React.MouseEvent<HTMLDivElement>,
    artist: FeaturedArtistItem
  ) => {
    const x = e.clientX / window.innerWidth;
    const y = e.clientY / window.innerHeight;
    try {
      confetti({
        particleCount: 120,
        spread: 90,
        origin: { x, y },
        colors: ["#F5B70A", "#FDE68A", "#ffffff", "#D99A00"],
        disableForReducedMotion: true,
      });
    } catch {
      // ignore confetti errors
    }
    setSelected(artist);
  };

  const scrollCarousel = (dir: number) => {
    if (!trackRef.current) return;
    const step = 360 * dir;
    trackRef.current.scrollBy({ left: step, behavior: "smooth" });
  };

  const renderCard = (artist: FeaturedArtistItem, idx: number, keySuffix = "") => (
    <InteractiveArtistCard
      key={`${artist.id}${keySuffix}`}
      artist={artist}
      isCarousel={isCarousel}
      onClick={handleCardClick}
      index={idx}
    />
  );

  const configuredSocials = selected
    ? (() => {
        const extraLinks: Array<{ label: string; url: string }> = (() => {
          if (!selected.otherSocialsJson) return [];
          try {
            const parsed = JSON.parse(selected.otherSocialsJson);
            return Array.isArray(parsed)
              ? parsed.filter((x) => x && typeof x.url === "string" && x.url.trim().length > 0)
              : [];
          } catch {
            return [];
          }
        })();

        const base = [
          {
            key: "facebook",
            url: selected.facebookUrl,
            label: "Facebook",
            hoverClass: "hover:bg-[#1877F2]/25 hover:border-[#1877F2]",
            icon: <FacebookIcon className="w-[18px] h-[18px]" color="#1877F2" />,
          },
          {
            key: "instagram",
            url: selected.instagramUrl,
            label: "Instagram",
            hoverClass: "hover:bg-[#E1306C]/25 hover:border-[#E1306C]",
            icon: <InstagramIcon className="w-[18px] h-[18px]" color="#E1306C" />,
          },
          {
            key: "youtube",
            url: selected.youtubeUrl,
            label: "YouTube",
            hoverClass: "hover:bg-[#FF0000]/25 hover:border-[#FF0000]",
            icon: <YouTubeIcon className="w-[18px] h-[18px]" color="#FF0000" />,
          },
          {
            key: "spotify",
            url: selected.spotifyUrl,
            label: "Spotify",
            hoverClass: "hover:bg-[#1DB954]/25 hover:border-[#1DB954]",
            icon: <SpotifyIcon className="w-[18px] h-[18px]" color="#1DB954" />,
          },
          {
            key: "apple_music",
            url: selected.appleMusicUrl,
            label: "Apple Music",
            hoverClass: "hover:bg-[#FA243C]/25 hover:border-[#FA243C]",
            icon: <AppleMusicIcon className="w-[18px] h-[18px]" color="#FA243C" />,
          },
          {
            key: "website",
            url: selected.websiteUrl,
            label: "Website",
            hoverClass: "hover:bg-[#3b82f6]/25 hover:border-[#3b82f6]",
            icon: <Globe className="w-[18px] h-[18px] text-[#60a5fa]" />,
          },
          ...extraLinks.map((extra, idx) => ({
            key: `extra-${idx}`,
            url: extra.url,
            label: extra.label || "Link",
            hoverClass: "hover:bg-white/20 hover:border-white/50",
            icon: <Globe className="w-[18px] h-[18px] text-white" />,
          })),
        ];

        return base.filter((s) => Boolean(s.url && s.url.trim()));
      })()
    : [];

  const handleMobileSnapScroll = () => {
    const el = mobileSnapRef.current;
    if (!el || artists.length === 0) return;
    const cardWidth = el.scrollWidth / artists.length;
    if (cardWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / cardWidth);
    setMobileIdx(Math.max(0, Math.min(artists.length - 1, idx)));
  };

  return (
    <>
      <div className="w-full max-w-[1120px] z-[3] relative mx-auto">
        <span className="text-[13px] font-bold text-[#F5B70A] uppercase tracking-[2px] mb-5 block text-center">
          {sectionLabel}
        </span>

        {isCarousel ? (
          <div
            className="relative group/carousel"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onTouchStart={(e) => {
              setPaused(true);
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              const endX = e.changedTouches[0]?.clientX ?? null;
              if (touchStartX.current !== null && endX !== null) {
                const diff = touchStartX.current - endX;
                if (Math.abs(diff) > 30) scrollCarousel(diff > 0 ? 1 : -1);
              }
              setTimeout(() => setPaused(false), 1500);
            }}
          >
            <button
              type="button"
              onClick={() => scrollCarousel(-1)}
              aria-label="Previous featured artists"
              className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/75 border border-white/20 text-white items-center justify-center hover:bg-[#F5B70A] hover:text-[#0A0A0B] hover:border-[#F5B70A] transition-all cursor-pointer shadow-lg"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(1)}
              aria-label="Next featured artists"
              className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/75 border border-white/20 text-white items-center justify-center hover:bg-[#F5B70A] hover:text-[#0A0A0B] hover:border-[#F5B70A] transition-all cursor-pointer shadow-lg"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div
              ref={trackRef}
              className="overflow-x-auto no-scrollbar rounded-[20px] snap-x snap-mandatory"
              data-testid="featured-artist-carousel"
            >
              <div
                className={`artist-marquee-track flex gap-5 pr-5 w-max py-2 ${
                  paused ? "artist-marquee-paused" : ""
                }`}
              >
                {artists.map((a, idx) => renderCard(a, idx, "-a"))}
                {artists.map((a, idx) => renderCard(a, idx, "-b"))}
              </div>
            </div>
          </div>
        ) : (
          <div>
            <div
              ref={mobileSnapRef}
              onScroll={handleMobileSnapScroll}
              data-testid="featured-artist-grid"
              className={`flex md:grid gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar pb-2 md:pb-0 mx-auto ${
                artists.length === 1
                  ? "md:grid-cols-1 md:max-w-[360px]"
                  : artists.length === 2
                  ? "md:grid-cols-2 md:max-w-[740px]"
                  : "md:grid-cols-3"
              }`}
            >
              {artists.map((artist, idx) => renderCard(artist, idx))}
            </div>
            {artists.length > 1 && (
              <div
                data-testid="featured-artist-mobile-dots"
                className="mt-4 flex md:hidden items-center justify-center gap-2"
              >
                {artists.map((artist, idx) => (
                  <button
                    key={artist.id}
                    type="button"
                    aria-label={`View ${artist.name}`}
                    onClick={() => {
                      const el = mobileSnapRef.current;
                      if (!el) return;
                      const cardWidth = el.scrollWidth / artists.length;
                      el.scrollTo({ left: idx * cardWidth, behavior: "smooth" });
                    }}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      mobileIdx === idx
                        ? "w-6 bg-[#F5B70A]"
                        : "w-2 bg-[#2A2A2E] hover:bg-[#A1A1AA]"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-[2000] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
          onClick={() => setSelected(null)}
        >
          <div
            data-testid="artist-profile-popup"
            className="relative w-full max-w-[540px] min-h-[470px] sm:min-h-[540px] max-h-[90vh] rounded-[26px] border border-white/20 shadow-[0_25px_70px_rgba(0,0,0,0.8)] overflow-hidden bg-black flex flex-col justify-end"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Full Artist Portrait Background with responsive face-safe framing */}
            <img
              src={selected.imageUrl || "/ref/abir.jpg"}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover object-top scale-105 blur-lg opacity-40"
            />
            <img
              src={selected.imageUrl || "/ref/abir.jpg"}
              alt={selected.name}
              className="absolute inset-0 w-full h-full object-cover object-top"
            />

            {/* Subtle dark cinematic gradient + light transparent black glass overlay */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0.32) 48%, rgba(0,0,0,0.72) 100%)",
              }}
            />

            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/45 hover:bg-[#E3001B] backdrop-blur-md border border-white/20 text-white flex items-center justify-center z-20 cursor-pointer transition-all hover:rotate-90"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Clear breathing room above so artist face stays unobstructed */}
            <div className="h-[190px] sm:h-[240px] shrink-0 pointer-events-none" />

            {/* Glassmorphism Overlay Content Card */}
            <div className="relative z-10 m-3 sm:m-5 rounded-[20px] bg-black/45 backdrop-blur-md border border-white/15 p-5 sm:p-6 text-left shadow-[0_12px_40px_rgba(0,0,0,0.45)] overflow-y-auto max-h-[55vh]">
              <h3 className="text-[1.6rem] sm:text-[2rem] font-extrabold text-white mb-1 flex items-center gap-2 leading-tight">
                <span>{selected.name}</span>
                {selected.verified && <VerifiedBadgeIcon className="w-5 h-5 shrink-0" />}
              </h3>
              <div className="text-[#60a5fa] text-xs sm:text-[0.82rem] font-bold uppercase mb-3 tracking-[1.2px]">
                {selected.roleBadge || "Independent Artist"}
              </div>
              <p className="text-sm sm:text-[0.95rem] text-zinc-100/90 leading-[1.65] mb-4">
                {selected.bio}
              </p>

              {configuredSocials.length > 0 && (
                <div className="flex flex-wrap gap-2.5 pt-1" data-testid="artist-modal-socials">
                  {configuredSocials.map((s) => (
                    <a
                      key={s.key}
                      href={s.url!}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={s.label}
                      title={s.label}
                      className={`w-10 h-10 rounded-full bg-black/50 backdrop-blur-md border border-white/20 ${s.hoverClass} hover:-translate-y-0.5 flex items-center justify-center transition-all`}
                    >
                      {s.icon}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function AnimatedStatBubbles() {
  return (
    <div className="contents">
      <div className="stat-bubble sb-1">
        <div className="sb-number">
          <CountUpNumber value="1L+" />
        </div>
        <div className="sb-label">Tracks</div>
      </div>
      <div className="stat-bubble sb-2">
        <div className="sb-number">
          <CountUpNumber value="10M+" />
        </div>
        <div className="sb-label">Plays</div>
      </div>
      <div className="stat-bubble sb-3">
        <div className="sb-number">
          <CountUpNumber value="10K+" />
        </div>
        <div className="sb-label">Artists</div>
      </div>
      <div className="stat-bubble sb-4">
        <div className="sb-number">
          <CountUpNumber value="150+" />
        </div>
        <div className="sb-label">Stores</div>
      </div>
    </div>
  );
}

export function ContactFormSection({
  title = "Get In Touch",
  subtitle = "Send a message to inquire about our products and services! We are committed to bringing customer satisfaction by providing quality services.",
  contactEmail = "support@goldexmedianetwork.com",
  contactPhone = "+918724804659",
  contactAddress = "Assam, Guwahati, India",
}: {
  title?: string;
  subtitle?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactAddress?: string;
}) {
  const { showToast } = useToast();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = React.useRef(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();
    const trimmedMessage = form.message.trim();
    if (trimmedName.length < 2) {
      const msg = "Name must be at least 2 characters.";
      setErrorMessage(msg);
      showToast(msg, "error");
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      const msg = "Please enter a valid email address.";
      setErrorMessage(msg);
      showToast(msg, "error");
      return;
    }
    if (trimmedMessage.length < 5) {
      const msg = "Message must be at least 5 characters.";
      setErrorMessage(msg);
      showToast(msg, "error");
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setSentMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        const errText = data?.error || "Failed to send message. Please try again.";
        setErrorMessage(errText);
        showToast(errText, "error");
        return;
      }
      setSentMessage("Successfully Sent!");
      showToast("Successfully Sent!", "success");
      setForm({ name: "", email: "", phone: "", message: "" });
    } catch {
      const netErr = "Network error while sending message. Please try again.";
      setErrorMessage(netErr);
      showToast(netErr, "error");
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <section
      id="contact"
      className="bg-[#0A0A0B] flex justify-center items-center py-24 md:py-32 px-5 relative z-[5] border-t border-[#2A2A2E]"
    >
      <div className="w-full max-w-[1140px] grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] rounded-[20px] overflow-hidden border border-[#2A2A2E] shadow-2xl">
        <div
          className="p-8 sm:p-12 text-white flex flex-col justify-center"
          style={{
            background: "radial-gradient(circle at top left, #1e293b, #0f172a)",
          }}
        >
          <span className="text-[13px] font-bold uppercase tracking-[2px] text-[#F5B70A] mb-3">
            Direct Artist Support
          </span>
          <h2 className="goldex-h2 text-white mb-4">
            {title}
          </h2>
          <p className="text-base leading-relaxed text-[#CBD5E1] mb-7">
            {subtitle}
          </p>
          <div className="space-y-2 mb-7 text-sm text-[#E2E8F0]">
            <div>
              <span className="text-[#94A3B8]">Email:</span>{" "}
              <a href={`mailto:${contactEmail}`} className="font-medium text-white hover:text-[#F5B70A] transition-colors">
                {contactEmail}
              </a>
            </div>
            <div>
              <span className="text-[#94A3B8]">Phone / WhatsApp:</span>{" "}
              <a href={`tel:${contactPhone.replace(/\s+/g, "")}`} className="font-medium text-white hover:text-[#F5B70A] transition-colors">
                {contactPhone}
              </a>
            </div>
            <div>
              <span className="text-[#94A3B8]">Headquarters:</span>{" "}
              <span className="font-medium text-white">{contactAddress}</span>
            </div>
          </div>
          <div
            data-testid="contact-mailbox-showcase"
            className="bg-white/10 border border-white/15 px-6 py-7 rounded-[14px] flex flex-col items-center justify-center text-center shadow-[0_12px_32px_rgba(0,0,0,0.25)]"
          >
            <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-400/20 via-blue-500/15 to-amber-500/25 border border-amber-300/35 flex items-center justify-center shadow-[0_0_28px_rgba(245,183,10,0.2)] goldex-mailbox-float">
              <svg
                viewBox="0 0 64 64"
                className="w-11 h-11"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="goldexMailGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FDE68A" />
                    <stop offset="55%" stopColor="#F5B70A" />
                    <stop offset="100%" stopColor="#D99A00" />
                  </linearGradient>
                </defs>
                <path
                  d="M10 24L32 10L54 24V48C54 50.2091 52.2091 52 50 52H14C11.7909 52 10 50.2091 10 48V24Z"
                  fill="rgba(255,255,255,0.08)"
                  stroke="url(#goldexMailGrad)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M17 21H47V34L32 43L17 34V21Z"
                  fill="rgba(255,255,255,0.92)"
                />
                <path
                  d="M23 26H41M23 30.5H35"
                  stroke="#0f172a"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M10 25L32 39L54 25"
                  stroke="url(#goldexMailGrad)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <span className="mt-4 inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-[1.5px] text-[#F5B70A]">
              Goldex Media Network Desk
            </span>
          </div>
        </div>

        <div className="bg-white p-8 sm:p-12 text-[#0F172A]">
          <h3 className="text-[1.75rem] font-bold mb-6 text-[#0F172A]">
            Ask us any questions you have.
          </h3>

          {sentMessage && (
            <div
              role="status"
              data-testid="contact-success-banner"
              className="mb-5 p-3.5 rounded-xl bg-[#dcfce7] text-[#166534] border border-[#22c55e] text-sm font-bold text-center"
            >
              {sentMessage}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              data-testid="contact-error-banner"
              className="mb-5 p-3.5 rounded-xl bg-[#fee2e2] text-[#991b1b] border border-[#ef4444] text-sm font-semibold text-center"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="contact-name"
                className="block text-[13px] font-semibold uppercase tracking-wide text-[#334155] mb-1.5"
              >
                Your Name *
              </label>
              <input
                id="contact-name"
                type="text"
                name="name"
                autoComplete="name"
                required
                placeholder="e.g. Aarav Sharma"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full p-3.5 border border-[#CBD5E1] rounded-xl text-[15px] bg-[#F8FAFC] text-[#0F172A] placeholder:text-[#64748B] outline-none focus:border-[#D99A00] focus:ring-2 focus:ring-[#F5B70A]/35 focus:bg-white focus:-translate-y-0.5 transition-all"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-[13px] font-semibold uppercase tracking-wide text-[#334155] mb-1.5"
                >
                  Email Address *
                </label>
                <input
                  id="contact-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  placeholder="artist@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full p-3.5 border border-[#CBD5E1] rounded-xl text-[15px] bg-[#F8FAFC] text-[#0F172A] placeholder:text-[#64748B] outline-none focus:border-[#D99A00] focus:ring-2 focus:ring-[#F5B70A]/35 focus:bg-white focus:-translate-y-0.5 transition-all"
                />
              </div>
              <div>
                <label
                  htmlFor="contact-phone"
                  className="block text-[13px] font-semibold uppercase tracking-wide text-[#334155] mb-1.5"
                >
                  Phone / WhatsApp
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  name="phone"
                  autoComplete="tel"
                  placeholder="+91 98765 43210"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full p-3.5 border border-[#CBD5E1] rounded-xl text-[15px] bg-[#F8FAFC] text-[#0F172A] placeholder:text-[#64748B] outline-none focus:border-[#D99A00] focus:ring-2 focus:ring-[#F5B70A]/35 focus:bg-white focus:-translate-y-0.5 transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="block text-[13px] font-semibold uppercase tracking-wide text-[#334155] mb-1.5"
              >
                Your Message *
              </label>
              <textarea
                id="contact-message"
                name="message"
                required
                placeholder="Tell us about your upcoming release or label inquiry..."
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full p-3.5 border border-[#CBD5E1] rounded-xl text-[15px] bg-[#F8FAFC] text-[#0F172A] placeholder:text-[#64748B] outline-none focus:border-[#D99A00] focus:ring-2 focus:ring-[#F5B70A]/35 focus:bg-white focus:-translate-y-0.5 transition-all resize-none h-[120px]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] px-8 rounded-full bg-[#F5B70A] hover:bg-[#D99A00] text-[#0A0A0B] text-base font-bold cursor-pointer transition-all hover:-translate-y-0.5 shadow-[0_10px_28px_rgba(245,183,10,0.3)] inline-flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : sentMessage ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Message Sent</span>
                </>
              ) : (
                <>
                  <span>Send Message</span>
                  <Send className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  MotionConfig,
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";

const GOLDEX_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function CustomGoldCursor() {
  const prefersReduced = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState(false);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);
  const ringX = useSpring(mouseX, { stiffness: 320, damping: 28, mass: 0.4 });
  const ringY = useSpring(mouseY, { stiffness: 320, damping: 28, mass: 0.4 });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const updateEnabled = () => setEnabled(finePointer.matches && !prefersReduced);
    updateEnabled();
    finePointer.addEventListener("change", updateEnabled);
    return () => finePointer.removeEventListener("change", updateEnabled);
  }, [prefersReduced]);

  useEffect(() => {
    if (!enabled) return;
    const onMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      setVisible(true);
      const target = e.target as HTMLElement | null;
      const interactive = Boolean(
        target?.closest("a, button, [role='button'], [data-magnetic], [data-testid='featured-artist-card']")
      );
      setActive(interactive);
    };
    const onLeave = () => setVisible(false);

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [enabled, mouseX, mouseY]);

  if (!enabled || !visible) return null;

  return (
    <>
      <motion.div
        aria-hidden="true"
        className="goldex-custom-cursor pointer-events-none fixed left-0 top-0 z-[75] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#F5B70A]/65 bg-[#F5B70A]/10"
        style={{
          x: ringX,
          y: ringY,
          width: active ? 44 : 30,
          height: active ? 44 : 30,
          transition: "width 180ms ease, height 180ms ease",
        }}
      />
      <motion.div
        aria-hidden="true"
        className="goldex-custom-cursor pointer-events-none fixed left-0 top-0 z-[76] h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F5B70A] shadow-[0_0_12px_rgba(245,183,10,0.8)]"
        style={{ x: mouseX, y: mouseY }}
      />
    </>
  );
}

export function HomeMotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <CustomGoldCursor />
      {children}
    </MotionConfig>
  );
}

export function HeroParallaxWrap({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  // Subtle 0.3x parallax translation on scroll
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);

  return (
    <div ref={ref} className={className}>
      <motion.div
        className="h-full w-full"
        style={prefersReduced ? undefined : { y }}
      >
        {children}
      </motion.div>
    </div>
  );
}

export function HeroHeadlineReveal({
  title,
  accentPhrase = "Independent India",
}: {
  title: string;
  accentPhrase?: string;
}) {
  const prefersReduced = useReducedMotion();
  const trimmed = (title || "").trim();
  const idx = trimmed.toLowerCase().indexOf(accentPhrase.toLowerCase());

  let segments: Array<{ text: string; highlight: boolean }>;
  if (idx >= 0) {
    segments = [
      { text: trimmed.slice(0, idx), highlight: false },
      { text: trimmed.slice(idx, idx + accentPhrase.length), highlight: true },
      { text: trimmed.slice(idx + accentPhrase.length), highlight: false },
    ];
  } else {
    const lastSpace = trimmed.lastIndexOf(" ");
    segments =
      lastSpace > 0
        ? [
            { text: trimmed.slice(0, lastSpace + 1), highlight: false },
            { text: trimmed.slice(lastSpace + 1), highlight: true },
          ]
        : [{ text: trimmed, highlight: false }];
  }

  let wordIndex = 0;

  return (
    <h1 className="goldex-h1 tracking-tight text-white">
      {segments.map((seg, sIdx) => {
        const words = seg.text.split(/(\s+)/);
        return (
          <React.Fragment key={sIdx}>
            {words.map((token, wIdx) => {
              if (!token) return null;
              if (/^\s+$/.test(token)) {
                return <React.Fragment key={wIdx}>{token}</React.Fragment>;
              }
              const currentIdx = wordIndex++;
              if (prefersReduced) {
                return (
                  <span
                    key={wIdx}
                    className={
                      seg.highlight
                        ? "goldex-word-shimmer inline-block"
                        : "inline-block"
                    }
                  >
                    {token}
                  </span>
                );
              }
              return (
                <span
                  key={wIdx}
                  className="inline-block overflow-hidden align-bottom pb-[0.06em] -mb-[0.06em]"
                >
                  <motion.span
                    className={
                      seg.highlight
                        ? "goldex-word-shimmer inline-block"
                        : "inline-block"
                    }
                    initial={{ opacity: 0, y: "105%" }}
                    animate={{ opacity: 1, y: "0%" }}
                    transition={{
                      duration: 0.62,
                      delay: 0.08 + currentIdx * 0.055,
                      ease: GOLDEX_EASE,
                    }}
                  >
                    {token}
                  </motion.span>
                </span>
              );
            })}
          </React.Fragment>
        );
      })}
    </h1>
  );
}

export function MagneticGoldButton({
  children,
  className = "",
  strength = 6,
}: {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 320, damping: 22 });
  const springY = useSpring(y, { stiffness: 320, damping: 22 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced || !ref.current) return;
    if (typeof window !== "undefined" && !window.matchMedia("(hover: hover)").matches) return;
    const rect = ref.current.getBoundingClientRect();
    const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    x.set(Math.max(-1, Math.min(1, relX)) * strength);
    y.set(Math.max(-1, Math.min(1, relY)) * strength);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      data-magnetic="true"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={prefersReduced ? undefined : { x: springX, y: springY }}
      whileTap={prefersReduced ? undefined : { scale: 0.97 }}
      className={`inline-block ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function RevealHeading({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.65, delay, ease: GOLDEX_EASE }}
    >
      {children}
    </motion.div>
  );
}

export function RevealBlock({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.6, delay, ease: GOLDEX_EASE }}
    >
      {children}
    </motion.div>
  );
}

function parseMetricDisplay(display: string): {
  prefix: string;
  target: number;
  suffix: string;
} | null {
  const match = display.trim().match(/^([^\d]*)(\d+(?:\.\d+)?)(.*)$/);
  if (!match) return null;
  const target = Number.parseFloat(match[2]);
  if (!Number.isFinite(target)) return null;
  return { prefix: match[1] || "", target, suffix: match[3] || "" };
}

export function CountUpNumber({
  value,
  className = "",
  duration = 1.4,
}: {
  value: string;
  className?: string;
  duration?: number;
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  const parsed = React.useMemo(() => parseMetricDisplay(value), [value]);
  const [rendered, setRendered] = useState(value);

  useEffect(() => {
    if (!parsed || prefersReduced || !inView) {
      setRendered(value);
      return;
    }
    const decimals = String(parsed.target).includes(".")
      ? String(parsed.target).split(".")[1]?.length || 0
      : 0;
    const controls = animate(0, parsed.target, {
      duration,
      ease: GOLDEX_EASE,
      onUpdate(latest) {
        const formatted =
          decimals > 0 ? latest.toFixed(decimals) : Math.round(latest).toString();
        setRendered(`${parsed.prefix}${formatted}${parsed.suffix}`);
      },
      onComplete() {
        setRendered(value);
      },
    });
    return () => controls.stop();
  }, [inView, prefersReduced, value, duration, parsed]);

  return (
    <span ref={ref} className={className}>
      {rendered}
    </span>
  );
}

export function VevoIconTile({
  kind,
}: {
  kind: "video" | "channel" | "monetize";
}) {
  const prefersReduced = useReducedMotion();

  return (
    <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E3001B]/35 bg-[#E3001B]/12 text-[#FF3B4E] shadow-[0_0_24px_rgba(227,0,27,0.18)]">
      <svg
        width="30"
        height="30"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {kind === "video" && (
          <>
            <motion.rect
              x="2"
              y="5"
              width="20"
              height="14"
              rx="3"
              initial={prefersReduced ? false : { pathLength: 0.2, opacity: 0.6 }}
              whileInView={{ pathLength: 1, opacity: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.9, ease: GOLDEX_EASE }}
            />
            <motion.polygon
              points="10 9 16 12 10 15 10 9"
              fill="currentColor"
              initial={prefersReduced ? false : { scale: 0.7, opacity: 0 }}
              whileInView={{ scale: 1, opacity: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.5, delay: 0.3 }}
            />
          </>
        )}
        {kind === "channel" && (
          <>
            <motion.path
              d="M12 2L15 5H19V9L22 12L19 15V19H15L12 22L9 19H5V15L2 12L5 9V5H9L12 2Z"
              initial={prefersReduced ? false : { pathLength: 0.15, opacity: 0.6 }}
              whileInView={{ pathLength: 1, opacity: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.95, ease: GOLDEX_EASE }}
            />
            <motion.path
              d="m9 12 2 2 4-4"
              initial={prefersReduced ? false : { pathLength: 0, opacity: 0 }}
              whileInView={{ pathLength: 1, opacity: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.5, delay: 0.35 }}
            />
          </>
        )}
        {kind === "monetize" && (
          <>
            <motion.circle
              cx="12"
              cy="12"
              r="9"
              initial={prefersReduced ? false : { pathLength: 0.2, opacity: 0.6 }}
              whileInView={{ pathLength: 1, opacity: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.9, ease: GOLDEX_EASE }}
            />
            <motion.path
              d="M9 8h6M9 11h6M12 8c2 0 2.5 3 0 3l3.2 5M9.5 11l3 5"
              initial={prefersReduced ? false : { pathLength: 0, opacity: 0 }}
              whileInView={{ pathLength: 1, opacity: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.7, delay: 0.3 }}
            />
          </>
        )}
      </svg>
    </div>
  );
}

const WAVEFORM_HEIGHTS = [24, 52, 36, 76, 44, 88, 60, 96, 52, 82, 42, 68, 92, 48, 72, 34, 62, 40];

export function GoldWaveformBars() {
  const prefersReduced = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none flex h-24 items-end justify-center gap-1.5 sm:gap-2.5 opacity-45"
    >
      {WAVEFORM_HEIGHTS.map((h, i) => (
        <motion.span
          key={i}
          className="w-1.5 sm:w-2 rounded-full bg-gradient-to-t from-[#D99A00]/30 via-[#F5B70A]/75 to-[#FDE68A]"
          style={{ height: `${h}%`, transformOrigin: "bottom" }}
          animate={
            prefersReduced
              ? undefined
              : {
                  scaleY: [0.45, 1, 0.55, 0.85, 0.45],
                }
          }
          transition={{
            duration: 2.2 + (i % 5) * 0.35,
            repeat: Infinity,
            ease: "easeInOut",
            delay: i * 0.08,
          }}
        />
      ))}
    </div>
  );
}

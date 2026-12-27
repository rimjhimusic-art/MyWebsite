"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ASSAM_SVG_PATH } from "@/lib/assam-map-path";
import { AnimatedStatBubbles } from "@/components/HomeInteractive";
import { useSafeReducedMotion } from "@/components/HomeMotion";
import { useAnimationLifecycle } from "@/components/AnimationLifecycle";

// Geographically faithful Nepal border polygon
const NEPAL_SVG_PATH =
  "M12 18 L28 11 L49 12 L63 23 L84 26 L98 40 L114 34 L134 45 L154 68 L175 73 L197 82 L219 82 L239 90 L246 106 L243 132 L226 138 L194 134 L168 128 L143 127 L122 117 L101 108 L80 103 L58 95 L38 82 L21 75 L15 54 L9 36 Z";

// Geographically faithful Bangladesh border polygon
const BANGLADESH_SVG_PATH =
  "M28 9 L44 12 L58 20 L63 40 L84 53 L114 61 L148 64 L173 71 L179 86 L165 103 L146 108 L136 122 L144 148 L158 153 L172 152 L183 173 L184 202 L175 225 L170 242 L162 238 L158 212 L152 192 L139 175 L125 182 L114 198 L98 197 L84 192 L69 194 L55 190 L47 170 L42 146 L31 124 L19 109 L11 94 L24 76 L31 54 L19 31 Z";

// Coordinate-locked geographical routes inside 1000x1000 India projection (origin strictly in Assam #INAS)
interface LaserRoute {
  id: string;
  cityKey: string;
  d: string;
  destX: number;
  destY: number;
  phaseOffset: number;
  cycleSec: number;
}

const ASSAM_ORIGIN = { x: 756, y: 398 };

const LASER_ROUTES: LaserRoute[] = [
  {
    id: "laser-delhi",
    cityKey: "delhi",
    d: `M ${ASSAM_ORIGIN.x} ${ASSAM_ORIGIN.y} Q 548 250 344 321`,
    destX: 344,
    destY: 321,
    phaseOffset: 0.0,
    cycleSec: 3.1,
  },
  {
    id: "laser-patna",
    cityKey: "patna",
    d: `M ${ASSAM_ORIGIN.x} ${ASSAM_ORIGIN.y} Q 668 352 576 405`,
    destX: 576,
    destY: 405,
    phaseOffset: 0.22,
    cycleSec: 2.7,
  },
  {
    id: "laser-kolkata",
    cityKey: "kolkata",
    d: `M ${ASSAM_ORIGIN.x} ${ASSAM_ORIGIN.y} Q 718 468 648 505`,
    destX: 648,
    destY: 505,
    phaseOffset: 0.44,
    cycleSec: 2.6,
  },
  {
    id: "laser-mumbai",
    cityKey: "mumbai",
    d: `M ${ASSAM_ORIGIN.x} ${ASSAM_ORIGIN.y} Q 485 452 236 616`,
    destX: 236,
    destY: 616,
    phaseOffset: 0.62,
    cycleSec: 3.4,
  },
  {
    id: "laser-bengaluru",
    cityKey: "bengaluru",
    d: `M ${ASSAM_ORIGIN.x} ${ASSAM_ORIGIN.y} Q 595 618 356 782`,
    destX: 356,
    destY: 782,
    phaseOffset: 0.8,
    cycleSec: 3.5,
  },
];

export function RevolutionMaps({ mediaUrl }: { mediaUrl?: string | null }) {
  const prefersReduced = useSafeReducedMotion();
  const lifecycle = useAnimationLifecycle();
  const mapSvgUrl = mediaUrl || "/ref/in.svg";

  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [arrivedCity, setArrivedCity] = useState<Record<string, boolean>>({});
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pathRefs = useRef<Array<SVGPathElement | null>>([]);
  const beamTailRefs = useRef<Array<SVGPathElement | null>>([]);
  const headCoreRefs = useRef<Array<SVGCircleElement | null>>([]);
  const headHaloRefs = useRef<Array<SVGCircleElement | null>>([]);
  const lengthsRef = useRef<number[]>([]);
  const clockRef = useRef(0);
  const arrivedRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    const unregisterEffect = lifecycle?.registerEffect("india-3d-glass-laser-map");

    // Measure SVG route lengths once ready and whenever container resizes across displays
    const measureLengths = () => {
      lengthsRef.current = LASER_ROUTES.map((_, idx) => {
        const p = pathRefs.current[idx];
        if (!p) return 0;
        try {
          return p.getTotalLength();
        } catch {
          return 0;
        }
      });
    };
    measureLengths();
    window.addEventListener("goldex:anim-recover", measureLengths);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && stageRef.current) {
      ro = new ResizeObserver(() => measureLengths());
      ro.observe(stageRef.current);
    }

    const step = (dt: number) => {
      clockRef.current += dt;
      let arrivedChanged = false;
      const nextArrived = { ...arrivedRef.current };

      LASER_ROUTES.forEach((route, idx) => {
        const pathEl = pathRefs.current[idx];
        const tailEl = beamTailRefs.current[idx];
        const headCore = headCoreRefs.current[idx];
        const headHalo = headHaloRefs.current[idx];
        if (!pathEl) return;

        let len = lengthsRef.current[idx] || 0;
        if (len <= 0) {
          try {
            len = pathEl.getTotalLength();
          } catch {
            len = 0;
          }
          lengthsRef.current[idx] = len;
        }
        if (len <= 0) return;

        const speedScale = prefersReduced ? 0.55 : 1;
        const cycle = route.cycleSec / speedScale;
        const rawT = ((clockRef.current / cycle) + route.phaseOffset) % 1;
        // Active laser runs 0..0.82, brief destination resonance pause 0.82..1.0
        const travelT = Math.min(1, rawT / 0.82);

        const pt = pathEl.getPointAtLength(travelT * len);
        const tailLen = len * 0.22;
        const currentPos = travelT * len;
        const dashArrayVal = `${tailLen.toFixed(1)} ${(len + tailLen).toFixed(1)}`;
        const dashOffsetVal = `${(tailLen - currentPos).toFixed(1)}`;
        const tailOpacity = rawT < 0.86 ? "0.95" : `${Math.max(0, (1 - rawT) / 0.14).toFixed(2)}`;
        if (tailEl) {
          tailEl.setAttribute("stroke-dasharray", dashArrayVal);
          tailEl.setAttribute("stroke-dashoffset", dashOffsetVal);
          tailEl.style.strokeDasharray = dashArrayVal;
          tailEl.style.strokeDashoffset = dashOffsetVal;
          tailEl.style.opacity = tailOpacity;
        }

        const headOpacity = rawT < 0.84 ? "1" : `${Math.max(0, (1 - rawT) / 0.16).toFixed(2)}`;
        if (headCore) {
          headCore.setAttribute("cx", pt.x.toFixed(1));
          headCore.setAttribute("cy", pt.y.toFixed(1));
          headCore.style.opacity = headOpacity;
        }
        if (headHalo) {
          headHalo.setAttribute("cx", pt.x.toFixed(1));
          headHalo.setAttribute("cy", pt.y.toFixed(1));
          headHalo.style.opacity = headOpacity;
        }

        const isHit = rawT >= 0.78 && rawT <= 0.98;
        if (nextArrived[route.cityKey] !== isHit) {
          nextArrived[route.cityKey] = isHit;
          arrivedChanged = true;
        }
      });

      if (arrivedChanged) {
        arrivedRef.current = nextArrived;
        setArrivedCity(nextArrived);
      }
    };

    let unregisterLoop: (() => void) | undefined;
    let standaloneRaf = 0;

    if (lifecycle) {
      unregisterLoop = lifecycle.registerLoop("india-laser-routes", step);
    } else {
      let last = performance.now();
      const tick = (now: number) => {
        const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
        last = now;
        if (!document.hidden) step(dt);
        standaloneRaf = requestAnimationFrame(tick);
      };
      standaloneRaf = requestAnimationFrame(tick);
    }

    return () => {
      unregisterEffect?.();
      unregisterLoop?.();
      if (standaloneRaf) cancelAnimationFrame(standaloneRaf);
      ro?.disconnect();
      window.removeEventListener("goldex:anim-recover", measureLengths);
    };
  }, [lifecycle, prefersReduced]);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch" || prefersReduced) return;
    if (typeof window !== "undefined" && window.innerWidth < 768) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = (e.clientX - rect.left) / rect.width;
    const yPct = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - yPct) * 8,
      ry: (xPct - 0.5) * 9,
    });
  };

  const handleStagePointerLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  return (
    <div
      className="flex-1 w-full flex flex-col sm:flex-row items-center justify-center gap-6 lg:gap-7"
      data-testid="regional-maps-container"
    >
      {/* 3D FUTURISTIC GLASS INDIA MAP + ASSAM GAMUSA ORIGIN + NEON LASER ROUTES */}
      <div
        ref={stageRef}
        className="map-visual-wrapper goldex-glass-map-stage"
        data-testid="india-map-panel"
        onPointerMove={handleStagePointerMove}
        onPointerLeave={handleStagePointerLeave}
      >
        {/* Subtle volumetric internal lighting beneath the floating 3D glass slab */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[8%] rounded-full z-0"
          style={{
            background:
              "radial-gradient(circle at 68% 40%, rgba(245,183,10,0.16) 0%, rgba(56,189,248,0.09) 42%, transparent 72%)",
          }}
        />

        {/* Restrained 3D Floating & Perspective Stage (outer float + inner tilt so transforms compose cleanly) */}
        <div className="goldex-glass-float relative w-full h-full">
          <div
            data-testid="india-3d-glass-body"
            className="relative w-full h-full"
            style={{
              transform: `perspective(1200px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
          {/* Layer 1: Extruded 3D Depth Shadow Slice for dimensional glass thickness */}
          <img
            src={mapSvgUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-contain opacity-30 z-[1]"
            style={{
              transform: "translate3d(7px, 11px, 0)",
              filter: "brightness(0) drop-shadow(0 16px 26px rgba(0,0,0,0.85))",
            }}
          />

          {/* Layer 2: Translucent Frosted 3D Glass Silhouette + Fine Neon Cyan-Gold Rim */}
          <img
            src={mapSvgUrl}
            alt="India 3D Glass Distribution Map"
            className="india-map-base goldex-glass-map-surface"
          />

          {/* Layer 3: Moving Specular Glass Shine masked strictly inside India's real vector silhouette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[2] overflow-hidden"
            style={{
              WebkitMaskImage: `url('${mapSvgUrl}')`,
              maskImage: `url('${mapSvgUrl}')`,
              WebkitMaskSize: "contain",
              maskSize: "contain",
              WebkitMaskRepeat: "no-repeat",
              maskRepeat: "no-repeat",
              WebkitMaskPosition: "center",
              maskPosition: "center",
            }}
          >
            <div className="goldex-glass-sheen" />
          </div>

          {/* Layer 4: Coordinate-Locked Assam Gamusa Origin + Futuristic Neon Laser Routes SVG */}
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
            data-testid="assam-gamusa-overlay"
            className="absolute inset-0 w-full h-full pointer-events-none z-[3] overflow-visible"
            style={{ transform: "translateZ(0)" }}
          >
            <defs>
              <clipPath id="goldex-assam-clip">
                <path d={ASSAM_SVG_PATH} />
              </clipPath>
              <pattern
                id="goldex-assam-gamusa-pattern"
                width="26"
                height="26"
                patternUnits="userSpaceOnUse"
              >
                <rect width="26" height="26" fill="#ffffff" />
                <rect x="0" y="1" width="26" height="2.2" fill="#b91c1c" />
                <rect x="0" y="22.8" width="26" height="2.2" fill="#b91c1c" />
                <line x1="0" y1="4.5" x2="26" y2="4.5" stroke="#ef4444" strokeWidth="0.7" />
                <line x1="0" y1="21.5" x2="26" y2="21.5" stroke="#ef4444" strokeWidth="0.7" />
                <path d="M0 7 L3 7 L3 9 L5 9 M26 7 L23 7 L23 9 L21 9" stroke="#dc2626" strokeWidth="0.9" fill="none" />
                <path d="M0 19 L3 19 L3 17 L5 17 M26 19 L23 19 L23 17 L21 17" stroke="#dc2626" strokeWidth="0.9" fill="none" />
                <path
                  d="M13 6.5 L16.2 9.8 L19.5 13 L16.2 16.2 L13 19.5 L9.8 16.2 L6.5 13 L9.8 9.8 Z"
                  fill="#dc2626"
                />
                <path
                  d="M13 9.2 L15 13 L13 16.8 L11 13 Z M9.2 13 L13 11 L16.8 13 L13 15 Z"
                  fill="#ffffff"
                />
                <circle cx="13" cy="13" r="1.4" fill="#b91c1c" />
                <circle cx="2.5" cy="13" r="1.1" fill="#dc2626" />
                <circle cx="23.5" cy="13" r="1.1" fill="#dc2626" />
              </pattern>

              <filter id="goldex-laser-bloom" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2.6" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <linearGradient id="goldex-laser-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F5B70A" stopOpacity="0.25" />
                <stop offset="65%" stopColor="#FDE047" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
              </linearGradient>
            </defs>

            {/* Assam Highlighted Gamusa Origin Territory */}
            <g clipPath="url(#goldex-assam-clip)">
              <path d={ASSAM_SVG_PATH} fill="#ffffff" />
              <rect
                x="685"
                y="338"
                width="184"
                height="126"
                fill="url(#goldex-assam-gamusa-pattern)"
              />
            </g>
            <motion.path
              d={ASSAM_SVG_PATH}
              fill="none"
              stroke="#F5B70A"
              strokeWidth="2.8"
              strokeLinejoin="round"
              filter="url(#goldex-laser-bloom)"
              initial={prefersReduced ? false : { pathLength: 0.15, opacity: 0.6 }}
              whileInView={{ pathLength: 1, opacity: 1 }}
              viewport={{ once: true, amount: "some" }}
              transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            />

            {/* Futuristic Hacker-Style Golden Neon Laser Routes: Assam -> 5 Major Cities */}
            <g data-testid="india-signal-arcs">
              {LASER_ROUTES.map((route, idx) => {
                const isHit = Boolean(arrivedCity[route.cityKey]);
                return (
                  <g key={route.id} data-testid={route.id}>
                    {/* Faint translucent fiber path */}
                    <path
                      ref={(el) => {
                        pathRefs.current[idx] = el;
                      }}
                      d={route.d}
                      fill="none"
                      stroke="rgba(245, 183, 10, 0.22)"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                    {/* Luminous golden laser beam trail */}
                    <path
                      ref={(el) => {
                        beamTailRefs.current[idx] = el;
                      }}
                      d={route.d}
                      fill="none"
                      stroke="url(#goldex-laser-stroke)"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      filter="url(#goldex-laser-bloom)"
                    />
                    {/* Moving energy photon halo & bright core */}
                    <circle
                      ref={(el) => {
                        headHaloRefs.current[idx] = el;
                      }}
                      cx={ASSAM_ORIGIN.x}
                      cy={ASSAM_ORIGIN.y}
                      r="9.5"
                      fill="rgba(250, 204, 21, 0.38)"
                      filter="url(#goldex-laser-bloom)"
                    />
                    <circle
                      ref={(el) => {
                        headCoreRefs.current[idx] = el;
                      }}
                      cx={ASSAM_ORIGIN.x}
                      cy={ASSAM_ORIGIN.y}
                      r="3.8"
                      fill="#FEF9C3"
                    />
                    {/* Destination arrival illumination pulse ring */}
                    <circle
                      cx={route.destX}
                      cy={route.destY}
                      r={isHit ? "16" : "6"}
                      fill="none"
                      stroke="#FDE047"
                      strokeWidth={isHit ? "2.2" : "0"}
                      opacity={isHit ? "0.85" : "0"}
                      style={{ transition: "r 220ms ease, opacity 220ms ease" }}
                    />
                  </g>
                );
              })}

              {/* Prominent Assam Origin Reactor Node */}
              <circle
                cx={ASSAM_ORIGIN.x}
                cy={ASSAM_ORIGIN.y}
                r="14"
                fill="rgba(245, 183, 10, 0.24)"
                filter="url(#goldex-laser-bloom)"
              />
              <circle
                cx={ASSAM_ORIGIN.x}
                cy={ASSAM_ORIGIN.y}
                r="5.5"
                fill="#FEF08A"
                stroke="#EF4444"
                strokeWidth="2"
              />
            </g>
          </svg>

          {/* Geo-Synced City Markers & Labels */}
          <div
            className={`city-marker ${arrivedCity.delhi ? "city-marker-hit" : ""}`}
            id="city-delhi"
          >
            <span className="cm-label">New Delhi</span>
            <div className="cm-dot" />
          </div>
          <div
            className={`city-marker ${arrivedCity.patna ? "city-marker-hit" : ""}`}
            id="city-patna"
          >
            <span className="cm-label">Patna</span>
            <div className="cm-dot" />
          </div>
          <div className="city-marker city-marker-origin" id="city-assam">
            <div className="cm-dot" />
            <span className="cm-label text-[#F5B70A]">
              Assam
            </span>
          </div>
          <div
            className={`city-marker ${arrivedCity.kolkata ? "city-marker-hit" : ""}`}
            id="city-kolkata"
          >
            <span className="cm-label">Kolkata</span>
            <div className="cm-dot" />
          </div>
          <div
            className={`city-marker ${arrivedCity.mumbai ? "city-marker-hit" : ""}`}
            id="city-mumbai"
          >
            <span className="cm-label">Mumbai</span>
            <div className="cm-dot" />
          </div>
          <div
            className={`city-marker ${arrivedCity.bengaluru ? "city-marker-hit" : ""}`}
            id="city-bengaluru"
          >
            <span className="cm-label">Bengaluru</span>
            <div className="cm-dot" />
          </div>
          </div>
        </div>

        {/* Stat Bubbles sit steadily on corners for razor-sharp readability */}
        <AnimatedStatBubbles />
      </div>

      {/* NEPAL & BANGLADESH COMPANION GREEN GLASS COUNTRY MAPS */}
      <div
        className="w-full sm:w-[190px] lg:w-[200px] shrink-0 grid grid-cols-2 sm:grid-cols-1 gap-4"
        data-testid="neighbor-maps-column"
      >
        {/* NEPAL MAP */}
        <div
          data-testid="nepal-map-panel"
          className="rounded-2xl bg-[#141416]/85 backdrop-blur-md border border-[#2A2A2E] p-3.5 flex flex-col items-center justify-between shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
        >
          <span className="text-[13px] font-extrabold uppercase tracking-[1.4px] text-emerald-400 mb-2">
            Nepal
          </span>
          <div className="relative w-full aspect-[26/15] flex items-center justify-center">
            <svg
              viewBox="0 0 260 150"
              role="img"
              aria-label="Nepal Map"
              className="w-full h-full drop-shadow-[0_0_10px_rgba(34,197,94,0.22)]"
            >
              <motion.path
                d={NEPAL_SVG_PATH}
                fill="#16a34a"
                stroke="#ffffff"
                strokeWidth="2.4"
                strokeLinejoin="round"
                initial={prefersReduced ? false : { pathLength: 0.15, opacity: 0.7 }}
                whileInView={{ pathLength: 1, opacity: 1 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
            <div
              className="city-marker"
              style={{ top: "61%", left: "60%" }}
              data-testid="nepal-blue-pointer"
            >
              <div className="cm-dot" />
              <span className="cm-label !text-[13px]">Kathmandu</span>
            </div>
          </div>
        </div>

        {/* BANGLADESH MAP */}
        <div
          data-testid="bangladesh-map-panel"
          className="rounded-2xl bg-[#141416]/85 backdrop-blur-md border border-[#2A2A2E] p-3.5 flex flex-col items-center justify-between shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
        >
          <span className="text-[13px] font-extrabold uppercase tracking-[1.4px] text-emerald-400 mb-2">
            Bangladesh
          </span>
          <div className="relative w-full max-w-[140px] aspect-[21/25] flex items-center justify-center">
            <svg
              viewBox="0 0 210 250"
              role="img"
              aria-label="Bangladesh Map"
              className="w-full h-full drop-shadow-[0_0_10px_rgba(34,197,94,0.22)]"
            >
              <motion.path
                d={BANGLADESH_SVG_PATH}
                fill="#16a34a"
                stroke="#ffffff"
                strokeWidth="2.4"
                strokeLinejoin="round"
                initial={prefersReduced ? false : { pathLength: 0.15, opacity: 0.7 }}
                whileInView={{ pathLength: 1, opacity: 1 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 1.2, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
            <div
              className="city-marker"
              style={{ top: "46%", left: "48%" }}
              data-testid="bangladesh-blue-pointer"
            >
              <div className="cm-dot" />
              <span className="cm-label !text-[13px]">Dhaka</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

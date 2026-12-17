"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type AnimationLoopCallback = (dtSeconds: number, nowMs: number) => void;

export interface AnimationDiagSnapshot {
  browser: string;
  os: string;
  viewportWidth: number;
  viewportHeight: number;
  screenWidth: number;
  screenHeight: number;
  devicePixelRatio: number;
  reducedMotion: boolean;
  visibilityState: DocumentVisibilityState | "unknown";
  rafStatus: "active" | "paused" | "idle";
  canvasStatus: "supported" | "unavailable";
  webglStatus: "supported" | "context-lost" | "unavailable";
  videoStatus: "playing" | "paused" | "none";
  activeLoops: number;
  activeCssAnimations: number;
  activeEffects: number;
  fps: number;
  errorsCount: number;
  lastError: string | null;
  recoveryCount: number;
  lastRecoveryAt: string | null;
}

interface AnimationLifecycleContextValue {
  registerLoop: (id: string, cb: AnimationLoopCallback) => () => void;
  registerEffect: (id: string) => () => void;
  reportError: (source: string, error: unknown) => void;
  triggerRecovery: (reason?: string) => void;
  recoveryEpoch: number;
  pageVisible: boolean;
}

const AnimationLifecycleContext = createContext<AnimationLifecycleContextValue | null>(null);

export function useAnimationLifecycle() {
  return useContext(AnimationLifecycleContext);
}

function detectBrowserInfo(ua: string): { browser: string; os: string } {
  let browser = "Unknown Browser";
  const edge = ua.match(/Edg\/([\d.]+)/);
  const firefox = ua.match(/Firefox\/([\d.]+)/);
  const chrome = ua.match(/Chrome\/([\d.]+)/);
  const safari = ua.match(/Version\/([\d.]+).*Safari/);

  if (edge) browser = `Edge ${edge[1]}`;
  else if (firefox) browser = `Firefox ${firefox[1]}`;
  else if (chrome) browser = `Chrome ${chrome[1]}`;
  else if (safari) browser = `Safari ${safari[1]}`;

  let os = "Unknown OS";
  if (/Windows NT 10\.0|Win64|Windows/.test(ua)) os = "Windows";
  else if (/Mac OS X/.test(ua)) os = "macOS";
  else if (/Android/.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/.test(ua)) os = "iOS";
  else if (/Linux/.test(ua)) os = "Linux";

  return { browser, os };
}

function probeGraphicsSupport(): {
  canvasStatus: "supported" | "unavailable";
  webglStatus: "supported" | "context-lost" | "unavailable";
} {
  if (typeof document === "undefined") {
    return { canvasStatus: "unavailable", webglStatus: "unavailable" };
  }
  let canvasStatus: "supported" | "unavailable" = "unavailable";
  let webglStatus: "supported" | "context-lost" | "unavailable" = "unavailable";
  try {
    const c = document.createElement("canvas");
    const ctx2d = c.getContext("2d");
    if (ctx2d) canvasStatus = "supported";

    const gl =
      c.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ||
      c.getContext("webgl", { failIfMajorPerformanceCaveat: false }) ||
      c.getContext("experimental-webgl");
    if (gl && "isContextLost" in gl) {
      webglStatus = (gl as WebGLRenderingContext).isContextLost()
        ? "context-lost"
        : "supported";
    } else if (gl) {
      webglStatus = "supported";
    }
  } catch {
    // ignore capability check failure cleanly
  }
  return { canvasStatus, webglStatus };
}

export function AnimationLifecycleProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const loopsRef = useRef<Map<string, AnimationLoopCallback>>(new Map());
  const effectsRef = useRef<Set<string>>(new Set());
  const rafIdRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);
  const fpsFramesRef = useRef<number>(0);
  const fpsWindowStartRef = useRef<number>(0);
  const currentFpsRef = useRef<number>(60);
  const errorsCountRef = useRef<number>(0);
  const lastErrorRef = useRef<string | null>(null);
  const recoveryCountRef = useRef<number>(0);
  const lastRecoveryAtRef = useRef<string | null>(null);

  const [recoveryEpoch, setRecoveryEpoch] = useState(0);
  const [pageVisible, setPageVisible] = useState(true);
  const [diagEnabled, setDiagEnabled] = useState(false);
  const [diagSnapshot, setDiagSnapshot] = useState<AnimationDiagSnapshot | null>(null);

  const kickCssAnimationsIfNeeded = useCallback(() => {
    if (typeof document === "undefined" || document.hidden) return;
    try {
      const anims = document.getAnimations ? document.getAnimations() : [];
      for (const anim of anims) {
        if (anim.playState === "paused") {
          const effectTarget = (anim.effect as KeyframeEffect | null)?.target as Element | null;
          // Respect user hover-pause targets; resume orphaned stalled animations
          const isHoverPaused = Boolean(
            effectTarget?.matches?.(":hover") ||
              effectTarget?.classList?.contains("artist-marquee-paused")
          );
          if (!isHoverPaused) {
            try {
              anim.play();
            } catch {
              // ignore non-playable animation states
            }
          }
        }
      }
    } catch {
      // ignore getAnimations incompatibilities
    }
  }, []);

  const ensureRafLoop = useCallback(() => {
    if (typeof window === "undefined") return;
    if (document.hidden) return;
    if (rafIdRef.current !== null) return;
    if (loopsRef.current.size === 0 && !diagEnabled) return;

    lastTsRef.current = performance.now();
    fpsWindowStartRef.current = lastTsRef.current;
    fpsFramesRef.current = 0;

    const tick = (now: number) => {
      rafIdRef.current = null;
      if (document.hidden) return;

      const dt = Math.min(0.1, Math.max(0.001, (now - lastTsRef.current) / 1000));
      lastTsRef.current = now;

      fpsFramesRef.current += 1;
      const elapsed = now - fpsWindowStartRef.current;
      if (elapsed >= 500) {
        currentFpsRef.current = Math.round((fpsFramesRef.current * 1000) / elapsed);
        fpsFramesRef.current = 0;
        fpsWindowStartRef.current = now;
      }

      loopsRef.current.forEach((cb, id) => {
        try {
          cb(dt, now);
        } catch (err) {
          errorsCountRef.current += 1;
          lastErrorRef.current = `${id}: ${err instanceof Error ? err.message : String(err)}`;
        }
      });

      if (loopsRef.current.size > 0 || diagEnabled) {
        rafIdRef.current = requestAnimationFrame(tick);
      }
    };

    rafIdRef.current = requestAnimationFrame(tick);
  }, [diagEnabled]);

  const stopRafLoop = useCallback(() => {
    if (rafIdRef.current !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const triggerRecovery = useCallback(
    (reason = "manual") => {
      void reason;
      recoveryCountRef.current += 1;
      lastRecoveryAtRef.current = new Date().toLocaleTimeString();
      setRecoveryEpoch((prev) => prev + 1);
      lastTsRef.current = typeof performance !== "undefined" ? performance.now() : 0;
      kickCssAnimationsIfNeeded();
      ensureRafLoop();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("goldex:anim-recover"));
      }
    },
    [ensureRafLoop, kickCssAnimationsIfNeeded]
  );

  const registerLoop = useCallback(
    (id: string, cb: AnimationLoopCallback) => {
      loopsRef.current.set(id, cb);
      effectsRef.current.add(id);
      ensureRafLoop();
      return () => {
        loopsRef.current.delete(id);
        effectsRef.current.delete(id);
        if (loopsRef.current.size === 0 && !diagEnabled) {
          stopRafLoop();
        }
      };
    },
    [diagEnabled, ensureRafLoop, stopRafLoop]
  );

  const registerEffect = useCallback((id: string) => {
    effectsRef.current.add(id);
    return () => {
      effectsRef.current.delete(id);
    };
  }, []);

  const reportError = useCallback((source: string, error: unknown) => {
    errorsCountRef.current += 1;
    lastErrorRef.current = `${source}: ${
      error instanceof Error ? error.message : String(error)
    }`;
  }, []);

  // Developer-only diagnostic activation: ?goldexDiag=1, localStorage flag, or Alt+Shift+D
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const urlFlag = params.get("goldexDiag") === "1";
    let storedFlag = false;
    try {
      storedFlag = localStorage.getItem("goldex_anim_diag") === "1";
      if (urlFlag) localStorage.setItem("goldex_anim_diag", "1");
    } catch {
      // ignore storage errors
    }
    if (urlFlag || storedFlag) {
      setDiagEnabled(true);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.code === "KeyD") {
        e.preventDefault();
        setDiagEnabled((prev) => {
          const next = !prev;
          try {
            if (next) localStorage.setItem("goldex_anim_diag", "1");
            else localStorage.removeItem("goldex_anim_diag");
          } catch {
            // ignore
          }
          return next;
        });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Lifecycle listeners: tab visibility, window focus, pageshow (bfcache), resize, DPR change
  useEffect(() => {
    if (typeof window === "undefined") return;

    let resizeTimer: number | null = null;
    let dprMql: MediaQueryList | null = null;

    const handleVisibility = () => {
      const visible = document.visibilityState === "visible";
      setPageVisible(visible);
      if (!visible) {
        stopRafLoop();
      } else {
        triggerRecovery("visibilitychange");
      }
    };

    const handleFocusOrShow = () => {
      if (!document.hidden) {
        setPageVisible(true);
        triggerRecovery("focus-or-pageshow");
      }
    };

    const handleResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        triggerRecovery("resize");
      }, 140);
    };

    const bindDprListener = () => {
      if (dprMql) {
        dprMql.removeEventListener("change", handleDprChange);
      }
      dprMql = window.matchMedia(
        `(resolution: ${window.devicePixelRatio || 1}dppx)`
      );
      dprMql.addEventListener("change", handleDprChange);
    };

    const handleDprChange = () => {
      bindDprListener();
      triggerRecovery("dpr-change");
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocusOrShow);
    window.addEventListener("pageshow", handleFocusOrShow);
    window.addEventListener("resize", handleResize, { passive: true });
    bindDprListener();

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocusOrShow);
      window.removeEventListener("pageshow", handleFocusOrShow);
      window.removeEventListener("resize", handleResize);
      if (dprMql) dprMql.removeEventListener("change", handleDprChange);
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      stopRafLoop();
    };
  }, [stopRafLoop, triggerRecovery]);

  // WebGL context-loss recovery observer on any live canvas in document
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      reportError("webgl", "Context lost; awaiting restoration");
    };
    const onContextRestored = () => {
      triggerRecovery("webglcontextrestored");
    };
    document.addEventListener("webglcontextlost", onContextLost, true);
    document.addEventListener("webglcontextrestored", onContextRestored, true);
    return () => {
      document.removeEventListener("webglcontextlost", onContextLost, true);
      document.removeEventListener("webglcontextrestored", onContextRestored, true);
    };
  }, [reportError, triggerRecovery]);

  // Diagnostic metrics sampler (active only when dev diagnostic mode is enabled)
  useEffect(() => {
    if (!diagEnabled || typeof window === "undefined") return;
    ensureRafLoop();
    const gfx = probeGraphicsSupport();

    const sample = () => {
      const { browser, os } = detectBrowserInfo(navigator.userAgent || "");
      const anims = document.getAnimations ? document.getAnimations() : [];
      const runningCss = anims.filter((a) => a.playState === "running").length;
      const videos = Array.from(document.querySelectorAll("video"));
      const videoStatus: "playing" | "paused" | "none" =
        videos.length === 0
          ? "none"
          : videos.some((v) => !v.paused && !v.ended && v.readyState >= 2)
          ? "playing"
          : "paused";
      const snap: AnimationDiagSnapshot = {
        browser,
        os,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        screenWidth: window.screen?.width || window.innerWidth,
        screenHeight: window.screen?.height || window.innerHeight,
        devicePixelRatio: Number((window.devicePixelRatio || 1).toFixed(2)),
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        visibilityState: document.visibilityState,
        rafStatus: document.hidden
          ? "paused"
          : rafIdRef.current !== null
          ? "active"
          : "idle",
        canvasStatus: gfx.canvasStatus,
        webglStatus: gfx.webglStatus,
        videoStatus,
        activeLoops: loopsRef.current.size,
        activeCssAnimations: runningCss,
        activeEffects: effectsRef.current.size + runningCss,
        fps: currentFpsRef.current,
        errorsCount: errorsCountRef.current,
        lastError: lastErrorRef.current,
        recoveryCount: recoveryCountRef.current,
        lastRecoveryAt: lastRecoveryAtRef.current,
      };
      setDiagSnapshot(snap);
      (window as Window & { __GOLDEX_ANIM_DIAG__?: AnimationDiagSnapshot }).__GOLDEX_ANIM_DIAG__ =
        snap;
    };

    sample();
    const timer = window.setInterval(sample, 450);
    return () => window.clearInterval(timer);
  }, [diagEnabled, ensureRafLoop]);

  const ctxValue = useMemo<AnimationLifecycleContextValue>(
    () => ({
      registerLoop,
      registerEffect,
      reportError,
      triggerRecovery,
      recoveryEpoch,
      pageVisible,
    }),
    [
      registerLoop,
      registerEffect,
      reportError,
      triggerRecovery,
      recoveryEpoch,
      pageVisible,
    ]
  );

  return (
    <AnimationLifecycleContext.Provider value={ctxValue}>
      {children}

      {diagEnabled && diagSnapshot && (
        <aside
          data-testid="goldex-anim-diagnostic-panel"
          aria-label="Developer Animation Diagnostic HUD"
          className="fixed bottom-4 left-4 z-[9999] w-[320px] max-w-[92vw] rounded-2xl border border-[#F5B70A]/60 bg-[#0A0A0B]/95 backdrop-blur-md p-3.5 text-[11px] text-zinc-200 shadow-2xl font-mono"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2">
            <span className="font-bold text-[#F5B70A] uppercase tracking-wider">
              Goldex Anim Diag
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => triggerRecovery("diag-button")}
                className="px-2 py-0.5 rounded bg-[#F5B70A] text-black font-bold text-[10px] cursor-pointer"
              >
                Recover
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiagEnabled(false);
                  try {
                    localStorage.removeItem("goldex_anim_diag");
                  } catch {
                    // ignore
                  }
                }}
                className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white text-[10px] cursor-pointer"
              >
                Hide
              </button>
            </div>
          </div>

          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-zinc-400">Browser / OS:</dt>
            <dd className="text-right truncate">
              {diagSnapshot.browser} / {diagSnapshot.os}
            </dd>
            <dt className="text-zinc-400">Viewport:</dt>
            <dd className="text-right">
              {diagSnapshot.viewportWidth}x{diagSnapshot.viewportHeight}
            </dd>
            <dt className="text-zinc-400">Screen / DPR:</dt>
            <dd className="text-right">
              {diagSnapshot.screenWidth}x{diagSnapshot.screenHeight} @ {diagSnapshot.devicePixelRatio}x
            </dd>
            <dt className="text-zinc-400">Reduced Motion:</dt>
            <dd className="text-right">{String(diagSnapshot.reducedMotion)}</dd>
            <dt className="text-zinc-400">Visibility:</dt>
            <dd className="text-right">{diagSnapshot.visibilityState}</dd>
            <dt className="text-zinc-400">RAF / FPS:</dt>
            <dd className="text-right text-emerald-400 font-bold">
              {diagSnapshot.rafStatus} ({diagSnapshot.fps} fps)
            </dd>
            <dt className="text-zinc-400">Canvas / WebGL:</dt>
            <dd className="text-right">
              {diagSnapshot.canvasStatus} / {diagSnapshot.webglStatus}
            </dd>
            <dt className="text-zinc-400">Video Playback:</dt>
            <dd className="text-right">{diagSnapshot.videoStatus}</dd>
            <dt className="text-zinc-400">CSS Anims / Loops:</dt>
            <dd className="text-right">
              {diagSnapshot.activeCssAnimations} / {diagSnapshot.activeLoops}
            </dd>
            <dt className="text-zinc-400">Active Effects:</dt>
            <dd className="text-right">{diagSnapshot.activeEffects}</dd>
            <dt className="text-zinc-400">Recoveries / Errors:</dt>
            <dd className="text-right">
              {diagSnapshot.recoveryCount} / {diagSnapshot.errorsCount}
            </dd>
          </dl>
        </aside>
      )}
    </AnimationLifecycleContext.Provider>
  );
}

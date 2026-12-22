"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode, useEffect, useRef, useState } from "react";
import type { NodeId } from "./ProceduralFactory";

interface FactoryStageProps {
  hasCustomModel: boolean;
  activeNode: NodeId | null;
  hoveredNode: NodeId | null;
  onHoverNode: (id: NodeId | null) => void;
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch() {
    // Graceful fallback handled in UI
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function StageSkeleton() {
  return (
    <div
      className="flex h-full w-full items-center justify-center"
      aria-label="Loading 3D factory scene"
    >
      <div className="h-40 w-56 animate-pulse rounded-2xl border border-[#1A1A1A]/10 bg-white/40" />
    </div>
  );
}

function StaticPlantFallback() {
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center p-8 text-center"
      role="img"
      aria-label="Isometric schematic illustration of the FactoryOS plant facility"
    >
      <svg
        viewBox="0 0 420 280"
        className="h-auto w-full max-w-[380px]"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="slabGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1b293f" />
            <stop offset="100%" stopColor="#0f1726" />
          </linearGradient>
          <linearGradient id="tankGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6cf5f5" />
            <stop offset="100%" stopColor="#148c99" />
          </linearGradient>
        </defs>
        <polygon
          points="210,72 356,148 210,224 64,148"
          fill="url(#slabGrad)"
          stroke="#22E5E5"
          strokeOpacity="0.7"
          strokeWidth="1.5"
        />
        <rect x="148" y="64" width="32" height="68" rx="12" fill="url(#tankGrad)" />
        <rect x="188" y="76" width="22" height="56" rx="9" fill="#95a1af" />
        <polygon points="210,124 256,148 210,172 164,148" fill="#5E6B7A" />
        <polygon points="210,134 232,146 210,158 188,146" fill="#38bdf8" />
        <rect x="262" y="66" width="9" height="66" rx="2" fill="#95a1af" />
        <rect x="280" y="74" width="9" height="58" rx="2" fill="#8D99A8" />
        <rect x="298" y="70" width="9" height="62" rx="2" fill="#95a1af" />
        <polygon points="280,120 326,144 280,168 234,144" fill="#5E6B7A" />
        <polygon points="132,126 178,150 132,174 86,150" fill="#5E6B7A" />
        <circle cx="158" cy="138" r="5" fill="#A3E635" />
        <circle cx="304" cy="134" r="5" fill="#A3E635" />
        <circle cx="240" cy="186" r="5" fill="#A3E635" />
        <path
          d="M158 138 L210 148 L304 134 M210 148 L240 186"
          stroke="#22E5E5"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

const FactoryScene = dynamic(() => import("./FactoryScene"), {
  ssr: false,
  loading: () => <StageSkeleton />,
});

function detectWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export function FactoryStage({
  hasCustomModel,
  activeNode,
  hoveredNode,
  onHoverNode,
}: FactoryStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [mounted, setMounted] = useState(false);
  const [webglOk, setWebglOk] = useState(true);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [lowPower, setLowPower] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setMounted(true);
    setWebglOk(detectWebGL());

    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(motionMq.matches);
    const onMotionChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    motionMq.addEventListener("change", onMotionChange);

    const mobileCheck = () => {
      const cores = navigator.hardwareConcurrency ?? 4;
      setLowPower(window.innerWidth < 768 || cores <= 4);
    };
    mobileCheck();
    window.addEventListener("resize", mobileCheck);

    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);

    const el = containerRef.current;
    let observer: IntersectionObserver | undefined;
    if (el && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          setInView(entries[0]?.isIntersecting ?? true);
        },
        { threshold: 0.08 },
      );
      observer.observe(el);
    }

    return () => {
      motionMq.removeEventListener("change", onMotionChange);
      window.removeEventListener("resize", mobileCheck);
      document.removeEventListener("visibilitychange", onVisibility);
      observer?.disconnect();
    };
  }, []);

  const paused = !inView || !tabVisible;

  return (
    <div className="relative mx-auto w-full max-w-[760px] lg:max-w-none">
      {/* Clean transparent 360° interactive stage */}
      <div
        ref={containerRef}
        className="stage-panel relative min-h-[420px] w-full overflow-visible rounded-3xl sm:min-h-[540px] lg:min-h-[640px]"
      >
        <div className="absolute inset-0 z-10 overflow-visible rounded-3xl">
          {!mounted ? (
            <StageSkeleton />
          ) : !webglOk ? (
            <StaticPlantFallback />
          ) : (
            <WebGLErrorBoundary fallback={<StaticPlantFallback />}>
              <FactoryScene
                hasCustomModel={hasCustomModel}
                activeNode={activeNode}
                hoveredNode={hoveredNode}
                onHoverNode={onHoverNode}
                paused={paused}
                lowPower={lowPower}
                reducedMotion={reducedMotion}
                onContextLost={() => setWebglOk(false)}
              />
            </WebGLErrorBoundary>
          )}
        </div>
      </div>
    </div>
  );
}

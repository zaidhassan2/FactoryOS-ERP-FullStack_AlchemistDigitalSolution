"use client";

import { useState } from "react";
import { PillButton } from "./PillButton";
import { FactoryStage } from "./FactoryStage";
import type { NodeId } from "./ProceduralFactory";

interface HeroProps {
  hasCustomModel: boolean;
}

export function Hero({ hasCustomModel }: HeroProps) {
  const [hoveredNode, setHoveredNode] = useState<NodeId | null>(null);

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-16 lg:px-8 lg:pb-28 lg:pt-20"
    >
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:gap-12">
        {/* Left column */}
        <div className="relative z-20 flex flex-col items-start">
          <h1
            id="hero-heading"
            className="text-balance text-[2.5rem] font-light leading-[1.06] tracking-[-0.03em] text-[#1A1A1A] sm:text-[3.4rem] lg:text-[4rem]"
          >
            Run your entire factory from one hierarchy.
          </h1>

          <p className="mt-6 max-w-lg text-[1.05rem] font-light leading-[1.6] text-[#666157] sm:text-[1.125rem]">
            FactoryOS is a role-based factory ERP. From the machine operator to
            the CEO, every role sees and controls exactly what their job
            requires.
          </p>

          <div className="mt-9 w-full max-w-[260px]">
            <PillButton href="/login" fullWidth>
              Log in
            </PillButton>
          </div>
        </div>

        {/* Right column: 360 degree interactive 3D factory stage */}
        <div className="relative lg:pl-2">
          <FactoryStage
            hasCustomModel={hasCustomModel}
            activeNode={null}
            hoveredNode={hoveredNode}
            onHoverNode={setHoveredNode}
          />
        </div>
      </div>
    </section>
  );
}

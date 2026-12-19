import { WORKFLOW_STEPS } from "@/data/content";
import { Reveal } from "./Reveal";

export function ProductionWorkflow() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="scroll-mt-24 px-4 py-24 sm:px-6 lg:px-8 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px]">
        <Reveal className="max-w-2xl">
          <h2
            id="how-it-works-heading"
            className="text-3xl font-light leading-[1.12] tracking-[-0.025em] text-[#1A1A1A] sm:text-5xl"
          >
            From order to finished goods.
          </h2>
        </Reveal>

        {/* Clean timeline directly on the cream background: horizontal on desktop, vertical on mobile */}
        <ol className="relative mt-14 grid gap-8 lg:grid-cols-7 lg:gap-5">
          {/* Desktop horizontal baseline */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 top-[15px] hidden h-px bg-[#1A1A1A]/15 lg:block"
          />
          {/* Mobile vertical baseline */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-[15px] top-2 w-px bg-[#1A1A1A]/15 lg:hidden"
          />

          {WORKFLOW_STEPS.map((item, idx) => (
            <li key={item.step} className="relative">
              <Reveal
                delay={idx * 45}
                className="flex gap-5 lg:flex-col lg:gap-4"
              >
                <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#1A1A1A]/20 bg-[#ECE7DC] text-xs font-normal tabular-nums text-[#1A1A1A]">
                  {item.step}
                </span>

                <div className="pt-0.5 lg:pt-0">
                  <h3 className="text-[15px] font-normal leading-snug text-[#1A1A1A]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm font-light leading-relaxed text-[#666157]">
                    {item.description}
                  </p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

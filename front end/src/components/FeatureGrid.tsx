import {
  Activity,
  Boxes,
  CheckCircle2,
  FileText,
  History,
  ShieldCheck,
} from "lucide-react";
import { FEATURE_ITEMS, type FeatureItem } from "@/data/content";
import { Reveal } from "./Reveal";

const ICON_MAP: Record<FeatureItem["icon"], typeof ShieldCheck> = {
  shield: ShieldCheck,
  activity: Activity,
  "check-circle": CheckCircle2,
  boxes: Boxes,
  "file-text": FileText,
  history: History,
};

export function FeatureGrid() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="scroll-mt-24 px-4 py-24 sm:px-6 lg:px-8 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px]">
        <Reveal className="max-w-2xl">
          <h2
            id="features-heading"
            className="text-3xl font-light leading-[1.12] tracking-[-0.025em] text-[#1A1A1A] sm:text-5xl"
          >
            What is inside.
          </h2>
        </Reveal>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURE_ITEMS.map((feat, idx) => {
            const Icon = ICON_MAP[feat.icon];
            return (
              <Reveal key={feat.id} delay={idx * 45} className="flex">
                <article className="glass-card flex w-full flex-col rounded-3xl p-7">
                  <Icon
                    className="h-5 w-5 text-[#1A1A1A]"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <h3 className="mt-5 text-xl font-normal tracking-[-0.015em] text-[#1A1A1A]">
                    {feat.title}
                  </h3>
                  <p className="mt-2.5 text-sm font-light leading-relaxed text-[#666157]">
                    {feat.description}
                  </p>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

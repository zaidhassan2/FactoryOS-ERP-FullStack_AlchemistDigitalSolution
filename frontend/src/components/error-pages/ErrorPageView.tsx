import type { ReactNode } from "react";
import { ImageSlot } from "@/components/ImageSlot";
import type { ImageSlotId } from "@/data/imageSlots";

interface ErrorPageViewProps {
  slotId: ImageSlotId;
  code: string;
  title: string;
  description: string;
  actions: ReactNode;
}

export function ErrorPageView({
  slotId,
  code,
  title,
  description,
  actions,
}: ErrorPageViewProps) {
  return (
    <section className="glass-card mx-auto grid w-full max-w-4xl items-center gap-6 rounded-3xl p-5 sm:p-8 md:grid-cols-2 md:gap-10">
      <ImageSlot
        id={slotId}
        aspect="4:3"
        className="w-full rounded-2xl"
        sizes="(max-width: 768px) 100vw, 400px"
      />
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#666157]">
          Error {code}
        </p>
        <h1 className="mt-2 text-3xl font-light tracking-[-0.025em] text-[#1A1A1A] sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 max-w-md text-sm font-light leading-relaxed text-[#666157]">
          {description}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-2.5">{actions}</div>
      </div>
    </section>
  );
}

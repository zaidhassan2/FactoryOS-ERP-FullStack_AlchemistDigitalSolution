"use client";

import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { getImageSlot } from "@/data/imageSlots";
import type { ImageSlotId } from "@/data/imageSlots";
import { useImageSlotAsset } from "@/hooks/useImageSlotAsset";
import { cn } from "@/lib/utils";

interface ImageSlotProps {
  id: ImageSlotId;
  aspect?: string;
  className?: string;
  sizes?: string;
  compact?: boolean;
}

function normalizeAspect(aspect: string): string {
  if (aspect.includes("/")) return aspect;
  return aspect.replace(":", " / ");
}

/**
 * Placeholder for every approved image location. If a real file exists at
 * `public/images/slots/<fileName>`, it is picked up automatically and rendered
 * with next/image; otherwise a quiet neutral placeholder (with the slot id in
 * development) is shown.
 */
export function ImageSlot({ id, aspect, className, sizes, compact = false }: ImageSlotProps) {
  const slot = getImageSlot(id);
  const ratio = normalizeAspect(aspect ?? slot.aspectRatio);
  const isDev = process.env.NODE_ENV !== "production";
  const { url, available, markUnavailable } = useImageSlotAsset(id);

  if (available) {
    return (
      <div
        className={cn(
          "relative overflow-hidden bg-[#D8D2C4]/40",
          compact ? "rounded-xl" : "rounded-2xl",
          className,
        )}
        style={{ aspectRatio: ratio }}
      >
        <Image
          src={url}
          alt={slot.alt}
          fill
          unoptimized
          sizes={sizes ?? "(max-width: 768px) 100vw, 50vw"}
          className="object-cover"
          onError={markUnavailable}
        />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={slot.alt}
      style={{ aspectRatio: ratio }}
      className={cn(
        "flex items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#1A1A1A]/20 bg-[#D8D2C4]/25 text-center",
        compact ? "rounded-xl p-0" : "rounded-2xl p-3",
        className,
      )}
    >
      <div className="flex flex-col items-center justify-center gap-1.5 text-[#666157]">
        <ImageIcon
          className={compact ? "h-4 w-4 shrink-0" : "h-5 w-5 shrink-0"}
          strokeWidth={1.25}
          aria-hidden="true"
        />
        {isDev && !compact && <span className="text-[11px] leading-tight">Image slot: {id}</span>}
      </div>
    </div>
  );
}

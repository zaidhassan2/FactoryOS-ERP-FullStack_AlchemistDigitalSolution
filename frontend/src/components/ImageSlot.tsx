import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { getImageSlot } from "@/data/imageSlots";
import type { ImageSlotId } from "@/data/imageSlots";
import { cn } from "@/lib/utils";

interface ImageSlotProps {
  id: ImageSlotId;
  aspect?: string;
  className?: string;
  sizes?: string;
}

function normalizeAspect(aspect: string): string {
  if (aspect.includes("/")) return aspect;
  return aspect.replace(":", " / ");
}

/**
 * Placeholder for every approved image location. While the registry `src` is
 * null: development shows the slot id, production renders a quiet neutral
 * block. Once `src` is set, it renders the registered image with next/image.
 */
export function ImageSlot({ id, aspect, className, sizes }: ImageSlotProps) {
  const slot = getImageSlot(id);
  const ratio = normalizeAspect(aspect ?? slot.aspectRatio);
  const isDev = process.env.NODE_ENV !== "production";

  if (slot.src) {
    return (
      <div
        className={cn("relative overflow-hidden rounded-2xl bg-[#D8D2C4]/40", className)}
        style={{ aspectRatio: ratio }}
      >
        <Image
          src={slot.src}
          alt={slot.alt}
          fill
          sizes={sizes ?? "(max-width: 768px) 100vw, 50vw"}
          className="object-cover"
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
        "flex items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#1A1A1A]/20 bg-[#D8D2C4]/25 p-3 text-center",
        className
      )}
    >
      <div className="flex flex-col items-center justify-center gap-1.5 text-[#666157]">
        <ImageIcon className="h-5 w-5 shrink-0" strokeWidth={1.25} aria-hidden="true" />
        {isDev && (
          <span className="text-[11px] leading-tight">Image slot: {id}</span>
        )}
      </div>
    </div>
  );
}

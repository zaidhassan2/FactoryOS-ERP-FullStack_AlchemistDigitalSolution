"use client";

import Image from "next/image";
import Link from "next/link";
import { getImageSlot } from "@/data/imageSlots";
import { useImageSlotAsset } from "@/hooks/useImageSlotAsset";
import { cn } from "@/lib/utils";

type BrandLogoVariant = "full" | "mark";
type BrandLogoTone = "light" | "dark";
type BrandLogoSize = "sm" | "md" | "lg";

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  tone?: BrandLogoTone;
  size?: BrandLogoSize;
  href?: string | null;
  className?: string;
}

const MARK_DIMENSIONS: Record<BrandLogoSize, { width: number; height: number; className: string }> =
  {
    sm: { width: 20, height: 16, className: "h-4 w-5" },
    md: { width: 24, height: 18, className: "h-[18px] w-6" },
    lg: { width: 30, height: 23, className: "h-[23px] w-[30px]" },
  };

const TEXT_CLASSES: Record<BrandLogoSize, string> = {
  sm: "text-base font-normal tracking-[-0.02em]",
  md: "text-lg font-normal tracking-[-0.02em]",
  lg: "text-2xl font-light tracking-[-0.025em]",
};

/**
 * Single source for all logo rendering. When brand image files are supplied
 * in src/data/imageSlots.ts, this component swaps the inline mark for the
 * registered image automatically.
 */
export function BrandLogo({
  variant = "full",
  tone = "dark",
  size = "md",
  href = "/",
  className,
}: BrandLogoProps) {
  const slotId = variant === "full" ? "brand-logo-full" : "brand-logo-mark";
  const slot = getImageSlot(slotId);
  const { url, available, markUnavailable } = useImageSlotAsset(slotId);
  const mark = MARK_DIMENSIONS[size];
  const toneClass = tone === "dark" ? "text-[#1A1A1A]" : "text-[#F7F4ED]";

  const content = available ? (
    <Image
      src={url}
      alt={slot.alt}
      width={variant === "full" ? 480 : 128}
      height={variant === "full" ? 120 : 128}
      priority
      unoptimized
      onError={markUnavailable}
      className={cn(
        "w-auto object-contain",
        variant === "full"
          ? mark.className
              .replace("w-5", "w-auto")
              .replace("w-6", "w-auto")
              .replace("w-[30px]", "w-auto")
          : mark.className,
      )}
    />
  ) : (
    <>
      <svg
        width={mark.width}
        height={mark.height}
        viewBox="0 0 24 18"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path d="M5.4 16.5L8.6 1.5" stroke="#FF4B1F" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M11.1 16.5L14.3 1.5" stroke="#FF4B1F" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M16.8 16.5L20 1.5" stroke="#FF4B1F" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
      {variant === "full" && <span className={cn(TEXT_CLASSES[size], toneClass)}>FactoryOS</span>}
    </>
  );

  const classes = cn(
    "focus-ring inline-flex shrink-0 items-center gap-2.5 rounded-full transition-opacity hover:opacity-80",
    toneClass,
    className,
  );

  if (!href) {
    return (
      <span className={classes} aria-label={slot.alt}>
        {content}
      </span>
    );
  }

  return (
    <Link
      href={href}
      className={classes}
      aria-label={variant === "mark" ? "FactoryOS home" : undefined}
    >
      {content}
    </Link>
  );
}

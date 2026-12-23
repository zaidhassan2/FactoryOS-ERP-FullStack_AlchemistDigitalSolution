"use client";

import Image from "next/image";
import { getImageSlot } from "@/data/imageSlots";
import { useImageSlotAsset } from "@/hooks/useImageSlotAsset";
import { cn, getInitials } from "@/lib/utils";

interface UserAvatarProps {
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<"sm" | "md" | "lg", string> = {
  sm: "h-8 w-8 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-12 w-12 text-sm",
};

export function UserAvatar({ name, size = "md", className }: UserAvatarProps) {
  const slot = getImageSlot("user-avatar");
  const { url, available, markUnavailable } = useImageSlotAsset("user-avatar");
  if (available) {
    return (
      <span
        className={cn(
          "relative inline-block shrink-0 overflow-hidden rounded-full bg-[#D8D2C4]/40",
          SIZE_CLASSES[size],
          className,
        )}
      >
        <Image
          src={url}
          alt={slot.alt}
          fill
          unoptimized
          sizes="48px"
          className="object-cover"
          onError={markUnavailable}
        />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-[#1A1A1A] font-medium text-[#F7F4ED]",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}

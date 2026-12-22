import { getImageSlot } from "@/data/imageSlots";
import { ImageSlot } from "@/components/ImageSlot";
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
  if (slot.src) {
    return (
      <ImageSlot
        id="user-avatar"
        aspect="1:1"
        className={cn("shrink-0 rounded-full", SIZE_CLASSES[size], className)}
        sizes="48px"
      />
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

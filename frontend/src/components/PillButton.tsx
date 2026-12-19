import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface PillButtonProps {
  href: string;
  children: React.ReactNode;
  className?: string;
  fullWidth?: boolean;
  ariaLabel?: string;
}

export function PillButton({
  href,
  children,
  className = "",
  fullWidth = false,
  ariaLabel,
}: PillButtonProps) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      className={`focus-ring group inline-flex items-center justify-between gap-5 rounded-full bg-[#1A1A1A] py-2 pl-6 pr-2 text-[15px] font-normal tracking-[0.01em] text-[#F7F4ED] shadow-[0_18px_36px_-18px_rgba(26,26,26,0.58)] transition-all duration-300 hover:bg-[#242424] hover:shadow-[0_22px_42px_-16px_rgba(26,26,26,0.68)] active:scale-[0.99] ${
        fullWidth ? "w-full" : ""
      } ${className}`}
    >
      <span className="whitespace-nowrap">{children}</span>
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FF4B1F] text-white shadow-[0_6px_16px_-4px_rgba(255,75,31,0.55)] transition-transform duration-300 group-hover:translate-x-0.5"
      >
        <ArrowRight className="h-4 w-4 stroke-[2.2]" />
      </span>
    </Link>
  );
}

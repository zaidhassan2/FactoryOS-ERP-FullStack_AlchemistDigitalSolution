import { forwardRef } from "react";
import type { ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

export function buttonStyles(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  const base =
    "focus-ring inline-flex items-center justify-center gap-2 rounded-full font-normal transition-colors disabled:cursor-not-allowed disabled:opacity-55";
  const sizes: Record<ButtonSize, string> = {
    sm: "px-3.5 py-1.5 text-xs",
    md: "px-5 py-2.5 text-sm",
  };
  const variants: Record<ButtonVariant, string> = {
    primary:
      "bg-[#1A1A1A] text-[#F7F4ED] shadow-[0_12px_24px_-14px_rgba(26,26,26,0.5)] hover:bg-[#2A2A2A]",
    secondary: "border border-[#1A1A1A]/15 bg-white/70 text-[#1A1A1A] hover:bg-white",
    ghost: "text-[#1A1A1A] hover:bg-[#1A1A1A]/5",
    danger:
      "bg-[#C2331A] text-white shadow-[0_12px_24px_-14px_rgba(194,51,26,0.5)] hover:bg-[#A92A15]",
  };
  return cn(base, sizes[size], variants[variant], className);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingLabel?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    loadingLabel,
    disabled,
    className,
    children,
    type = "button",
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonStyles(variant, size, className)}
      {...rest}
    >
      {loading && (
        <Loader2
          className="h-4 w-4 animate-spin motion-reduce:animate-none"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      )}
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  );
});

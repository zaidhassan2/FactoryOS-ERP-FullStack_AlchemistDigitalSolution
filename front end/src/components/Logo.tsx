import Link from "next/link";

interface LogoProps {
  className?: string;
  size?: "sm" | "md";
}

export function Logo({ className = "", size = "md" }: LogoProps) {
  const textClass =
    size === "sm"
      ? "text-base font-normal tracking-[-0.02em]"
      : "text-lg font-normal tracking-[-0.02em]";

  return (
    <Link
      href="/"
      className={`focus-ring inline-flex items-center gap-2.5 rounded-full text-[#1A1A1A] transition-opacity hover:opacity-80 ${className}`}
      aria-label="FactoryOS home"
    >
      <svg
        width={size === "sm" ? 20 : 24}
        height={size === "sm" ? 16 : 18}
        viewBox="0 0 24 18"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M5.4 16.5L8.6 1.5"
          stroke="#FF4B1F"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M11.1 16.5L14.3 1.5"
          stroke="#FF4B1F"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M16.8 16.5L20 1.5"
          stroke="#FF4B1F"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
      <span className={textClass}>FactoryOS</span>
    </Link>
  );
}

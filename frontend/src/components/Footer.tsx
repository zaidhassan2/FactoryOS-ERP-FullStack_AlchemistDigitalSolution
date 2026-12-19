import Link from "next/link";
import { BrandLogo } from "./BrandLogo";

export function Footer() {
  return (
    <footer className="border-t border-[#1A1A1A]/10 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <BrandLogo variant="full" tone="dark" size="sm" />
        <p className="text-xs font-light text-[#666157]">© 2026 FactoryOS</p>
        <Link
          href="/login"
          className="focus-ring rounded text-xs font-normal text-[#1A1A1A] transition-colors hover:text-[#FF4B1F]"
        >
          Log in
        </Link>
      </div>
    </footer>
  );
}

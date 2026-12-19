"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { NAV_ITEMS } from "@/data/content";

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 px-4 py-4 sm:px-6 lg:px-8">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex max-w-[1200px] items-center justify-between gap-4"
      >
        <BrandLogo variant="full" tone="dark" className="shrink-0" />

        <div className="hidden items-center gap-1 rounded-full border border-white/90 bg-white/95 px-3 py-2 shadow-[0_12px_28px_-16px_rgba(26,26,26,0.16)] backdrop-blur-md md:flex">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="focus-ring rounded-full px-4 py-1.5 text-sm font-normal text-[#323A46] transition-colors hover:bg-[#1A1A1A]/5 hover:text-[#1A1A1A]"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="focus-ring hidden rounded-full bg-[#1A1A1A] px-7 py-2.5 text-sm font-normal text-[#F7F4ED] shadow-[0_12px_24px_-12px_rgba(26,26,26,0.4)] transition-colors hover:bg-[#2A2A2A] sm:inline-flex"
          >
            Log in
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="focus-ring inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/90 bg-white/90 text-[#1A1A1A] shadow-[0_8px_20px_-10px_rgba(26,26,26,0.18)] md:hidden"
          >
            {menuOpen ? (
              <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div
          id="mobile-nav"
          className="glass-card mx-auto mt-3 max-w-[1200px] rounded-3xl p-4 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="focus-ring rounded-2xl px-4 py-2.5 text-sm font-normal text-[#1A1A1A] hover:bg-white/70"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/login"
              onClick={() => setMenuOpen(false)}
              className="focus-ring mt-2 inline-flex items-center justify-center rounded-full bg-[#1A1A1A] px-5 py-2.5 text-sm font-normal text-[#F7F4ED]"
            >
              Log in
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

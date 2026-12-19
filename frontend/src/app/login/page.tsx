import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/Logo";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between">
        <Logo />
        <Link
          href="/"
          className="focus-ring inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/60 px-4 py-2 text-xs text-[#1A1A1A] backdrop-blur-md transition-colors hover:bg-white/85"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          Back
        </Link>
      </div>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
        <div className="glass-card rounded-3xl p-7 sm:p-9">
          <h1 className="text-3xl font-light tracking-[-0.025em] text-[#1A1A1A]">
            Log in
          </h1>
          <p className="mt-2 text-sm font-light text-[#666157]">
            Accounts are created by your administrator.
          </p>

          <form className="mt-7 space-y-4" action="/login" method="get">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs text-[#666157]"
              >
                Work email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="name@company.com"
                className="focus-ring w-full rounded-2xl border border-white/85 bg-white/75 px-4 py-3 text-sm text-[#1A1A1A] placeholder:text-[#8A857A]"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs text-[#666157]"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                className="focus-ring w-full rounded-2xl border border-white/85 bg-white/75 px-4 py-3 text-sm text-[#1A1A1A] placeholder:text-[#8A857A]"
              />
            </div>

            <button
              type="submit"
              className="focus-ring mt-2 w-full rounded-full bg-[#1A1A1A] py-3.5 text-sm font-normal text-[#F7F4ED] transition-colors hover:bg-[#2A2A2A]"
            >
              Log in
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

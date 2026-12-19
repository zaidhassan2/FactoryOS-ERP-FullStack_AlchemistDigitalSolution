import { PillButton } from "./PillButton";
import { Reveal } from "./Reveal";

export function FinalCta() {
  return (
    <section
      aria-labelledby="final-cta-heading"
      className="px-4 py-24 sm:px-6 lg:px-8 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px]">
        <Reveal>
          <div className="glass-card mx-auto max-w-2xl rounded-3xl px-7 py-14 text-center sm:px-14 sm:py-16">
            <h2
              id="final-cta-heading"
              className="text-3xl font-light leading-[1.1] tracking-[-0.025em] text-[#1A1A1A] sm:text-5xl"
            >
              Sign in to your dashboard.
            </h2>
            <p className="mt-4 text-base font-light text-[#666157]">
              Accounts are created by your administrator.
            </p>
            <div className="mt-8 flex justify-center">
              <PillButton href="/login" className="min-w-[220px]">
                Log in
              </PillButton>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

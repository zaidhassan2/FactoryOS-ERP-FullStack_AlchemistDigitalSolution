"use client";

import { useState } from "react";
import { ROLE_HIERARCHY } from "@/data/content";
import { Reveal } from "./Reveal";

export function RoleHierarchy() {
  const [selectedLevel, setSelectedLevel] = useState<number>(7);
  const selectedRole =
    ROLE_HIERARCHY.find((r) => r.level === selectedLevel) ?? ROLE_HIERARCHY[6];

  return (
    <section
      id="roles"
      aria-labelledby="roles-heading"
      className="scroll-mt-24 px-4 py-24 sm:px-6 lg:px-8 lg:py-32"
    >
      <div className="mx-auto max-w-[1200px]">
        <Reveal className="max-w-2xl">
          <h2
            id="roles-heading"
            className="text-3xl font-light leading-[1.12] tracking-[-0.025em] text-[#1A1A1A] sm:text-5xl"
          >
            Seven roles. One chain of command.
          </h2>
          <p className="mt-4 text-base font-light leading-relaxed text-[#666157]">
            Each role sees and does only what its job needs. Permissions are
            enforced on the server, not just hidden in the interface.
          </p>
        </Reveal>

        <div className="mt-12 grid items-start gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-12">
          {/* Interactive stack of 7 roles */}
          <div
            role="tablist"
            aria-label="Seven factory roles"
            className="flex flex-col-reverse gap-2.5"
          >
            {ROLE_HIERARCHY.map((role) => {
              const active = role.level === selectedLevel;
              return (
                <button
                  key={role.level}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onMouseEnter={() => setSelectedLevel(role.level)}
                  onFocus={() => setSelectedLevel(role.level)}
                  onClick={() => setSelectedLevel(role.level)}
                  className={`focus-ring flex w-full items-center justify-between gap-4 rounded-2xl px-5 py-3.5 text-left transition-all duration-200 ${
                    active
                      ? "bg-white text-[#1A1A1A] shadow-[0_14px_28px_-18px_rgba(26,26,26,0.22)] ring-1 ring-[#1A1A1A]/10"
                      : "border border-transparent bg-white/35 text-[#3F3B34] hover:bg-white/65 hover:text-[#1A1A1A]"
                  }`}
                >
                  <span className="text-[15px] font-normal">{role.title}</span>
                  <span
                    className={`text-xs tabular-nums ${
                      active ? "text-[#FF4B1F]" : "text-[#666157]"
                    }`}
                  >
                    {role.level}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Permission detail glass card */}
          <div className="lg:sticky lg:top-28">
            <div
              role="tabpanel"
              className="glass-card rounded-3xl p-7 sm:p-9"
            >
              <h3 className="text-2xl font-light tracking-[-0.02em] text-[#1A1A1A] sm:text-3xl">
                {selectedRole.title}
              </h3>
              <p className="mt-2 text-sm font-light text-[#666157]">
                {selectedRole.description}
              </p>

              <ul className="mt-7 space-y-3.5 border-t border-[#1A1A1A]/10 pt-6">
                {selectedRole.permissions.map((perm) => (
                  <li
                    key={perm}
                    className="flex items-start gap-3 text-[15px] font-light leading-relaxed text-[#2C2924]"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF4B1F]"
                    />
                    <span>{perm}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

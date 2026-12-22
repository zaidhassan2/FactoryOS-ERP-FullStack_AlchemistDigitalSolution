"use client";

import { useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TabItem {
  key: string;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

interface TabsProps {
  tabs: readonly TabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  ariaLabel: string;
  idPrefix?: string;
  variant?: "underline" | "pill";
  className?: string;
}

export function Tabs({
  tabs,
  activeKey,
  onChange,
  ariaLabel,
  idPrefix,
  variant = "underline",
  className,
}: TabsProps) {
  const listRef = useRef<HTMLDivElement>(null);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    let next = index;
    if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tabs.length - 1;
    const nextTab = tabs[next];
    if (!nextTab) return;
    onChange(nextTab.key);
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>("[role='tab']");
    buttons?.[next]?.focus();
  }

  const isUnderline = variant === "underline";

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        isUnderline
          ? "flex gap-1 overflow-x-auto border-b border-sand/50"
          : "glass-card inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl p-1.5",
        className,
      )}
    >
      {tabs.map((tab, index) => {
        const selected = activeKey === tab.key;
        const Icon = tab.icon;
        const tabId = idPrefix ? `${idPrefix}-tab-${tab.key}` : undefined;
        const panelId = idPrefix ? `${idPrefix}-panel-${tab.key}` : undefined;
        return (
          <button
            key={tab.key}
            id={tabId}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.key)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "focus-ring inline-flex shrink-0 items-center gap-2 whitespace-nowrap transition-colors",
              isUnderline
                ? cn(
                    "px-4 py-2 text-sm",
                    selected
                      ? "border-b-2 border-ink font-medium text-ink"
                      : "font-normal text-muted hover:text-ink",
                  )
                : cn(
                    "rounded-xl px-3 py-2 text-xs sm:text-sm",
                    selected
                      ? "bg-[#1A1A1A] font-normal text-[#F7F4ED]"
                      : "font-normal text-[#1A1A1A] hover:bg-white/70",
                  ),
            )}
          >
            {Icon && <Icon className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={cn(
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] tabular-nums",
                  isUnderline
                    ? selected
                      ? "bg-ink/10 text-ink"
                      : "bg-[#1A1A1A]/8 text-[#666157]"
                    : selected
                      ? "bg-white/15 text-[#F7F4ED]"
                      : "bg-[#1A1A1A]/8 text-[#666157]",
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({
  id,
  labelledBy,
  children,
  className,
}: {
  id: string;
  labelledBy: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div id={id} role="tabpanel" aria-labelledby={labelledBy} className={className}>
      {children}
    </div>
  );
}

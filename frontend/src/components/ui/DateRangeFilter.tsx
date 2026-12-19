"use client";

import { useId } from "react";
import { CalendarDays } from "lucide-react";

export interface DateRangeValue {
  from: string;
  to: string;
}

interface DateRangeFilterProps {
  from: string;
  to: string;
  onChange: (value: DateRangeValue) => void;
  label?: string;
  idPrefix?: string;
  className?: string;
}

export function DateRangeFilter({
  from,
  to,
  onChange,
  label = "Date range",
  idPrefix,
  className,
}: DateRangeFilterProps) {
  const generatedId = useId();
  const prefix = idPrefix ?? generatedId;
  const fromId = `${prefix}-from`;
  const toId = `${prefix}-to`;
  const invalidRange = Boolean(from && to && from > to);

  return (
    <fieldset className={className}>
      <legend className="mb-1.5 text-xs font-medium text-[#666157]">
        {label}
      </legend>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <label htmlFor={fromId} className="sr-only">
            From date
          </label>
          <CalendarDays
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#666157]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            id={fromId}
            type="date"
            value={from}
            max={to || undefined}
            aria-invalid={invalidRange || undefined}
            onChange={(event) => onChange({ from: event.target.value, to })}
            className="focus-ring w-full rounded-full border border-white/85 bg-white/75 py-2 pl-9 pr-3 text-sm text-[#1A1A1A] sm:w-auto"
          />
        </div>
        <span className="text-xs text-[#666157]" aria-hidden="true">
          to
        </span>
        <div className="relative">
          <label htmlFor={toId} className="sr-only">
            To date
          </label>
          <CalendarDays
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#666157]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            id={toId}
            type="date"
            value={to}
            min={from || undefined}
            aria-invalid={invalidRange || undefined}
            onChange={(event) => onChange({ from, to: event.target.value })}
            className="focus-ring w-full rounded-full border border-white/85 bg-white/75 py-2 pl-9 pr-3 text-sm text-[#1A1A1A] sm:w-auto"
          />
        </div>
      </div>
      {invalidRange && (
        <p role="alert" className="mt-1.5 text-xs text-[#C2331A]">
          The start date must be on or before the end date.
        </p>
      )}
    </fieldset>
  );
}

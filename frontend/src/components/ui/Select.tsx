import { forwardRef } from "react";
import type { SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { FormField, formFieldDescribedBy } from "@/components/ui/FormField";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> {
  label?: string;
  hideLabel?: boolean;
  error?: string;
  hint?: string;
  options: SelectOption[];
  placeholder?: string;
  containerClassName?: string;
  invalid?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    label,
    hideLabel = false,
    error,
    hint,
    options,
    placeholder,
    id,
    containerClassName,
    className,
    invalid = false,
    required,
    ...rest
  },
  ref,
) {
  const hasError = Boolean(error) || invalid;
  const select = (
    <div className="relative">
      <select
        ref={ref}
        id={id}
        required={required}
        aria-invalid={hasError || undefined}
        aria-describedby={id ? formFieldDescribedBy(id, error, hint) : undefined}
        className={cn(
          "focus-ring w-full appearance-none rounded-2xl border border-white/85 bg-white/75 px-4 py-2.5 pr-10 text-sm text-[#1A1A1A] transition-colors disabled:cursor-not-allowed disabled:opacity-60",
          hasError && "border-[#C2331A]/60 bg-[#C2331A]/[0.04]",
          className,
        )}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#666157]"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    </div>
  );

  if (!label) return select;

  if (hideLabel) {
    return (
      <div className={containerClassName}>
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        {select}
        {hint && !error && (
          <p
            id={id ? `${id}-hint` : undefined}
            className="mt-1.5 text-xs font-light text-[#666157]"
          >
            {hint}
          </p>
        )}
        {error && (
          <p
            id={id ? `${id}-error` : undefined}
            role="alert"
            className="mt-1.5 text-xs text-[#C2331A]"
          >
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <FormField
      label={label}
      htmlFor={id ?? ""}
      error={error}
      hint={hint}
      required={required}
      className={containerClassName}
    >
      {select}
    </FormField>
  );
});

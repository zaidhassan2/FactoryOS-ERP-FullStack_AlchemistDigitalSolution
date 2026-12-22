"use client";

import { forwardRef, useState } from "react";
import type { InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { FormField, Input, formFieldDescribedBy } from "@/components/ui/FormField";

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  invalid?: boolean;
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput(
    { id, label, error, hint, invalid = false, required, className, ...rest },
    ref,
  ) {
    const [visible, setVisible] = useState(false);
    const hasError = Boolean(error) || invalid;

    return (
      <FormField
        label={label}
        htmlFor={id}
        error={error}
        hint={hint}
        required={required}
        className={className}
      >
        <div className="relative">
          <Input
            ref={ref}
            id={id}
            type={visible ? "text" : "password"}
            invalid={hasError}
            required={required}
            aria-describedby={formFieldDescribedBy(id, error, hint)}
            className="pr-12"
            {...rest}
          />
          <button
            type="button"
            onClick={() => setVisible((previous) => !previous)}
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            className="focus-ring absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#666157] transition-colors hover:bg-[#1A1A1A]/5 hover:text-[#1A1A1A]"
          >
            {visible ? (
              <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </FormField>
    );
  },
);

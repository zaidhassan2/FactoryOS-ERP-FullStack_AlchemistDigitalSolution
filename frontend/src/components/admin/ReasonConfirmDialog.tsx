"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FormField, Textarea } from "@/components/ui/FormField";
import { userReasonFormSchema } from "@/lib/validation/admin";

interface ReasonConfirmDialogProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  pending?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

export function ReasonConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  destructive = false,
  pending = false,
  onClose,
  onConfirm,
}: ReasonConfirmDialogProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    if (open) {
      setReason("");
      setError(undefined);
    }
  }, [open]);

  function handleConfirm() {
    const parsed = userReasonFormSchema.safeParse({ reason });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a reason");
      return;
    }
    setError(undefined);
    onConfirm(parsed.data.reason);
  }

  return (
    <ConfirmDialog
      open={open}
      onClose={() => {
        if (!pending) onClose();
      }}
      onConfirm={handleConfirm}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      pending={pending}
      destructive={destructive}
    >
      <div className="mt-4">
        <FormField label="Reason" htmlFor="admin-reason" required error={error}>
          <Textarea
            id="admin-reason"
            rows={3}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              if (error) setError(undefined);
            }}
            invalid={Boolean(error)}
            aria-describedby={error ? "admin-reason-error" : undefined}
            placeholder="Explain why this change is being made (minimum 5 characters)"
            disabled={pending}
          />
        </FormField>
      </div>
    </ConfirmDialog>
  );
}

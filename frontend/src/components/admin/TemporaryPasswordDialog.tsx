"use client";

import { useEffect, useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

export interface TemporaryPasswordPayload {
  fullName: string;
  email: string;
  password: string;
  reason: "created" | "reset";
}

interface TemporaryPasswordDialogProps {
  payload: TemporaryPasswordPayload | null;
  onClose: () => void;
}

export function TemporaryPasswordDialog({ payload, onClose }: TemporaryPasswordDialogProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [payload]);

  async function copyPassword() {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload.password);
      setCopied(true);
      toast.success("Temporary password copied");
    } catch {
      toast.error("Could not copy automatically. Select the password and copy it manually.");
    }
  }

  return (
    <Modal
      open={Boolean(payload)}
      onClose={onClose}
      title="Temporary password"
      description="Shown only once. Copy it now and share it securely with the user."
      size="md"
      footer={
        <Button size="sm" onClick={onClose}>
          I have copied it
        </Button>
      }
    >
      {payload && (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-[#D9A21F]/50 bg-[#F5B82E]/15 px-4 py-3">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm font-light leading-relaxed text-[#1A1A1A]">
              {payload.reason === "created"
                ? `An account was created for ${payload.fullName}.`
                : `The password for ${payload.fullName} was reset.`}{" "}
              The user must change this password at next sign-in. It is not saved in browser storage
              or history and cannot be shown again.
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">
              {payload.email}
            </p>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/85 bg-white/75 p-2 pl-4">
              <code className="min-w-0 flex-1 select-all break-all font-mono text-base text-[#1A1A1A]">
                {payload.password}
              </code>
              <Button variant="secondary" size="sm" onClick={() => void copyPassword()}>
                {copied ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </div>
          <p className="text-xs font-light leading-relaxed text-[#666157]">
            Share it through a secure channel. After closing this dialog, an administrator must
            reset the password again if it is lost.
          </p>
        </div>
      )}
    </Modal>
  );
}

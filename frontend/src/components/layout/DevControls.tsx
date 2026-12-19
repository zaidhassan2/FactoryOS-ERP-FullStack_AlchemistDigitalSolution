"use client";

import { useId, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FlaskConical, RotateCcw } from "lucide-react";
import { IS_MOCK_MODE } from "@/lib/env";
import { getHomeRoute, ROLE_KEYS, ROLE_LABELS } from "@/lib/rbac";
import { devService } from "@/services/dev";
import { getErrorMessage } from "@/lib/api-error";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { RoleKey } from "@/types/domain";

interface DevControlsProps {
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function DevControls({ collapsed = false, onNavigate }: DevControlsProps) {
  const queryClient = useQueryClient();
  const selectId = useId();
  const [switching, setSwitching] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  if (!IS_MOCK_MODE) return null;

  async function handleRoleChange(role: RoleKey) {
    setSwitching(true);
    try {
      await devService.switchRole(role);
      toast.success(`Switched to ${ROLE_LABELS[role]}`);
      queryClient.clear();
      onNavigate?.();
      window.location.assign(getHomeRoute(role));
    } catch (error) {
      toast.error(getErrorMessage(error));
      setSwitching(false);
    }
  }

  async function handleReset() {
    setResetting(true);
    try {
      await devService.resetDemoData();
      setResetOpen(false);
      toast.success("Demo data reset");
      queryClient.clear();
      window.location.reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
      setResetting(false);
    }
  }

  if (collapsed) {
    return (
      <div className="border-t border-[#1A1A1A]/8 p-3">
        <button
          type="button"
          onClick={() => setResetOpen(true)}
          title="Dev: reset demo data"
          aria-label="Dev: reset demo data"
          className="focus-ring flex h-9 w-full items-center justify-center rounded-full border border-dashed border-[#1A1A1A]/25 text-[#666157] hover:bg-white/70"
        >
          <FlaskConical className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
        <ConfirmDialog
          open={resetOpen}
          onClose={() => setResetOpen(false)}
          onConfirm={handleReset}
          title="Reset demo data?"
          description="This clears all local mock changes and restores the seeded factory data. You will stay signed in where possible."
          confirmLabel="Reset demo data"
          destructive
          pending={resetting}
        />
      </div>
    );
  }

  return (
    <div className="border-t border-[#1A1A1A]/8 p-3">
      <div className="rounded-2xl border border-dashed border-[#1A1A1A]/20 bg-white/40 p-3">
        <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#666157]">
          <FlaskConical className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          Dev tools · Mock data
        </p>
        <label htmlFor={selectId} className="mt-2 block text-xs text-[#666157]">
          Dev: switch role
        </label>
        <select
          id={selectId}
          disabled={switching}
          defaultValue=""
          onChange={(event) => {
            const role = event.target.value as RoleKey;
            if (role) void handleRoleChange(role);
          }}
          className="focus-ring mt-1 w-full rounded-xl border border-white/85 bg-white/80 px-2.5 py-2 text-xs text-[#1A1A1A] disabled:opacity-60"
        >
          <option value="" disabled>
            {switching ? "Switching…" : "Choose a role"}
          </option>
          {ROLE_KEYS.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setResetOpen(true)}
          disabled={resetting}
          className="focus-ring mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#1A1A1A]/15 bg-white/70 px-3 py-1.5 text-xs text-[#1A1A1A] hover:bg-white disabled:opacity-60"
        >
          <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          Reset demo data
        </button>
      </div>
      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={handleReset}
        title="Reset demo data?"
        description="This clears all local mock changes and restores the seeded factory data. You will stay signed in where possible."
        confirmLabel="Reset demo data"
        destructive
        pending={resetting}
      />
    </div>
  );
}

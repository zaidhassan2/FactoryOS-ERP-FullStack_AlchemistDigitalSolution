import { cn } from "@/lib/utils";

type BadgeTone = "grey" | "amber" | "sage" | "orange" | "red" | "ink";

interface StatusBadgeProps {
  status: string;
  label?: string;
  className?: string;
}

interface BadgeMeta {
  tone: BadgeTone;
  label: string;
}

const STATUS_META: Record<string, BadgeMeta> = {
  pending: { tone: "grey", label: "Pending" },
  requested: { tone: "grey", label: "Requested" },
  open: { tone: "grey", label: "Open" },
  cancelled: { tone: "grey", label: "Cancelled" },
  inactive: { tone: "grey", label: "Inactive" },
  in_progress: { tone: "amber", label: "In Progress" },
  submitted: { tone: "amber", label: "Submitted" },
  approved: { tone: "sage", label: "Approved" },
  passed: { tone: "sage", label: "QC Passed" },
  qc_passed: { tone: "sage", label: "QC Passed" },
  in_stock: { tone: "sage", label: "In Stock" },
  issued: { tone: "sage", label: "Issued" },
  resolved: { tone: "sage", label: "Resolved" },
  active: { tone: "sage", label: "Active" },
  in: { tone: "sage", label: "Stock in" },
  out: { tone: "amber", label: "Stock out" },
  rework: { tone: "orange", label: "Rework" },
  hold_for_rework: { tone: "orange", label: "Rework" },
  rejected: { tone: "red", label: "Rejected" },
  completed: { tone: "ink", label: "Completed" },
};

const TONE_CLASSES: Record<BadgeTone, string> = {
  grey: "border-[#D8D2C4] bg-[#E9E4D9] text-[#575247]",
  amber: "border-[#D9A21F] bg-[#F5B82E] text-[#1A1A1A]",
  sage: "border-[#356B4B] bg-[#3F7D58] text-white",
  orange: "border-[#D93B12] bg-[#FF4B1F] text-[#1A1A1A]",
  red: "border-[#A92A15] bg-[#C2331A] text-white",
  ink: "border-[#1A1A1A] bg-[#1A1A1A] text-[#F7F4ED]",
};

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const key = status
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  const meta = STATUS_META[key] ?? {
    tone: "grey" as const,
    label: status.replace(/_/g, " "),
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none",
        TONE_CLASSES[meta.tone],
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
      {label ?? meta.label}
    </span>
  );
}

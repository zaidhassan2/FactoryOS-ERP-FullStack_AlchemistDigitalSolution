"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useQcQueueDetail, useCreateQcInspection } from "@/hooks/useQc";
import {
  createQcInspectionFormSchema,
  type CreateQcInspectionFormValues,
  type CreateQcInspectionPayload,
} from "@/lib/validation/qc";
import { applyServerFieldErrors } from "@/lib/api";
import { getErrorMessage } from "@/lib/api-error";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Textarea, formFieldDescribedBy } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatDateTime } from "@/lib/utils";
import type { DefectReason, QcResult } from "@/types/domain";

const DEFECT_REASONS: { value: DefectReason; label: string }[] = [
  { value: "dimensional", label: "Dimensional" },
  { value: "surface_finish", label: "Surface finish" },
  { value: "assembly", label: "Assembly" },
  { value: "material", label: "Material" },
  { value: "packaging", label: "Packaging" },
  { value: "other", label: "Other" },
];

const QC_RESULTS: { value: QcResult; label: string }[] = [
  { value: "passed", label: "Passed" },
  { value: "hold_for_rework", label: "Hold for rework" },
  { value: "rejected", label: "Rejected" },
];

export function QcInspectPage({ params }: { params: Promise<{ logId: string }> }) {
  const { logId } = use(params);
  const router = useRouter();
  const detailQuery = useQcQueueDetail(logId);
  const createInspection = useCreateQcInspection();

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<CreateQcInspectionFormValues>({
    resolver: zodResolver(createQcInspectionFormSchema),
    defaultValues: {
      passed_units: "0",
      defective_units: "0",
      defect_reason: undefined,
      defect_notes: "",
      result: "passed",
      confirm: false,
    },
  });

  const detail = detailQuery.data;
  const submittedUnits = detail?.work_log.units_completed ?? 0;

  const passedUnits = Number(watch("passed_units") || 0);
  const defectiveUnits = Number(watch("defective_units") || 0);
  const defectReason = watch("defect_reason");
  const unitsToAccountFor = submittedUnits - passedUnits - defectiveUnits;

  function onSubmit(values: CreateQcInspectionFormValues) {
    const payload: CreateQcInspectionPayload = {
      work_log_id: logId,
      passed_units: Number(values.passed_units),
      defective_units: Number(values.defective_units),
      defect_reason: values.defect_reason as DefectReason | undefined,
      defect_notes: values.defect_notes || undefined,
      result: values.result as QcResult,
      confirm: values.confirm,
    };
    createInspection.mutate(payload, {
      onSuccess: () => {
        toast.success("Inspection recorded");
        router.push("/qc");
      },
      onError: (error) => {
        if (!applyServerFieldErrors(error, setError as (field: string, message: string) => void)) {
          toast.error(getErrorMessage(error));
        }
      },
    });
  }

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Inspect batch" description="Record QC inspection results." />
        <div className="glass-card rounded-3xl p-8">
          <div className="animate-pulse space-y-4">
            <div className="h-6 w-48 rounded bg-[#D8D2C4]" />
            <div className="h-4 w-64 rounded bg-[#D8D2C4]" />
            <div className="mt-6 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-10 rounded bg-[#D8D2C4]" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (detailQuery.error) {
    return (
      <div className="glass-card rounded-3xl p-8">
        <ErrorState
          description="Unable to load inspection details."
          onRetry={() => void detailQuery.refetch()}
        />
      </div>
    );
  }

  if (!detail) return null;

  if (detail.already_inspected) {
    return (
      <div className="space-y-6">
        <PageHeader title="Inspect batch" description="Record QC inspection results." />
        <div className="glass-card rounded-3xl p-8">
          <div className="text-center">
            <h2 className="text-xl font-light text-[#1A1A1A]">Already inspected</h2>
            <p className="mt-2 text-sm text-[#666157]">This work log has already been inspected.</p>
            <Button className="mt-4" onClick={() => router.push("/qc")}>
              Back to queue
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inspect batch"
        description={`QC review for ${detail.work_log.batch_code}`}
        actions={
          <div className="flex items-center gap-3">
            {detail.is_reinspection && (
              <span className="rounded-full bg-[#F5B82E]/20 px-3 py-1 text-xs font-medium text-[#1A1A1A]">
                Re-inspection
              </span>
            )}
            <Button variant="secondary" onClick={() => router.push("/qc")}>
              Back to queue
            </Button>
          </div>
        }
      />

      <div className="glass-card rounded-2xl p-5">
        <h2 className="text-base font-normal text-[#1A1A1A]">Batch summary</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">Batch</p>
            <p className="mt-1 text-sm font-normal text-[#1A1A1A]">{detail.work_log.batch_code}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">SKU</p>
            <p className="mt-1 text-sm font-normal text-[#1A1A1A]">{detail.sku.name}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">Worker</p>
            <p className="mt-1 text-sm font-normal text-[#1A1A1A]">{detail.work_log.worker_name}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">
              Submitted
            </p>
            <p className="mt-1 text-sm font-normal tabular-nums text-[#1A1A1A]">
              {submittedUnits} units
            </p>
          </div>
        </div>
        <div className="mt-4 border-t border-[#1A1A1A]/10 pt-4">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">
            Approved at
          </p>
          <p className="mt-1 text-sm text-[#1A1A1A]">
            {formatDateTime(detail.work_log.reviewed_at ?? detail.work_log.submitted_at)}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="glass-card rounded-2xl p-5">
        <h2 className="text-base font-normal text-[#1A1A1A]">Inspection result</h2>
        <div className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Passed units"
              htmlFor="passed"
              error={errors.passed_units?.message}
              required
            >
              <Input
                id="passed"
                type="number"
                min={0}
                max={submittedUnits}
                {...register("passed_units")}
                invalid={Boolean(errors.passed_units)}
              />
            </FormField>
            <FormField
              label="Defective units"
              htmlFor="defective"
              error={errors.defective_units?.message}
              required
            >
              <Input
                id="defective"
                type="number"
                min={0}
                max={submittedUnits}
                {...register("defective_units")}
                invalid={Boolean(errors.defective_units)}
              />
            </FormField>
          </div>

          <div
            className={`rounded-xl border px-4 py-3 text-sm ${unitsToAccountFor === 0 ? "border-[#3F7D58]/30 bg-[#3F7D58]/10 text-[#3F7D58]" : "border-[#C2331A]/30 bg-[#C2331A]/10 text-[#C2331A]"}`}
          >
            Units to account for: {unitsToAccountFor} (must be 0)
          </div>

          {defectiveUnits > 0 && (
            <>
              <FormField
                label="Defect reason"
                htmlFor="defect-reason"
                error={errors.defect_reason?.message}
                required
              >
                <Select
                  id="defect-reason"
                  {...register("defect_reason")}
                  invalid={Boolean(errors.defect_reason)}
                  options={DEFECT_REASONS.map((r) => ({ value: r.value, label: r.label }))}
                  placeholder="Choose a reason"
                />
              </FormField>
              {defectReason === "other" && (
                <FormField
                  label="Defect notes"
                  htmlFor="defect-notes"
                  error={errors.defect_notes?.message}
                  required
                >
                  <Textarea
                    id="defect-notes"
                    rows={3}
                    {...register("defect_notes")}
                    invalid={Boolean(errors.defect_notes)}
                    aria-describedby={formFieldDescribedBy(
                      "defect-notes",
                      errors.defect_notes?.message,
                    )}
                    placeholder="Describe the defect (min 5 characters)"
                  />
                </FormField>
              )}
            </>
          )}

          <FormField label="Result" htmlFor="result" error={errors.result?.message} required>
            <Select
              id="result"
              {...register("result")}
              invalid={Boolean(errors.result)}
              options={QC_RESULTS.map((r) => ({ value: r.value, label: r.label }))}
            />
          </FormField>

          <div className="flex items-center gap-2">
            <input
              id="confirm"
              type="checkbox"
              {...register("confirm")}
              className="h-4 w-4 rounded border-[#1A1A1A]/20"
            />
            <label htmlFor="confirm" className="text-sm text-[#1A1A1A]">
              I confirm this inspection is accurate
            </label>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Button type="submit" loading={createInspection.isPending} disabled={!watch("confirm")}>
              Save inspection
            </Button>
            <Button type="button" variant="secondary" onClick={() => router.push("/qc")}>
              Cancel
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

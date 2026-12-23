"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { FormField, Input, formFieldDescribedBy } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { useCreateSku, useUpdateSku } from "@/hooks/useAdmin";
import { useDepartments } from "@/hooks/useOrganization";
import { getFieldErrors } from "@/lib/api-error";
import { skuFormSchema, type SkuFormValues } from "@/lib/validation/admin";
import type { ProductSkuWithRelations } from "@/types/domain";

const UNIT_OPTIONS = [
  { value: "pcs", label: "Pieces (pcs)" },
  { value: "kg", label: "Kilograms (kg)" },
  { value: "m", label: "Metres (m)" },
  { value: "box", label: "Boxes" },
  { value: "litre", label: "Litres" },
];

interface SkuFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  sku?: ProductSkuWithRelations | null;
  defaultDepartmentId?: string;
  onClose: () => void;
}

export function SkuFormModal({ open, mode, sku, defaultDepartmentId, onClose }: SkuFormModalProps) {
  const createSku = useCreateSku();
  const updateSku = useUpdateSku();
  const departments = useDepartments(false);
  const isCreate = mode === "create";

  const defaults: SkuFormValues = {
    code: sku?.code ?? "",
    name: sku?.name ?? "",
    unit: sku?.unit ?? "pcs",
    department_id: sku?.department_id ?? defaultDepartmentId ?? "",
    default_daily_target: String(sku?.default_daily_target ?? 100),
  };
  const form = useForm<SkuFormValues>({
    resolver: zodResolver(skuFormSchema),
    defaultValues: defaults,
  });
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    clearErrors,
    reset,
    formState: { errors },
  } = form;
  const pending = createSku.isPending || updateSku.isPending;

  useEffect(() => {
    if (!open) return;
    reset({
      code: sku?.code ?? "",
      name: sku?.name ?? "",
      unit: sku?.unit ?? "pcs",
      department_id: sku?.department_id ?? defaultDepartmentId ?? "",
      default_daily_target: String(sku?.default_daily_target ?? 100),
    });
  }, [open, sku, defaultDepartmentId, reset]);

  function mapServerErrors(error: unknown) {
    const entries = Object.entries(getFieldErrors(error));
    for (const [field, message] of entries) {
      setError(field as keyof SkuFormValues, { type: "server", message });
    }
    if (entries[0]) setFocus(entries[0][0] as keyof SkuFormValues);
  }

  function onSubmit(values: SkuFormValues) {
    clearErrors();
    const payload = {
      code: values.code,
      name: values.name,
      unit: values.unit,
      department_id: values.department_id,
      default_daily_target: Number(values.default_daily_target),
    };
    if (isCreate) {
      createSku.mutate(payload, {
        onSuccess: () => {
          createSku.reset();
          onClose();
        },
        onError: mapServerErrors,
      });
      return;
    }
    if (!sku) return;
    updateSku.mutate(
      { id: sku.id, payload },
      {
        onSuccess: () => {
          updateSku.reset();
          onClose();
        },
        onError: mapServerErrors,
      },
    );
  }

  const codeField = register("code");

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!pending) onClose();
      }}
      title={isCreate ? "Create SKU" : `Edit ${sku?.name ?? "SKU"}`}
      description="SKUs define what a department produces and the default daily target."
      dismissible={!pending}
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          label="SKU code"
          htmlFor="sku-code"
          required
          hint="Uppercase letters, numbers, and single hyphens only."
          error={errors.code?.message}
        >
          <Input
            id="sku-code"
            {...codeField}
            onChange={(event) => {
              event.target.value = event.target.value.toUpperCase();
              void codeField.onChange(event);
            }}
            invalid={Boolean(errors.code)}
            aria-describedby={formFieldDescribedBy("sku-code", errors.code?.message, "hint")}
            disabled={pending}
            autoComplete="off"
          />
        </FormField>
        <FormField label="SKU name" htmlFor="sku-name" required error={errors.name?.message}>
          <Input
            id="sku-name"
            {...register("name")}
            invalid={Boolean(errors.name)}
            aria-describedby={formFieldDescribedBy("sku-name", errors.name?.message)}
            disabled={pending}
            autoComplete="off"
          />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            id="sku-unit"
            label="Unit"
            required
            options={UNIT_OPTIONS}
            {...register("unit")}
            invalid={Boolean(errors.unit)}
            error={errors.unit?.message}
            disabled={pending}
          />
          <Select
            id="sku-department"
            label="Department"
            required
            placeholder="Select a department"
            options={(departments.data ?? []).map((department) => ({
              value: department.id,
              label: department.name,
            }))}
            {...register("department_id")}
            invalid={Boolean(errors.department_id)}
            error={errors.department_id?.message}
            disabled={pending || departments.isLoading}
          />
        </div>
        <FormField
          label="Default daily target"
          htmlFor="sku-target"
          required
          hint="Whole number between 1 and 1,000,000."
          error={errors.default_daily_target?.message}
        >
          <Input
            id="sku-target"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            {...register("default_daily_target")}
            invalid={Boolean(errors.default_daily_target)}
            aria-describedby={formFieldDescribedBy(
              "sku-target",
              errors.default_daily_target?.message,
              "hint",
            )}
            disabled={pending}
          />
        </FormField>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" loading={pending} loadingLabel={isCreate ? "Creating…" : "Saving…"}>
            {isCreate ? "Create SKU" : "Save changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

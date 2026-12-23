"use client";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { FormField, Input, formFieldDescribedBy } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { useCreateLine, useUpdateLine } from "@/hooks/useAdmin";
import { useDepartments, useUsers } from "@/hooks/useOrganization";
import { getFieldErrors } from "@/lib/api-error";
import { productionLineFormSchema, type ProductionLineFormValues } from "@/lib/validation/admin";
import type { ProductionLineWithRelations } from "@/types/domain";

const SHIFT_PATTERN_OPTIONS = [
  { value: "single", label: "Single shift" },
  { value: "double", label: "Double shift" },
  { value: "triple", label: "Triple shift" },
];

interface ProductionLineFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  line?: ProductionLineWithRelations | null;
  defaultDepartmentId?: string;
  onClose: () => void;
}

export function ProductionLineFormModal({
  open,
  mode,
  line,
  defaultDepartmentId,
  onClose,
}: ProductionLineFormModalProps) {
  const createLine = useCreateLine();
  const updateLine = useUpdateLine();
  const departments = useDepartments(false);
  const isCreate = mode === "create";

  const defaults: ProductionLineFormValues = {
    name: line?.name ?? "",
    code: line?.code ?? "",
    department_id: line?.department_id ?? defaultDepartmentId ?? "",
    supervisor_id: line?.supervisor_id ?? "",
    shift_pattern: line?.shift_pattern ?? "single",
  };

  const form = useForm<ProductionLineFormValues>({
    resolver: zodResolver(productionLineFormSchema),
    defaultValues: defaults,
  });
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    setFocus,
    clearErrors,
    reset,
    formState: { errors },
  } = form;
  const pending = createLine.isPending || updateLine.isPending;
  const departmentId = watch("department_id");
  const supervisorId = watch("supervisor_id");

  const supervisorsQuery = useUsers(
    {
      role: "supervisor",
      department_id: departmentId || undefined,
      status: "active",
      page: 1,
      page_size: 100,
    },
    { enabled: Boolean(departmentId) },
  );
  const supervisors = useMemo(
    () => supervisorsQuery.data?.items ?? [],
    [supervisorsQuery.data?.items],
  );
  const supervisorOptions = supervisors.map((supervisor) => ({
    value: supervisor.id,
    label: supervisor.full_name,
  }));

  useEffect(() => {
    if (!open) return;
    reset({
      name: line?.name ?? "",
      code: line?.code ?? "",
      department_id: line?.department_id ?? defaultDepartmentId ?? "",
      supervisor_id: line?.supervisor_id ?? "",
      shift_pattern: line?.shift_pattern ?? "single",
    });
  }, [open, line, defaultDepartmentId, reset]);

  useEffect(() => {
    if (supervisorsQuery.isSuccess && supervisorId) {
      if (!supervisors.some((supervisor) => supervisor.id === supervisorId)) {
        setValue("supervisor_id", "");
      }
    }
  }, [supervisorsQuery.isSuccess, supervisors, supervisorId, setValue]);

  function mapServerErrors(error: unknown) {
    const entries = Object.entries(getFieldErrors(error));
    for (const [field, message] of entries) {
      setError(field as keyof ProductionLineFormValues, { type: "server", message });
    }
    if (entries[0]) setFocus(entries[0][0] as keyof ProductionLineFormValues);
  }

  function onSubmit(values: ProductionLineFormValues) {
    clearErrors();
    const base = {
      name: values.name,
      code: values.code,
      department_id: values.department_id,
      shift_pattern: values.shift_pattern,
    };
    if (isCreate) {
      createLine.mutate(
        {
          ...base,
          ...(values.supervisor_id ? { supervisor_id: values.supervisor_id } : {}),
        },
        {
          onSuccess: () => {
            createLine.reset();
            onClose();
          },
          onError: mapServerErrors,
        },
      );
      return;
    }
    if (!line) return;
    updateLine.mutate(
      {
        id: line.id,
        payload: { ...base, supervisor_id: values.supervisor_id || null },
      },
      {
        onSuccess: () => {
          updateLine.reset();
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
      title={isCreate ? "Create production line" : `Edit ${line?.name ?? "line"}`}
      description="Lines belong to one department. Supervisors must be active in the same department."
      dismissible={!pending}
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField label="Line name" htmlFor="line-name" required error={errors.name?.message}>
          <Input
            id="line-name"
            {...register("name")}
            invalid={Boolean(errors.name)}
            aria-describedby={formFieldDescribedBy("line-name", errors.name?.message)}
            disabled={pending}
            autoComplete="off"
          />
        </FormField>
        <FormField
          label="Code"
          htmlFor="line-code"
          required
          hint="Uppercase letters, numbers, and single hyphens only."
          error={errors.code?.message}
        >
          <Input
            id="line-code"
            {...codeField}
            onChange={(event) => {
              event.target.value = event.target.value.toUpperCase();
              void codeField.onChange(event);
            }}
            invalid={Boolean(errors.code)}
            aria-describedby={formFieldDescribedBy("line-code", errors.code?.message, "hint")}
            disabled={pending}
            autoComplete="off"
          />
        </FormField>
        <Select
          id="line-department"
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
        <Select
          id="line-supervisor"
          label="Supervisor"
          placeholder={
            departmentId
              ? supervisorsQuery.isLoading
                ? "Loading supervisors…"
                : "Unassigned"
              : "Select a department first"
          }
          options={supervisorOptions}
          {...register("supervisor_id")}
          invalid={Boolean(errors.supervisor_id)}
          error={errors.supervisor_id?.message}
          disabled={pending || !departmentId || supervisorsQuery.isLoading}
        />
        <Select
          id="line-shift-pattern"
          label="Shift pattern"
          required
          options={SHIFT_PATTERN_OPTIONS}
          {...register("shift_pattern")}
          invalid={Boolean(errors.shift_pattern)}
          error={errors.shift_pattern?.message}
          disabled={pending}
        />
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" loading={pending} loadingLabel={isCreate ? "Creating…" : "Saving…"}>
            {isCreate ? "Create line" : "Save changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

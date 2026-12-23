"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { FormField, Input, formFieldDescribedBy } from "@/components/ui/FormField";
import { useCreateDepartment, useUpdateDepartment } from "@/hooks/useAdmin";
import { getFieldErrors } from "@/lib/api-error";
import { departmentFormSchema, type DepartmentFormValues } from "@/lib/validation/admin";
import type { DepartmentWithRelations } from "@/types/domain";

interface DepartmentFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  department?: DepartmentWithRelations | null;
  onClose: () => void;
}

export function DepartmentFormModal({ open, mode, department, onClose }: DepartmentFormModalProps) {
  const createDepartment = useCreateDepartment();
  const updateDepartment = useUpdateDepartment();
  const isCreate = mode === "create";
  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentFormSchema),
    defaultValues: { name: department?.name ?? "", code: department?.code ?? "" },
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
  const pending = createDepartment.isPending || updateDepartment.isPending;

  useEffect(() => {
    if (!open) return;
    reset({ name: department?.name ?? "", code: department?.code ?? "" });
  }, [open, department, reset]);

  function mapServerErrors(error: unknown) {
    const entries = Object.entries(getFieldErrors(error));
    for (const [field, message] of entries) {
      setError(field as keyof DepartmentFormValues, { type: "server", message });
    }
    if (entries[0]) setFocus(entries[0][0] as keyof DepartmentFormValues);
  }

  function onSubmit(values: DepartmentFormValues) {
    clearErrors();
    if (isCreate) {
      createDepartment.mutate(values, {
        onSuccess: () => {
          createDepartment.reset();
          onClose();
        },
        onError: mapServerErrors,
      });
      return;
    }
    if (!department) return;
    updateDepartment.mutate(
      { id: department.id, payload: values },
      {
        onSuccess: () => {
          updateDepartment.reset();
          onClose();
        },
        onError: mapServerErrors,
      },
    );
  }

  const codeField = register("code");
  const nameId = "department-name";
  const codeId = "department-code";

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!pending) onClose();
      }}
      title={isCreate ? "Create department" : `Edit ${department?.name ?? "department"}`}
      description="Departments group production lines, SKUs, and people."
      dismissible={!pending}
      size="md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField label="Department name" htmlFor={nameId} required error={errors.name?.message}>
          <Input
            id={nameId}
            {...register("name")}
            invalid={Boolean(errors.name)}
            aria-describedby={formFieldDescribedBy(nameId, errors.name?.message)}
            disabled={pending}
            autoComplete="off"
          />
        </FormField>
        <FormField
          label="Code"
          htmlFor={codeId}
          required
          hint="Uppercase letters, numbers, and single hyphens only."
          error={errors.code?.message}
        >
          <Input
            id={codeId}
            {...codeField}
            onChange={(event) => {
              event.target.value = event.target.value.toUpperCase();
              void codeField.onChange(event);
            }}
            invalid={Boolean(errors.code)}
            aria-describedby={formFieldDescribedBy(codeId, errors.code?.message, "hint")}
            disabled={pending}
            autoComplete="off"
          />
        </FormField>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" loading={pending} loadingLabel={isCreate ? "Creating…" : "Saving…"}>
            {isCreate ? "Create department" : "Save changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

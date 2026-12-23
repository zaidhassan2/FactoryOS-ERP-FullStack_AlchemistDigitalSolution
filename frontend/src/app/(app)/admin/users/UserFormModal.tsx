"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Button } from "@/components/ui/Button";
import { FormField, Input, formFieldDescribedBy } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { useCreateUser, useUpdateUser } from "@/hooks/useAdmin";
import { useDepartments, useProductionLines } from "@/hooks/useOrganization";
import { ROLE_KEYS, ROLE_LABELS } from "@/lib/rbac";
import { getFieldErrors } from "@/lib/api-error";
import {
  createUserFormSchema,
  updateUserFormSchema,
  type CreateUserFormValues,
  type UpdateUserFormValues,
} from "@/lib/validation/admin";
import type { TemporaryPasswordPayload } from "@/components/admin/TemporaryPasswordDialog";
import type { CreateUserRequest, UpdateUserRequest } from "@/services/users";
import type { RoleKey, Shift, UserWithRelations } from "@/types/domain";

const DEPARTMENT_ROLES = new Set<RoleKey>(["dept_head", "supervisor", "worker"]);
const LINE_ROLES = new Set<RoleKey>(["supervisor", "worker"]);
const SHIFT_ROLES = new Set<RoleKey>(["worker", "supervisor"]);

const ROLE_OPTIONS = ROLE_KEYS.map((role) => ({ value: role, label: ROLE_LABELS[role] }));
const SHIFT_OPTIONS = [
  { value: "morning", label: "Morning" },
  { value: "evening", label: "Evening" },
  { value: "night", label: "Night" },
];

interface UserFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  user?: UserWithRelations | null;
  onClose: () => void;
  onTemporaryPassword: (payload: TemporaryPasswordPayload) => void;
}

function baseDefaults(user?: UserWithRelations | null) {
  return {
    full_name: user?.full_name ?? "",
    email: user?.email ?? "",
    role: (user?.role ?? "worker") as RoleKey,
    department_id: user?.department_id ?? "",
    line_id: user?.line_id ?? "",
    shift: user?.shift ?? "",
  };
}

export function UserFormModal({
  open,
  mode,
  user,
  onClose,
  onTemporaryPassword,
}: UserFormModalProps) {
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const departments = useDepartments(false);
  const linesQuery = useProductionLines({ include_inactive: false });
  const [roleConfirmPayload, setRoleConfirmPayload] = useState<UpdateUserRequest | null>(null);

  const isCreate = mode === "create";
  const form = useForm<CreateUserFormValues | UpdateUserFormValues>({
    resolver: zodResolver(isCreate ? createUserFormSchema : updateUserFormSchema),
    defaultValues: baseDefaults(user),
  });
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    setError,
    setFocus,
    clearErrors,
    formState: { errors },
  } = form;

  const role = watch("role") as RoleKey;
  const departmentId = watch("department_id");
  const needsDepartment = DEPARTMENT_ROLES.has(role);
  const needsLine = LINE_ROLES.has(role);
  const needsShift = SHIFT_ROLES.has(role);

  useEffect(() => {
    if (!open) return;
    form.reset(baseDefaults(user));
    setRoleConfirmPayload(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user, mode]);

  useEffect(() => {
    if (!needsDepartment && getValues("department_id")) setValue("department_id", "");
    if (!needsLine && getValues("line_id")) setValue("line_id", "");
    if (!needsShift && getValues("shift")) setValue("shift", "");
  }, [needsDepartment, needsLine, needsShift, getValues, setValue]);

  const lineOptions = useMemo(() => {
    const lines = linesQuery.data ?? [];
    return lines
      .filter((line) => !departmentId || line.department_id === departmentId)
      .map((line) => ({ value: line.id, label: `${line.name} (${line.code})` }));
  }, [departmentId, linesQuery.data]);

  useEffect(() => {
    const currentLine = getValues("line_id");
    if (currentLine && !lineOptions.some((option) => option.value === currentLine)) {
      setValue("line_id", "");
    }
  }, [lineOptions, getValues, setValue]);

  const pending = createUser.isPending || updateUser.isPending;

  function mapServerErrors(error: unknown) {
    const fieldErrors = getFieldErrors(error);
    const entries = Object.entries(fieldErrors);
    for (const [field, message] of entries) {
      setError(field as keyof CreateUserFormValues, { type: "server", message });
    }
    if (entries[0]) {
      setFocus(entries[0][0] as Parameters<typeof setFocus>[0]);
    }
  }

  function buildCreatePayload(values: CreateUserFormValues): CreateUserRequest {
    return {
      full_name: values.full_name,
      email: values.email,
      role: values.role,
      ...(DEPARTMENT_ROLES.has(values.role) && values.department_id
        ? { department_id: values.department_id }
        : {}),
      ...(LINE_ROLES.has(values.role) && values.line_id ? { line_id: values.line_id } : {}),
      ...(SHIFT_ROLES.has(values.role) && values.shift ? { shift: values.shift as Shift } : {}),
    };
  }

  function buildUpdatePayload(values: UpdateUserFormValues): UpdateUserRequest {
    return {
      full_name: values.full_name,
      role: values.role,
      department_id: DEPARTMENT_ROLES.has(values.role) ? values.department_id || null : null,
      line_id: LINE_ROLES.has(values.role) ? values.line_id || null : null,
      shift: SHIFT_ROLES.has(values.role) ? (values.shift as Shift) || null : null,
    };
  }

  function submitUpdate(payload: UpdateUserRequest) {
    if (!user) return;
    updateUser.mutate(
      { id: user.id, payload },
      {
        onSuccess: () => {
          setRoleConfirmPayload(null);
          updateUser.reset();
          onClose();
        },
        onError: (error) => {
          mapServerErrors(error);
          setRoleConfirmPayload(null);
        },
      },
    );
  }

  function onCreate(values: CreateUserFormValues) {
    clearErrors();
    createUser.mutate(buildCreatePayload(values), {
      onSuccess: (data) => {
        onTemporaryPassword({
          fullName: data.user.full_name,
          email: data.user.email,
          password: data.temporary_password,
          reason: "created",
        });
        createUser.reset();
        onClose();
      },
      onError: mapServerErrors,
    });
  }

  function onEdit(values: UpdateUserFormValues) {
    if (!user) return;
    clearErrors();
    const payload = buildUpdatePayload(values);
    if (values.role !== user.role) {
      setRoleConfirmPayload(payload);
      return;
    }
    submitUpdate(payload);
  }

  const fullNameId = "admin-user-full-name";
  const emailId = "admin-user-email";
  const roleId = "admin-user-role";
  const departmentFieldId = "admin-user-department";
  const lineFieldId = "admin-user-line";
  const shiftFieldId = "admin-user-shift";
  const emailError = "email" in errors ? errors.email?.message : undefined;

  const onSubmit = handleSubmit((values) => {
    if (isCreate) onCreate(values as CreateUserFormValues);
    else onEdit(values as UpdateUserFormValues);
  });

  return (
    <>
      <Modal
        open={open}
        onClose={() => {
          if (!pending) onClose();
        }}
        title={isCreate ? "Create user" : `Edit ${user?.full_name ?? "user"}`}
        description={
          isCreate
            ? "A one-time temporary password will be generated and shown once after saving."
            : "Update profile, role, and assignment details."
        }
        dismissible={!pending}
        size="md"
      >
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <FormField
            label="Full name"
            htmlFor={fullNameId}
            required
            error={errors.full_name?.message}
          >
            <Input
              id={fullNameId}
              {...register("full_name")}
              invalid={Boolean(errors.full_name)}
              aria-describedby={formFieldDescribedBy(fullNameId, errors.full_name?.message)}
              autoComplete="off"
              disabled={pending}
            />
          </FormField>

          <FormField label="Email" htmlFor={emailId} required error={emailError}>
            <Input
              id={emailId}
              type="email"
              {...(isCreate ? register("email") : {})}
              {...(isCreate ? {} : { value: user?.email ?? "" })}
              readOnly={!isCreate}
              disabled={pending || !isCreate}
              invalid={Boolean(emailError)}
              aria-describedby={formFieldDescribedBy(emailId, emailError)}
              autoComplete="off"
            />
          </FormField>

          <Select
            id={roleId}
            label="Role"
            required
            options={ROLE_OPTIONS}
            {...register("role")}
            invalid={Boolean(errors.role)}
            error={errors.role?.message}
            disabled={pending}
          />

          {needsDepartment && (
            <Select
              id={departmentFieldId}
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
          )}

          {needsLine && (
            <Select
              id={lineFieldId}
              label="Production line"
              required
              placeholder={departmentId ? "Select a production line" : "Select a department first"}
              options={lineOptions}
              {...register("line_id")}
              invalid={Boolean(errors.line_id)}
              error={errors.line_id?.message}
              disabled={pending || !departmentId || linesQuery.isLoading}
            />
          )}

          {needsShift && (
            <Select
              id={shiftFieldId}
              label="Shift"
              required
              placeholder="Select a shift"
              options={SHIFT_OPTIONS}
              {...register("shift")}
              invalid={Boolean(errors.shift)}
              error={errors.shift?.message}
              disabled={pending}
            />
          )}

          {isCreate && (
            <p className="rounded-2xl border border-sand/45 bg-white/45 px-4 py-3 text-xs font-light leading-relaxed text-[#666157]">
              No password is set here. FactoryOS generates a strong one-time temporary password and
              requires the user to change it at first sign-in.
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <Button
              type="submit"
              loading={pending}
              loadingLabel={isCreate ? "Creating…" : "Saving…"}
            >
              {isCreate ? "Create user" : "Save changes"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(roleConfirmPayload)}
        onClose={() => {
          if (!updateUser.isPending) setRoleConfirmPayload(null);
        }}
        onConfirm={() => {
          if (roleConfirmPayload) submitUpdate(roleConfirmPayload);
        }}
        title="Confirm role change"
        description={
          <span>
            Change <strong className="font-medium text-[#1A1A1A]">{user?.full_name}</strong> from{" "}
            <strong className="font-medium text-[#1A1A1A]">
              {user ? ROLE_LABELS[user.role] : ""}
            </strong>{" "}
            to{" "}
            <strong className="font-medium text-[#1A1A1A]">
              {roleConfirmPayload?.role ? ROLE_LABELS[roleConfirmPayload.role] : ""}
            </strong>
            ? Their permissions and workspace change immediately. This may be blocked if they have
            open assignments or submitted work logs.
          </span>
        }
        confirmLabel="Change role"
        pending={updateUser.isPending}
      />
    </>
  );
}

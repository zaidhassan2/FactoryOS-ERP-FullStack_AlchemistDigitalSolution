"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ArrowLeft, ClipboardCheck, Layers, Loader2, RotateCw, ShieldCheck } from "lucide-react";
import { useSession } from "@/hooks/useAuth";
import { useBatchPreview, useCreateOrder } from "@/hooks/useOrders";
import { useDepartments, useProductionLines, useSkus, useUsers } from "@/hooks/useOrganization";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";
import { todayDateOnly } from "@/lib/dates";
import { can } from "@/lib/rbac";
import { createOrderFormSchema, type CreateOrderFormValues } from "@/lib/validation/orders";
import type { SessionUser } from "@/types/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button, buttonStyles } from "@/components/ui/Button";
import { FormField, Input, formFieldDescribedBy } from "@/components/ui/FormField";
import { Select, type SelectOption } from "@/components/ui/Select";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { ErrorState } from "@/components/ui/ErrorState";
import { ImageSlot } from "@/components/ImageSlot";

const ORDER_FIELD_NAMES = [
  "department_id",
  "sku_id",
  "line_id",
  "supervisor_id",
  "target_quantity",
  "due_date",
] as const;

function QueryErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C2331A]/30 bg-[#C2331A]/10 px-4 py-3 text-sm text-[#C2331A]"
    >
      <p className="min-w-0">{message}</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        <RotateCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        Try again
      </Button>
    </div>
  );
}

function NewOrderForm({ user }: { user: SessionUser }) {
  const router = useRouter();
  const createOrder = useCreateOrder();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const initialDepartmentId = user.role === "dept_head" ? (user.department_id ?? "") : "";
  const isDeptHead = user.role === "dept_head";
  const deptHeadMissingDepartment = isDeptHead && !user.department_id;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<CreateOrderFormValues>({
    resolver: zodResolver(createOrderFormSchema),
    defaultValues: {
      department_id: initialDepartmentId,
      sku_id: "",
      line_id: "",
      supervisor_id: "",
      target_quantity: "",
      due_date: "",
    },
  });

  const departmentId = watch("department_id") ?? "";
  const selectedSkuId = watch("sku_id");

  const departmentsQuery = useDepartments(false, {
    enabled: !isDeptHead,
  });
  const optionsEnabled = Boolean(departmentId);
  const linesQuery = useProductionLines(
    { department_id: departmentId || undefined },
    { enabled: optionsEnabled },
  );
  const skusQuery = useSkus(
    {
      page: 1,
      page_size: 100,
      department_id: departmentId || undefined,
    },
    { enabled: optionsEnabled },
  );
  const supervisorsQuery = useUsers(
    {
      role: "supervisor",
      department_id: departmentId || undefined,
      status: "active",
      page: 1,
      page_size: 100,
    },
    { enabled: optionsEnabled },
  );
  const previewQuery = useBatchPreview(departmentId, {
    enabled: optionsEnabled,
  });

  const departmentOptions: SelectOption[] = (departmentsQuery.data ?? []).map((department) => ({
    value: department.id,
    label: department.name,
  }));
  const skuOptions: SelectOption[] = (skusQuery.data?.items ?? []).map((sku) => ({
    value: sku.id,
    label: `${sku.name} (${sku.code})`,
  }));
  const lineOptions: SelectOption[] = (linesQuery.data ?? []).map((line) => ({
    value: line.id,
    label: `${line.name} (${line.code})`,
  }));
  const supervisorOptions: SelectOption[] = (supervisorsQuery.data?.items ?? []).map(
    (supervisor) => ({
      value: supervisor.id,
      label: supervisor.full_name,
    }),
  );

  const selectedSku = (skusQuery.data?.items ?? []).find((sku) => sku.id === selectedSkuId);

  function handleDepartmentChange(nextDepartmentId: string) {
    setValue("department_id", nextDepartmentId, {
      shouldValidate: true,
      shouldDirty: true,
    });
    setValue("sku_id", "", { shouldDirty: true });
    setValue("line_id", "", { shouldDirty: true });
    setValue("supervisor_id", "", { shouldDirty: true });
    clearErrors(["sku_id", "line_id", "supervisor_id"]);
    setSubmitError(null);
  }

  const optionsError = isDeptHead
    ? linesQuery.isError || skusQuery.isError || supervisorsQuery.isError
    : departmentsQuery.isError ||
      linesQuery.isError ||
      skusQuery.isError ||
      supervisorsQuery.isError;
  const optionsErrorMessage =
    departmentsQuery.isError && !isDeptHead
      ? getErrorMessage(departmentsQuery.error)
      : skusQuery.isError
        ? getErrorMessage(skusQuery.error)
        : linesQuery.isError
          ? getErrorMessage(linesQuery.error)
          : supervisorsQuery.isError
            ? getErrorMessage(supervisorsQuery.error)
            : null;

  async function retryAllOptions() {
    const tasks: Promise<unknown>[] = [];
    if (!isDeptHead && departmentsQuery.isError) {
      tasks.push(departmentsQuery.refetch());
    }
    if (optionsEnabled) {
      if (skusQuery.isError) tasks.push(skusQuery.refetch());
      if (linesQuery.isError) tasks.push(linesQuery.refetch());
      if (supervisorsQuery.isError) tasks.push(supervisorsQuery.refetch());
    }
    await Promise.all(tasks);
  }

  const optionsLoading =
    (!isDeptHead && departmentsQuery.isLoading) ||
    (optionsEnabled && (skusQuery.isLoading || linesQuery.isLoading || supervisorsQuery.isLoading));
  const formLocked = createOrder.isPending || deptHeadMissingDepartment;

  const onSubmit = handleSubmit((values) => {
    setSubmitError(null);
    createOrder.mutate(
      {
        department_id: values.department_id,
        sku_id: values.sku_id,
        line_id: values.line_id,
        supervisor_id: values.supervisor_id,
        target_quantity: Number(values.target_quantity),
        due_date: values.due_date,
      },
      {
        onSuccess: (order) => {
          toast.success(`Order ${order.order_number} created`);
          router.push(`/orders/${order.id}`);
        },
        onError: (error) => {
          const message = getErrorMessage(error);
          setSubmitError(message);
          toast.error(message);
          const fieldErrors = getFieldErrors(error);
          for (const field of ORDER_FIELD_NAMES) {
            const fieldMessage = fieldErrors[field];
            if (fieldMessage) {
              setError(field, { type: "server", message: fieldMessage });
            }
          }
        },
      },
    );
  });

  const departmentPlaceholder = departmentsQuery.isLoading
    ? "Loading departments…"
    : departmentOptions.length === 0
      ? "No departments available"
      : "Select a department";
  const skuPlaceholder = !departmentId
    ? "Select a department first"
    : skusQuery.isLoading
      ? "Loading SKUs…"
      : skuOptions.length === 0
        ? "No active SKUs in this department"
        : "Select a SKU";
  const linePlaceholder = !departmentId
    ? "Select a department first"
    : linesQuery.isLoading
      ? "Loading lines…"
      : lineOptions.length === 0
        ? "No active lines in this department"
        : "Select a production line";
  const supervisorPlaceholder = !departmentId
    ? "Select a department first"
    : supervisorsQuery.isLoading
      ? "Loading supervisors…"
      : supervisorOptions.length === 0
        ? "No active supervisor in this department"
        : "Select a supervisor";

  return (
    <div className="space-y-6">
      <PageHeader
        title="New production order"
        description="Plan a batch for a department, line, and supervisor. The order number and batch code are assigned by the server."
        actions={
          <Link href="/orders" className={buttonStyles("secondary", "sm")}>
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            Back to orders
          </Link>
        }
      />

      <form
        className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]"
        onSubmit={onSubmit}
        noValidate
      >
        <section
          className="glass-card min-w-0 rounded-3xl p-5 sm:p-6"
          aria-labelledby="order-details-heading"
        >
          <h2
            id="order-details-heading"
            className="text-lg font-normal tracking-[-0.015em] text-[#1A1A1A]"
          >
            Order details
          </h2>
          <p className="mt-1 text-xs font-light leading-relaxed text-[#666157]">
            Choose an active SKU, production line, and supervisor from the same department. Orders
            cannot be due in the past.
          </p>

          {deptHeadMissingDepartment && (
            <div
              role="alert"
              className="mt-4 rounded-2xl border border-[#C2331A]/30 bg-[#C2331A]/10 px-4 py-3 text-sm text-[#C2331A]"
            >
              Your account is not assigned to a department yet. Ask an administrator to assign you
              before creating production orders.
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="mt-4 rounded-2xl border border-[#C2331A]/30 bg-[#C2331A]/10 px-4 py-3 text-sm text-[#C2331A]"
            >
              {submitError}
            </div>
          )}

          {optionsError && optionsErrorMessage && (
            <div className="mt-4">
              <QueryErrorBanner
                message={optionsErrorMessage}
                onRetry={() => void retryAllOptions()}
              />
            </div>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {isDeptHead ? (
              <div className="space-y-1.5 sm:col-span-2">
                <p className="text-xs font-medium text-[#666157]">Department</p>
                <div className="rounded-2xl border border-white/85 bg-white/45 px-4 py-2.5 text-sm text-[#1A1A1A]">
                  {user.department_name ?? "Not assigned"}
                </div>
                <input type="hidden" {...register("department_id")} />
                <p className="text-xs font-light text-[#666157]">
                  Orders are created within your assigned department.
                </p>
                {errors.department_id?.message && (
                  <p role="alert" className="text-xs text-[#C2331A]">
                    {errors.department_id.message}
                  </p>
                )}
              </div>
            ) : (
              <Select
                id="department_id"
                label="Department"
                required
                options={departmentOptions}
                placeholder={departmentPlaceholder}
                value={departmentId}
                onChange={(event) => handleDepartmentChange(event.target.value)}
                error={errors.department_id?.message}
                disabled={formLocked || departmentsQuery.isLoading}
                containerClassName="sm:col-span-2"
              />
            )}

            <div className="space-y-1.5 sm:col-span-2">
              <Select
                id="sku_id"
                label="Product SKU"
                required
                options={skuOptions}
                placeholder={skuPlaceholder}
                error={errors.sku_id?.message}
                disabled={formLocked || !departmentId || skusQuery.isLoading}
                {...register("sku_id")}
              />
              {selectedSku && (
                <div className="flex items-center gap-3 rounded-2xl border border-[#1A1A1A]/10 bg-white/50 p-3">
                  <ImageSlot id="sku-thumbnail" aspect="1/1" className="h-10 w-10 rounded-lg" />
                  <div>
                    <p className="text-sm font-normal text-[#1A1A1A]">{selectedSku.name}</p>
                    <p className="text-xs text-[#666157]">{selectedSku.code}</p>
                  </div>
                </div>
              )}
            </div>

            <Select
              id="line_id"
              label="Production line"
              required
              options={lineOptions}
              placeholder={linePlaceholder}
              error={errors.line_id?.message}
              disabled={formLocked || !departmentId || linesQuery.isLoading}
              {...register("line_id")}
            />

            <Select
              id="supervisor_id"
              label="Supervisor"
              required
              options={supervisorOptions}
              placeholder={supervisorPlaceholder}
              error={errors.supervisor_id?.message}
              hint={
                departmentId && !supervisorsQuery.isLoading && supervisorOptions.length === 0
                  ? "Ask an administrator to assign an active supervisor to this department."
                  : undefined
              }
              disabled={formLocked || !departmentId || supervisorsQuery.isLoading}
              {...register("supervisor_id")}
            />

            <FormField
              label="Target quantity"
              htmlFor="target_quantity"
              required
              error={errors.target_quantity?.message}
              hint={
                selectedSku
                  ? `Measured in ${selectedSku.unit}. Whole numbers from 1 to 1,000,000.`
                  : "Whole numbers from 1 to 1,000,000."
              }
            >
              <Input
                id="target_quantity"
                type="number"
                inputMode="numeric"
                min={1}
                max={1000000}
                step={1}
                placeholder="e.g. 120"
                invalid={Boolean(errors.target_quantity)}
                aria-describedby={formFieldDescribedBy(
                  "target_quantity",
                  errors.target_quantity?.message,
                  selectedSku
                    ? `Measured in ${selectedSku.unit}. Whole numbers from 1 to 1,000,000.`
                    : "Whole numbers from 1 to 1,000,000.",
                )}
                disabled={formLocked}
                required
                {...register("target_quantity")}
              />
            </FormField>

            <FormField
              label="Due date"
              htmlFor="due_date"
              required
              error={errors.due_date?.message}
              hint="Must be today or later."
            >
              <Input
                id="due_date"
                type="date"
                min={todayDateOnly()}
                invalid={Boolean(errors.due_date)}
                aria-describedby={formFieldDescribedBy(
                  "due_date",
                  errors.due_date?.message,
                  "Must be today or later.",
                )}
                disabled={formLocked}
                required
                {...register("due_date")}
              />
            </FormField>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Button
              type="submit"
              loading={createOrder.isPending}
              loadingLabel="Creating order…"
              disabled={
                deptHeadMissingDepartment ||
                !departmentId ||
                optionsLoading ||
                createOrder.isPending
              }
            >
              Create order
            </Button>
            <Link
              href="/orders"
              className={buttonStyles("ghost", "md")}
              aria-disabled={createOrder.isPending || undefined}
            >
              Cancel
            </Link>
          </div>
        </section>

        <aside className="min-w-0 space-y-4">
          <section
            className="glass-card min-w-0 rounded-3xl p-5 sm:p-6"
            aria-labelledby="batch-preview-heading"
          >
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">
              Batch code preview
            </p>
            <h2
              id="batch-preview-heading"
              className="mt-1 text-lg font-normal tracking-[-0.015em] text-[#1A1A1A]"
            >
              Generated automatically
            </h2>
            <div
              className="mt-4 rounded-2xl bg-[#1A1A1A] px-4 py-4 text-[#F7F4ED]"
              aria-live="polite"
            >
              {!departmentId ? (
                <p className="text-xs font-light leading-relaxed text-[#F7F4ED]/75">
                  Select a department to preview the next batch code.
                </p>
              ) : previewQuery.isFetching || previewQuery.isLoading ? (
                <p className="flex items-center gap-2 text-sm font-light text-[#F7F4ED]/85">
                  <Loader2
                    className="h-4 w-4 animate-spin motion-reduce:animate-none"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  Calculating next batch code…
                </p>
              ) : previewQuery.isError ? (
                <div className="space-y-2.5">
                  <p className="text-xs font-light text-[#F7F4ED]/85">
                    Could not preview the batch code.
                  </p>
                  <Button variant="secondary" size="sm" onClick={() => void previewQuery.refetch()}>
                    Retry preview
                  </Button>
                </div>
              ) : previewQuery.data ? (
                <p className="text-xl font-light tracking-[0.06em] tabular-nums">
                  {previewQuery.data.batch_code}
                </p>
              ) : null}
            </div>
            <p className="mt-3 text-xs font-light leading-relaxed text-[#666157]">
              The server confirms the final batch code when the order is created. Sequence numbers
              are assigned per department and month.
            </p>
          </section>

          <section
            className="glass-card min-w-0 rounded-3xl p-5 sm:p-6"
            aria-labelledby="order-next-heading"
          >
            <h2
              id="order-next-heading"
              className="text-lg font-normal tracking-[-0.015em] text-[#1A1A1A]"
            >
              What happens next
            </h2>
            <ul className="mt-4 space-y-3.5 text-sm font-light text-[#666157]">
              <li className="flex gap-2.5">
                <Layers
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4B1F]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>The order is created with status Pending.</span>
              </li>
              <li className="flex gap-2.5">
                <ClipboardCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4B1F]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>
                  The line supervisor assigns workers and tracks output against the target.
                </span>
              </li>
              <li className="flex gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4B1F]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>
                  Department heads and admins review progress and can complete or cancel the order.
                </span>
              </li>
            </ul>
          </section>
        </aside>
      </form>
    </div>
  );
}

export function NewOrderPage() {
  const session = useSession();

  if (session.isLoading) {
    return <PageSkeleton />;
  }

  if (session.isError || !session.data) {
    return (
      <div className="glass-card rounded-3xl p-4">
        <ErrorState
          description={getErrorMessage(session.error)}
          onRetry={() => void session.refetch()}
        />
      </div>
    );
  }

  const user = session.data;
  if (!can(user.role, "orders.create")) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="New production order"
          description="Create a production order for an active SKU and line."
          actions={
            <Link href="/orders" className={buttonStyles("secondary", "sm")}>
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              Back to orders
            </Link>
          }
        />
        <div className="glass-card rounded-3xl p-4">
          <ErrorState
            title="Permission required"
            description="Only admins and department heads can create production orders."
          />
        </div>
      </div>
    );
  }

  return <NewOrderForm user={user} />;
}

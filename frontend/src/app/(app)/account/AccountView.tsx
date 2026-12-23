"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Check, Circle, KeyRound, UserRound } from "lucide-react";
import { useChangePassword, useSession } from "@/hooks/useAuth";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button, buttonStyles } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { PageSkeleton } from "@/components/ui/Skeletons";
import { ErrorState } from "@/components/ui/ErrorState";
import { UserAvatar } from "@/components/UserAvatar";
import {
  changePasswordSchema,
  getPasswordRuleStatus,
  type ChangePasswordFormValues,
} from "@/lib/validation";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";
import { formatRoleLabel, formatShift } from "@/lib/utils";

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/45 px-4 py-3">
      <dt className="text-xs text-[#666157]">{label}</dt>
      <dd className="mt-1 text-sm font-light text-[#1A1A1A] [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

export function AccountView() {
  const router = useRouter();
  const session = useSession();
  const changePassword = useChangePassword();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      current_password: "",
      new_password: "",
      confirm_password: "",
    },
  });

  const newPassword = watch("new_password");
  const ruleStatus = getPasswordRuleStatus(newPassword ?? "");

  const sessionUser = session.data;
  const sessionForced = sessionUser?.must_change_password ?? false;
  const sessionHomeRoute = sessionUser?.home_route;
  const pendingForcedRedirect = useRef(false);

  useEffect(() => {
    if (sessionForced) {
      pendingForcedRedirect.current = true;
      return;
    }
    if (pendingForcedRedirect.current && sessionHomeRoute) {
      pendingForcedRedirect.current = false;
      router.replace(sessionHomeRoute);
    }
  }, [sessionForced, sessionHomeRoute, router]);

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
  const forced = user.must_change_password;

  const onSubmit = handleSubmit((values) => {
    setSubmitError(null);
    changePassword.mutate(
      {
        current_password: values.current_password,
        new_password: values.new_password,
      },
      {
        onSuccess: () => {
          toast.success(
            forced ? "Password updated. You can continue to your workspace." : "Password changed",
          );
          reset({
            current_password: "",
            new_password: "",
            confirm_password: "",
          });
        },
        onError: (error) => {
          const fieldErrors = getFieldErrors(error);
          let firstField: "current_password" | "new_password" | "confirm_password" | null = null;
          for (const field of ["current_password", "new_password", "confirm_password"] as const) {
            if (fieldErrors[field]) {
              setError(field, { type: "server", message: fieldErrors[field] });
              if (!firstField) firstField = field;
            }
          }
          if (firstField) {
            setSubmitError(null);
            setFocus(firstField);
          } else {
            setSubmitError(getErrorMessage(error));
          }
        },
      },
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account"
        description="Review your profile details and keep your password current."
        actions={
          !forced ? (
            <Link href={user.home_route} className={buttonStyles("secondary", "sm")}>
              Back to workspace
            </Link>
          ) : undefined
        }
      />

      {forced && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-[#F5B82E]/70 bg-[#F5B82E]/25 px-4 py-3.5 text-sm text-[#1A1A1A]"
        >
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <div>
            <p className="font-medium">Password change required</p>
            <p className="mt-0.5 font-light">
              Your account was set up with a temporary password. Change it now to open the rest of
              your workspace.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <section className="glass-card rounded-3xl p-5 sm:p-6" aria-labelledby="profile-heading">
          <div className="flex items-center gap-4">
            <UserAvatar name={user.full_name} size="lg" />
            <div className="min-w-0">
              <h2
                id="profile-heading"
                className="text-lg font-normal tracking-[-0.015em] text-[#1A1A1A]"
              >
                Profile
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs font-light text-[#666157]">
                <UserRound className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                Read-only · managed by your administrator
              </p>
            </div>
          </div>

          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            <ProfileRow label="Full name" value={user.full_name} />
            <ProfileRow label="Work email" value={user.email} />
            <ProfileRow label="Role" value={formatRoleLabel(user.role)} />
            <ProfileRow label="Department" value={user.department_name ?? "—"} />
            <ProfileRow label="Line" value={user.line_name ?? "—"} />
            <ProfileRow label="Supervisor" value={user.supervisor_name ?? "—"} />
            <ProfileRow label="Shift" value={formatShift(user.shift)} />
          </dl>
        </section>

        <section className="glass-card rounded-3xl p-5 sm:p-6" aria-labelledby="password-heading">
          <h2
            id="password-heading"
            className="text-lg font-normal tracking-[-0.015em] text-[#1A1A1A]"
          >
            Change password
          </h2>
          <p className="mt-1 text-xs font-light text-[#666157]">
            Use at least 10 characters with uppercase, lowercase, a number, and a symbol.
          </p>

          {submitError && (
            <div
              role="alert"
              className="mt-4 rounded-2xl border border-[#C2331A]/30 bg-[#C2331A]/10 px-4 py-3 text-sm text-[#C2331A]"
            >
              {submitError}
            </div>
          )}

          <form className="mt-5 space-y-4" onSubmit={onSubmit} noValidate>
            <PasswordInput
              id="current_password"
              label="Current password"
              autoComplete="current-password"
              error={errors.current_password?.message}
              invalid={Boolean(errors.current_password)}
              disabled={changePassword.isPending}
              required
              {...register("current_password")}
            />

            <PasswordInput
              id="new_password"
              label="New password"
              autoComplete="new-password"
              error={errors.new_password?.message}
              invalid={Boolean(errors.new_password)}
              disabled={changePassword.isPending}
              required
              {...register("new_password")}
            />

            <ul
              aria-label="Password requirements"
              className="grid gap-1.5 rounded-2xl bg-white/40 px-3.5 py-3 sm:grid-cols-2"
            >
              {ruleStatus.map((rule) => (
                <li key={rule.label} className="flex items-center gap-1.5 text-xs">
                  {rule.met ? (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-[#3F7D58]"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="h-3.5 w-3.5 shrink-0 text-[#9A9488]"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  )}
                  <span className={rule.met ? "text-[#2F6245]" : "text-[#666157]"}>
                    {rule.label}
                  </span>
                  <span className="sr-only">{rule.met ? "(met)" : "(not met)"}</span>
                </li>
              ))}
            </ul>

            <PasswordInput
              id="confirm_password"
              label="Confirm new password"
              autoComplete="new-password"
              error={errors.confirm_password?.message}
              invalid={Boolean(errors.confirm_password)}
              disabled={changePassword.isPending}
              required
              {...register("confirm_password")}
            />

            <Button
              type="submit"
              loading={changePassword.isPending}
              loadingLabel="Updating password…"
              className="w-full sm:w-auto"
            >
              Update password
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}

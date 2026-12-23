"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, Clock3, FlaskConical, ShieldAlert } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { ImageSlot } from "@/components/ImageSlot";
import { Button } from "@/components/ui/Button";
import { FormField, Input, formFieldDescribedBy } from "@/components/ui/FormField";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useLogin } from "@/hooks/useAuth";
import { IS_MOCK_MODE } from "@/lib/env";
import { loginSchema, type LoginFormValues } from "@/lib/validation";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";
import { canAccessRoute } from "@/lib/rbac";
import { sanitizeNextPath } from "@/lib/utils";
import { devService } from "@/services/dev";
import type { SessionUser } from "@/types/api";

interface LoginFormProps {
  reason?: string;
  nextPath?: string;
}

function resolveDestination(user: SessionUser, nextPath?: string): string {
  if (user.must_change_password) return "/account?force=1";
  const safe = sanitizeNextPath(nextPath, user.home_route);
  try {
    const parsed = new URL(safe, "http://factoryos.local");
    if (!canAccessRoute(user.role, parsed.pathname)) {
      return user.home_route;
    }
  } catch {
    return user.home_route;
  }
  return safe;
}

export function LoginForm({ reason, nextPath }: LoginFormProps) {
  const router = useRouter();
  const login = useLogin();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    setFocus,
    clearErrors,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const demoAccounts = useQuery({
    queryKey: ["dev", "demo-accounts"],
    queryFn: () => devService.getDemoAccounts(),
    enabled: IS_MOCK_MODE,
    staleTime: Infinity,
  });

  const onSubmit = handleSubmit((values) => {
    setSubmitError(null);
    login.mutate(values, {
      onSuccess: (data) => {
        const destination = resolveDestination(data.user, nextPath);
        router.replace(destination);
        router.refresh();
      },
      onError: (error) => {
        const message = getErrorMessage(error);
        setSubmitError(message);
        const fieldErrors = getFieldErrors(error);
        let firstField: "email" | "password" | null = null;
        if (fieldErrors.email) {
          setError("email", { type: "server", message: fieldErrors.email });
          firstField = "email";
        }
        if (fieldErrors.password) {
          setError("password", {
            type: "server",
            message: fieldErrors.password,
          });
          if (!firstField) firstField = "password";
        }
        if (firstField) {
          setSubmitError(null);
          setFocus(firstField);
        } else {
          setSubmitError(message);
        }
      },
    });
  });

  function fillDemoAccount(email: string, password: string) {
    setValue("email", email, { shouldValidate: true });
    setValue("password", password, { shouldValidate: true });
    clearErrors();
    setSubmitError(null);
  }

  return (
    <div className="flex min-h-screen flex-col px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between">
        <BrandLogo variant="full" tone="dark" />
        <Link
          href="/"
          className="focus-ring inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/60 px-4 py-2 text-xs text-[#1A1A1A] backdrop-blur-md transition-colors hover:bg-white/85"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          Back to home
        </Link>
      </div>

      <main className="mx-auto flex w-full max-w-[1120px] flex-1 items-center py-8 sm:py-12">
        <div className="grid w-full items-stretch gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.85fr)]">
          <section className="glass-card min-w-0 rounded-3xl p-6 sm:p-9">
            <h1 className="text-3xl font-light tracking-[-0.025em] text-[#1A1A1A]">Log in</h1>
            <p className="mt-2 text-sm font-light text-[#666157]">
              Use the work account your administrator created for you.
            </p>

            {reason === "expired" && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#F5B82E]/60 bg-[#F5B82E]/20 px-4 py-3 text-sm text-[#1A1A1A]"
              >
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <p>Your session expired. Sign in again to continue.</p>
              </div>
            )}
            {reason === "forbidden" && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#C2331A]/30 bg-[#C2331A]/10 px-4 py-3 text-sm text-[#1A1A1A]"
              >
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#C2331A]"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <p>Your role does not have access to that area. Sign in with the right account.</p>
              </div>
            )}
            {submitError && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#C2331A]/30 bg-[#C2331A]/10 px-4 py-3 text-sm text-[#C2331A]"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <p>{submitError}</p>
              </div>
            )}

            <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
              <FormField label="Work email" htmlFor="email" error={errors.email?.message} required>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@company.com"
                  invalid={Boolean(errors.email)}
                  aria-describedby={formFieldDescribedBy("email", errors.email?.message)}
                  {...register("email")}
                />
              </FormField>

              <PasswordInput
                id="password"
                label="Password"
                autoComplete="current-password"
                placeholder="Enter your password"
                error={errors.password?.message}
                invalid={Boolean(errors.password)}
                required
                {...register("password")}
              />

              <Button
                type="submit"
                loading={login.isPending}
                loadingLabel="Signing in…"
                className="mt-2 w-full py-3"
              >
                Log in
              </Button>
            </form>

            <p className="mt-5 text-xs font-light leading-relaxed text-[#666157]">
              Accounts are created by your administrator. Need a password reset? Contact your
              administrator.
            </p>

            {IS_MOCK_MODE && (
              <details className="mt-5 rounded-2xl border border-dashed border-[#1A1A1A]/20 bg-white/40 p-3">
                <summary className="focus-ring cursor-pointer list-none rounded-lg text-xs font-medium text-[#666157]">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <FlaskConical className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    Development demo accounts
                    {demoAccounts.data ? ` (${demoAccounts.data.total_users} seeded users)` : ""}
                  </span>
                </summary>
                {demoAccounts.isLoading && (
                  <p className="mt-2 text-xs font-light text-[#666157]">Loading demo accounts…</p>
                )}
                {demoAccounts.isError && (
                  <p className="mt-2 text-xs text-[#C2331A]">
                    {getErrorMessage(demoAccounts.error)}
                  </p>
                )}
                {demoAccounts.data && (
                  <ul className="mt-3 space-y-1.5">
                    {demoAccounts.data.accounts.map((account) => (
                      <li
                        key={account.role}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/60 px-2.5 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#1A1A1A]">
                            {account.label} · {account.full_name}
                          </p>
                          <p className="truncate text-[11px] font-light text-[#666157]">
                            {account.email} · {account.password}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => fillDemoAccount(account.email, account.password)}
                          disabled={login.isPending}
                          className="focus-ring rounded-full border border-[#1A1A1A]/15 bg-white px-2.5 py-1 text-[11px] text-[#1A1A1A] hover:bg-[#F1EDE3] disabled:opacity-50"
                        >
                          Use
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </details>
            )}
          </section>

          <aside className="hidden min-w-0 flex-col lg:flex">
            <div className="glass-card flex-1 rounded-3xl p-3">
              <ImageSlot
                id="login-visual"
                aspect="4:5"
                className="h-full min-h-[520px] w-full rounded-2xl"
                sizes="(max-width: 1024px) 0px, 42vw"
              />
            </div>
            <p className="mt-4 px-2 text-xs font-light leading-relaxed text-[#666157]">
              One shared record for orders, output, quality, and stock — scoped to each role and
              line.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}

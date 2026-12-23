"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Loader2, LogOut, Menu, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useLogout, useSession } from "@/hooks/useAuth";
import { ROLE_LABELS } from "@/lib/rbac";
import { getErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/BrandLogo";
import { UserAvatar } from "@/components/UserAvatar";
import { DesktopSidebar, SidebarNav } from "@/components/layout/Sidebar";
import { Drawer } from "@/components/ui/Drawer";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageSkeleton, Skeleton } from "@/components/ui/Skeletons";
import type { SessionUser } from "@/types/api";

function UserMenu({ user }: { user: SessionUser }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const logout = useLogout();

  useEffect(() => {
    if (!open) return;
    function handlePointer(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  function handleLogout() {
    logout.mutate(undefined, {
      onSuccess: () => {
        toast.success("Signed out");
        setOpen(false);
        router.replace("/login");
      },
      onError: (error) => {
        toast.error(getErrorMessage(error));
      },
    });
  }

  const roleLabel = ROLE_LABELS[user.role];
  const departmentLabel = user.department_name ?? "Plant-wide";

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="user-menu"
        className="focus-ring flex items-center gap-2.5 rounded-full border border-white/80 bg-white/60 py-1.5 pl-1.5 pr-3 text-left transition-colors hover:bg-white/85"
      >
        <UserAvatar name={user.full_name} size="md" />
        <span className="hidden flex-col leading-tight sm:flex">
          <span className="max-w-[9rem] truncate text-xs font-normal text-[#1A1A1A]">
            {user.full_name}
          </span>
          <span className="text-[11px] font-light text-[#666157]">
            {roleLabel} · {departmentLabel}
          </span>
        </span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 text-[#666157] transition-transform", open && "rotate-180")}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id="user-menu"
          role="menu"
          aria-label="Account menu"
          className="glass-card absolute right-0 z-40 mt-2 w-72 rounded-2xl p-2"
        >
          <div className="px-3 py-2.5">
            <p className="truncate text-sm font-normal text-[#1A1A1A]">{user.full_name}</p>
            <p className="truncate text-xs font-light text-[#666157]">{user.email}</p>
            <p className="mt-1.5 inline-flex rounded-full bg-white/70 px-2 py-0.5 text-[11px] text-[#1A1A1A]">
              {roleLabel} · {departmentLabel}
            </p>
          </div>
          <div className="my-1 h-px bg-[#1A1A1A]/8" aria-hidden="true" />
          <Link
            href="/account"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="focus-ring flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#1A1A1A] hover:bg-white/70"
          >
            <UserRound className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Account
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={handleLogout}
            disabled={logout.isPending}
            className="focus-ring flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-[#1A1A1A] hover:bg-white/70 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {logout.isPending ? (
              <Loader2
                className="h-4 w-4 animate-spin motion-reduce:animate-none"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            ) : (
              <LogOut className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            )}
            {logout.isPending ? "Signing out…" : "Log out"}
          </button>
        </div>
      )}
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-screen lg:flex">
      <div className="hidden h-screen w-[264px] shrink-0 border-r border-white/60 bg-white/30 p-4 lg:block">
        <Skeleton className="h-8 w-32" />
        <div className="mt-8 space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-9 w-full rounded-full" />
          ))}
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex h-16 items-center justify-between border-b border-white/60 px-4 sm:px-6 lg:px-8">
          <Skeleton className="h-8 w-28 lg:hidden" />
          <Skeleton className="ml-auto h-9 w-40 rounded-full" />
        </div>
        <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <PageSkeleton />
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (session.data?.must_change_password && pathname !== "/account") {
      router.replace("/account?force=1");
    }
  }, [session.data, pathname, router]);

  function toggleCollapsed() {
    setCollapsed((previous) => !previous);
  }

  if (session.isLoading) {
    return <ShellSkeleton />;
  }

  if (session.isError || !session.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4">
        <div className="glass-card w-full max-w-lg rounded-3xl p-4">
          <ErrorState
            title="Could not open your workspace"
            description={getErrorMessage(session.error)}
            onRetry={() => void session.refetch()}
          />
        </div>
      </div>
    );
  }

  const user = session.data;
  const isForcedRedirect = user.must_change_password && pathname !== "/account";
  const showAdminCrossRoleBanner = user.role === "admin" && !pathname.startsWith("/admin");

  return (
    <div className="min-h-screen lg:flex">
      <a
        href="#main-content"
        className="focus-ring sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#1A1A1A] focus:px-4 focus:py-2 focus:text-sm focus:text-[#F7F4ED]"
      >
        Skip to main content
      </a>

      <DesktopSidebar role={user.role} collapsed={collapsed} onToggle={toggleCollapsed} />

      <Drawer
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        title="FactoryOS menu"
        side="left"
      >
        <div className="-mx-5 -my-4 flex min-h-full flex-col bg-[#F8F5EE]">
          <SidebarNav
            role={user.role}
            onNavigate={() => setMobileNavOpen(false)}
            showBrand={false}
          />
        </div>
      </Drawer>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/60 bg-[#F1EDE3]/85 px-4 backdrop-blur-md print:hidden sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              className="focus-ring inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/85 bg-white/70 text-[#1A1A1A] lg:hidden"
            >
              <Menu className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            </button>
            <div className="lg:hidden">
              <BrandLogo variant="full" tone="dark" size="sm" href={user.home_route} />
            </div>
            <p className="hidden text-sm font-light text-[#666157] lg:block">
              {ROLE_LABELS[user.role]} workspace
            </p>
          </div>
          <UserMenu user={user} />
        </header>

        <main id="main-content" className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {showAdminCrossRoleBanner && !isForcedRedirect && (
              <div
                role="status"
                className="mb-4 inline-flex max-w-full items-center gap-2 rounded-full border border-[#1A1A1A]/10 bg-white/45 px-3 py-1.5 text-xs font-light text-[#666157]"
              >
                <ShieldCheck
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>Viewing as admin — this is a cross-role page.</span>
              </div>
            )}
            {isForcedRedirect ? <PageSkeleton /> : children}
          </div>
        </main>
      </div>
    </div>
  );
}

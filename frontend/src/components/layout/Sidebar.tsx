"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Building2,
  ClipboardCheck,
  ClipboardList,
  ClipboardPlus,
  Clock,
  Factory,
  FileText,
  Gauge,
  HardHat,
  History,
  LayoutDashboard,
  ListTodo,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  ShieldCheck,
  UserCog,
  UserRoundCheck,
  Users,
  Warehouse,
  Workflow,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { RoleKey } from "@/types/domain";
import type { SidebarIcon } from "@/lib/rbac";
import { getHomeRoute, getSidebarGroups } from "@/lib/rbac";
import { BrandLogo } from "@/components/BrandLogo";
import { DevControls } from "@/components/layout/DevControls";
import { cn, findActiveHref } from "@/lib/utils";

const ICON_MAP: Record<SidebarIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  tasks: ListTodo,
  hours: Clock,
  output: ClipboardPlus,
  team: Users,
  assignments: ClipboardList,
  reviews: ClipboardCheck,
  requests: ClipboardList,
  orders: FileText,
  history: History,
  stock: Package,
  ledger: BookOpen,
  lines: Workflow,
  reports: BarChart3,
  overview: Gauge,
  users: UserCog,
  organization: Building2,
  audit: ScrollText,
  worker: HardHat,
  supervisor: UserRoundCheck,
  qc: ShieldCheck,
  inventory: Warehouse,
  department: Factory,
  plant: Gauge,
  issues: AlertTriangle,
};

interface SidebarNavProps {
  role: RoleKey;
  collapsed?: boolean;
  onNavigate?: () => void;
  showBrand?: boolean;
}

export function SidebarNav({
  role,
  collapsed = false,
  onNavigate,
  showBrand = true,
}: SidebarNavProps) {
  const pathname = usePathname();
  const groups = getSidebarGroups(role);
  const hrefs = Array.from(
    new Set(groups.flatMap((group) => group.items.map((item) => item.href)))
  );
  const activeHref = findActiveHref(pathname, hrefs);
  const homeHref = getHomeRoute(role);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {showBrand && (
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b border-[#1A1A1A]/8 px-4",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <BrandLogo
            variant={collapsed ? "mark" : "full"}
            tone="dark"
            href={homeHref}
            className={collapsed ? "justify-center" : ""}
          />
          {!collapsed && (
            <span className="rounded-full bg-white/60 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em] text-[#666157]">
              Operations
            </span>
          )}
        </div>
      )}

      <nav aria-label="Main navigation" className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-5">
          {groups.map((group, groupIndex) => (
            <div key={group.label ?? `group-${groupIndex}`}>
              {group.label && !collapsed && (
                <p className="mb-1.5 px-3 text-[10px] font-medium uppercase tracking-[0.08em] text-[#666157]">
                  {group.label}
                </p>
              )}
              {group.label && collapsed && groupIndex > 0 && (
                <div className="mx-auto mb-2 h-px w-8 bg-[#1A1A1A]/10" aria-hidden="true" />
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = ICON_MAP[item.icon];
                  const isActive = activeHref === item.href;
                  return (
                    <li key={`${item.href}-${item.label}`}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        title={collapsed ? item.label : undefined}
                        aria-label={collapsed ? item.label : undefined}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "focus-ring flex items-center gap-2.5 rounded-full py-2 text-sm transition-colors",
                          collapsed ? "justify-center px-2" : "px-3",
                          isActive
                            ? "bg-[#1A1A1A] font-normal text-[#F7F4ED]"
                            : "font-light text-[#1A1A1A] hover:bg-white/70"
                        )}
                      >
                        <Icon
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      <DevControls collapsed={collapsed} onNavigate={onNavigate} />
    </div>
  );
}

interface DesktopSidebarProps {
  role: RoleKey;
  collapsed: boolean;
  onToggle: () => void;
}

export function DesktopSidebar({ role, collapsed, onToggle }: DesktopSidebarProps) {
  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-white/60 bg-white/35 backdrop-blur-md transition-[width] duration-200 lg:flex",
        collapsed ? "w-[76px]" : "w-[264px]"
      )}
    >
      <SidebarNav role={role} collapsed={collapsed} />
      <button
        type="button"
        onClick={onToggle}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className="focus-ring absolute right-0 top-16 z-10 flex h-7 w-7 -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full border border-[#1A1A1A]/10 bg-[#F8F5EE] text-[#666157] shadow-sm hover:text-[#1A1A1A]"
      >
        {collapsed ? (
          <PanelLeftOpen className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        ) : (
          <PanelLeftClose className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        )}
      </button>
    </aside>
  );
}

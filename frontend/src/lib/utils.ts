import { clsx, type ClassValue } from "clsx";
import { format } from "date-fns";
import type { RoleKey, Shift } from "@/types/domain";
import { ROLE_LABELS } from "@/lib/rbac";

export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatRoleLabel(role: RoleKey): string {
  return ROLE_LABELS[role];
}

export function formatShift(shift: Shift | null): string {
  if (!shift) return "Not assigned";
  return `${shift.charAt(0).toUpperCase()}${shift.slice(1)} shift`;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return format(date, "d MMM yyyy, HH:mm");
}

export function formatDateOnly(isoDate: string | null): string {
  if (!isoDate) return "—";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return format(date, "d MMM yyyy");
}

export function sanitizeNextPath(
  next: string | null | undefined,
  fallback: string
): string {
  if (!next) return fallback;
  const trimmed = next.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//")) return fallback;
  if (trimmed.includes("\\")) return fallback;
  if (trimmed.startsWith("/login")) return fallback;
  try {
    const parsed = new URL(trimmed, "http://factoryos.local");
    if (parsed.origin !== "http://factoryos.local") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function findActiveHref(pathname: string, hrefs: string[]): string | null {
  let best: string | null = null;
  for (const href of hrefs) {
    const matches =
      pathname === href ||
      (href !== "/" && pathname.startsWith(`${href}/`));
    if (matches && (!best || href.length > best.length)) {
      best = href;
    }
  }
  return best;
}

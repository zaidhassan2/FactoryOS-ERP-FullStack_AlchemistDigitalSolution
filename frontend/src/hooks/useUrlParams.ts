"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type UrlParamValue = string | number | boolean | null | undefined;

/**
 * Update URL query params in place while preserving unrelated filters.
 * Any filter change resets `page` unless `resetPage` is false or `page` is patched.
 */
export function useUrlParams() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const setParams = useCallback(
    (patch: Record<string, UrlParamValue>, resetPage = true) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === undefined || value === "" || value === false) {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      }
      if (resetPage && !("page" in patch)) params.delete("page");
      const qs = params.toString();
      router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const replaceAll = useCallback(
    (patch: Record<string, UrlParamValue>) => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === undefined || value === "" || value === false) continue;
        params.set(key, String(value));
      }
      const qs = params.toString();
      router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [pathname, router],
  );

  return { searchParams, setParams, replaceAll, pathname };
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { getImageSlotAssetUrl, type ImageSlotId } from "@/data/imageSlots";

const availabilityCache = new Map<string, boolean>();
const pendingProbes = new Map<string, Promise<boolean>>();

function probeAsset(url: string): Promise<boolean> {
  const cached = availabilityCache.get(url);
  if (cached !== undefined) return Promise.resolve(cached);
  const pending = pendingProbes.get(url);
  if (pending) return pending;
  const request = fetch(url, { method: "HEAD", cache: "no-store" })
    .then((response) => {
      const ok = response.status === 200;
      availabilityCache.set(url, ok);
      pendingProbes.delete(url);
      return ok;
    })
    .catch(() => {
      availabilityCache.set(url, false);
      pendingProbes.delete(url);
      return false;
    });
  pendingProbes.set(url, request);
  return request;
}

export function useImageSlotAsset(id: ImageSlotId) {
  const url = getImageSlotAssetUrl(id);
  const [available, setAvailable] = useState<boolean>(() => availabilityCache.get(url) ?? false);

  useEffect(() => {
    let active = true;
    void probeAsset(url).then((ok) => {
      if (active) setAvailable(ok);
    });
    return () => {
      active = false;
    };
  }, [url]);

  const markUnavailable = useCallback(() => {
    availabilityCache.set(url, false);
    setAvailable(false);
  }, [url]);

  return { url, available, markUnavailable };
}

"use client";

import dynamic from "next/dynamic";

export type { DefectTrendPoint, TargetVsActualPoint } from "@/components/ui/ChartsImpl";

function ChartSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading chart"
      className="h-full min-h-[240px] w-full animate-pulse rounded-2xl bg-[#1A1A1A]/[0.06] motion-reduce:animate-none"
    />
  );
}

export const TargetVsActualChart = dynamic(
  () => import("@/components/ui/ChartsImpl").then((mod) => mod.TargetVsActualChart),
  { ssr: false, loading: () => <ChartSkeleton /> },
);

export const DefectTrendChart = dynamic(
  () => import("@/components/ui/ChartsImpl").then((mod) => mod.DefectTrendChart),
  { ssr: false, loading: () => <ChartSkeleton /> },
);

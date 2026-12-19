import type { ReactNode } from "react";
import { BrandLogo } from "@/components/BrandLogo";

interface ErrorPageFrameProps {
  children: ReactNode;
}

export function ErrorPageFrame({ children }: ErrorPageFrameProps) {
  return (
    <div className="flex min-h-screen flex-col px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <BrandLogo variant="full" tone="dark" />
      </div>
      <main className="flex flex-1 items-center justify-center py-10">
        {children}
      </main>
    </div>
  );
}

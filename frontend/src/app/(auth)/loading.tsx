import { Skeleton } from "@/components/ui/Skeletons";

export default function AuthLoading() {
  return (
    <div className="flex min-h-screen flex-col px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-9 w-32 rounded-full" />
      </div>
      <div className="mx-auto flex w-full max-w-[1120px] flex-1 items-center py-10">
        <div className="glass-card w-full max-w-xl rounded-3xl p-8">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="mt-3 h-4 w-72 max-w-full" />
          <Skeleton className="mt-8 h-12 w-full rounded-2xl" />
          <Skeleton className="mt-4 h-12 w-full rounded-2xl" />
          <Skeleton className="mt-6 h-11 w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}

import { PageSkeleton } from "@/components/ui/Skeletons";

export default function RootLoading() {
  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-[1280px]">
        <PageSkeleton />
      </div>
    </div>
  );
}

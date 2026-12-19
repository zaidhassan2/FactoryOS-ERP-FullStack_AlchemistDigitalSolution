import { PageHeader } from "@/components/ui/PageHeader";

interface RoleHomePlaceholderProps {
  title: string;
  description: string;
  areaLabel: string;
}

export function RoleHomePlaceholder({
  title,
  description,
  areaLabel,
}: RoleHomePlaceholderProps) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={description} />
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#666157]">
          {areaLabel}
        </p>
        <h2 className="mt-2 text-xl font-light tracking-[-0.02em] text-[#1A1A1A]">
          Workspace ready
        </h2>
        <p className="mt-2 max-w-2xl text-sm font-light leading-relaxed text-[#666157]">
          Sign-in, role-based access, navigation, and account security are live.
          The data views and daily tools for this area will be added in the next
          build phase.
        </p>
      </section>
    </div>
  );
}

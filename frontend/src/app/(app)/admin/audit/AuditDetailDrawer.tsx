"use client";

import { useMemo } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import { formatPlantDateTime } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/rbac";
import { redactDetails } from "@/lib/redact";
import type { AuditLog } from "@/types/domain";

interface AuditDetailDrawerProps {
  entry: AuditLog | null;
  onClose: () => void;
}

function MetaRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#1A1A1A]/6 py-2.5 last:border-b-0">
      <dt className="shrink-0 text-xs text-[#666157]">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-light text-[#1A1A1A] [overflow-wrap:anywhere]">
        {value}
      </dd>
    </div>
  );
}

export function AuditDetailDrawer({ entry, onClose }: AuditDetailDrawerProps) {
  const redacted = useMemo(() => redactDetails(entry?.details), [entry]);
  const payload = useMemo(() => JSON.stringify(redacted, null, 2), [redacted]);

  return (
    <Drawer
      open={Boolean(entry)}
      onClose={onClose}
      title="Audit entry"
      description={entry ? formatPlantDateTime(entry.created_at) : undefined}
      side="right"
      footer={
        <Button variant="secondary" size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      {entry && (
        <div className="space-y-5">
          <dl className="rounded-2xl border border-sand/40 bg-white/45 px-4 py-1">
            <MetaRow label="Time (Asia/Karachi)" value={formatPlantDateTime(entry.created_at)} />
            <MetaRow label="Actor" value={entry.actor_name} />
            <MetaRow label="Actor role" value={ROLE_LABELS[entry.actor_role]} />
            <MetaRow
              label="Action"
              value={<span className="font-mono text-xs">{entry.action}</span>}
            />
            <MetaRow
              label="Table"
              value={<span className="font-mono text-xs">{entry.table_name}</span>}
            />
            <MetaRow
              label="Target ID"
              value={<span className="font-mono text-xs">{entry.target_id}</span>}
            />
            <MetaRow label="Summary" value={entry.summary ?? "—"} />
          </dl>

          <section aria-labelledby="audit-payload-heading">
            <div className="mb-2">
              <h3 id="audit-payload-heading" className="text-sm font-normal text-[#1A1A1A]">
                Redacted payload
              </h3>
              <p className="mt-0.5 text-xs font-light text-[#666157]">
                Password, token, secret, CSRF, cookie, and authorization fields are masked before
                storage and masked again in the browser.
              </p>
            </div>
            <pre className="max-h-[26rem] overflow-auto whitespace-pre-wrap break-words rounded-2xl border border-sand/45 bg-white/65 p-3 font-mono text-xs leading-relaxed text-[#1A1A1A]">
              {payload === "{}" ? "No additional details were recorded." : payload}
            </pre>
          </section>
        </div>
      )}
    </Drawer>
  );
}

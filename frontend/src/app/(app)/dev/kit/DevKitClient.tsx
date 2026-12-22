"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Activity, Boxes, CheckCircle2, Clock3, Factory, Package, Users } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { ImageSlot } from "@/components/ImageSlot";
import { IMAGE_SLOTS } from "@/data/imageSlots";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Textarea } from "@/components/ui/FormField";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Select } from "@/components/ui/Select";
import { DateRangeFilter } from "@/components/ui/DateRangeFilter";
import { FilterBar } from "@/components/ui/FilterBar";
import { DataTable, type DataTableColumn, type TableSort } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { CardSkeleton, PageSkeleton, Skeleton, TableSkeleton } from "@/components/ui/Skeletons";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Drawer } from "@/components/ui/Drawer";
import { ChartCard } from "@/components/ui/ChartCard";
import {
  DefectTrendChart,
  TargetVsActualChart,
  type DefectTrendPoint,
  type TargetVsActualPoint,
} from "@/components/ui/Charts";

interface DemoRow {
  id: string;
  name: string;
  batch: string;
  status: string;
  units: number;
}

const DEMO_ROWS: DemoRow[] = [
  {
    id: "1",
    name: "Steel Frame 1200mm",
    batch: "BTC-2612-001",
    status: "in_progress",
    units: 120,
  },
  {
    id: "2",
    name: "Hydraulic Pump Unit HP-20",
    batch: "ASM-2612-001",
    status: "pending",
    units: 60,
  },
  {
    id: "3",
    name: "Control Valve Assembly",
    batch: "ASM-2612-002",
    status: "completed",
    units: 90,
  },
  {
    id: "4",
    name: "Retail Carton Pack",
    batch: "PKG-2612-001",
    status: "rejected",
    units: 200,
  },
];

const STATUS_SAMPLES = [
  "pending",
  "in_progress",
  "submitted",
  "approved",
  "passed",
  "in_stock",
  "hold_for_rework",
  "rejected",
  "completed",
  "cancelled",
];

const TARGET_DATA: TargetVsActualPoint[] = [
  { label: "Fabrication", target: 200, actual: 176 },
  { label: "Assembly", target: 150, actual: 132 },
  { label: "Packaging", target: 200, actual: 205 },
];

const DEFECT_DATA: DefectTrendPoint[] = [
  {
    date: "13 Dec",
    defective_units: 5,
    inspected_units: 160,
    defect_rate: 3.1,
  },
  {
    date: "14 Dec",
    defective_units: 3,
    inspected_units: 180,
    defect_rate: 1.7,
  },
  {
    date: "15 Dec",
    defective_units: 7,
    inspected_units: 170,
    defect_rate: 4.1,
  },
  {
    date: "16 Dec",
    defective_units: 4,
    inspected_units: 190,
    defect_rate: 2.1,
  },
  {
    date: "17 Dec",
    defective_units: 2,
    inspected_units: 205,
    defect_rate: 1.0,
  },
];

const CHART_ERROR = new Error("Could not reach the reporting service.");

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-normal tracking-[-0.015em] text-[#1A1A1A]">{title}</h2>
        {description && <p className="mt-1 text-xs font-light text-[#666157]">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function DevKitClient() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterSearch, setFilterSearch] = useState("");
  const [sort, setSort] = useState<TableSort>({ key: "name", order: "asc" });
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const sortedRows = [...DEMO_ROWS].sort((a, b) => {
    const key = sort.key as keyof DemoRow;
    const left = String(a[key]);
    const right = String(b[key]);
    return sort.order === "asc" ? left.localeCompare(right) : right.localeCompare(left);
  });

  const columns: DataTableColumn<DemoRow>[] = [
    {
      key: "name",
      header: "Product",
      sortable: true,
      render: (row) => <span className="font-normal">{row.name}</span>,
    },
    {
      key: "batch",
      header: "Batch",
      sortable: true,
      render: (row) => <span className="tabular-nums">{row.batch}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "units",
      header: "Target units",
      align: "right",
      sortable: true,
      render: (row) => <span className="tabular-nums">{row.units}</span>,
    },
  ];

  function handleSort(key: string) {
    setSort((previous) =>
      previous.key === key
        ? { key, order: previous.order === "asc" ? "desc" : "asc" }
        : { key, order: "asc" },
    );
  }

  const activeFilters = (filterStatus ? 1 : 0) + (filterSearch.trim() ? 1 : 0);

  return (
    <div className="space-y-10">
      <PageHeader
        title="UI kit"
        description="Every shared component and data state in one development-only reference page."
      />

      <Section
        title="Buttons and badges"
        description="Primary actions are black pills; alerts and destructive actions use orange and red."
      >
        <div className="glass-card flex flex-wrap items-center gap-3 rounded-2xl p-5">
          <Button>Primary action</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Destructive</Button>
          <Button size="sm">Small</Button>
          <Button loading loadingLabel="Saving…">
            Save
          </Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="glass-card flex flex-wrap items-center gap-2.5 rounded-2xl p-5">
          {STATUS_SAMPLES.map((status) => (
            <StatusBadge key={status} status={status} />
          ))}
        </div>
      </Section>

      <Section title="Stat cards" description="Populated and loading states.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Orders in progress" value={12} hint="Across all lines" icon={Factory} />
          <StatCard
            label="Pending reviews"
            value={5}
            hint="Awaiting supervisor"
            icon={CheckCircle2}
          />
          <StatCard label="QC pass rate" value="96.4%" hint="Last 7 days" icon={Activity} />
          <StatCard
            label="Low-stock items"
            value={2}
            hint="At or below reorder level"
            icon={Boxes}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Loading card" value={0} loading />
          <StatCard label="Loading card" value={0} loading />
          <StatCard label="Loading card" value={0} loading />
          <StatCard label="Loading card" value={0} loading />
        </div>
      </Section>

      <Section
        title="Brand logo and image slots"
        description="BrandLogo is the only logo renderer; every approved ImageSlot is registered in src/data/imageSlots.ts."
      >
        <div className="glass-card flex flex-wrap items-center gap-6 rounded-2xl p-5">
          <BrandLogo variant="full" tone="dark" href={null} />
          <BrandLogo variant="mark" tone="dark" href={null} />
          <BrandLogo variant="full" tone="dark" size="sm" href={null} />
          <BrandLogo variant="full" tone="dark" size="lg" href={null} />
          <div className="rounded-2xl bg-[#1A1A1A] p-4">
            <BrandLogo variant="full" tone="light" href={null} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {IMAGE_SLOTS.map((slot) => (
            <div key={slot.id} className="glass-card rounded-2xl p-3">
              <ImageSlot id={slot.id} aspect={slot.aspectRatio} className="w-full" sizes="240px" />
              <p className="mt-2 text-xs font-normal text-[#1A1A1A]">{slot.id}</p>
              <p className="text-[11px] font-light text-[#666157]">{slot.aspectRatio}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section
        title="Form controls"
        description="Labels, hints, field-level errors and disabled states."
      >
        <div className="glass-card grid gap-5 rounded-2xl p-5 sm:grid-cols-2">
          <FormField label="Project name" htmlFor="dev-name" hint="Shown on the order summary.">
            <Input id="dev-name" placeholder="e.g. Steel Frame 1200mm" />
          </FormField>
          <FormField
            label="With field error"
            htmlFor="dev-error"
            error="Name must be at least 2 characters"
          >
            <Input id="dev-error" invalid defaultValue="A" />
          </FormField>
          <Select
            id="dev-department"
            label="Department"
            placeholder="Select a department"
            defaultValue=""
            options={[
              { value: "fab", label: "Fabrication" },
              { value: "asm", label: "Assembly" },
              { value: "pkg", label: "Packaging" },
            ]}
          />
          <Select
            id="dev-select-error"
            label="Select with error"
            error="Choose a production line"
            defaultValue=""
            invalid
            options={[
              { value: "", label: "Select a line" },
              { value: "a", label: "Line A" },
            ]}
          />
          <PasswordInput
            id="dev-password"
            label="Password field"
            placeholder="Enter a password"
            autoComplete="new-password"
          />
          <FormField label="Notes" htmlFor="dev-notes" hint="Maximum 1000 characters.">
            <Textarea id="dev-notes" placeholder="Add a short note" rows={3} />
          </FormField>
          <DateRangeFilter
            from={from}
            to={to}
            onChange={({ from: nextFrom, to: nextTo }) => {
              setFrom(nextFrom);
              setTo(nextTo);
            }}
            className="sm:col-span-2"
          />
        </div>
      </Section>

      <Section
        title="Filter bar"
        description="Inline filters on desktop; a bottom sheet on mobile."
      >
        <FilterBar
          activeFilterCount={activeFilters}
          onReset={() => {
            setFilterStatus("");
            setFilterSearch("");
          }}
        >
          <FormField label="Search" htmlFor="dev-filter-search" className="w-full sm:w-56">
            <Input
              id="dev-filter-search"
              placeholder="Batch or product"
              value={filterSearch}
              onChange={(event) => setFilterSearch(event.target.value)}
            />
          </FormField>
          <Select
            id="dev-filter-status"
            label="Status"
            value={filterStatus}
            onChange={(event) => setFilterStatus(event.target.value)}
            options={[
              { value: "", label: "All statuses" },
              { value: "pending", label: "Pending" },
              { value: "in_progress", label: "In Progress" },
              { value: "completed", label: "Completed" },
            ]}
            containerClassName="w-full sm:w-44"
          />
        </FilterBar>
      </Section>

      <Section
        title="Data tables and pagination"
        description="Populated, loading, empty and error states, plus responsive stacked cards."
      >
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-[#666157]">Populated (sortable)</h3>
          <DataTable
            caption="Demo production orders"
            columns={columns}
            rows={sortedRows}
            rowKey={(row) => row.id}
            sort={sort}
            onSortChange={handleSort}
          />
          <Pagination
            page={page}
            totalPages={Math.ceil(45 / 20)}
            total={45}
            pageSize={20}
            onPageChange={setPage}
          />
        </div>
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-[#666157]">Loading</h3>
          <DataTable columns={columns} rows={[]} rowKey={(row) => row.id} loading />
        </div>
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-[#666157]">Empty</h3>
          <DataTable
            columns={columns}
            rows={[]}
            rowKey={(row) => row.id}
            emptyTitle="No orders match these filters"
            emptyDescription="Clear a filter or create a new production order."
            emptyAction={<Button size="sm">Create order</Button>}
          />
        </div>
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-[#666157]">Error</h3>
          <DataTable
            columns={columns}
            rows={[]}
            rowKey={(row) => row.id}
            error={new Error("The orders service did not respond.")}
            onRetry={() => toast.success("Retry handler invoked")}
          />
        </div>
      </Section>

      <Section
        title="States and skeletons"
        description="Standalone empty and error states plus loading skeletons."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="glass-card rounded-2xl">
            <EmptyState
              title="No inspections waiting"
              description="QC-passed and approved batches will appear here."
              action={
                <Button size="sm" variant="secondary">
                  View history
                </Button>
              }
            />
          </div>
          <div className="glass-card rounded-2xl">
            <ErrorState
              description="The dashboard summary could not be loaded."
              onRetry={() => toast.success("Retry handler invoked")}
            />
          </div>
        </div>
        <div className="glass-card space-y-3 rounded-2xl p-5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <TableSkeleton rows={3} columns={4} />
        <div className="grid gap-4 sm:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <PageSkeleton />
      </Section>

      <Section title="Dialogs, drawers and toasts">
        <div className="glass-card flex flex-wrap items-center gap-3 rounded-2xl p-5">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            Open modal
          </Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            Open confirm dialog
          </Button>
          <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
            Open drawer
          </Button>
          <Button variant="secondary" onClick={() => toast.success("Changes saved")}>
            Success toast
          </Button>
          <Button variant="secondary" onClick={() => toast.error("Could not save changes")}>
            Error toast
          </Button>
        </div>

        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Modal title"
          description="Used for focused forms and detail panels."
          footer={
            <>
              <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setModalOpen(false);
                  toast.success("Modal confirmed");
                }}
              >
                Confirm
              </Button>
            </>
          }
        >
          <p className="text-sm font-light leading-relaxed text-[#666157]">
            Modal content sits here with keyboard focus trapped while open. Escape and the close
            button dismiss it.
          </p>
        </Modal>

        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            toast.success("Confirmed in preview");
          }}
          title="Reject batch BTC-2612-001?"
          description="This names the target record and asks for confirmation before the high-impact action runs."
          confirmLabel="Reject batch"
          destructive
        />

        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title="Drawer panel"
          description="Side panels for user details and filters."
          side="right"
          footer={
            <Button size="sm" onClick={() => setDrawerOpen(false)}>
              Done
            </Button>
          }
        >
          <div className="space-y-3 text-sm font-light text-[#666157]">
            <p className="flex items-center gap-2 rounded-2xl bg-white/60 px-3 py-2.5">
              <Users className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Drawer content scrolls independently.
            </p>
            <p className="flex items-center gap-2 rounded-2xl bg-white/60 px-3 py-2.5">
              <Package className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Works on mobile as a full-height or bottom sheet.
            </p>
            <p className="flex items-center gap-2 rounded-2xl bg-white/60 px-3 py-2.5">
              <Clock3 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Close with Escape, the backdrop, or the close button.
            </p>
          </div>
        </Drawer>
      </Section>

      <Section
        title="Charts"
        description="Palette: target grey vs actual orange; defect trend amber line with soft area."
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <ChartCard title="Target vs Actual" description="Grouped bars by department.">
            <TargetVsActualChart data={TARGET_DATA} xAxisLabel="Department" yAxisLabel="Units" />
          </ChartCard>
          <ChartCard title="Defect Trend" description="Daily defective units from QC inspections.">
            <DefectTrendChart data={DEFECT_DATA} />
          </ChartCard>
          <ChartCard title="Chart loading" loading>
            {null}
          </ChartCard>
          <ChartCard
            title="Chart empty"
            empty
            emptyTitle="No inspections in this range"
            emptyDescription="Log an inspection to see the defect trend."
          >
            {null}
          </ChartCard>
          <ChartCard
            title="Chart error"
            error={CHART_ERROR}
            onRetry={() => toast.success("Retry handler invoked")}
          >
            {null}
          </ChartCard>
        </div>
      </Section>
    </div>
  );
}

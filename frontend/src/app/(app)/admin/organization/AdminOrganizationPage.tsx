"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Building2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Tabs, TabPanel, type TabItem } from "@/components/ui/Tabs";
import { DepartmentsTab } from "./DepartmentsTab";
import { LinesTab } from "./LinesTab";
import { SkusTab } from "./SkusTab";

const TABS: readonly TabItem[] = [
  { key: "departments", label: "Departments", icon: Building2 },
  { key: "lines", label: "Production lines" },
  { key: "skus", label: "SKUs" },
];

const VALID_TABS = new Set(TABS.map((tab) => tab.key));

export function AdminOrganizationPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") ?? "departments";
  const activeTab = VALID_TABS.has(tabParam) ? tabParam : "departments";

  function setTab(key: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (key === "departments") params.delete("tab");
    else params.set("tab", key);
    params.delete("page");
    const qs = params.toString();
    router.replace(`/admin/organization${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization"
        description="Maintain departments, production lines, supervisor assignments, and product SKUs."
      />
      <Tabs
        tabs={TABS}
        activeKey={activeTab}
        onChange={setTab}
        ariaLabel="Organization sections"
        idPrefix="organization"
      />
      <TabPanel
        id="organization-panel-departments"
        labelledBy="organization-tab-departments"
        className={activeTab === "departments" ? "" : "hidden"}
      >
        <DepartmentsTab />
      </TabPanel>
      <TabPanel
        id="organization-panel-lines"
        labelledBy="organization-tab-lines"
        className={activeTab === "lines" ? "" : "hidden"}
      >
        {activeTab === "lines" && <LinesTab />}
      </TabPanel>
      <TabPanel
        id="organization-panel-skus"
        labelledBy="organization-tab-skus"
        className={activeTab === "skus" ? "" : "hidden"}
      >
        {activeTab === "skus" && <SkusTab />}
      </TabPanel>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { getAuditLogs, getColleges, type College } from "@/lib/collegeStore";
import { pageSeo } from "@/lib/seo";
import { useAuth } from "@/lib/authStore";
import { useState, useMemo } from "react";
import { format } from "date-fns";
import { SiteHeader } from "@/components/SiteHeader";
import {
  Search,
  ChevronDown,
  ChevronUp,
  Filter,
  History,
  Building2,
  DollarSign,
  Layers,
  ArrowRight,
  User,
  Calendar,
  FileText,
  CheckCircle2,
  Receipt,
  Users,
  Archive,
  KeyRound,
} from "lucide-react";
import { UserAccountsPanel } from "@/components/UserAccountsPanel";

import { PortalLoader } from "@/components/PortalLoader";
import { PaymentSubmissionsTable } from "@/components/PaymentSubmissionsTable";
import { CollegeDirectoryTable } from "@/components/CollegeDirectoryTable";
import { BatchDemandModal } from "@/components/BatchDemandModal";

export const Route = createFileRoute("/admin/logs")({
  staleTime: 60 * 1000,
  loader: async () => {
    try {
      const [logs, colleges] = await Promise.all([
        getAuditLogs().catch(() => []),
        getColleges().catch(() => []),
      ]);
      return { logs, colleges };
    } catch {
      return { logs: [], colleges: [] };
    }
  },
  pendingComponent: () => <PortalLoader message="Loading Ledger Audit Logs..." />,
  head: () => pageSeo({ title: "Admin Center | Academic Ledger Portal (ALP)", path: "/admin/logs", noindex: true }),
  component: AdminLogsPage,
});

function parsePayload(rawPayload: any): any {
  if (!rawPayload) return {};
  let parsed = rawPayload;

  // Unpack stringified JSON up to 3 levels deep if needed
  for (let i = 0; i < 3; i++) {
    if (typeof parsed === "string") {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        break;
      }
    } else {
      break;
    }
  }

  return parsed;
}

function formatRupee(amount: any): string {
  const num = Number(amount);
  if (isNaN(num)) return "₹0";
  return `₹${num.toLocaleString("en-IN")}`;
}

function formatKeyLabel(key: string): string {
  const customLabels: Record<string, string> = {
    sno: "S.No",
    code: "College Code",
    name: "College Name",
    district: "District",
    year: "Est. Year",
    type: "College Type",
    academicYear: "Academic Year",
    feeAmount: "Fee Amount",
    totalDemand: "Total Demand",
    totalCollection: "Total Collection",
    totalDue: "Total Due",
    dateOfCredit: "Date of Credit",
    paymentRef: "Payment Reference",
    joined_y1: "Year 1 Students",
    joined_y2: "Year 2 Students",
    joined_y3: "Year 3 Students",
    joined_y4: "Year 4 Students",
    intake: "Intake Capacity",
  };

  if (customLabels[key]) return customLabels[key];

  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (str) => str.toUpperCase())
    .trim();
}

function AdminLogsPage() {
  const { logs, colleges: initialColleges } = Route.useLoaderData();
  const { user, isHydrated } = useAuth();

  const [colleges, setColleges] = useState<College[]>(initialColleges || []);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedYear, setSelectedYear] = useState<string>("ALL");
  const [expandAll, setExpandAll] = useState(false);
  const [activeTab, setActiveTab] = useState<"verifications" | "audit" | "directory" | "accounts">("verifications");
  const [isBatchDemandOpen, setIsBatchDemandOpen] = useState(false);

  // Extract unique academic years for filter dropdown
  const academicYears = useMemo(() => {
    const years = new Set<string>();
    logs.forEach((log: any) => {
      if (log.academicYear) years.add(log.academicYear);
    });
    return Array.from(years).sort().reverse();
  }, [logs]);

  // Filter logs based on search and selected year
  const filteredLogs = useMemo(() => {
    return logs.filter((log: any) => {
      const matchSearch =
        !searchTerm ||
        (log.collegeCode || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (log.collegeName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (log.userId || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (log.userName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (log.commitMessage || "").toLowerCase().includes(searchTerm.toLowerCase());

      const matchYear = selectedYear === "ALL" || log.academicYear === selectedYear;

      return matchSearch && matchYear;
    });
  }, [logs, searchTerm, selectedYear]);

  if (!isHydrated) return null;

  if (user?.role !== "SUPER_ADMIN") {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <main className="mx-auto max-w-4xl p-12 text-center">
          <div className="rounded-xl border bg-card p-8 shadow-sm">
            <h2 className="text-xl font-bold text-destructive">Access Denied</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Only Super Administrators have permission to view system audit logs.
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl p-6 space-y-6">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <History className="w-6 h-6 text-primary" />
              Audit Logs
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Track changes, fee updates, branch progressions, and user actions across colleges.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setExpandAll(!expandAll)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md bg-card hover:bg-accent transition-colors shadow-xs"
            >
              {expandAll ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {expandAll ? "Collapse All" : "Expand All"}
            </button>
          </div>
        </div>

        {/* Navigation Tab Bar with Batch Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("verifications")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "verifications"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-card text-muted-foreground hover:bg-accent border border-border"
              }`}
            >
              <Receipt className="h-4 w-4" />
              <span>Challan Verifications</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("audit")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "audit"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-card text-muted-foreground hover:bg-accent border border-border"
              }`}
            >
              <History className="h-4 w-4" />
              <span>Audit Trail & Activity Logs</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("directory")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "directory"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-card text-muted-foreground hover:bg-accent border border-border"
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Principal &amp; Contact Directory ({colleges.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("accounts")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "accounts"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-card text-muted-foreground hover:bg-accent border border-border"
              }`}
            >
              <KeyRound className="h-4 w-4" />
              <span>Accounts &amp; Passwords</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsBatchDemandOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-800 shadow-2xs hover:bg-blue-100 hover:border-blue-400 transition"
          >
            <Archive className="h-4 w-4 text-blue-600" />
            <span>Batch Demand Notices (PDF)</span>
          </button>
        </div>

        {activeTab === "verifications" ? (
          <PaymentSubmissionsTable
            title="Central Payment Verification Queue (All Colleges)"
            subtitle="Review scanned counterfoils uploaded by colleges, verify UTR with university bank account, and approve ledger credits."
          />
        ) : activeTab === "accounts" ? (
          <UserAccountsPanel />
        ) : activeTab === "directory" ? (
          <CollegeDirectoryTable
            colleges={colleges}
            canEdit={true}
            onRefresh={async () => {
              const all = await getColleges();
              setColleges(all);
            }}
          />
        ) : (
          <>
            {/* Filter and Search Toolbar */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search by college code, name, user, or message..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full rounded-md border border-input bg-background pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              {academicYears.length > 0 && (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Filter className="w-4 h-4 text-muted-foreground hidden sm:inline" />
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary w-full sm:w-auto"
                  >
                    <option value="ALL">All Academic Years</option>
                    {academicYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Log Entries Container */}
            <div className="space-y-4">
              {filteredLogs.length === 0 ? (
                <div className="rounded-xl border border-dashed p-12 text-center space-y-2 bg-card">
                  <FileText className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
                  <h3 className="font-semibold text-foreground">No audit logs found</h3>
                  <p className="text-sm text-muted-foreground">
                    {searchTerm || selectedYear !== "ALL"
                      ? "Try adjusting your search criteria or filters."
                      : "Audit logs will appear here when updates or commits are made."}
                  </p>
                </div>
              ) : (
                filteredLogs.map((log: any) => (
                  <LogEntry key={log.id} log={log} forceExpand={expandAll} />
                ))
              )}
            </div>
          </>
        )}
      </main>

      {/* Batch Fee Demand Statement Generator Modal */}
      <BatchDemandModal
        isOpen={isBatchDemandOpen}
        onClose={() => setIsBatchDemandOpen(false)}
        colleges={colleges}
        currentAcademicYear={selectedYear !== "ALL" ? selectedYear : "2025-26"}
      />
    </div>
  );
}

function LogEntry({ log, forceExpand }: { log: any; forceExpand?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const isExpanded = forceExpand || expanded;

  const parsedPayload = parsePayload(log.changesPayload);

  // Extract diff structures if present
  const colleges = Array.isArray(parsedPayload.colleges) ? parsedPayload.colleges : [];
  const branches = Array.isArray(parsedPayload.branches) ? parsedPayload.branches : [];
  const fees = Array.isArray(parsedPayload.fees) ? parsedPayload.fees : [];

  const isPayloadArray = Array.isArray(parsedPayload);
  const arrayItems = isPayloadArray ? parsedPayload : [];

  // Check if items in array look like fees or branches
  const arrayIsFees =
    isPayloadArray && arrayItems.some((item) => item.feeAmount !== undefined || item.description !== undefined || item.totalDue !== undefined);
  const arrayIsBranches =
    isPayloadArray && arrayItems.some((item) => item.level !== undefined || item.course !== undefined || item.intake !== undefined);

  const isGenericObject =
    !isPayloadArray &&
    typeof parsedPayload === "object" &&
    parsedPayload !== null &&
    colleges.length === 0 &&
    branches.length === 0 &&
    fees.length === 0;

  const hasContent =
    colleges.length > 0 ||
    branches.length > 0 ||
    fees.length > 0 ||
    arrayItems.length > 0 ||
    (isGenericObject && Object.keys(parsedPayload).length > 0);

  // Tags for entry header summary
  const summaryTags = [];
  if (colleges.length > 0) summaryTags.push(`${colleges.length} College Update${colleges.length > 1 ? "s" : ""}`);
  if (branches.length > 0 || arrayIsBranches) {
    const count = branches.length || arrayItems.length;
    summaryTags.push(`${count} Branch Record${count > 1 ? "s" : ""}`);
  }
  if (fees.length > 0 || arrayIsFees) {
    const count = fees.length || arrayItems.length;
    summaryTags.push(`${count} Fee Item${count > 1 ? "s" : ""}`);
  }

  return (
    <div className="rounded-xl border bg-card shadow-xs transition-all duration-200 overflow-hidden hover:border-primary/30">
      <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-2 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-base text-foreground flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-primary" />
              {log.collegeName || log.collegeCode}
            </span>
            {log.academicYear && (
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary/80 border px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
                <Calendar className="w-3 h-3 text-muted-foreground" />
                Year: {log.academicYear}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
              <User className="w-3 h-3" />
              {log.userName || log.userId}
            </span>
            {summaryTags.map((tag, i) => (
              <span key={i} className="rounded-full bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 text-[11px] font-medium">
                {tag}
              </span>
            ))}
          </div>

          <p className="text-sm font-medium text-foreground/90">{log.commitMessage}</p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 text-xs text-muted-foreground pt-2 sm:pt-0 border-t sm:border-t-0">
          <span className="whitespace-nowrap font-medium">{format(new Date(log.createdAt), "PP p")}</span>
          <button
            onClick={() => setExpanded(!expanded)}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 hover:bg-accent text-xs font-semibold text-foreground transition-colors shadow-2xs"
          >
            {isExpanded ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Hide Details
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                View Details
              </>
            )}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="border-t bg-muted/20 p-4 sm:p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Changes Detail
            </h4>
          </div>

          {colleges.length > 0 && <CollegesChangesView colleges={colleges} />}

          {branches.length > 0 && <BranchesChangesView branches={branches} />}

          {fees.length > 0 && <FeesChangesView fees={fees} />}

          {/* Array Payload fallback */}
          {isPayloadArray && arrayIsFees && fees.length === 0 && <FeesChangesView fees={arrayItems} />}
          {isPayloadArray && arrayIsBranches && branches.length === 0 && <BranchesChangesView branches={arrayItems} />}
          {isPayloadArray && !arrayIsFees && !arrayIsBranches && <GenericArrayView data={arrayItems} />}

          {/* Generic Object Payload fallback */}
          {isGenericObject && <GenericObjectView data={parsedPayload} />}

          {!hasContent && (
            <div className="text-sm text-muted-foreground italic bg-background p-4 rounded-lg border">
              No detailed field modifications recorded for this log entry.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CollegesChangesView({ colleges }: { colleges: any[] }) {
  if (!colleges || colleges.length === 0) return null;

  return (
    <div className="space-y-3">
      <h5 className="font-semibold text-sm text-foreground flex items-center gap-2">
        <Building2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
        College Details Updated
      </h5>
      <div className="space-y-2">
        {colleges.map((c: any, i: number) => (
          <div key={i} className="text-sm bg-background p-3.5 rounded-lg border shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">
                {c.name || c.collegeName || c.code} {c.code ? `(${c.code})` : ""}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-secondary text-secondary-foreground">
                {c.status || "Updated"}
              </span>
            </div>
            {c.changes && c.changes.length > 0 && (
              <div className="grid gap-1.5 pt-1 text-xs">
                {c.changes.map((ch: any, j: number) => (
                  <div key={j} className="flex flex-wrap items-center gap-2 bg-muted/40 px-3 py-2 rounded-md">
                    <span className="font-medium text-muted-foreground">{formatKeyLabel(ch.field)}:</span>
                    <span className="line-through text-muted-foreground">{String(ch.oldValue ?? "N/A")}</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <ArrowRight className="w-3 h-3 inline" /> {String(ch.newValue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function BranchesChangesView({ branches }: { branches: any[] }) {
  if (!branches || branches.length === 0) return null;

  return (
    <div className="space-y-3">
      <h5 className="font-semibold text-sm text-foreground flex items-center gap-2">
        <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
        Academic Progression & Branches Updated ({branches.length} {branches.length === 1 ? "record" : "records"})
      </h5>
      <div className="grid gap-3 sm:grid-cols-2">
        {branches.map((b: any, i: number) => {
          const intake = b.newIntake ?? b.intake;
          const joinedY1 = b.newJoinedY1 ?? b.joined_y1 ?? b.joined ?? 0;
          const joinedY2 = b.newJoinedY2 ?? b.joined_y2;
          const joinedY3 = b.newJoinedY3 ?? b.joined_y3;
          const joinedY4 = b.newJoinedY4 ?? b.joined_y4;

          return (
            <div key={i} className="text-sm bg-background p-3.5 rounded-lg border shadow-2xs space-y-2">
              <div className="flex items-center justify-between border-b pb-2">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-xs font-bold">
                    {b.level || "UG/PG"}
                  </span>
                  {b.course || "Branch"}
                </span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  {b.status || "Updated"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs pt-1">
                <div>
                  <span className="text-muted-foreground">Intake:</span>{" "}
                  <span className="font-medium text-foreground">
                    {b.oldIntake !== undefined && b.oldIntake !== intake ? (
                      <span>
                        <span className="line-through text-muted-foreground mr-1">{b.oldIntake}</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">➔ {intake}</span>
                      </span>
                    ) : (
                      intake ?? "N/A"
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Year 1 Active:</span>{" "}
                  <span className="font-medium text-foreground">
                    {b.oldJoinedY1 !== undefined && b.oldJoinedY1 !== joinedY1 ? (
                      <span>
                        <span className="line-through text-muted-foreground mr-1">{b.oldJoinedY1}</span>
                        <span className="text-blue-600 dark:text-blue-400 font-bold">➔ {joinedY1}</span>
                      </span>
                    ) : (
                      joinedY1
                    )}
                  </span>
                </div>
                {joinedY2 !== undefined && (
                  <div>
                    <span className="text-muted-foreground">Year 2 Active:</span>{" "}
                    <span className="font-medium text-foreground">
                      {b.oldJoinedY2 !== undefined && b.oldJoinedY2 !== joinedY2 ? (
                        <span>
                          <span className="line-through text-muted-foreground mr-1">{b.oldJoinedY2}</span>
                          <span className="text-blue-600 dark:text-blue-400 font-bold">➔ {joinedY2}</span>
                        </span>
                      ) : (
                        joinedY2
                      )}
                    </span>
                  </div>
                )}
                {joinedY3 !== undefined && (
                  <div>
                    <span className="text-muted-foreground">Year 3 Active:</span>{" "}
                    <span className="font-medium text-foreground">
                      {b.oldJoinedY3 !== undefined && b.oldJoinedY3 !== joinedY3 ? (
                        <span>
                          <span className="line-through text-muted-foreground mr-1">{b.oldJoinedY3}</span>
                          <span className="text-blue-600 dark:text-blue-400 font-bold">➔ {joinedY3}</span>
                        </span>
                      ) : (
                        joinedY3
                      )}
                    </span>
                  </div>
                )}
                {joinedY4 !== undefined && (
                  <div>
                    <span className="text-muted-foreground">Year 4 Active:</span>{" "}
                    <span className="font-medium text-foreground">
                      {b.oldJoinedY4 !== undefined && b.oldJoinedY4 !== joinedY4 ? (
                        <span>
                          <span className="line-through text-muted-foreground mr-1">{b.oldJoinedY4}</span>
                          <span className="text-blue-600 dark:text-blue-400 font-bold">➔ {joinedY4}</span>
                        </span>
                      ) : (
                        joinedY4
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function FeesChangesView({ fees }: { fees: any[] }) {
  if (!fees || fees.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h5 className="font-semibold text-sm text-foreground flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          Fee Structures Updated ({fees.length} {fees.length === 1 ? "record" : "records"})
        </h5>
      </div>
      <div className="overflow-x-auto rounded-lg border bg-background shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted/50 text-muted-foreground uppercase tracking-wider text-[11px] border-b">
            <tr>
              <th className="py-2.5 px-3 font-semibold">S.No</th>
              <th className="py-2.5 px-3 font-semibold">Description</th>
              <th className="py-2.5 px-3 font-semibold">Category / Status</th>
              <th className="py-2.5 px-3 font-semibold text-right">Fee Amount</th>
              <th className="py-2.5 px-3 font-semibold text-right">Total Demand</th>
              <th className="py-2.5 px-3 font-semibold text-right">Total Collection</th>
              <th className="py-2.5 px-3 font-semibold text-right">Total Due</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {fees.map((f: any, i: number) => {
              const amount = f.newAmount ?? f.feeAmount ?? f.fee_amount ?? 0;
              const demand = f.newDemand ?? f.totalDemand ?? f.total_demand ?? 0;
              const collection = f.newCollection ?? f.totalCollection ?? f.total_collection ?? 0;
              const due = f.newDue ?? f.totalDue ?? f.total_due ?? 0;
              const status = f.status || "Updated";

              return (
                <tr key={i} className="hover:bg-muted/30 transition-colors">
                  <td className="py-2.5 px-3 font-medium text-muted-foreground">{f.sno ?? i + 1}</td>
                  <td className="py-2.5 px-3 font-medium text-foreground">
                    {f.description || "Fee Item"}
                    {f.academicYear && (
                      <span className="ml-2 text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                        {f.academicYear}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="inline-flex items-center gap-1.5">
                      {f.category && (
                        <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground text-[10px] font-medium">
                          {f.category}
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold text-[10px]">
                        {status}
                      </span>
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium text-foreground">
                    {f.oldAmount !== undefined && f.oldAmount !== amount ? (
                      <div className="flex flex-col items-end">
                        <span className="text-[10px] line-through text-muted-foreground">{formatRupee(f.oldAmount)}</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{formatRupee(amount)}</span>
                      </div>
                    ) : (
                      formatRupee(amount)
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium">
                    {f.oldDemand !== undefined && f.oldDemand !== demand ? (
                      <div className="flex flex-col items-end">
                        <span className="text-[10px] line-through text-muted-foreground">{formatRupee(f.oldDemand)}</span>
                        <span className="text-foreground">{formatRupee(demand)}</span>
                      </div>
                    ) : (
                      formatRupee(demand)
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium text-emerald-600 dark:text-emerald-400">
                    {f.oldCollection !== undefined && f.oldCollection !== collection ? (
                      <div className="flex flex-col items-end">
                        <span className="text-[10px] line-through text-muted-foreground">{formatRupee(f.oldCollection)}</span>
                        <span>{formatRupee(collection)}</span>
                      </div>
                    ) : (
                      formatRupee(collection)
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold">
                    <span className={due > 0 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}>
                      {f.oldDue !== undefined && f.oldDue !== due ? (
                        <div className="flex flex-col items-end">
                          <span className="text-[10px] line-through text-muted-foreground">{formatRupee(f.oldDue)}</span>
                          <span>{formatRupee(due)}</span>
                        </div>
                      ) : (
                        formatRupee(due)
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GenericObjectView({ data }: { data: Record<string, any> }) {
  const entries = Object.entries(data).filter(([_, val]) => val !== undefined && val !== null);
  if (entries.length === 0) return null;

  return (
    <div className="space-y-2">
      <h5 className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Updated Attributes</h5>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map(([key, val], idx) => {
          const label = formatKeyLabel(key);
          const isMonetary = /fee|amount|demand|collection|due|credit/i.test(key) && typeof val === "number";

          return (
            <div key={idx} className="bg-background p-3 rounded-lg border text-xs flex flex-col justify-between shadow-2xs">
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">{label}</span>
              <div className="mt-1 font-semibold text-foreground break-words text-sm">
                {isMonetary ? (
                  <span
                    className={
                      key.toLowerCase().includes("due") && Number(val) > 0
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }
                  >
                    {formatRupee(val)}
                  </span>
                ) : typeof val === "boolean" ? (
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] ${
                      val ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600"
                    }`}
                  >
                    {val ? "Yes" : "No"}
                  </span>
                ) : typeof val === "object" ? (
                  <div className="mt-1 text-xs font-mono bg-muted p-2 rounded max-h-32 overflow-auto">
                    {JSON.stringify(val, null, 2)}
                  </div>
                ) : (
                  String(val)
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GenericArrayView({ data }: { data: any[] }) {
  if (!data || data.length === 0) return null;

  const isObjectArray = data.every((item) => typeof item === "object" && item !== null);

  if (!isObjectArray) {
    return (
      <div className="space-y-2">
        <h5 className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Changes List</h5>
        <div className="flex flex-wrap gap-2">
          {data.map((item, idx) => (
            <span key={idx} className="px-2.5 py-1 bg-background border rounded text-xs font-medium">
              {String(item)}
            </span>
          ))}
        </div>
      </div>
    );
  }

  const keys = Array.from(new Set(data.flatMap((item) => Object.keys(item))));

  return (
    <div className="space-y-2">
      <h5 className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">
        Updated Items ({data.length} {data.length === 1 ? "item" : "items"})
      </h5>
      <div className="overflow-x-auto rounded-lg border bg-background shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted/50 text-muted-foreground uppercase tracking-wider text-[10px] border-b">
            <tr>
              {keys.map((k) => (
                <th key={k} className="py-2.5 px-3 font-semibold">
                  {formatKeyLabel(k)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {data.map((item, idx) => (
              <tr key={idx} className="hover:bg-muted/30 transition-colors">
                {keys.map((k) => {
                  const val = item[k];
                  const isMonetary = /fee|amount|demand|collection|due|credit/i.test(k) && typeof val === "number";
                  return (
                    <td key={k} className="py-2.5 px-3 text-foreground font-medium whitespace-nowrap">
                      {val === null || val === undefined ? (
                        <span className="text-muted-foreground/60 italic text-[11px]">-</span>
                      ) : isMonetary ? (
                        <span
                          className={
                            k.toLowerCase().includes("due") && Number(val) > 0
                              ? "text-amber-600 dark:text-amber-400 font-semibold"
                              : "text-emerald-600 dark:text-emerald-400 font-semibold"
                          }
                        >
                          {formatRupee(val)}
                        </span>
                      ) : typeof val === "boolean" ? (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] ${
                            val ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600"
                          }`}
                        >
                          {val ? "True" : "False"}
                        </span>
                      ) : typeof val === "object" ? (
                        <span className="font-mono text-[10px]">{JSON.stringify(val)}</span>
                      ) : (
                        String(val)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}


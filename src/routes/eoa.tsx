import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { EOA_DOCUMENTS } from "@/data/eoaRecords";
import { getColleges } from "@/lib/collegeStore";
import { pageSeo } from "@/lib/seo";
import { Search, FileText, Download, ChevronLeft } from "lucide-react";
import { PortalLoader } from "@/components/PortalLoader";

export const Route = createFileRoute("/eoa")({
  staleTime: 5 * 60 * 1000,
  loader: async () => await getColleges(),
  pendingComponent: () => <PortalLoader message="Loading AICTE EoA Records..." />,
  head: () =>
    pageSeo({
      title: "AICTE EoA Records of JNTUGV Affiliated Colleges | Academic Ledger Portal (ALP)",
      description:
        "Search AICTE Extension of Approval (EoA) records and approved intake for engineering and pharmacy colleges affiliated to JNTU-GV (JNTU Gurajada Vizianagaram).",
      path: "/eoa",
    }),
  component: EoaSearchPage,
});

function EoaSearchPage() {
  const colleges = Route.useLoaderData();
  const [q, setQ] = useState("");
  const [yearFilter, setYearFilter] = useState<string>("ALL");
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");

  const collegeMap = useMemo(
    () => Object.fromEntries(colleges.map((c) => [c.code, c])),
    [colleges],
  );

  const all = useMemo(() => {
    const rows: { code: string; collegeName: string; category: string; year: string; source: string; url: string; filename: string }[] = [];
    Object.entries(EOA_DOCUMENTS).forEach(([code, docs]) => {
      const c = collegeMap[code];
      docs.forEach((d) => {
        rows.push({
          code,
          collegeName: c?.name ?? code,
          category: c?.category ?? "",
          year: d.year,
          source: d.source,
          url: d.url,
          filename: d.filename,
        });
      });
    });
    return rows;
  }, [collegeMap]);

  const years = useMemo(() => Array.from(new Set(all.map((r) => r.year))).sort(), [all]);
  const sources = useMemo(() => Array.from(new Set(all.map((r) => r.source))).sort(), [all]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((r) => {
      if (yearFilter !== "ALL" && r.year !== yearFilter) return false;
      if (sourceFilter !== "ALL" && r.source !== sourceFilter) return false;
      if (!needle) return true;
      return (
        r.collegeName.toLowerCase().includes(needle) ||
        r.code.toLowerCase().includes(needle) ||
        r.filename.toLowerCase().includes(needle) ||
        r.source.toLowerCase().includes(needle) ||
        r.year.toLowerCase().includes(needle)
      );
    });
  }, [all, q, yearFilter, sourceFilter]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <SiteHeader />
      
      {/* Top Banner */}
      <div className="border-b border-blue-100 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-4 sm:px-6">
          <Link to="/" className="inline-flex items-center text-xs font-semibold text-blue-700 hover:underline">
            <ChevronLeft className="h-4 w-4" /> Home
          </Link>
          <span className="text-slate-300">/</span>
          <span className="text-xs font-bold text-slate-900">AICTE & PCI Approvals</span>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-6 pt-1 sm:px-6">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-blue-600">
            <span>Regulatory Documents</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            AICTE EoA & PCI Approval Orders
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Official approval documents and extension of approval letters across all affiliated institutions.
          </p>
        </div>
      </div>

      <main className="mx-auto max-w-7xl flex-1 px-4 py-8 sm:px-6 w-full space-y-6">
        {/* Filters Box */}
        <div className="rounded-2xl border border-blue-100 bg-white p-4 sm:p-5 shadow-xs">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-600" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by college name, code, academic year, or regulatory source…"
                className="w-full rounded-xl border border-blue-200 bg-white py-2.5 pl-10 pr-4 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="ALL">All Academic Years</option>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="ALL">All Regulatory Bodies</option>
              {sources.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="mt-3.5 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-3">
            <span>
              Showing <strong className="text-slate-900">{filtered.length}</strong> of {all.length} registered documents
            </span>
            {(q || yearFilter !== "ALL" || sourceFilter !== "ALL") && (
              <button 
                onClick={() => { setQ(""); setYearFilter("ALL"); setSourceFilter("ALL"); }}
                className="font-semibold text-blue-600 hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* Results List */}
        <div className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-xs">
          {filtered.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              No approval documents found matching your search.
            </div>
          ) : (
            <ul className="divide-y divide-blue-50">
              {filtered.map((r) => (
                <li key={r.url} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 text-xs hover:bg-blue-50/40 transition">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">{r.collegeName}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-slate-500 text-[11px]">
                        <span className="font-bold font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
                          {r.code}
                        </span>
                        <span>•</span>
                        <span>{r.category}</span>
                        <span>•</span>
                        <span className="font-semibold text-slate-700">{r.source}</span>
                        <span>•</span>
                        <span>AY {r.year}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 sm:ml-auto">
                    <Link
                      to="/college/$code"
                      params={{ code: r.code }}
                      className="rounded-xl border border-blue-200 bg-white px-3 py-1.5 font-semibold text-blue-800 hover:bg-blue-50 transition"
                    >
                      View College
                    </Link>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 font-bold text-white shadow-xs hover:bg-blue-700 transition"
                    >
                      <Download className="h-3.5 w-3.5" /> Open PDF
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-blue-100 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>Academic Ledger Portal (ALP) • JNTU Gurajada Vizianagaram</span>
          <div className="flex items-center gap-4 text-blue-700 font-semibold">
            <Link to="/about" className="hover:underline">About Team</Link>
            <Link to="/" className="hover:underline">Back to Dashboard Home</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

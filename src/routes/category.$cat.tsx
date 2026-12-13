import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { getColleges } from "@/lib/collegeStore";
import { pageSeo } from "@/lib/seo";
import { exportCollegesCsv } from "@/lib/exportCsv";
import { ChevronLeft, ChevronRight, Building2, Search, X, Download, Filter, MapPin, Award, CheckCircle } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { PortalLoader } from "@/components/PortalLoader";

export const Route = createFileRoute("/category/$cat")({
  staleTime: 5 * 60 * 1000,
  beforeLoad: ({ params }) => {
    if (params.cat !== "Engineering" && params.cat !== "Pharmacy") throw notFound();
  },
  loader: async () => await getColleges(),
  pendingComponent: () => <PortalLoader message="Loading Colleges..." />,
  head: ({ params, loaderData }) => {
    const count = (loaderData ?? []).filter((c) => c.category === params.cat).length;
    return pageSeo({
      title: `JNTUGV Affiliated ${params.cat} Colleges List${count ? ` (${count})` : ""} | Academic Ledger Portal (ALP)`,
      description: `Complete list of ${count ? `${count} ` : ""}${params.cat.toLowerCase()} colleges affiliated to JNTU-GV (JNTU Gurajada Vizianagaram), with district, NAAC grade, autonomous status, approved branches and intake.`,
      path: `/category/${params.cat}`,
    });
  },
  component: CategoryPage,
});

type TypeFilter = "ALL" | "AUT" | "NONAUT";

function CategoryPage() {
  const { cat } = Route.useParams();
  const all = Route.useLoaderData();
  const list = all.filter((c) => c.category === cat);

  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [query, setQuery] = useState("");
  const [district, setDistrict] = useState<string>("ALL");

  const districts = useMemo(
    () => Array.from(new Set(list.map((c) => c.district))).sort(),
    [list]
  );

  const filtered = list.filter((c) => {
    if (typeFilter !== "ALL" && c.type !== typeFilter) return false;
    if (district !== "ALL" && c.district !== district) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      if (!c.name.toLowerCase().includes(q) && !c.code.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const counts = {
    ALL: list.length,
    AUT: list.filter((c) => c.type === "AUT").length,
    NONAUT: list.filter((c) => c.type === "NONAUT").length,
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <SiteHeader />

      {/* Top Breadcrumb & Header Banner */}
      <div className="border-b border-blue-100 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2 text-xs">
            <Link 
              to="/" 
              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
            >
              <ChevronLeft className="h-4 w-4" /> Home
            </Link>
            <span className="text-slate-300">/</span>
            <span className="font-bold text-slate-900">{cat} Stream</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => exportCollegesCsv(filtered, `${cat}-colleges.csv`)}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export {cat} CSV</span>
            </button>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 pb-6 pt-2 sm:px-6">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-blue-600">
            <span>Affiliation Directory</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {cat} Colleges ({list.length})
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Autonomous and Non-Autonomous institutions affiliated with JNTU Gurajada Vizianagaram.
          </p>
        </div>
      </div>

      <main className="mx-auto max-w-7xl flex-1 px-4 py-8 sm:px-6 w-full">
        {/* Filters Card */}
        <div className="rounded-2xl border border-blue-100 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-600" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search college by name or code (e.g. 02, MVGR)..."
                className="w-full rounded-xl border border-blue-200 bg-white py-2.5 pl-10 pr-9 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* District Filter */}
            <div className="w-full md:w-56">
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2.5 text-xs sm:text-sm text-slate-800 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="ALL">All Districts ({districts.length})</option>
                {districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Autonomy Filter Pill Tabs */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {(["ALL", "AUT", "NONAUT"] as const).map((t) => {
                const isActive = typeFilter === t;
                return (
                  <button
                    key={t}
                    onClick={() => setTypeFilter(t)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                      isActive 
                        ? "bg-blue-600 text-white shadow-xs" 
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {t === "ALL" ? "All Colleges" : t === "AUT" ? "Autonomous" : "Non-Autonomous"}
                    <span className={`ml-1.5 rounded-full px-1.5 py-0.2 text-[10px] ${
                      isActive ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                    }`}>
                      {counts[t]}
                    </span>
                  </button>
                );
              })}
            </div>

            {(query || district !== "ALL" || typeFilter !== "ALL") && (
              <button
                onClick={() => { setQuery(""); setDistrict("ALL"); setTypeFilter("ALL"); }}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Reset all filters
              </button>
            )}
          </div>
        </div>

        {/* Results Count bar */}
        <div className="mt-4 flex items-center justify-between text-xs text-slate-500 px-1">
          <span>
            Showing <strong className="text-slate-900">{filtered.length}</strong> of {list.length} {cat.toLowerCase()} colleges
          </span>
        </div>

        {/* College List */}
        <div className="mt-4 space-y-4">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-blue-200 bg-white p-12 text-center text-sm text-slate-600">
              No colleges match these filters. Try a different search or reset the filters.
            </div>
          ) : (
            filtered.map((c) => {
              const applicable = (c.fees ?? []).filter((f) => f.category === "ALL" || f.category === c.type);
              const pick = (kw: RegExp) => applicable.find((f) => kw.test(f.description));
              const appFee = pick(/application/i);
              const inspFee = pick(/inspection/i);
              const otherFees = applicable.filter((f) => !/application|inspection/i.test(f.description));

              return (
                <Link
                  key={c.code}
                  to="/college/$code"
                  params={{ code: c.code }}
                  className="group flex flex-col gap-5 rounded-2xl border border-blue-100 bg-white p-6 shadow-sm transition-colors duration-200 hover:border-blue-400 hover:shadow-md hover:shadow-blue-900/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 sm:p-7"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 items-start gap-4">
                      <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white sm:flex">
                        <Building2 className="h-7 w-7" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-lg font-bold leading-snug text-slate-900 group-hover:text-blue-700 sm:text-xl">
                          {c.name}
                        </h2>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-blue-100 px-2.5 py-0.5 text-sm font-bold text-blue-900">
                            {c.code}
                          </span>
                          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            c.type === "AUT"
                              ? "border-blue-200 bg-blue-50 text-blue-800"
                              : "border-slate-200 bg-slate-100 text-slate-700"
                          }`}>
                            {c.type === "AUT" ? "Autonomous" : "Non-Autonomous"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 transition group-hover:border-blue-600 group-hover:bg-blue-600 group-hover:text-white">
                      <span className="hidden sm:inline">View college</span>
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl bg-slate-50 px-4 py-3 sm:ml-[72px] lg:grid-cols-4">
                    <div>
                      <dt className="text-xs text-slate-500">District</dt>
                      <dd className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-slate-800">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                        {c.district || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Established</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-slate-800">{c.year || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">NAAC grade</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-slate-800">{c.naac || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Programmes</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-slate-800">{c.programme || "—"}</dd>
                    </div>
                  </dl>

                  {applicable.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:ml-[72px]">
                      {appFee && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50/80 border border-blue-100 px-2.5 py-1 text-blue-900 text-xs">
                          <span className="text-slate-500 font-medium">Application Fee:</span>
                          <span className="font-bold font-mono">₹{(appFee.feeAmount ?? 0).toLocaleString("en-IN")}</span>
                        </span>
                      )}
                      {inspFee && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50/80 border border-blue-100 px-2.5 py-1 text-blue-900 text-xs">
                          <span className="text-slate-500 font-medium">Inspection Fee:</span>
                          <span className="font-bold font-mono">₹{(inspFee.feeAmount ?? 0).toLocaleString("en-IN")}</span>
                        </span>
                      )}
                      {otherFees.slice(0, 2).map((f, i) => (
                        <span key={i} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-slate-700 text-xs">
                          <span className="text-slate-500 font-medium">{f.description}:</span>
                          <span className="font-bold font-mono">₹{(f.feeAmount ?? 0).toLocaleString("en-IN")}</span>
                        </span>
                      ))}
                      {otherFees.length > 2 && (
                        <span className="inline-flex items-center rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 font-medium">
                          +{otherFees.length - 2} more fee heads
                        </span>
                      )}
                    </div>
                  )}
                </Link>
              );
            })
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

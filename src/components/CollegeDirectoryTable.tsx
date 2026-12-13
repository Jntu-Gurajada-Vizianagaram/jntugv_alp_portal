import { useState, useMemo } from "react";
import {
  Search,
  Filter,
  Download,
  Phone,
  Mail,
  MapPin,
  Globe,
  User,
  Building2,
  Pencil,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import type { College } from "@/lib/collegeStore";
import { CollegeContactModal } from "./CollegeContactModal";
import * as XLSX from "xlsx";
import { toast } from "sonner";

interface CollegeDirectoryTableProps {
  colleges: College[];
  onRefresh?: () => void;
  canEdit?: boolean;
}

export function CollegeDirectoryTable({
  colleges,
  onRefresh,
  canEdit = true,
}: CollegeDirectoryTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("ALL");
  const [selectedType, setSelectedType] = useState("ALL");
  const [editingCollege, setEditingCollege] = useState<College | null>(null);

  // Extract unique districts
  const districts = useMemo(() => {
    const set = new Set<string>();
    colleges.forEach((c) => {
      if (c.district) set.add(c.district);
    });
    return Array.from(set).sort();
  }, [colleges]);

  const filteredColleges = useMemo(() => {
    return colleges.filter((c) => {
      const q = searchTerm.toLowerCase().trim();
      const matchSearch =
        !q ||
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        (c.principalName || "").toLowerCase().includes(q) ||
        (c.principalPhone || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        (c.district || "").toLowerCase().includes(q);

      const matchDistrict = selectedDistrict === "ALL" || c.district === selectedDistrict;
      const matchType = selectedType === "ALL" || c.type === selectedType;

      return matchSearch && matchDistrict && matchType;
    });
  }, [colleges, searchTerm, selectedDistrict, selectedType]);

  const handleExportExcel = () => {
    try {
      const data = filteredColleges.map((c, idx) => ({
        "S.No": idx + 1,
        "College Code": c.code,
        "College Name": c.name,
        "Type": c.type === "AUT" ? "Autonomous" : "Non-Autonomous",
        "District": c.district,
        "Principal Name": c.principalName || "—",
        "Principal Mobile": c.principalPhone || "—",
        "Office Phone": c.alternatePhone || "—",
        "Official Email": c.email || "—",
        "Website": c.website || "—",
        "Campus Address": c.address || "—",
      }));

      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "College Directory");
      XLSX.writeFile(wb, `JNTUGV_Affiliated_Colleges_Directory_${new Date().toISOString().split("T")[0]}.xlsx`);
      toast.success("College contact directory exported to Excel!");
    } catch (err: any) {
      toast.error("Failed to export directory: " + err.message);
    }
  };

  return (
    <>
      <CollegeContactModal
        college={editingCollege}
        isOpen={!!editingCollege}
        onClose={() => setEditingCollege(null)}
        onSuccess={() => {
          if (onRefresh) onRefresh();
        }}
      />

      <div className="space-y-4">
        {/* Controls Toolbar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search college, principal, phone, email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>

            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Districts ({districts.length})</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="AUT">Autonomous</option>
              <option value="NONAUT">Non-Autonomous</option>
            </select>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                title="Refresh directory"
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 transition shadow-2xs"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 shadow-2xs hover:bg-emerald-100 transition"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              <span>Export Excel (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Directory Grid / Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredColleges.map((col) => (
            <div
              key={col.code}
              className="relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs hover:border-blue-300 hover:shadow-md transition"
            >
              <div>
                {/* Card Header */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 font-mono font-bold text-xs text-white shadow-2xs">
                      {col.code}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        col.type === "AUT"
                          ? "bg-purple-50 text-purple-700 border border-purple-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      {col.type === "AUT" ? "Autonomous" : "Affiliated"}
                    </span>
                  </div>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setEditingCollege(col)}
                      className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:border-blue-400 hover:text-blue-700 hover:bg-blue-50 transition shadow-2xs"
                      title="Edit Principal & Contact Information"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* College Title */}
                <h3 className="font-bold text-sm text-slate-900 leading-snug line-clamp-2" title={col.name}>
                  {col.name}
                </h3>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5 mb-3">
                  {col.district} District · Est. {col.year}
                </p>

                {/* Principal Block */}
                <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3 mb-3">
                  <div className="flex items-start gap-2.5">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600/10 text-blue-700 font-bold">
                      <User className="h-3.5 w-3.5 text-blue-700" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 block">
                        Principal
                      </span>
                      <span className="font-semibold text-xs text-slate-900 block truncate" title={col.principalName || "Not assigned"}>
                        {col.principalName || "Dr. Principal"}
                      </span>
                      {col.principalPhone && (
                        <a
                          href={`tel:${col.principalPhone}`}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline mt-0.5"
                        >
                          <Phone className="h-3 w-3" />
                          <span>{col.principalPhone}</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Communication Details */}
                <div className="space-y-1.5 text-xs text-slate-600">
                  {col.email && (
                    <div className="flex items-center gap-2 truncate">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <a
                        href={`mailto:${col.email}`}
                        className="truncate text-blue-700 hover:underline text-[11px] font-medium"
                        title={col.email}
                      >
                        {col.email}
                      </a>
                    </div>
                  )}

                  {col.alternatePhone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="text-[11px] text-slate-600">Office: {col.alternatePhone}</span>
                    </div>
                  )}

                  {col.website && (
                    <div className="flex items-center gap-2 truncate">
                      <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <a
                        href={col.website.startsWith("http") ? col.website : `https://${col.website}`}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate text-blue-700 hover:underline text-[11px] inline-flex items-center gap-1"
                        title={col.website}
                      >
                        <span>{col.website.replace(/^https?:\/\//, "")}</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  )}

                  {col.address && (
                    <div className="flex items-start gap-2 pt-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400 mt-0.5" />
                      <span className="text-[11px] text-slate-500 line-clamp-2 leading-tight">
                        {col.address}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Footer Link */}
              <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-[11px] text-slate-400">
                  {col.category}
                </span>
                <a
                  href={`/college/${col.code}`}
                  className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline text-[11px]"
                >
                  <span>View Ledger &amp; Profile &rarr;</span>
                </a>
              </div>
            </div>
          ))}
        </div>

        {filteredColleges.length === 0 && (
          <div className="py-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
            <Building2 className="h-10 w-10 mx-auto mb-2 opacity-40 text-slate-400" />
            <p className="text-sm font-semibold text-slate-600">No colleges matched search criteria</p>
            <p className="text-xs text-slate-400 mt-1">Try resetting the district or type filter.</p>
          </div>
        )}
      </div>
    </>
  );
}

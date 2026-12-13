import { useState, useEffect, useMemo } from "react";
import {
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Filter,
  Eye,
  Check,
  X,
  RefreshCw,
  Landmark,
  Building2,
  Calendar,
  AlertCircle,
  Loader2,
  Plus,
  ShieldCheck,
} from "lucide-react";
import {
  type PaymentSubmission,
  getPaymentSubmissionsServer,
  verifyPaymentSubmissionServer,
} from "@/lib/payments";
import { ReceiptViewerModal } from "./ReceiptViewerModal";
import { toast } from "sonner";
import { useAuth } from "@/lib/authStore";

interface PaymentSubmissionsTableProps {
  collegeCode?: string;
  collegeName?: string;
  academicYear?: string;
  onOpenSubmitModal?: () => void;
  title?: string;
  subtitle?: string;
}

export function PaymentSubmissionsTable({
  collegeCode,
  collegeName,
  academicYear,
  onOpenSubmitModal,
  title = "Bank Challan & Payment Submissions",
  subtitle = "Counterfoil receipts uploaded for university accounts verification and ledger credit.",
}: PaymentSubmissionsTableProps) {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  const [submissions, setSubmissions] = useState<PaymentSubmission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  
  // Modal states
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentSubmission | null>(null);
  const [rejectingSubmission, setRejectingSubmission] = useState<PaymentSubmission | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  const loadSubmissions = async () => {
    setIsLoading(true);
    try {
      const data = await getPaymentSubmissionsServer({
        data: {
          collegeCode: collegeCode || undefined,
          academicYear: academicYear || undefined,
        },
      });
      setSubmissions(data);
    } catch (err: any) {
      console.error("Failed to load payment submissions:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSubmissions();
  }, [collegeCode, academicYear]);

  // Filtered rows
  const filteredSubmissions = useMemo(() => {
    return submissions.filter((sub) => {
      const matchesStatus = statusFilter === "ALL" || sub.status === statusFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchesQuery =
        !q ||
        sub.collegeCode.toLowerCase().includes(q) ||
        (sub.collegeName || "").toLowerCase().includes(q) ||
        sub.paymentRef.toLowerCase().includes(q) ||
        sub.bankName.toLowerCase().includes(q) ||
        sub.feeCategory.toLowerCase().includes(q);

      return matchesStatus && matchesQuery;
    });
  }, [submissions, statusFilter, searchQuery]);

  const pendingCount = useMemo(() => {
    return submissions.filter((s) => s.status === "PENDING").length;
  }, [submissions]);

  // Handle Approve
  const handleApprove = async (sub: PaymentSubmission) => {
    if (!window.confirm(`Approve payment challan of ₹${Number(sub.amountPaid).toLocaleString("en-IN")} (Ref: ${sub.paymentRef}) for College ${sub.collegeCode} and credit to the ledger?`)) {
      return;
    }

    setIsProcessingAction(true);
    try {
      const res = await verifyPaymentSubmissionServer({
        data: {
          submissionId: sub.id,
          status: "APPROVED",
          autoApplyToLedger: true,
        },
      });
      if (res.success) {
        toast.success(`Payment Ref: ${sub.paymentRef} approved!`, {
          description: `₹${Number(sub.amountPaid).toLocaleString("en-IN")} credited to College ${sub.collegeCode} fee ledger.`,
        });
        await loadSubmissions();
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to approve payment submission.");
    } finally {
      setIsProcessingAction(false);
    }
  };

  // Handle Reject Submit
  const handleConfirmReject = async () => {
    if (!rejectingSubmission) return;
    if (!rejectionReason.trim()) {
      toast.error("Please enter a reason for rejecting this payment proof.");
      return;
    }

    setIsProcessingAction(true);
    try {
      const res = await verifyPaymentSubmissionServer({
        data: {
          submissionId: rejectingSubmission.id,
          status: "REJECTED",
          rejectionReason: rejectionReason.trim(),
        },
      });
      if (res.success) {
        toast.info(`Payment Ref: ${rejectingSubmission.paymentRef} rejected.`, {
          description: "College has been notified to inspect and re-submit.",
        });
        setRejectingSubmission(null);
        setRejectionReason("");
        await loadSubmissions();
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to reject payment submission.");
    } finally {
      setIsProcessingAction(false);
    }
  };

  return (
    <>
      <ReceiptViewerModal
        isOpen={!!selectedReceipt}
        submission={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />

      {/* Rejection Reason Modal */}
      {rejectingSubmission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in"
          onClick={() => setRejectingSubmission(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-rose-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 border border-rose-100">
                <XCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Reject Payment Challan
                </h3>
                <p className="text-xs text-slate-500">
                  Ref: <span className="font-mono font-semibold">{rejectingSubmission.paymentRef}</span> (₹{Number(rejectingSubmission.amountPaid).toLocaleString("en-IN")})
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 mb-3">
              Please provide a clear reason so the college principal/accounts officer can rectify and re-submit:
            </p>

            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Counterfoil image is unreadable / UTR amount does not match university bank statement..."
              className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500"
              autoFocus
            />

            <div className="mt-4 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRejectingSubmission(null)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                disabled={isProcessingAction || !rejectionReason.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50 transition"
              >
                {isProcessingAction && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Table Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-blue-50/30 px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
                <FileText className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                {title}
                {pendingCount > 0 && (
                  <span className="inline-flex items-center rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-bold text-amber-700 border border-amber-300/60">
                    {pendingCount} Pending Verification
                  </span>
                )}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadSubmissions}
              disabled={isLoading}
              title="Refresh submissions"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-slate-500 ${isLoading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {onOpenSubmitModal && (
              <button
                type="button"
                onClick={onOpenSubmitModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Submit Challan</span>
              </button>
            )}
          </div>
        </div>

        {/* Filters Toolbar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/60 border-b border-slate-100 px-6 py-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            {[
              { key: "ALL", label: "All Proofs", count: submissions.length },
              { key: "PENDING", label: "Pending", count: submissions.filter((s) => s.status === "PENDING").length },
              { key: "APPROVED", label: "Approved", count: submissions.filter((s) => s.status === "APPROVED").length },
              { key: "REJECTED", label: "Rejected", count: submissions.filter((s) => s.status === "REJECTED").length },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  statusFilter === tab.key
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                    statusFilter === tab.key
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Search box */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search Ref, Bank, College..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600 mb-2" />
              <p className="text-xs font-medium">Fetching payment challan records...</p>
            </div>
          ) : filteredSubmissions.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <FileText className="h-10 w-10 mx-auto mb-2 opacity-40 text-slate-400" />
              <p className="text-sm font-semibold text-slate-600">No payment challans found</p>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                {statusFilter !== "ALL"
                  ? `There are no submissions currently with status '${statusFilter}'.`
                  : "No bank payment counterfoils have been submitted yet."}
              </p>
              {onOpenSubmitModal && (
                <button
                  type="button"
                  onClick={onOpenSubmitModal}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <Plus className="h-3.5 w-3.5" /> Submit First Challan
                </button>
              )}
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <tr>
                  <th className="px-4 py-3">College & AY</th>
                  <th className="px-4 py-3">Fee Category</th>
                  <th className="px-4 py-3 text-right">Amount Paid</th>
                  <th className="px-4 py-3">Bank & Reference</th>
                  <th className="px-4 py-3">Payment Date</th>
                  <th className="px-4 py-3 text-center">Counterfoil</th>
                  <th className="px-4 py-3">Status</th>
                  {isSuperAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubmissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-blue-50/30 transition">
                    {/* College & AY */}
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                        <span>College {sub.collegeCode}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 truncate max-w-[180px]">
                        {sub.collegeName || `AY ${sub.academicYear}`} · <span className="font-semibold text-blue-800">AY {sub.academicYear}</span>
                      </div>
                    </td>

                    {/* Fee Category */}
                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-800 block truncate max-w-[160px]">
                        {sub.feeCategory}
                      </span>
                      {sub.notes && (
                        <span className="text-[10px] text-slate-400 block truncate max-w-[160px]" title={sub.notes}>
                          {sub.notes}
                        </span>
                      )}
                    </td>

                    {/* Amount Paid */}
                    <td className="px-4 py-3 text-right">
                      <span className="font-bold text-emerald-700 text-sm">
                        ₹{Number(sub.amountPaid).toLocaleString("en-IN")}
                      </span>
                    </td>

                    {/* Bank & Reference */}
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-blue-900 flex items-center gap-1">
                        <span>{sub.paymentRef}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 truncate max-w-[180px]" title={sub.bankName}>
                        {sub.bankName}
                      </div>
                    </td>

                    {/* Payment Date */}
                    <td className="px-4 py-3">
                      <div className="text-slate-800 font-medium">
                        {sub.paymentDate
                          ? typeof sub.paymentDate === "object"
                            ? new Date(sub.paymentDate).toLocaleDateString("en-IN")
                            : String(sub.paymentDate)
                          : "—"}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {sub.createdAt ? new Date(sub.createdAt).toLocaleDateString("en-IN") : "—"}
                      </div>
                    </td>

                    {/* Counterfoil / Receipt Preview */}
                    <td className="px-4 py-3 text-center">
                      {sub.receiptDataUrl ? (
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(sub)}
                          className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50/60 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 hover:border-blue-300 transition shadow-2xs"
                        >
                          <Eye className="h-3 w-3" />
                          <span>View Proof</span>
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">No file</span>
                      )}
                    </td>

                    {/* Status Badge */}
                    <td className="px-4 py-3">
                      {sub.status === "APPROVED" && (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            Approved
                          </span>
                          <span className="block text-[9px] text-slate-400 mt-0.5">Credited to ledger</span>
                        </div>
                      )}
                      {sub.status === "PENDING" && (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 border border-amber-200">
                            <Clock className="h-3 w-3 text-amber-600" />
                            Pending Review
                          </span>
                        </div>
                      )}
                      {sub.status === "REJECTED" && (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 border border-rose-200">
                            <XCircle className="h-3 w-3 text-rose-600" />
                            Rejected
                          </span>
                          {sub.rejectionReason && (
                            <span className="block text-[10px] text-rose-600 truncate max-w-[130px] mt-0.5" title={sub.rejectionReason}>
                              {sub.rejectionReason}
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Actions for Super Admin */}
                    {isSuperAdmin && (
                      <td className="px-4 py-3 text-right">
                        {sub.status === "PENDING" ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleApprove(sub)}
                              disabled={isProcessingAction}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs hover:bg-emerald-700 transition disabled:opacity-50"
                              title="Approve and credit to fees ledger"
                            >
                              <Check className="h-3 w-3" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingSubmission(sub);
                                setRejectionReason("");
                              }}
                              disabled={isProcessingAction}
                              className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 transition disabled:opacity-50"
                              title="Reject submission with feedback"
                            >
                              <X className="h-3 w-3" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-mono">
                            {sub.verifiedAt ? new Date(sub.verifiedAt).toLocaleDateString("en-IN") : "Done"}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </>
  );
}

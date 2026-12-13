import { useState, useEffect } from "react";
import { X, Download, ExternalLink, FileText, CheckCircle2, XCircle, Clock, Calendar, Building2, Landmark, Hash } from "lucide-react";
import type { PaymentSubmission } from "@/lib/payments";

interface ReceiptViewerModalProps {
  submission: PaymentSubmission | null;
  isOpen: boolean;
  onClose: () => void;
}

function dataUrlToBlob(raw: string, fallbackMime: string = "application/pdf"): Blob {
  const commaIdx = raw.indexOf(",");
  let mime = fallbackMime;
  let base64 = raw;

  if (commaIdx !== -1) {
    const header = raw.slice(0, commaIdx);
    const match = header.match(/:(.*?);/);
    if (match && match[1]) {
      mime = match[1];
    }
    base64 = raw.slice(commaIdx + 1);
  }

  const binary = atob(base64.trim().replace(/\s/g, ""));
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function ReceiptViewerModal({ submission, isOpen, onClose }: ReceiptViewerModalProps) {
  if (!isOpen || !submission) return null;

  const isPdf =
    submission.receiptDataUrl?.startsWith("data:application/pdf") ||
    submission.receiptFilename?.toLowerCase().endsWith(".pdf");

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [isBlobReady, setIsBlobReady] = useState(false);

  useEffect(() => {
    if (!submission?.receiptDataUrl) {
      setBlobUrl(null);
      setIsBlobReady(false);
      return;
    }

    const raw = submission.receiptDataUrl;
    if (raw.startsWith("blob:") || raw.startsWith("http://") || raw.startsWith("https://")) {
      setBlobUrl(raw);
      setIsBlobReady(true);
      return;
    }

    try {
      const fallbackMime = isPdf ? "application/pdf" : "image/png";
      const blob = dataUrlToBlob(raw, fallbackMime);
      const url = URL.createObjectURL(blob);
      setBlobUrl(url);
      setIsBlobReady(true);

      return () => {
        URL.revokeObjectURL(url);
      };
    } catch (err) {
      console.error("Failed to generate blob from receipt data URL:", err);
      setBlobUrl(raw);
      setIsBlobReady(true);
    }
  }, [submission?.receiptDataUrl, isPdf]);

  const handleDownload = () => {
    const targetUrl = blobUrl || submission.receiptDataUrl;
    if (!targetUrl) return;
    const a = document.createElement("a");
    a.href = targetUrl;
    a.download =
      submission.receiptFilename ||
      `challan_${submission.collegeCode}_${submission.paymentRef}.${isPdf ? "pdf" : "png"}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleOpenNewTab = () => {
    const targetUrl = blobUrl || submission.receiptDataUrl;
    if (!targetUrl) return;
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div 
        className="relative flex flex-col w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white shadow-2xl border border-blue-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
              <FileText className="h-5 w-5 text-blue-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">
                  Bank Counterfoil / Challan Receipt
                </h3>
                {submission.status === "APPROVED" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold text-emerald-200 border border-emerald-400/30">
                    <CheckCircle2 className="h-3 w-3" /> Approved
                  </span>
                )}
                {submission.status === "PENDING" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-200 border border-amber-400/30">
                    <Clock className="h-3 w-3" /> Verification Pending
                  </span>
                )}
                {submission.status === "REJECTED" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-xs font-semibold text-rose-200 border border-rose-400/30">
                    <XCircle className="h-3 w-3" /> Rejected
                  </span>
                )}
              </div>
              <p className="text-xs text-blue-200/80 mt-0.5">
                College: <span className="font-semibold text-white">{submission.collegeCode}</span> {submission.collegeName ? `(${submission.collegeName})` : ""} · AY: {submission.academicYear}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {submission.receiptDataUrl && (
              <>
                <button
                  type="button"
                  onClick={handleDownload}
                  title="Download File"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition border border-white/10"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenNewTab}
                  title="Open in new window"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition border border-white/10"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Full Window</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-blue-200 hover:bg-white/10 hover:text-white transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Transaction Summary Chips Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border-b border-slate-200/80 px-6 py-3 text-xs">
          <div>
            <span className="text-slate-500 flex items-center gap-1">
              <Landmark className="h-3 w-3 text-blue-600" /> Bank & Branch
            </span>
            <span className="font-semibold text-slate-900 block truncate mt-0.5" title={submission.bankName}>
              {submission.bankName}
            </span>
          </div>

          <div>
            <span className="text-slate-500 flex items-center gap-1">
              <Hash className="h-3 w-3 text-blue-600" /> UTR / Challan Ref
            </span>
            <span className="font-mono font-bold text-blue-800 block truncate mt-0.5" title={submission.paymentRef}>
              {submission.paymentRef}
            </span>
          </div>

          <div>
            <span className="text-slate-500 flex items-center gap-1">
              <Calendar className="h-3 w-3 text-blue-600" /> Payment Date
            </span>
            <span className="font-semibold text-slate-900 block mt-0.5">
              {submission.paymentDate
                ? typeof submission.paymentDate === "object"
                  ? new Date(submission.paymentDate).toLocaleDateString("en-IN")
                  : String(submission.paymentDate)
                : "—"}
            </span>
          </div>

          <div>
            <span className="text-slate-500">Amount Paid</span>
            <span className="font-bold text-emerald-700 text-sm block mt-0.5">
              ₹{Number(submission.amountPaid).toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        {/* Rejection / Note banner if any */}
        {submission.status === "REJECTED" && submission.rejectionReason && (
          <div className="bg-rose-50 border-b border-rose-200 px-6 py-2.5 text-xs text-rose-800 flex items-start gap-2">
            <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Rejection Reason: </span>
              {submission.rejectionReason}
            </div>
          </div>
        )}

        {submission.notes && (
          <div className="bg-blue-50/50 border-b border-blue-100 px-6 py-2 text-xs text-slate-700 flex items-center gap-2">
            <span className="font-semibold text-blue-900">Notes from College:</span>
            <span>{submission.notes}</span>
          </div>
        )}

        {/* Receipt Content Body */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-100/60 flex items-center justify-center min-h-[360px]">
          {submission.receiptDataUrl ? (
            isPdf ? (
              isBlobReady && blobUrl ? (
                <div className="w-full h-full flex flex-col">
                  <div className="mb-2 flex items-center justify-between text-xs text-slate-500 px-1">
                    <span className="flex items-center gap-1.5 font-medium text-slate-700">
                      <FileText className="h-3.5 w-3.5 text-blue-600" /> Challan Document Preview
                    </span>
                    <button
                      type="button"
                      onClick={handleOpenNewTab}
                      className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-900 hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" /> Open in full window
                    </button>
                  </div>
                  <object
                    data={`${blobUrl}#toolbar=1&navpanes=0`}
                    type="application/pdf"
                    className="w-full h-[520px] rounded-xl border border-slate-200 shadow-inner bg-white"
                  >
                    <iframe
                      title={`Receipt ${submission.paymentRef}`}
                      src={`${blobUrl}#toolbar=1&navpanes=0`}
                      className="w-full h-[520px] rounded-xl border border-slate-200 shadow-inner bg-white"
                    >
                      <div className="flex flex-col items-center justify-center p-8 text-center bg-white rounded-xl h-full border border-slate-200">
                        <FileText className="h-12 w-12 text-blue-600 mb-2" />
                        <p className="text-sm font-semibold text-slate-800">Preview not displayed inline</p>
                        <p className="text-xs text-slate-500 mt-1 max-w-sm">
                          Your browser does not allow embedded PDF viewing. You can view or download the challan below:
                        </p>
                        <div className="mt-4 flex gap-2">
                          <button
                            type="button"
                            onClick={handleOpenNewTab}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition"
                          >
                            <ExternalLink className="h-4 w-4" /> Open in New Tab
                          </button>
                          <button
                            type="button"
                            onClick={handleDownload}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                          >
                            <Download className="h-4 w-4" /> Download PDF
                          </button>
                        </div>
                      </div>
                    </iframe>
                  </object>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-[360px] text-slate-400">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-2" />
                  <p className="text-xs font-medium text-slate-600">Loading Challan PDF...</p>
                </div>
              )
            ) : (
              <div className="relative max-h-[550px] overflow-auto rounded-xl border border-slate-200/80 bg-white p-2 shadow-sm">
                <img
                  src={blobUrl || submission.receiptDataUrl}
                  alt={`Receipt proof for ${submission.paymentRef}`}
                  className="max-h-[520px] max-w-full object-contain mx-auto rounded-lg"
                />
              </div>
            )
          ) : (
            <div className="text-center py-12 text-slate-400">
              <FileText className="h-12 w-12 mx-auto mb-2 opacity-50 text-slate-400" />
              <p className="text-sm font-medium">No counterfoil image or document attached with this submission.</p>
              <p className="text-xs text-slate-400 mt-1">Payment Reference: {submission.paymentRef}</p>
            </div>
          )}
        </div>

        {/* Bottom Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-white px-6 py-3 text-xs text-slate-500">
          <div>
            {submission.receiptFilename && (
              <span>File: <span className="font-medium text-slate-700">{submission.receiptFilename}</span></span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {submission.receiptDataUrl && (
              <>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 transition shadow-xs inline-flex items-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
                <button
                  type="button"
                  onClick={handleOpenNewTab}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 font-semibold text-blue-700 hover:bg-blue-100 transition shadow-xs inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open Full Window
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 font-medium text-slate-700 hover:bg-slate-50 transition shadow-xs"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

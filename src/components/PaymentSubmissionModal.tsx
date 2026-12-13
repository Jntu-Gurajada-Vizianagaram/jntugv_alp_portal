import { useState, useRef } from "react";
import { X, Upload, FileText, CheckCircle2, AlertCircle, Loader2, Landmark, Calendar, DollarSign, Hash, Paperclip, Trash2 } from "lucide-react";
import { ACADEMIC_YEARS } from "@/lib/academicYear";
import { submitPaymentProofServer } from "@/lib/payments";
import { toast } from "sonner";

interface PaymentSubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  collegeCode: string;
  collegeName?: string;
  defaultAcademicYear?: string;
  defaultFeeCategory?: string;
  defaultAmount?: number;
}

const COMMON_BANKS = [
  "State Bank of India (SBI)",
  "Union Bank of India (UBI)",
  "Canara Bank",
  "Punjab National Bank (PNB)",
  "Bank of Baroda (BoB)",
  "Indian Bank",
  "HDFC Bank",
  "ICICI Bank",
  "Axis Bank",
  "SBI Collect / Internet Banking",
];

const FEE_CATEGORIES = [
  "Common Service Fee (UCS)",
  "Affiliation Fee",
  "Application Fee",
  "Inspection Fee",
  "Consolidated / General Fee",
];

export function PaymentSubmissionModal({
  isOpen,
  onClose,
  onSuccess,
  collegeCode,
  collegeName,
  defaultAcademicYear = "2025-26",
  defaultFeeCategory = "Common Service Fee (UCS)",
  defaultAmount = 0,
}: PaymentSubmissionModalProps) {
  const [academicYear, setAcademicYear] = useState(defaultAcademicYear);
  const [feeCategory, setFeeCategory] = useState(defaultFeeCategory);
  const [amountPaid, setAmountPaid] = useState<number | string>(defaultAmount > 0 ? defaultAmount : "");
  const [paymentRef, setPaymentRef] = useState("");
  const [bankName, setBankName] = useState("State Bank of India (SBI)");
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");

  const [receiptFilename, setReceiptFilename] = useState<string | null>(null);
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | null>(null);
  const [fileSizeStr, setFileSizeStr] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size limit: 5MB
    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("Counterfoil receipt file size exceeds the 5MB limit. Please upload a smaller file.");
      return;
    }

    setErrorMessage(null);
    setReceiptFilename(file.name);
    setFileSizeStr((file.size / 1024).toFixed(1) + " KB");

    const reader = new FileReader();
    reader.onload = () => {
      setReceiptDataUrl(reader.result as string);
    };
    reader.onerror = () => {
      setErrorMessage("Failed to read the uploaded receipt file. Please try again.");
    };
    reader.readAsDataURL(file);
  };

  const removeFile = () => {
    setReceiptFilename(null);
    setReceiptDataUrl(null);
    setFileSizeStr(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const parsedAmount = Number(amountPaid);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage("Please enter a valid positive payment amount.");
      return;
    }

    if (!paymentRef.trim()) {
      setErrorMessage("Please enter the Bank UTR / Challan / Reference number.");
      return;
    }

    if (!bankName.trim()) {
      setErrorMessage("Please select or enter the bank name.");
      return;
    }

    if (!paymentDate) {
      setErrorMessage("Please select the date of payment.");
      return;
    }

    if (!receiptDataUrl) {
      setErrorMessage("Please attach a scanned copy or PDF counterfoil of the bank challan / receipt.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitPaymentProofServer({
        data: {
          collegeCode,
          academicYear,
          feeCategory,
          amountPaid: parsedAmount,
          paymentRef: paymentRef.trim(),
          bankName: bankName.trim(),
          paymentDate,
          receiptFilename,
          receiptDataUrl,
          notes: notes.trim() || undefined,
        },
      });

      if (res.success) {
        toast.success(`Payment challan of ₹${parsedAmount.toLocaleString("en-IN")} submitted successfully for verification!`, {
          description: `Ref: ${paymentRef}. University accounts section has been notified.`,
        });
        onSuccess();
        onClose();
      } else {
        setErrorMessage("Submission could not be completed. Please verify details.");
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to submit payment proof. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col w-full max-w-xl max-h-[92vh] rounded-2xl bg-white shadow-2xl border border-blue-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-blue-100 bg-gradient-to-r from-blue-900 to-indigo-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
              <Upload className="h-5 w-5 text-blue-200" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Submit Payment Challan / Counterfoil
              </h3>
              <p className="text-xs text-blue-200/80 mt-0.5">
                College: <span className="font-semibold text-white">{collegeCode}</span> {collegeName ? `— ${collegeName}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-blue-200 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 animate-in fade-in">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <p className="font-semibold">Unable to submit challan</p>
                <p className="mt-0.5 text-rose-700">{errorMessage}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Academic Year */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Academic Year <span className="text-rose-500">*</span>
              </label>
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
              >
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Fee Category */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Fee Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={feeCategory}
                onChange={(e) => setFeeCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
              >
                {FEE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Amount Paid */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Amount Paid (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">₹</span>
                <input
                  type="number"
                  min="1"
                  step="any"
                  placeholder="e.g. 50000"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white pl-7 pr-3 py-2 text-xs font-bold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  required
                />
              </div>
            </div>

            {/* Payment Date */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Payment Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* UTR / Challan Reference */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                UTR / Challan / RTGS Ref No. <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. SBIN000123456789"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600 uppercase"
                required
              />
            </div>

            {/* Bank Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Bank Name & Branch <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                list="bank-suggestions"
                placeholder="e.g. State Bank of India, Main Branch"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                required
              />
              <datalist id="bank-suggestions">
                {COMMON_BANKS.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Counterfoil Scanned Document / Receipt Attachment */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Bank Counterfoil / Scanned Receipt <span className="text-rose-500">*</span>
            </label>
            <p className="text-[11px] text-slate-500 mb-2">
              Attach the stamped bank challan, RTGS/NEFT counterfoil, or SBI Collect receipt (PDF, JPG, PNG &lt; 5MB).
            </p>

            <input
              type="file"
              ref={fileInputRef}
              accept=".pdf,image/png,image/jpeg,image/jpg"
              onChange={handleFileChange}
              className="hidden"
            />

            {!receiptDataUrl ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="group flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/40 p-6 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-700 group-hover:scale-105 transition">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-2 text-xs font-bold text-blue-900">
                  Click to browse and upload counterfoil receipt
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Supported formats: PDF, PNG, JPG (up to 5MB)
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/60 p-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="leading-tight">
                    <p className="text-xs font-bold text-slate-900 truncate max-w-[260px] sm:max-w-md">
                      {receiptFilename}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Ready to upload · {fileSizeStr}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={removeFile}
                    className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50 transition"
                    title="Remove attachment"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Notes / Remarks */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Remarks / Transaction Notes <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Paid in cash at SBI Campus Branch for 2025-26 UCS dues..."
              className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting Challan...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Submit for Verification
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

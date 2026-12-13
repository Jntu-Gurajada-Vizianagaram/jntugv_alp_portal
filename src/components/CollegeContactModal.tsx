import { useState, useEffect } from "react";
import { X, User, Phone, Mail, MapPin, Globe, Building2, Save, Loader2, AlertCircle } from "lucide-react";
import { updateCollegeContactServer, type College } from "@/lib/collegeStore";
import { toast } from "sonner";
import { useRouter } from "@tanstack/react-router";

interface CollegeContactModalProps {
  college: College | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updated: Partial<College>) => void;
}

export function CollegeContactModal({ college, isOpen, onClose, onSuccess }: CollegeContactModalProps) {
  const [principalName, setPrincipalName] = useState("");
  const [principalPhone, setPrincipalPhone] = useState("");
  const [alternatePhone, setAlternatePhone] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [address, setAddress] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (college) {
      setPrincipalName(college.principalName || "");
      setPrincipalPhone(college.principalPhone || "");
      setAlternatePhone(college.alternatePhone || "");
      setEmail(college.email || "");
      setWebsite(college.website || "");
      setAddress(college.address || "");
      setErrorMessage(null);
    }
  }, [college, isOpen]);

  if (!isOpen || !college) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!principalName.trim()) {
      setErrorMessage("Principal's full name is required.");
      return;
    }
    if (!principalPhone.trim()) {
      setErrorMessage("Principal's mobile number is required.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("A valid institutional contact email is required.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateCollegeContactServer({
        data: {
          code: college.code,
          principalName: principalName.trim(),
          principalPhone: principalPhone.trim(),
          alternatePhone: alternatePhone.trim() || undefined,
          email: email.trim(),
          website: website.trim() || undefined,
          address: address.trim() || undefined,
        },
      });

      if (res.success) {
        router.invalidate(); // refresh cached route data so every page shows the new contact
        toast.success(`Contact directory updated for College ${college.code}!`, {
          description: "Principal name, phone, and communication email saved.",
        });
        onSuccess({
          principalName: principalName.trim(),
          principalPhone: principalPhone.trim(),
          alternatePhone: alternatePhone.trim(),
          email: email.trim(),
          website: website.trim(),
          address: address.trim(),
        });
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to update contact directory.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-blue-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-blue-100 bg-gradient-to-r from-blue-900 to-indigo-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
              <User className="h-5 w-5 text-blue-200" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Edit Principal & Contact Directory
              </h3>
              <p className="text-xs text-blue-200/80 mt-0.5">
                {college.code} — {college.name}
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
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 animate-in fade-in">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <p className="font-semibold">Unable to save</p>
                <p className="mt-0.5 text-rose-700">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Principal Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Principal's Full Name & Titles <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={principalName}
                onChange={(e) => setPrincipalName(e.target.value)}
                placeholder="e.g. Dr. K. Venkata Rao, M.Tech, Ph.D."
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Principal Mobile */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Principal Mobile / Phone <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="tel"
                  value={principalPhone}
                  onChange={(e) => setPrincipalPhone(e.target.value)}
                  placeholder="e.g. 9440123456"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  required
                />
              </div>
            </div>

            {/* Office Alternate Phone */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Office / Landline Phone
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="tel"
                  value={alternatePhone}
                  onChange={(e) => setAlternatePhone(e.target.value)}
                  placeholder="e.g. 08922-277388"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Official Email */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Official Communication Email <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="principal@college.edu.in"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  required
                />
              </div>
            </div>

            {/* Website URL */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                College Website URL
              </label>
              <div className="relative">
                <Globe className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://www.college.edu.in"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>
            </div>
          </div>

          {/* Postal Address */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Campus Postal Address & Pin Code
            </label>
            <div className="relative">
              <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. GMR Nagar, Rajam, Srikakulam Dist - 532127, Andhra Pradesh"
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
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
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Directory Contact
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

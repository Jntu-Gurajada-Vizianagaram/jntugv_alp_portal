import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Copy, KeyRound, Lock, RefreshCw, Search, ShieldCheck, Unlock, X } from "lucide-react";
import { getCollegeAccountsListServer, resetUserPasswordServer, unlockUserServer } from "@/lib/auth";

type Account = Awaited<ReturnType<typeof getCollegeAccountsListServer>>[number];

/** Super Admin: see every login account, reset passwords and unlock locked accounts. */
export function UserAccountsPanel() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [resetTarget, setResetTarget] = useState<Account | null>(null);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setAccounts(await getCollegeAccountsListServer());
    } catch (err: any) {
      setError(err.message || "Could not load accounts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter((a) =>
      [a.username, a.collegeName, a.district, a.contactEmail].some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [accounts, query]);

  const pendingCount = accounts.filter((a) => a.mustChangePassword).length;
  const lockedCount = accounts.filter((a) => a.lockedUntil).length;

  async function handleUnlock(a: Account) {
    try {
      await unlockUserServer({ data: { username: a.username } });
      toast.success(`Unlocked ${a.username}.`);
      load();
    } catch (err: any) {
      toast.error(err.message || "Could not unlock the account.");
    }
  }

  return (
    <section className="rounded-xl border bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <ShieldCheck className="h-5 w-5 text-blue-600" />
            User accounts and passwords
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Passwords are stored encrypted, so nobody can read them, including administrators. Resetting a password
            gives you a temporary one to share with the college, and they choose their own the next time they sign in.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-accent"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by code, college, district or email"
            aria-label="Search accounts"
            className="w-full rounded-lg border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <span className="text-xs text-muted-foreground">
          {accounts.length} accounts · {pendingCount} still on a default or temporary password · {lockedCount} locked
        </span>
      </div>

      {error && <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}

      <div className="mt-4 overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">Account</th>
              <th className="px-4 py-3 font-semibold">Contact email</th>
              <th className="px-4 py-3 font-semibold">Password</th>
              <th className="px-4 py-3 font-semibold">Last updated</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading && accounts.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Loading accounts…</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No accounts match “{query}”.</td>
              </tr>
            ) : (
              filtered.map((a) => (
                <tr key={a.username} className="align-top">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-foreground">{a.collegeName}</div>
                    <div className="text-xs text-muted-foreground">
                      User ID <span className="font-semibold text-foreground">{a.username}</span> · {a.district}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{a.contactEmail}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {a.mustChangePassword ? (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          Must set own password
                        </span>
                      ) : (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          Own password set
                        </span>
                      )}
                      {a.lockedUntil && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                          <Lock className="h-3 w-3" /> Locked until {format(new Date(a.lockedUntil), "h:mm a")}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {a.updatedAt ? format(new Date(a.updatedAt), "d MMM yyyy, h:mm a") : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {a.lockedUntil && (
                        <button
                          type="button"
                          onClick={() => handleUnlock(a)}
                          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:bg-accent"
                        >
                          <Unlock className="h-3.5 w-3.5" /> Unlock
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setResetTarget(a)}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                      >
                        <KeyRound className="h-3.5 w-3.5" /> Reset password
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {resetTarget && (
        <ResetPasswordDialog
          account={resetTarget}
          onClose={() => setResetTarget(null)}
          onDone={load}
        />
      )}
    </section>
  );
}

function ResetPasswordDialog({ account, onClose, onDone }: { account: Account; onClose: () => void; onDone: () => void }) {
  const [mode, setMode] = useState<"generate" | "custom">("generate");
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [issued, setIssued] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (mode === "custom" && custom.trim().length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    setBusy(true);
    try {
      const res = await resetUserPasswordServer({
        data: { username: account.username, newPassword: mode === "custom" ? custom : undefined },
      });
      setIssued(res.tempPassword);
      onDone();
    } catch (err: any) {
      setError(err.message || "Could not reset the password.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued);
      toast.success("Password copied.");
    } catch {
      toast.error("Copy failed. Select the password and copy it manually.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-title"
    >
      <div className="w-full max-w-md rounded-2xl border bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b px-6 py-4">
          <div>
            <h3 id="reset-title" className="text-base font-bold text-slate-900">Reset password</h3>
            <p className="text-sm text-slate-600">
              {account.collegeName} (User ID {account.username})
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {issued ? (
          <div className="space-y-4 p-6">
            <p className="text-sm text-slate-700">
              Share this temporary password with the college through a trusted channel. It won't be shown again.
              They'll be asked to set their own password when they sign in.
            </p>
            <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3">
              <code className="flex-1 select-all break-all text-lg font-bold tracking-wide text-blue-950">{issued}</code>
              <button
                type="button"
                onClick={copy}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
            <button type="button" onClick={onClose} className="w-full rounded-xl border py-2.5 text-sm font-semibold hover:bg-slate-50">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4 p-6">
            <fieldset className="space-y-2">
              <legend className="sr-only">How to set the temporary password</legend>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50/60">
                <input type="radio" name="mode" checked={mode === "generate"} onChange={() => setMode("generate")} className="mt-1" />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">Generate a temporary password</span>
                  <span className="block text-xs text-slate-600">A random 10-character password, easy to read out.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50/60">
                <input type="radio" name="mode" checked={mode === "custom"} onChange={() => setMode("custom")} className="mt-1" />
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-slate-900">Set a password myself</span>
                  {mode === "custom" && (
                    <input
                      type="text"
                      value={custom}
                      onChange={(e) => setCustom(e.target.value)}
                      placeholder="At least 8 characters"
                      autoFocus
                      className="mt-2 w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    />
                  )}
                </span>
              </label>
            </fieldset>

            <p className="text-xs text-slate-600">
              Their current password stops working immediately and any lockout is cleared.
            </p>
            {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-70"
            >
              {busy ? "Resetting…" : "Reset password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

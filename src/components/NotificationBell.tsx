import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  Check,
  CheckCheck,
  DollarSign,
  AlertTriangle,
  FileText,
  Volume2,
  VolumeX,
  ExternalLink,
  X,
  Sparkles,
  Info,
  Clock,
  PlusCircle,
  Building2,
} from "lucide-react";
import {
  getNotificationsServer,
  markNotificationAsReadServer,
  markAllNotificationsAsReadServer,
  createNotificationServer,
  type NotificationItem,
  type NotificationCategory,
} from "@/lib/notifications.server";
import {
  isBrowserNotificationSupported,
  getBrowserNotificationPermission,
  isBrowserNotificationEnabled,
  requestBrowserNotificationPermission,
  setBrowserNotificationPreference,
  sendBrowserNotification,
} from "@/lib/browserNotifications";
import { useAuth } from "@/lib/authStore";
import { formatDistanceToNow } from "date-fns";

export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [browserPermission, setBrowserPermission] = useState<string>("default");
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState(false);
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);

  // Broadcast modal fields
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastMsg, setBroadcastMsg] = useState("");
  const [broadcastCollege, setBroadcastCollege] = useState("");
  const [broadcastCategory, setBroadcastCategory] = useState<NotificationCategory>("FEE_DEMAND");
  const [isSending, setIsSending] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const lastKnownIdRef = useRef<number>(0);

  // Load and refresh notifications
  const fetchNotifications = async (triggerBrowserAlert = false) => {
    try {
      const data = await getNotificationsServer();
      setNotifications(data);

      const unread = data.filter((n) => !n.isRead).length;
      setUnreadCount(unread);

      // Check if new unread notification arrived
      if (triggerBrowserAlert && data.length > 0) {
        const newest = data[0];
        if (newest.id > lastKnownIdRef.current && !newest.isRead) {
          sendBrowserNotification(newest.title, {
            body: newest.message,
            url: newest.link || undefined,
            tag: `jntugv-notif-${newest.id}`,
          });
        }
      }

      if (data.length > 0) {
        lastKnownIdRef.current = Math.max(...data.map((d) => d.id));
      }
    } catch (err) {
      // Quiet fail on network hiccup
    }
  };

  useEffect(() => {
    setBrowserPermission(getBrowserNotificationPermission());
    setBrowserAlertsEnabled(isBrowserNotificationEnabled());

    fetchNotifications(false);

    // Poll every 35 seconds for fresh notifications & browser alerts
    const interval = setInterval(() => {
      fetchNotifications(true);
    }, 35000);

    // Refresh on tab focus
    const onVisibilityChange = () => {
      if (!document.hidden) {
        fetchNotifications(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [user]);

  // Handle outside click to close dropdown
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOpen]);

  const handleToggleBrowserNotifications = async () => {
    if (browserPermission !== "granted") {
      const granted = await requestBrowserNotificationPermission();
      setBrowserPermission(getBrowserNotificationPermission());
      setBrowserAlertsEnabled(granted);
    } else {
      const next = !browserAlertsEnabled;
      setBrowserNotificationPreference(next);
      setBrowserAlertsEnabled(next);
      if (next) {
        sendBrowserNotification("Browser Alerts Active", {
          body: "Desktop fee demand notifications are enabled.",
        });
      }
    }
  };

  const handleMarkAsRead = async (id: number) => {
    try {
      await markNotificationAsReadServer({ data: { id } });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {}
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsAsReadServer();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {}
  };

  const handleItemClick = (n: NotificationItem) => {
    if (!n.isRead) {
      handleMarkAsRead(n.id);
    }
    setIsOpen(false);
    if (n.link) {
      navigate({ to: n.link as any });
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMsg.trim()) return;
    setIsSending(true);
    try {
      const link = broadcastCollege.trim() ? `/college/${broadcastCollege.trim()}` : "/";
      await createNotificationServer({
        data: {
          collegeCode: broadcastCollege.trim() || null,
          title: broadcastTitle.trim(),
          message: broadcastMsg.trim(),
          category: broadcastCategory,
          link,
        },
      });

      sendBrowserNotification(broadcastTitle.trim(), {
        body: broadcastMsg.trim(),
        url: link,
      });

      setBroadcastTitle("");
      setBroadcastMsg("");
      setBroadcastCollege("");
      setShowBroadcastModal(false);
      await fetchNotifications(false);
    } catch (err: any) {
      alert("Failed to emit notice: " + (err.message || "Unauthorized"));
    } finally {
      setIsSending(false);
    }
  };

  const getCategoryBadge = (cat: NotificationCategory) => {
    switch (cat) {
      case "FEE_DEMAND":
        return {
          icon: <DollarSign className="h-3 w-3 text-amber-600" />,
          bg: "bg-amber-50 text-amber-700 border-amber-200",
          label: "Fee Demand",
        };
      case "PAYMENT":
        return {
          icon: <Check className="h-3 w-3 text-emerald-600" />,
          bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
          label: "Payment",
        };
      case "CIRCULAR":
        return {
          icon: <FileText className="h-3 w-3 text-blue-600" />,
          bg: "bg-blue-50 text-blue-700 border-blue-200",
          label: "Circular",
        };
      default:
        return {
          icon: <AlertTriangle className="h-3 w-3 text-indigo-600" />,
          bg: "bg-indigo-50 text-indigo-700 border-indigo-200",
          label: "Notice",
        };
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      {/* Bell Icon Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-white text-slate-700 shadow-xs hover:bg-blue-50 hover:text-blue-700 transition cursor-pointer"
        title="Institutional Notifications & Browser Alerts"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-xs animate-pulse">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Floating Notifications Popover */}
      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 sm:w-96 overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-2xl shadow-blue-900/15 animate-in fade-in zoom-in-95 duration-150">
          
          {/* Header */}
          <div className="border-b border-blue-100 bg-gradient-to-r from-blue-900 via-blue-800 to-blue-900 px-4 py-3 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-sky-300" />
                <span className="text-sm font-bold">Portal Notifications</span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-extrabold text-sky-200">
                    {unreadCount} new
                  </span>
                )}
              </div>
              
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-blue-200 hover:bg-white/10 hover:text-white transition cursor-pointer"
                    title="Mark all notifications as read"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Mark all read</span>
                  </button>
                )}
                <button
                  onClick={() => setIsOpen(false)}
                  className="rounded-md p-1 text-blue-200 hover:bg-white/10 hover:text-white transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Browser Desktop Notification Quick Bar */}
            <div className="mt-2.5 flex items-center justify-between rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] backdrop-blur-xs">
              <div className="flex items-center gap-1.5">
                {browserAlertsEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                )}
                <span className="text-blue-100">
                  {browserPermission === "granted"
                    ? (browserAlertsEnabled ? "Desktop alerts enabled" : "Desktop alerts paused")
                    : (browserPermission === "denied" ? "Browser alerts blocked" : "Get desktop popups")}
                </span>
              </div>
              <button
                onClick={handleToggleBrowserNotifications}
                className="font-bold underline text-white hover:text-sky-200 transition cursor-pointer"
              >
                {browserPermission === "granted"
                  ? (browserAlertsEnabled ? "Mute" : "Enable")
                  : "Allow alerts"}
              </button>
            </div>
          </div>

          {/* Super Admin Notice Dispatch Button */}
          {user?.role === "SUPER_ADMIN" && (
            <div className="border-b border-blue-100 bg-blue-50/70 px-4 py-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-blue-900">Issue Demand Alert:</span>
              <button
                onClick={() => setShowBroadcastModal(true)}
                className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer"
              >
                <PlusCircle className="h-3 w-3" />
                <span>New Fee Alert</span>
              </button>
            </div>
          )}

          {/* Notification Items List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-blue-50">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                <Bell className="mx-auto h-7 w-7 text-slate-300 mb-2" />
                <p className="font-semibold text-slate-700">No Notifications</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  You're all caught up! New fee alerts will appear here and on your desktop.
                </p>
              </div>
            ) : (
              notifications.map((n) => {
                const badge = getCategoryBadge(n.category);
                return (
                  <div
                    key={n.id}
                    onClick={() => handleItemClick(n)}
                    className={`p-3.5 transition cursor-pointer hover:bg-blue-50/60 relative ${
                      !n.isRead ? "bg-blue-50/25" : "bg-white"
                    }`}
                  >
                    {!n.isRead && (
                      <span className="absolute left-1.5 top-4 h-2 w-2 rounded-full bg-blue-600" />
                    )}

                    <div className="pl-2">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${badge.bg}`}
                          >
                            {badge.icon}
                            <span>{badge.label}</span>
                          </span>

                          {n.collegeCode && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold font-mono text-slate-700">
                              {n.collegeCode}
                            </span>
                          )}
                        </div>

                        <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1 shrink-0">
                          <Clock className="h-2.5 w-2.5" />
                          {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                        </span>
                      </div>

                      <h4 className="text-xs font-bold text-slate-900 leading-snug">
                        {n.title}
                      </h4>
                      <p className="mt-1 text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                        {n.message}
                      </p>

                      {n.link && (
                        <div className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-blue-600 hover:underline">
                          <span>View Statement / Details</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-blue-50 bg-slate-50 px-4 py-2.5 text-center text-[10px] text-slate-500 flex items-center justify-between">
            <span>Official JNTU GV Alert System</span>
            <span className="text-blue-700 font-semibold">Web Notifications Active</span>
          </div>
        </div>
      )}

      {/* Broadcast / New Notice Modal (for Super Admin) */}
      {showBroadcastModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-blue-100 bg-gradient-to-r from-blue-900 to-blue-800 px-6 py-4 text-white">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-sky-300" />
                <h3 className="text-base font-bold text-white">Issue Fee / Demand Alert</h3>
              </div>
              <button
                onClick={() => setShowBroadcastModal(false)}
                className="rounded-lg p-1 text-blue-200 hover:bg-white/10 hover:text-white transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSendBroadcast} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Target College Code (Leave empty for All Colleges)
                </label>
                <input
                  type="text"
                  value={broadcastCollege}
                  onChange={(e) => setBroadcastCollege(e.target.value)}
                  placeholder="e.g. JNTUV-003 or 02 (blank = all institutions)"
                  className="w-full rounded-xl border border-blue-200 bg-white py-2 px-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Notice Category
                </label>
                <select
                  value={broadcastCategory}
                  onChange={(e) => setBroadcastCategory(e.target.value as NotificationCategory)}
                  className="w-full rounded-xl border border-blue-200 bg-white py-2 px-3 text-xs text-slate-900 outline-none transition focus:border-blue-600"
                >
                  <option value="FEE_DEMAND">Fee Demand Notice (Urgent Dues)</option>
                  <option value="CIRCULAR">University Official Circular</option>
                  <option value="PAYMENT">Payment Reconciliation Alert</option>
                  <option value="ALERT">General Compliance Notice</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Alert Title *
                </label>
                <input
                  type="text"
                  required
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="e.g. URGENT: Outstanding UCS Fee Dues AY 2025-26"
                  className="w-full rounded-xl border border-blue-200 bg-white py-2 px-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Alert Message *
                </label>
                <textarea
                  required
                  rows={3}
                  value={broadcastMsg}
                  onChange={(e) => setBroadcastMsg(e.target.value)}
                  placeholder="Detailed demand note or instructions to the institution..."
                  className="w-full rounded-xl border border-blue-200 bg-white py-2 px-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBroadcastModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSending}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition cursor-pointer disabled:opacity-70"
                >
                  {isSending ? "Publishing..." : "Publish & Notify Desktop"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

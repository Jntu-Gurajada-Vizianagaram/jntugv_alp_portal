// Browser Desktop Notification Helper (Web Notifications API)

const STORAGE_KEY = "jntugv-browser-notifications-enabled";

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function getBrowserNotificationPermission(): NotificationPermission | "unsupported" {
  if (!isBrowserNotificationSupported()) return "unsupported";
  return Notification.permission;
}

export function isBrowserNotificationEnabled(): boolean {
  if (!isBrowserNotificationSupported()) return false;
  if (Notification.permission !== "granted") return false;
  const pref = localStorage.getItem(STORAGE_KEY);
  return pref !== "false";
}

export async function requestBrowserNotificationPermission(): Promise<boolean> {
  if (!isBrowserNotificationSupported()) return false;
  try {
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      localStorage.setItem(STORAGE_KEY, "true");
      sendBrowserNotification("Notifications Enabled", {
        body: "You will now receive desktop alerts for JNTU GV fee demand notices and updates.",
      });
      return true;
    } else {
      localStorage.setItem(STORAGE_KEY, "false");
      return false;
    }
  } catch (err) {
    console.error("Error requesting browser notification permission:", err);
    return false;
  }
}

export function setBrowserNotificationPreference(enabled: boolean) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
}

// Gentle audio chime using HTML5 Web Audio API
function playChime() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    // Friendly dual-tone chord
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5

    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {}
}

export function sendBrowserNotification(
  title: string,
  options?: {
    body?: string;
    icon?: string;
    tag?: string;
    url?: string;
    silent?: boolean;
  }
) {
  if (!isBrowserNotificationSupported()) return;
  if (Notification.permission !== "granted") return;
  if (!isBrowserNotificationEnabled()) return;

  try {
    if (!options?.silent) {
      playChime();
    }

    const notif = new Notification(title, {
      body: options?.body || "JNTU GV Academic Ledger Portal Update",
      icon: options?.icon || "/logo.jpg",
      badge: "/logo.jpg",
      tag: options?.tag,
    });

    notif.onclick = () => {
      window.focus();
      if (options?.url) {
        window.location.href = options.url;
      }
      notif.close();
    };
  } catch (err) {
    console.error("Failed to trigger browser desktop notification:", err);
  }
}

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Wrench, Mail, Phone } from "lucide-react";

import appCss from "../styles.css?url";
import { Toaster } from "sonner";
import { PortalLoader } from "@/components/PortalLoader";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { useAuth } from "@/lib/authStore";
import { SITE_NAME, SITE_URL, SEO_KEYWORDS, UNIVERSITY_NAME, absoluteUrl, jsonLd, pageSeo } from "@/lib/seo";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: any; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => {
    const seo = pageSeo({ title: `${SITE_NAME} | JNTU-GV Vizianagaram`, path: "/" });
    return {
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      ...seo.meta,
      { name: "keywords", content: SEO_KEYWORDS },
      { name: "author", content: `${UNIVERSITY_NAME} (JNTU-GV)` },
      { name: "application-name", content: SITE_NAME },
      { name: "theme-color", content: "#172554" },
      { name: "geo.region", content: "IN-AP" },
      { name: "geo.placename", content: "Vizianagaram" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: `${SITE_NAME} — JNTU-GV` },
      { property: "og:locale", content: "en_IN" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    scripts: [
      jsonLd([
        {
          "@context": "https://schema.org",
          "@type": "CollegeOrUniversity",
          "@id": "https://jntugv.edu.in/#university",
          name: UNIVERSITY_NAME,
          alternateName: ["JNTUGV", "JNTU-GV", "JNTU GV", "JNTU Gurajada Vizianagaram", "JNTU Vizianagaram"],
          url: "https://jntugv.edu.in",
          logo: absoluteUrl("/logo.jpg"),
          image: absoluteUrl("/og-image.jpg"),
          address: { "@type": "PostalAddress", addressLocality: "Vizianagaram", addressRegion: "Andhra Pradesh", addressCountry: "IN" },
        },
        {
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: SITE_NAME,
          alternateName: ["ALP JNTUGV", "JNTUGV Academic Ledger Portal"],
          ...(SITE_URL ? { url: SITE_URL } : {}),
          inLanguage: "en-IN",
          publisher: { "@id": "https://jntugv.edu.in/#university" },
        },
      ]),
    ],
    links: [
      // No canonical here: links aren't de-duplicated, so each page sets its own via pageSeo().
      { rel: "apple-touch-icon", href: "/logo.jpg" },
      {
        rel: "icon",
        type: "image/jpeg",
        href: "/logo.jpg",
      },
      {
        rel: "preconnect",
        href: "https://fonts.googleapis.com",
      },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  pendingComponent: () => <PortalLoader message="Loading Academic Ledger Portal (ALP)..." />,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// Set to false (or set VITE_MAINTENANCE_MODE=false) when ready to bring the portal back online.
const MAINTENANCE_MODE = import.meta.env.VITE_MAINTENANCE_MODE !== "false";

function MaintenancePage() {
  return (
    <div className="flex min-h-[calc(100vh-45px)] flex-col items-center justify-center px-4 py-12 text-slate-900">
      <div className="w-full max-w-lg rounded-2xl border border-blue-100 bg-white p-8 text-center shadow-xl shadow-blue-950/5">
        <div className="mx-auto mb-5 flex items-center justify-center gap-3">
          <img
            src="/logo.jpg"
            alt="JNTU-GV Logo"
            className="h-14 w-14 rounded-xl border border-blue-100 object-cover shadow-xs"
          />
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
          <Wrench className="h-3.5 w-3.5 text-amber-600" />
          Scheduled Maintenance
        </span>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Website Under Maintenance
        </h1>

        <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-blue-700">
          {SITE_NAME} · {UNIVERSITY_NAME}
        </p>

        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          The portal is currently under maintenance while we complete system updates.
          We will inform you as soon as the portal is back up and running.
        </p>

        <div className="mt-6 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600 space-y-1.5">
          <p className="font-semibold text-slate-700">For urgent queries, please contact:</p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-0.5">
            <a
              href="mailto:admin@jntugv.edu.in"
              className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline"
            >
              <Mail className="h-3.5 w-3.5" /> admin@jntugv.edu.in
            </a>
            <a
              href="tel:+919392995909"
              className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline"
            >
              <Phone className="h-3.5 w-3.5" /> 9392995909
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const { user } = useAuth();

  // Loader data is cached (staleTime 5 min) and fee visibility depends on who is signed in,
  // so drop it on login/logout — otherwise fees stay on screen after logout.
  useEffect(() => {
    const refresh = () => router.invalidate();
    window.addEventListener("auth-change", refresh);
    return () => window.removeEventListener("auth-change", refresh);
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      <div 
        className="pointer-events-none fixed inset-0 z-[-1] overflow-hidden"
        style={{
          background: "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(37, 99, 235, 0.12), transparent 70%), #f8fafc",
        }}
      >
        <div 
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: "radial-gradient(#1e40af 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
      </div>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      {MAINTENANCE_MODE ? <MaintenancePage /> : <Outlet />}
      <div className="border-t border-blue-100 bg-white py-3 text-center text-xs text-slate-500">
        Developed by{" "}
        {[
          ["Likhith", "https://www.linkedin.com/in/likhithmankala/"],
          ["Pravallika", ""], // TODO: LinkedIn URL
          ["Asma", ""], // TODO: LinkedIn URL
        ].map(([name, url], i, all) => (
          <span key={name}>
            {url ? (
              <a className="font-semibold text-blue-700 hover:underline" href={url} target="_blank" rel="noreferrer">{name}</a>
            ) : (
              <span className="font-semibold text-slate-700">{name}</span>
            )}
            {i < all.length - 2 ? ", " : i === all.length - 2 ? " and " : ""}
          </span>
        ))}
      </div>
      {!MAINTENANCE_MODE && user?.mustChangePassword && <ChangePasswordModal isOpen forced onClose={() => {}} />}
      <Toaster position="top-right" richColors />
    </QueryClientProvider>
  );
}

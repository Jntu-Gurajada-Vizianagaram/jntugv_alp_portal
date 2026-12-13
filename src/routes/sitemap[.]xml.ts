import { createFileRoute } from "@tanstack/react-router";
import { SITE_URL } from "@/lib/seo";

// Dynamic sitemap: every public page plus one entry per college, so search engines index each college page.
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { sql } = await import("@/lib/db");
        const origin = SITE_URL || new URL(request.url).origin;
        const colleges = await sql`SELECT code FROM colleges ORDER BY code`;

        const paths = [
          ["/", "1.0"],
          ["/category/Engineering", "0.9"],
          ["/category/Pharmacy", "0.9"],
          ["/eoa", "0.7"],
          ["/help", "0.5"],
          ["/about", "0.4"],
          ...colleges.map((c) => [`/college/${encodeURIComponent(c.code)}`, "0.8"]),
        ];
        const body =
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          paths.map(([p, priority]) => `  <url><loc>${origin}${p}</loc><priority>${priority}</priority></url>`).join("\n") +
          `\n</urlset>\n`;

        return new Response(body, {
          headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});

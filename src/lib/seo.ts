// SEO helpers shared by route `head()` functions.
// Set VITE_SITE_URL (e.g. https://alp.jntugv.edu.in) in Vercel so canonical links and
// social-preview images use absolute URLs, which search engines and WhatsApp/LinkedIn require.

export const SITE_NAME = "Academic Ledger Portal (ALP)";
export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? "").replace(/\/+$/, "");
export const UNIVERSITY_NAME = "Jawaharlal Nehru Technological University Gurajada Vizianagaram";

export const DEFAULT_DESCRIPTION =
  "Official Academic Ledger Portal (ALP) of JNTU-GV (JNTU Gurajada Vizianagaram). Browse JNTUGV affiliated engineering and pharmacy colleges, approved branch intakes, AICTE Extension of Approval (EoA) records, and University Common Services (UCS) and affiliation fees.";

export const SEO_KEYWORDS = [
  "JNTUGV",
  "JNTU GV",
  "JNTU-GV",
  "JNTU Gurajada Vizianagaram",
  "JNTU Vizianagaram",
  UNIVERSITY_NAME,
  "Academic Ledger Portal",
  "ALP JNTUGV",
  "JNTUGV affiliated colleges",
  "JNTUGV engineering colleges",
  "JNTUGV pharmacy colleges",
  "JNTUGV college list",
  "JNTUGV intake",
  "AICTE EoA",
  "UCS fee",
  "affiliation fee",
  "Vizianagaram",
  "Andhra Pradesh",
].join(", ");

export const absoluteUrl = (path: string) => `${SITE_URL}${path}`;

type PageSeo = {
  title: string;
  description?: string;
  path: string;
  noindex?: boolean;
  image?: string;
  imageAlt?: string;
};

/** Title, description, Open Graph, Twitter card, robots and canonical for one page. Child routes override the root defaults. */
export function pageSeo({
  title,
  description = DEFAULT_DESCRIPTION,
  path,
  noindex = false,
  image = "/og-image.jpg",
  imageAlt = "JNTU-GV Vizianagaram campus main building",
}: PageSeo) {
  const url = absoluteUrl(path);
  const img = absoluteUrl(image);
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { property: "og:image", content: img },
      { property: "og:image:alt", content: imageAlt },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: img },
    ],
    links: SITE_URL && !noindex ? [{ rel: "canonical", href: url }] : [],
  };
}

export const jsonLd = (data: unknown) => ({ type: "application/ld+json", children: JSON.stringify(data) });

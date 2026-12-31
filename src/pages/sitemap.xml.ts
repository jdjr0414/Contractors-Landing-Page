import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { site } from "../data/site";

export const prerender = true;

// Last real content change of src/pages/contractor-working-capital-calculator.astro (git log).
const CALCULATOR_LASTMOD = "2026-06-23";

/** Normalize path to trailing slash (site uses trailingSlash: "always") */
function toTrailingSlash(path: string): string {
  if (path === "/") return "/";
  return path.endsWith("/") ? path : `${path}/`;
}

export const GET: APIRoute = async () => {
  const pages = await getCollection("pages");
  const blogPosts = await getCollection("blog");
  const now = new Date().toISOString().split("T")[0];
  const day = (d?: Date) => d?.toISOString().split("T")[0];
  // lastmod = real content-change date, never the build date (a lastmod that moves on every
  // deploy teaches Google to ignore it). Hubs take their newest child's date.
  const newestBlog = blogPosts.map((p) => day(p.data.dateModified ?? p.data.pubDate)!).sort().pop();
  const newestPage = pages.map((p) => day(p.data.dateModified)).filter(Boolean).sort().pop();

  type UrlEntry = { path: string; lastmod?: string; priority?: number; changefreq?: string };
  const urlEntries: UrlEntry[] = [
    { path: "/", lastmod: [newestBlog, newestPage].filter(Boolean).sort().pop(), priority: 1.0, changefreq: "weekly" },
    { path: "/blog/", lastmod: newestBlog, priority: 0.9, changefreq: "weekly" },
    { path: "/contractor-working-capital-calculator/", lastmod: CALCULATOR_LASTMOD, priority: 0.8, changefreq: "monthly" }
  ];

  // Geo state + Colorado city pages (0-volume "contractor financing <state>" targets)
  // were consolidated into /construction-financing on 2026-07-13 and 301-redirected,
  // so they are no longer emitted here.

  for (const p of pages) {
    if (p.slug === "home") continue;
    // Pages whose canonical points at another page are not indexable themselves: keep them out
    // of the sitemap (Google: list only canonical URLs). The pages stay live and keep their canonical.
    if (p.data.canonicalPointsTo) continue;
    // noindex pages stay live for visitors but are not listed for search engines.
    if (p.data.noindex) continue;
    const lastmod = p.data.dateModified?.toISOString().split("T")[0] ?? now;
    const changefreq = ["faq", "about", "contact"].includes(p.slug) ? "monthly" : "weekly";
    urlEntries.push({ path: toTrailingSlash(p.data.canonicalPath), lastmod, priority: 0.7, changefreq });
  }

  for (const p of blogPosts) {
    const lastmod = (p.data.dateModified ?? p.data.pubDate).toISOString().split("T")[0];
    urlEntries.push({ path: toTrailingSlash(p.data.canonicalPath), lastmod, priority: 0.8, changefreq: "monthly" });
  }

  const seen = new Set<string>();
  const urls = urlEntries
    .filter((e) => {
      if (seen.has(e.path)) return false;
      seen.add(e.path);
      return true;
    })
    .map(
      (e) =>
        `<url><loc>${new URL(e.path, site.domain).toString()}</loc>` +
        (e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : "") +
        (e.changefreq ? `<changefreq>${e.changefreq}</changefreq>` : "") +
        (e.priority != null ? `<priority>${e.priority}</priority>` : "") +
        `</url>`
    )
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8"
    }
  });
};

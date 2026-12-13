// CCG-F001 (2026-12-11): post-build. The site uses trailingSlash: "always", so /x 308-redirects
// to /x/. Most internal links were written without the slash (about 16K of 19K), so every click and
// crawl went through a redirect. This rewrites href="/x" (and the absolute form) to "/x/" only when
// dist/x/index.html exists. Query strings and #fragments are kept. Visible content is unchanged.
import fs from "node:fs";
import path from "node:path";

const DIST = path.resolve("dist");
const SITE = "https://contractorcapitalguide.com";
let files = 0, changed = 0;

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".html")) fix(p);
  }
}

function fix(file) {
  const src = fs.readFileSync(file, "utf8");
  const out = src.replace(/href="((?:https:\/\/contractorcapitalguide\.com)?)(\/[^"#?]*?)([?#][^"]*)?"/g, (m, abs, p, rest = "") => {
    if (p === "/" || p.endsWith("/") || /\.[a-z0-9]+$/i.test(p)) return m;
    if (!fs.existsSync(path.join(DIST, p, "index.html"))) return m;
    changed++;
    return `href="${abs}${p}/${rest}"`;
  });
  if (out !== src) { fs.writeFileSync(file, out); files++; }
}

walk(DIST);
console.log(`[fix-internal-link-slashes] ${changed} links in ${files} files now point at the final (trailing-slash) URL`);

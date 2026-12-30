// Puts everything a page needs inside its own HTML: shared styles, shared scripts and the tool's own code, made smaller.
// Each page also gets a list of the exact scripts it may run (a Content-Security-Policy line with their fingerprints).
//   NODE_PATH=FOLDER/node_modules node pack.mjs SITE            pack every page again after any change
//   NODE_PATH=FOLDER/node_modules node pack.mjs SITE --check    change nothing, exit 1 if a page is out of date
// Needs the esbuild package, installed outside the repository. The files under tools/kit/, ep/, f/, line.js, reach.js, codes.*,
// visits.js and each tool.js stay the source: edit those, never the packed copy in a page.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { join, resolve, dirname } from "node:path";

const { transformSync } = createRequire(import.meta.url)("esbuild");
const root = resolve(process.argv[2] || ""), check = process.argv.includes("--check");
if (!existsSync(join(root, "sitemap.xml"))) { console.log("Give the path of a checkout of the site branch."); process.exit(2); }

// Left alone: the contest page, the pages that only forward, the page Google asks for, and the copies people download.
const SKIP = [/^momo\//, /^google/, /^tools\/[^/]+\/(?!index\.html$)[^/]+\.html$/];
const FONT = [[/family=Barlow/, ["/f/plex.css"]], [/family=Manrope/, ["/f/manrope.css"]], [/JetBrains/, ["/f/archivo.css", "/f/jetbrains-mono.css"]], [/family=Archivo/, ["/f/archivo.css"]]];
const KEEP = /xlsx-/;                       // the spreadsheet reader is 950 kB: it stays a file and loads when it is needed
const cache = new Map();
const small = (path) => {
  if (!cache.has(path)) {
    const css = path.endsWith(".css");
    cache.set(path, transformSync(readFileSync(path, "utf8"), { loader: css ? "css" : "js", minify: true, legalComments: "none", target: "esnext" }).code.trim().replace(/<!--/g, "<\\!--"));
  }
  return cache.get(path);
};
const sha = (s) => "'sha256-" + createHash("sha256").update(s, "utf8").digest("base64") + "'";
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
const RULES = '<script type="speculationrules">{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/*.*"}}]},"eagerness":"conservative"}]}</script>';

function pack(rel, html) {
  const from = (src) => (src[0] === "/" ? join(root, src) : join(root, dirname(rel), src));
  const style = (src) => `<style data-from="${src}">${small(from(src))}</style>`;

  // Work on the markup only: the text of the page's own scripts is put aside and comes back unchanged
  const kept = [];
  html = html.replace(/(<script\b(?![^>]*data-from)[^>]*>)([\s\S]*?)(<\/script>)/g, (tag, a, body, z) => (body.trim() ? a + "\u0001" + (kept.push(body) - 1) + "\u0001" + z : tag));
  html = html.replace(/(<script\b[^>]*data-from[^>]*>)[\s\S]*?(<\/script>)/g, "$1$2");

  // Fonts: our own files in place of Google's
  html = html.replace(/<link\b[^>]*rel="preconnect"[^>]*fonts\.g[^>]*>\s*/g, "");
  html = html.replace(/<link\b[^>]*href="(https:\/\/fonts\.googleapis\.com\/[^"]+)"[^>]*>/g, (tag, href) => {
    const css = (FONT.find(([re]) => re.test(href)) || [])[1];
    if (!css) throw new Error(rel + ": no own copy of " + href);
    return css.concat(/data-type="cond"/.test(html) ? ["/f/archivo-narrow.css"] : []).map(style).join("");
  });

  // Styles, in the place of their link
  html = html.replace(/<link\b(?=[^>]*rel="stylesheet")[^>]*href="(?!https?:)([^"]+)"[^>]*>/g, (tag, src) => style(src));
  html = html.replace(/<style data-from="([^"]+)">[\s\S]*?<\/style>/g, (tag, src) => style(src));

  // Scripts that waited for the page (defer) go to its end, in the same order
  const late = [];
  html = html.replace(/[ \t]*<script\b([^>]*)\bsrc="(?!https?:)([^"]+)"([^>]*)><\/script>\n?/g, (tag, a, src, b) => {
    if (KEEP.test(src)) return tag;
    if (!/\bdefer\b/.test(a + b)) return `<script data-from="${src}"></script>\n`;
    late.push(`<script data-from="${src}"${(" " + (a + b).replace(/\bdefer\b/, "").trim()).trimEnd()}></script>`);
    return "";
  });
  if (late.length) html = html.replace(/<\/body>(?![\s\S]*<\/body>)/, () => late.join("\n") + "\n</body>");
  // The next page starts to load when a finger or the mouse button goes down
  html = html.replace(/<script type="speculationrules">[\s\S]*?<\/script>\n?/, "").replace(/<\/body>(?![\s\S]*<\/body>)/, () => RULES + "\n</body>");

  // Fonts used at the top of the page are asked for at once
  html = html.replace(/<link rel="preload" as="font"[^>]*>/g, "");
  const want = [...html.matchAll(/<style data-from="\/f\/(archivo|archivo-narrow)\.css">[\s\S]*?url\(([^)]+\.woff2)\)/g)].map((m) => m[2]);

  // Only the scripts written in this page may run
  html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, "").replace(/<meta charset="?utf-8"?\s*\/?>/i, (m) => m + "\u0002");
  html = html.replace(/<script data-from="([^"]+)"([^>]*)>\s*<\/script>/g, (tag, src, more) => `<script data-from="${src}"${more}>${small(from(src))}</script>`);
  html = html.replace(/\u0001(\d+)\u0001/g, (tag, n) => kept[n]);
  const marks = [...html.matchAll(SCRIPT)].filter(([, a]) => !/\bsrc=/.test(a) && !/type="application\/(ld\+)?json"/.test(a)).map(([, , body]) => sha(body));
  const csp = `<meta http-equiv="Content-Security-Policy" content="worker-src 'self' blob:; script-src 'self' ${[...new Set(marks)].join(" ")}">`;
  return html.replace("\u0002", () => csp + want.map((u) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="${u}">`).join(""));
}

const pages = readdirSync(root, { recursive: true }).map((p) => p.split("\\").join("/")).filter((p) => p.endsWith(".html") && !p.startsWith(".git"));
let changed = 0, same = 0, skipped = 0;
for (const rel of pages.sort()) {
  const old = readFileSync(join(root, rel), "utf8");
  if (SKIP.some((re) => re.test(rel)) || !/<\/body>/.test(old) || !/<meta charset/i.test(old) || /http-equiv="refresh"/.test(old)) { skipped++; continue; }
  const now = pack(rel, old);
  if (now === old) { same++; continue; }
  changed++;
  if (check) { if (changed < 11) console.log("out of date:", rel); } else writeFileSync(join(root, rel), now);
}
console.log(`${check ? "CHECK" : "PACKED"}: ${changed} ${check ? "out of date" : "written"}, ${same} already right, ${skipped} left alone`);
process.exit(check && changed ? 1 : 0);

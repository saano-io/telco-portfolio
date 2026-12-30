#!/usr/bin/env python3
"""Offline checks on a checkout of the `site` branch. Reads only; changes nothing.

  python3 -I check_site.py PATH_TO_SITE_CHECKOUT

Exit code 0 when every check passes, 1 when one fails.
"""
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from html import unescape
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

HOST = "saano-io.pages.dev"
BASE = f"https://{HOST}/"
SCRIPT = re.compile(r"<script\b([^>]*)>(.*?)</script>", re.S | re.I)
# Ways a page could send data out. The tools promise that the visitor's file stays in the browser.
# One call is known: the trial-code check, which sends a hash of the code, the tool and a time, never the file.
KNOWN = 'fetch(CFG.api.replace(/\\/+$/,"")+"/v1/event"'
SENDS = re.compile(r"\bfetch\s*\(|XMLHttpRequest|sendBeacon|new\s+WebSocket|new\s+EventSource|importScripts\s*\(")
SECRET = re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----|\bsk-[A-Za-z0-9_-]{20,}|\bgh[pousr]_[A-Za-z0-9]{30,}"
                    r"|\bgithub_pat_[A-Za-z0-9_]{30,}|\bAKIA[0-9A-Z]{16}\b|\bxox[abprs]-[A-Za-z0-9-]{10,}")


def main():
    if len(sys.argv) != 2 or not (Path(sys.argv[1]) / "sitemap.xml").is_file():
        sys.exit("Give the path of a checkout of the `site` branch (it holds sitemap.xml).")
    root = Path(sys.argv[1]).resolve()
    files = [p for p in root.rglob("*") if p.is_file() and ".git" not in p.relative_to(root).parts]
    pages = {p.relative_to(root).as_posix(): p.read_text(encoding="utf-8") for p in files if p.suffix == ".html"}
    rules = [line.split() for line in (root / "_redirects").read_text(encoding="utf-8").splitlines()
             if line.strip() and not line.startswith("#")]
    short = {r[0] for r in rules}
    routes = {"/" + p.relative_to(root / "functions").with_suffix("").as_posix()
              for p in (root / "functions").rglob("*.js")} if (root / "functions").is_dir() else set()
    failed = 0

    def exists(path):
        path = unquote(path)
        target = root / path.lstrip("/")
        return path in short or path in routes or target.is_file() or (target / "index.html").is_file()

    def report(name, count, problems):
        nonlocal failed
        problems = sorted(set(problems))
        failed += bool(problems)
        print(f"{'FAIL' if problems else 'ok  '} {name}: {count} checked, {len(problems)} wrong")
        for item in problems[:15]:
            print("      ", item)
        if len(problems) > 15:
            print("       and", len(problems) - 15, "more")

    count, wrong = 0, []
    for rel, text in pages.items():
        markup = SCRIPT.sub("", text)
        for url in re.findall(r'(?:href|src|poster|data-src)=["\']([^"\'<>]+)["\']', markup):
            url = unescape(url).strip()
            if re.match(r"(?!https?:)[a-z][a-z0-9+.-]*:", url, re.I) or "${" in url:
                continue
            part = urlsplit(urljoin(BASE + rel, url))
            if part.netloc == HOST:
                count += 1
                if not exists(part.path):
                    wrong.append(f"{rel} -> {url}")
    report("internal links", count, wrong)

    report("short addresses", len(rules), [" ".join(r) for r in rules
           if len(r) < 2 or not (r[1].startswith("http") or exists(urlsplit(r[1]).path))])

    listed = re.findall(r"<loc>([^<]+)</loc>", (root / "sitemap.xml").read_text(encoding="utf-8"))
    report("sitemap", len(listed), [u for u in listed if not u.startswith(BASE) or not exists(urlsplit(u).path)])

    count, wrong = 0, []
    for rel, text in pages.items():
        for body in re.findall(r"<script[^>]*ld\+json[^>]*>(.*?)</script>", text, re.S):
            count += 1
            try:
                json.loads(body)
            except ValueError as error:
                wrong.append(f"{rel}: {error}")
    report("structured data", count, wrong)

    wrong = []
    for url in listed:
        rel = urlsplit(url).path.lstrip("/")
        rel = rel + "index.html" if rel == "" or rel.endswith("/") else rel
        text = pages.get(rel)
        if text is None:
            continue
        if not re.search(r"<title>[^<]{5,}</title>", text):
            wrong.append(f"{rel}: no title")
        if not re.search(r'<meta name="description" content="[^"]{20,}', text):
            wrong.append(f"{rel}: no description")
        found = re.search(r'<link rel="canonical" href="([^"]+)"', text)
        if found and found[1] != url and found[1] not in listed:  # a page may name another listed page as the main one
            wrong.append(f"{rel}: canonical is {found[1]}")
    report("title, description and canonical of listed pages", len(listed), wrong)

    tools = {rel: text for rel, text in pages.items() if rel.startswith("tools/")}
    # Scripts packed into a page (data-from) are copies of files checked just below; the visit counter is read by hand
    wrong = [f"{rel}: {hit.group(0).strip()}" for rel, text in tools.items()
             for attrs, body in SCRIPT.findall(text) if "data-from=" not in attrs for hit in SENDS.finditer(body.replace(KNOWN, ""))]
    code = [p for p in files if p.suffix == ".js" and p.relative_to(root).parts[0] == "tools"]  # the shared kit and each tool.js
    wrong += [f"{p.relative_to(root).as_posix()}: {hit.group(0).strip()}" for p in code for hit in SENDS.finditer(p.read_text(encoding="utf-8"))]
    report("tool pages and their scripts that could send data out", len(tools) + len(code), wrong)

    wrong = []
    for rel, text in pages.items():
        for attrs, _ in SCRIPT.findall(text):
            src = re.search(r'\bsrc=["\']([^"\']+)', attrs)
            if src and urlsplit(urljoin(BASE + rel, unescape(src[1]))).netloc != HOST:
                wrong.append(f"{rel}: {src[1]}")
    report("pages that load a script from another site", len(pages), wrong)

    # Each page lists the fingerprints of the scripts it may run. A script without one would be refused by the browser.
    count, wrong = 0, []
    for rel, text in pages.items():
        policy = re.search(r'<meta http-equiv="Content-Security-Policy" content="worker-src \'self\' blob:; script-src \'self\'([^"]*)">', text)
        if not policy:
            continue
        for attrs, body in SCRIPT.findall(text):
            if re.search(r"\bsrc=", attrs) or "json" in attrs:
                continue
            count += 1
            if "'sha256-" + base64.b64encode(hashlib.sha256(body.encode()).digest()).decode() + "'" not in policy[1]:
                wrong.append(f"{rel}: a script is not on the page's own list. Run scripts/pack.mjs")
    report("scripts on their page's own list", count, wrong)

    outside = [f"{rel}: {hit}" for rel, text in pages.items() if not rel.startswith("momo/")
               for hit in re.findall(r"https://fonts\.(?:googleapis|gstatic)\.com", SCRIPT.sub("", text))]
    report("pages that load fonts from another company", len(pages), outside)

    pack = Path(__file__).resolve().parents[3] / "scripts/pack.mjs"
    done = subprocess.run(["node", str(pack), str(root), "--check"], capture_output=True, text=True) if shutil.which("node") and os.environ.get("NODE_PATH") else None
    if done is None or "Cannot find module" in done.stderr:
        print("skip packed pages: set NODE_PATH to a folder with esbuild, so this was NOT checked")
    else:
        report("packed pages that match their sources", len(pages), [line for line in done.stdout.splitlines() if line.startswith("out of date")] or ([] if done.returncode == 0 else [done.stderr[:200]]))

    headers = (root / "_headers").read_text(encoding="utf-8").lower() if (root / "_headers").is_file() else ""
    needed = ["content-security-policy:", "x-frame-options:", "x-content-type-options:", "referrer-policy:", "permissions-policy:"]
    report("response headers", len(needed), [f"_headers has no {name}" for name in needed if name not in headers])

    # A tool may show or save what a visitor's file holds only through the shared filters. docs/SECURITY.md says how.
    first = next((line.strip() for line in headers.splitlines() if line.strip() and not line.startswith("#")), "")
    wrong = [] if first == "/*" and not re.search(r"^\s+!", headers, re.M) else ["_headers must send its lines with every address (/*), and take none off"]
    kit = (root / "tools/kit/kit.js").read_text(encoding="utf-8")
    wrong += [f"tools/kit/kit.js: no {name}" for name in ("TK.safeHtml = ", '"safeHTML"', "TK.csv.plain(", "TK.zip.drain(", "larger than 512 MB") if name not in kit]
    guarded = 0
    for rel, text in tools.items():
        guarded += 1
        if not rel.endswith("/index.html") and rel != "tools/index.html" and "Content-Security-Policy" not in text[:1500]:
            wrong.append(f"{rel}: a page people download must carry its own Content-Security-Policy, high in the head")
        own = SCRIPT.sub(lambda m: "" if "data-from=" in m[1] else m[0], text)
        if "/tools/kit/kit.js" in text or not re.search(r"FileReader|\.arrayBuffer\(\)|\.files\b", own):
            continue
        if "U.pick=function" in text:
            good = "rep.appendChild(U.safe(H))" in text and "rep.innerHTML=" not in text and "f.size>" in text
        elif "function safe(h)" in text:
            good = "appendChild(safe(H))" in text and ".innerHTML=H" not in text and "f.size>" in text
        else:
            good = "XLSX.read(capBook(" in text and "size>CAP" in text and ("join(\",\")" not in text or "csvText(" in text)
        if not good:
            wrong.append(f"{rel}: opens a file without the shared filters and size limit")
    for p in root.glob("tools/*/tool.js"):
        guarded += 1
        # kpi-dashboard draws a table from text it escapes itself
        if p.parent.name != "kpi-dashboard" and re.search(r"\.innerHTML\s*\+?=(?!\s*\"\")|insertAdjacentHTML|document\.write", p.read_text(encoding="utf-8")):
            wrong.append(f"{p.relative_to(root).as_posix()}: use el.safeHTML or TK.h, not innerHTML")
    report("tools without the shared filters and limits", guarded, wrong)

    wrong, texts = [], 0
    for p in files:
        if p.suffix.lower() in {".html", ".js", ".json", ".txt", ".md", ".toml", ".xml", ".yml", ".csv", ""}:
            texts += 1
            if SECRET.search(p.read_text(encoding="utf-8", errors="ignore")):
                wrong.append(p.relative_to(root).as_posix())
    report("files that look like they hold a key", texts, wrong)

    # Every page opens light unless the visitor chose dark. Pages that only forward to another page have no theme.
    themed = {rel: text for rel, text in pages.items() if "saano_theme" in text}
    wrong = [rel for rel, text in themed.items() if '<html lang="en" data-theme="light">' not in text[:300]
             or 'if(localStorage.getItem("saano_theme")==="dark")t="dark"' not in text]
    wrong += [rel for rel, text in pages.items() if rel not in themed and "data-theme" in text]
    report("pages that open in the light theme", len(themed), wrong)

    node = shutil.which("node")
    if not node:
        print("skip JavaScript syntax: Node.js is not installed, so this was NOT checked")
    else:
        count, wrong = 0, []
        with tempfile.TemporaryDirectory() as temp:
            for rel, text in pages.items():
                for number, (attrs, body) in enumerate(SCRIPT.findall(text)):
                    kind = re.search(r'type=["\']([^"\']+)', attrs)
                    kind = kind[1].lower() if kind else ""
                    if not body.strip() or " src=" in attrs or kind not in ("", "module", "text/javascript"):
                        continue
                    count += 1
                    name = Path(temp) / f"s{count}{'.mjs' if kind == 'module' else '.cjs'}"
                    name.write_text(body, encoding="utf-8")
                    if subprocess.run([node, "--check", name], capture_output=True).returncode:
                        wrong.append(f"{rel}: script {number + 1}")
            for p in files:
                if p.suffix == ".js":
                    count += 1
                    module = "functions" in p.relative_to(root).parts
                    name = Path(temp) / f"f{count}{'.mjs' if module else '.cjs'}"
                    name.write_bytes(p.read_bytes())
                    if subprocess.run([node, "--check", name], capture_output=True).returncode:
                        wrong.append(p.relative_to(root).as_posix())
        report("JavaScript syntax", count, wrong)

    print("\nRESULT:", "FAILED" if failed else "PASSED", f"({len(pages)} pages, {failed} checks failed)")
    print("Still to do by hand: open the changed page in a browser, run the tool's sample, look at phone width.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())

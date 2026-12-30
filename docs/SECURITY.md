# Security

## Who uses it and where it runs

Anyone on the internet, with no account. The pages are static files on Cloudflare Pages. One small function, `functions/visits.js`, adds to daily visit totals in a database. Nothing else runs on a server.

## What would hurt most

1. A visitor's file, or anything in it, leaving their browser.
2. Someone who shouldn't being able to change what the live site says.
3. A key, a trial code or a customer's name being published here. This repository is public, and its history is too.
4. The counter starting to hold something that points to a person.

## How to treat input

- Every file a visitor opens is untrusted. Show its contents as text or through the page's escaping helper, never as raw HTML, and stop cleanly on a broken or very large file.
- Markup made by a tool goes in with `el.safeHTML = ...` or `TK.h(..., { html })`, never `innerHTML`. The older one-page tools pass their result through `U.safe` or `safe`. A saved CSV goes through `TK.csv.plain` (or `csvText`), so no cell runs as a formula.
- A page people download carries its own Content-Security-Policy line, because `_headers` doesn't travel with it.
- `verify-site` fails on a tool page that misses any of these.
- Mask personal numbers (phone, subscriber, account) before they reach the screen or a saved report.
- The counter accepts only the names on its own lists. Keep it so.

## Rules

- A tool page sends nothing out, with one exception that is already there: the trial-code check, which carries a hash of the code, the tool and the time, never the file. The `verify-site` skill fails on any other call.
- Don't add trackers, session recording, fingerprinting, or a script from another site.
- Each page lists the fingerprints of its own scripts in its first lines, so text from a visitor's file can't run as a script even if a filter misses it. `scripts/pack.mjs` writes the list and `verify-site` checks it.
- `_headers` on `site` sets what a page may load and who may show it in a frame. A new outside source has to be listed there, so ask first. No `onclick=` and the like in the HTML: the headers block them. Attach events in the script.
- The spreadsheet reader is our own copy, `tools/kit/xlsx-0.20.3.full.min.js`, with its licence beside it. To update it, change the file name and the `integrity` value in the six download files.
- Never commit a key, a password or a working trial code, and never write down which organisation holds one.
- Pushing to `site` publishes at once, so it waits for the owner's yes.

## Accepted on purpose

- There is no login and no rate limit on the static pages. Don't add either.
- The episode player loads from youtube-nocookie.com, and only when a visitor presses Play. Nothing else comes from another company: the fonts are our own files. Don't add outside sources.
- Styles written in a page stay allowed (`style-src 'unsafe-inline'`), because the tools set widths and colours that way.

## Reporting a problem

Write to saanoainetworks@gmail.com.

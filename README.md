# Get Doc From URL (TraeDoc)

Scrape a webpage URL and export the main content as a Markdown document.

Includes:
- Web UI (paste URL → generate → download `.md`)
- CLI (`npm run scrape -- <url> --out file.md`)
- Better handling for WeChat articles (`mp.weixin.qq.com`) with optional Cookie support

## Requirements

- Node.js 18+ (Node 20+ recommended)

## Install

```bash
npm install
```

## Run (Web UI)

```bash
npm run dev
```

Open:
- http://localhost:3000/

Paste a URL, click **Generate Markdown**, then **Download .md**.

## Run (CLI)

```bash
npm run scrape -- https://example.com --out example.md
```

If `--out` is omitted, the output filename is derived from the page title.

## WeChat / mp.weixin.qq.com Notes

WeChat may sometimes return a verification page (e.g. “环境异常 / 去验证”), which blocks scraping.

When that happens:
1. Open the URL in your browser and complete the verification.
2. Copy the browser request `Cookie` header value.
3. Retry with a cookie:

```bash
npm run scrape -- "https://mp.weixin.qq.com/s/..." --cookie "PASTE_COOKIE_HERE" --out weixin.md
```

Or read cookie from a file:

```bash
npm run scrape -- "https://mp.weixin.qq.com/s/..." --cookie-file cookie.txt --out weixin.md
```

The Web UI also supports an optional Cookie input.

## Output Cleanup

For WeChat pages, the scraper removes common boilerplate text and tries to drop purely decorative WeChat-hosted image blocks that don’t add useful information.

## Scripts

```bash
npm run dev
npm run scrape -- <url> [--out <file>] [--cookie <cookie>] [--cookie-file <file>]
npm run lint
npm test
```

## Repo

- Remote: https://github.com/songyu-Ren/Get_Doc_from_URL.git


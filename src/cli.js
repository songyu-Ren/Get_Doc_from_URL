import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { scrapeToMarkdown } from "./scrape.js";

function usage() {
  const scriptPath = fileURLToPath(import.meta.url);
  const scriptName = path.basename(scriptPath);
  return [
    `Usage: node ${scriptName} <url> [--out <file>] [--cookie <cookie>] [--cookie-file <file>]`,
    "",
    "Examples:",
    `  node ${scriptName} https://example.com --out example.md`,
    `  npm run scrape -- https://example.com --out example.md`,
    `  node ${scriptName} https://mp.weixin.qq.com/s/... --cookie-file cookie.txt --out weixin.md`
  ].join("\n");
}

function parseArgs(argv) {
  const args = { url: null, out: null, cookie: null, cookieFile: null };
  const rest = argv.slice(2);

  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (!token) continue;

    if (!args.url && !token.startsWith("--")) {
      args.url = token;
      continue;
    }

    if (token === "--out") {
      const next = rest[i + 1];
      if (!next) throw new Error("Missing value for --out");
      args.out = next;
      i += 1;
      continue;
    }

    if (token === "--cookie") {
      const next = rest[i + 1];
      if (!next) throw new Error("Missing value for --cookie");
      args.cookie = next;
      i += 1;
      continue;
    }

    if (token === "--cookie-file") {
      const next = rest[i + 1];
      if (!next) throw new Error("Missing value for --cookie-file");
      args.cookieFile = next;
      i += 1;
      continue;
    }

    if (token === "--help" || token === "-h") {
      return { ...args, help: true };
    }

    throw new Error(`Unknown argument: ${token}`);
  }

  return args;
}

function slugify(text) {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug || "documentation";
}

async function main() {
  const args = parseArgs(process.argv);
  if (args.help) {
    process.stdout.write(`${usage()}\n`);
    process.exit(0);
  }

  if (!args.url) {
    process.stderr.write(`${usage()}\n`);
    process.exit(1);
  }

  const url = args.url;
  const cookie = args.cookieFile
    ? (await fs.readFile(path.resolve(process.cwd(), args.cookieFile), "utf8")).trim()
    : args.cookie;

  const { title, markdown } = await scrapeToMarkdown(url, cookie ? { cookie } : undefined);

  const outPath = args.out || `${slugify(title)}.md`;
  const absoluteOutPath = path.resolve(process.cwd(), outPath);
  await fs.writeFile(absoluteOutPath, markdown, "utf8");

  process.stdout.write(`Wrote ${absoluteOutPath}\n`);
}

main().catch((err) => {
  process.stderr.write(`${err?.message || String(err)}\n`);
  process.exit(1);
});

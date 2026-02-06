import express from "express";

import { scrapeToMarkdown } from "./scrape.js";

const app = express();

app.use(express.json({ limit: "1mb" }));

app.get("/health", (req, res) => {
  res.status(200).json({ ok: true });
});

app.get("/", (req, res) => {
  res.status(200).type("html").send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>TraeDoc</title>
    <style>
      body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial; margin: 24px; }
      form { display: grid; gap: 10px; max-width: 900px; }
      input[type="url"] { padding: 10px; font-size: 16px; width: 100%; }
      button { padding: 10px 12px; font-size: 16px; cursor: pointer; width: fit-content; }
      textarea { width: 100%; min-height: 420px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; padding: 12px; }
      .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
      .muted { color: #555; }
      .error { color: #b00020; white-space: pre-wrap; }
    </style>
  </head>
  <body>
    <h1>TraeDoc</h1>
    <p class="muted">Paste a URL, scrape the main content, and download Markdown documentation.</p>
    <form id="form">
      <label>
        URL
        <input id="url" name="url" type="url" placeholder="https://..." required />
      </label>
      <label>
        Cookie (optional, for sites like WeChat)
        <input id="cookie" name="cookie" type="text" placeholder="Paste Cookie header value here" />
      </label>
      <div class="row">
        <button id="run" type="submit">Generate Markdown</button>
        <button id="download" type="button" disabled>Download .md</button>
        <span id="status" class="muted"></span>
      </div>
      <div id="error" class="error"></div>
      <textarea id="output" placeholder="Markdown output will appear here..."></textarea>
    </form>
    <script>
      const form = document.getElementById("form");
      const urlInput = document.getElementById("url");
      const cookieInput = document.getElementById("cookie");
      const output = document.getElementById("output");
      const statusEl = document.getElementById("status");
      const errorEl = document.getElementById("error");
      const downloadBtn = document.getElementById("download");
      let lastTitle = "documentation";

      function setStatus(text) {
        statusEl.textContent = text || "";
      }

      function setError(text) {
        errorEl.textContent = text || "";
      }

      function slugify(text) {
        return (text || "documentation")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 80) || "documentation";
      }

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        setError("");
        setStatus("Scraping...");
        downloadBtn.disabled = true;
        output.value = "";

        try {
          const res = await fetch("/api/scrape", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ url: urlInput.value, cookie: cookieInput.value })
          });

          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || ("Request failed: " + res.status));

          lastTitle = data.title || "documentation";
          output.value = data.markdown || "";
          downloadBtn.disabled = !output.value;
          setStatus("Done");
        } catch (err) {
          setStatus("");
          setError(err && err.message ? err.message : String(err));
        }
      });

      downloadBtn.addEventListener("click", () => {
        const blob = new Blob([output.value || ""], { type: "text/markdown;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = slugify(lastTitle) + ".md";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 0);
      });
    </script>
  </body>
</html>`);
});

app.post("/api/scrape", async (req, res) => {
  try {
    const url = req.body?.url;
    if (typeof url !== "string" || !url.trim()) {
      res.status(400).json({ error: "Missing url" });
      return;
    }

    const parsedUrl = new URL(url);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      res.status(400).json({ error: "Only http/https URLs are supported" });
      return;
    }

    const cookie = req.body?.cookie;
    const cookieValue = typeof cookie === "string" ? cookie.trim() : "";
    if (cookieValue.length > 8000) {
      res.status(400).json({ error: "Cookie too large" });
      return;
    }

    const result = await scrapeToMarkdown(parsedUrl.toString(), cookieValue ? { cookie: cookieValue } : undefined);
    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ error: err?.message || String(err) });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  process.stdout.write(`TraeDoc running on http://localhost:${port}/\n`);
});

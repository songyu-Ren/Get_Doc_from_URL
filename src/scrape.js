import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";
import TurndownService from "turndown";

function normalizeWhitespace(text) {
  return text.replace(/\s+/g, " ").trim();
}

function absolutizeArticleHtml(articleHtml, baseUrl) {
  const dom = new JSDOM(articleHtml);
  const document = dom.window.document;

  for (const el of document.querySelectorAll("[href]")) {
    const href = el.getAttribute("href");
    if (!href) continue;
    try {
      el.setAttribute("href", new URL(href, baseUrl).toString());
    } catch {}
  }

  for (const el of document.querySelectorAll("[src]")) {
    const src = el.getAttribute("src");
    if (!src) continue;
    try {
      el.setAttribute("src", new URL(src, baseUrl).toString());
    } catch {}
  }

  return document.body.innerHTML;
}

function createTurndown() {
  const turndown = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    emDelimiter: "_"
  });

  turndown.addRule("preservePre", {
    filter: ["pre"],
    replacement: (content, node) => {
      const code = node.textContent ?? content;
      return `\n\n\`\`\`\n${code.replace(/\n+$/g, "")}\n\`\`\`\n\n`;
    }
  });

  turndown.addRule("keepBr", {
    filter: ["br"],
    replacement: () => "  \n"
  });

  return turndown;
}

export function htmlToMarkdown({ html, url }) {
  const dom = new JSDOM(html, { url });
  const document = dom.window.document;

  for (const el of document.querySelectorAll("script, style, noscript")) el.remove();

  const parsedUrl = new URL(url);
  const isWeChat = parsedUrl.hostname === "mp.weixin.qq.com";

  for (const img of document.querySelectorAll("img")) {
    const dataSrc = img.getAttribute("data-src");
    if (dataSrc && !img.getAttribute("src")) img.setAttribute("src", dataSrc);
  }

  let title = "Untitled";
  let contentHtml = document.body?.innerHTML ?? "";

  if (isWeChat) {
    const titleEl = document.querySelector("#activity-name");
    const contentEl = document.querySelector("#js_content");
    title = normalizeWhitespace(titleEl?.textContent || document.title || "Untitled");
    if (contentEl) {
      const noisePhrases = new Set([
        "继续滑动看下一个",
        "向上滑动看下一个",
        "微信扫一扫",
        "长按识别二维码",
        "写留言"
      ]);

      for (const el of contentEl.querySelectorAll("*")) {
        const text = normalizeWhitespace(el.textContent || "");
        if (text && noisePhrases.has(text)) el.remove();
      }

      for (const img of contentEl.querySelectorAll("img")) {
        const src = img.getAttribute("src") || "";
        if (!src) continue;
        let srcUrl;
        try {
          srcUrl = new URL(src, url);
        } catch {
          continue;
        }

        const isWeChatHosted = srcUrl.hostname.endsWith("qpic.cn") && srcUrl.pathname.includes("/mmbiz_");
        const isAppMsgAsset = srcUrl.searchParams.get("from") === "appmsg";
        const isPngBucket = srcUrl.pathname.includes("/mmbiz_png/");

        if (!isWeChatHosted || !isAppMsgAsset || !isPngBucket) continue;

        const parent = img.parentElement;
        if (!parent) continue;

        const parentText = normalizeWhitespace(parent.textContent || "");
        const onlyOneImage = parent.querySelectorAll("img").length === 1;
        const nonImgChildren = Array.from(parent.children).filter((c) => c.tagName.toLowerCase() !== "img");
        const onlyBreaks = nonImgChildren.every((c) => c.tagName.toLowerCase() === "br");

        if (!parentText && onlyOneImage && onlyBreaks) {
          parent.remove();
        }
      }

      contentHtml = absolutizeArticleHtml(contentEl.innerHTML, url);
    }
  } else {
    const parsed = new Readability(document).parse();
    title = normalizeWhitespace(parsed?.title || document.title || "Untitled");
    contentHtml = parsed?.content ? absolutizeArticleHtml(parsed.content, url) : contentHtml;
  }

  const turndown = createTurndown();
  const markdownBody = turndown.turndown(contentHtml);

  const frontMatter = [
    `# ${title}`,
    "",
    `Source: ${url}`,
    ""
  ].join("\n");

  return {
    title,
    markdown: `${frontMatter}${markdownBody.trim()}\n`
  };
}

function isWeChatVerification({ finalUrl, html }) {
  if (typeof finalUrl === "string" && finalUrl.includes("wappoc_appmsgcaptcha")) return true;
  if (typeof html !== "string") return false;
  if (html.includes("环境异常") && html.includes("去验证")) return true;
  if (html.includes("wappoc_appmsgcaptcha")) return true;
  return false;
}

export async function scrapeToMarkdown(url, options = {}) {
  const cookie = typeof options.cookie === "string" ? options.cookie : null;
  const extraHeaders = options.headers && typeof options.headers === "object" ? options.headers : null;

  const response = await fetch(url, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
      accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "accept-language": "en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7",
      referer: "https://mp.weixin.qq.com/",
      ...(cookie ? { cookie } : {}),
      ...(extraHeaders ? extraHeaders : {})
    },
    redirect: "follow"
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) {
    throw new Error(`Unsupported content-type: ${contentType}`);
  }

  const html = await response.text();
  const finalUrl = response.url || url;
  if (isWeChatVerification({ finalUrl, html })) {
    throw new Error(
      "WeChat returned a verification page (blocked scraping). Open the URL in a browser, complete verification, then retry with a Cookie header."
    );
  }

  return htmlToMarkdown({ html, url: finalUrl });
}

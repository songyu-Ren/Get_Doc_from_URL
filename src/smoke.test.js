import assert from "node:assert/strict";

import { htmlToMarkdown, scrapeToMarkdown } from "./scrape.js";

const sampleHtml = `<!doctype html>
<html>
  <head>
    <title>Example Title</title>
  </head>
  <body>
    <article>
      <h1>Example Title</h1>
      <p>Hello <strong>world</strong>.</p>
      <p><a href="/docs">Docs</a></p>
      <pre><code>const x = 1;</code></pre>
    </article>
  </body>
</html>`;

const { title, markdown } = htmlToMarkdown({ html: sampleHtml, url: "https://example.com/" });

assert.equal(title, "Example Title");
assert.match(markdown, /^# Example Title/m);
assert.match(markdown, /Source: https:\/\/example\.com\//m);
assert.match(markdown, /Hello \*\*world\*\*\./m);
assert.match(markdown, /\[Docs\]\(https:\/\/example\.com\/docs\)/m);
assert.match(markdown, /```[\s\S]*const x = 1;[\s\S]*```/m);

{
  const weChatHtml = `<!doctype html>
  <html>
    <head><title>Ignored Title</title></head>
    <body>
      <div id="activity-name">  微信文章标题  </div>
      <div id="js_content">
        <p>第一段</p>
        <p><img src="https://mmbiz.qpic.cn/mmbiz_png/oQ0houcyEicjLLKPnZyXotYuZrzeqCFqhaibotH33FxE3pbyDPL33icwzZyZrWcwRibPHBRNVHk44V2geRkibabxc1A/640?wx_fmt=png&from=appmsg" /></p>
        <img data-src="https://example.com/a.png" />
        <p><a href="/rel">链接</a></p>
        <div>继续滑动看下一个</div>
      </div>
      <div>继续滑动看下一个</div>
    </body>
  </html>`;

  const { title: wxTitle, markdown: wxMarkdown } = htmlToMarkdown({
    html: weChatHtml,
    url: "https://mp.weixin.qq.com/s/abc"
  });

  assert.equal(wxTitle, "微信文章标题");
  assert.match(wxMarkdown, /^# 微信文章标题/m);
  assert.match(wxMarkdown, /第一段/m);
  assert.match(wxMarkdown, /!\[\]\(https:\/\/example\.com\/a\.png\)/m);
  assert.match(wxMarkdown, /\[链接\]\(https:\/\/mp\.weixin\.qq\.com\/rel\)/m);
  assert.doesNotMatch(wxMarkdown, /继续滑动看下一个/m);
  assert.doesNotMatch(wxMarkdown, /mmbiz_png\/oQ0houcyEicjLLKPnZyXotYuZrzeqCFqh/);
}

{
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => {
      const headers = new Map([["content-type", "text/html; charset=utf-8"]]);
      return {
        ok: true,
        status: 200,
        statusText: "OK",
        url: "https://mp.weixin.qq.com/mp/wappoc_appmsgcaptcha?target_url=...",
        headers: {
          get: (key) => headers.get(String(key).toLowerCase()) ?? null
        },
        text: async () => "<html><body><h1>环境异常</h1><a>去验证</a></body></html>"
      };
    };

    await assert.rejects(
      () => scrapeToMarkdown("https://mp.weixin.qq.com/s/a5UDlkD6Db2kKCAj7LN6gQ"),
      /verification page/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}

process.stdout.write("ok\n");

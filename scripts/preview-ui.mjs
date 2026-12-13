import { escapeUTF8 as escape } from "entities"

const site = new URL("https://97kuek.pages.dev")

// RSS thumbnails can contain the production origin. Only load local assets.
function localPath(value) {
  if (!value) return ""
  const url = URL.parse(value, site)
  if (!url || url.origin !== site.origin || url.pathname.startsWith("//"))
    return ""
  return escape(url.pathname)
}

function feedItem(feed) {
  if (!feed) return "<p>この言語のRSSに記事がありません。</p>"
  const thumbnail = localPath(feed.thumbnail)
  return `<div class="feed-entry">
    ${thumbnail ? `<img src="${thumbnail}" alt="" width="112" height="63">` : ""}
    <div>
      <small>${escape(feed.creator)} · <time datetime="${escape(feed.updated)}">${escape(feed.updated.slice(0, 10))}</time></small>
      <h3>${escape(feed.title)}</h3>
      <p>${escape(feed.description)}</p>
    </div>
  </div>`
}

function articleView({ path, title, description, image, feed, locale }) {
  const href = localPath(path)
  if (!href || href.startsWith("/__preview"))
    return "<p>記事のURLが無効です。</p>"
  const og = localPath(image)
  const prefix = locale === "en" ? "/en" : ""
  const search = `${prefix}/search?q=${escape(encodeURIComponent(feed?.title || title))}`
  return `<section class="mobile">
    <h2>スマホ表示 · 390px <a href="${href}">記事を開く</a></h2>
    <div class="viewport">
      <iframe width="390" height="844" title="記事のスマホ表示" src="${href}"></iframe>
    </div>
  </section>
  <div class="details">
    <section>
      <h2>共有画像（OG）${og ? `<a href="${og}">原寸で開く</a>` : ""}</h2>
      ${og ? `<img class="og-image" src="${og}" width="1200" height="630" alt="共有画像のプレビュー">` : "<p>共有画像がありません。</p>"}
    </section>
    <section>
      <h2>Google検索の表示例 <a data-pagefind href="${search}">Pagefindで検索</a></h2>
      <div class="snippet" lang="${locale === "en" ? "en" : "ja"}">
        <small>${site.hostname}${href}</small>
        <h3><a href="${href}">${escape(title)}</a></h3>
        <p>${escape(description)}</p>
      </div>
    </section>
    <section>
      <h2>RSSリーダーの表示例 <a href="${prefix}/rss.xml">RSSを開く</a></h2>
      ${feedItem(feed)}
    </section>
  </div>`
}

export function previewHtml(entries) {
  const options = entries.map((entry) => {
    const language = entry.locale === "en" ? "英語" : "日本語"
    const status = entry.draft ? "下書き" : "公開設定"
    return `<option value="${localPath(entry.path)}">${language} · ${status} · ${escape(entry.title)}</option>`
  })
  const views = entries.map(
    (entry) => `<template>${articleView(entry)}</template>`,
  )

  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <meta name="referrer" content="no-referrer">
  <title>記事プレビュー</title>
  <base target="_blank">
  <style>
    :root {
      color-scheme: light dark;
      --line: light-dark(#d4d8e0, #383a48);
      --muted: light-dark(#535766, #b5b8ca);
      background: light-dark(#f5f6f9, #15151f);
      color: light-dark(#282d45, #e9eaff);
      font: 15px/1.6 system-ui, sans-serif;
    }
    * { box-sizing: border-box }
    body { max-width: 1024px; margin: auto; padding: 20px }
    h1,h2,h3,p { margin: 0 }
    header,h2 { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap }
    header { border-bottom: 1px solid var(--line); padding-bottom: 16px; margin-bottom: 18px }
    h1 { font-size: 19px }
    h2 { font-size: 15px; margin-bottom: 10px }
    h3 { font-size: 16px }
    a { color: light-dark(#5845a0, #bcb3ff); text-underline-offset: .2em }
    h2 a { font-weight: 500; font-size: 14px }
    small,p { color: var(--muted) }
    select { max-width: 100%; width: min(100%, 38rem); padding: 9px; border-radius: 6px; border: 1px solid var(--line); font: inherit }
    main { display: grid; grid-template-columns: 390px minmax(0,1fr); gap: 32px; align-items: start }
    .mobile { position: sticky; top: 12px; min-width: 0 }
    .viewport { overflow: auto; border-radius: 8px; outline: 1px solid var(--line) }
    iframe { display: block; border: 0; height: clamp(380px, 100dvh - 160px, 844px) }
    .details { display: grid; gap: 22px; overflow-wrap: anywhere }
    .og-image { width: 100%; height: auto; display: block; border-radius: 6px }
    .snippet h3 a { color: light-dark(#1a0dab, #99bcff); text-decoration: none; font: 20px/1.4 Arial, sans-serif }
    .snippet h3 a:hover { text-decoration: underline }
    .snippet p { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden }
    .feed-entry { display: flex; gap: 14px; align-items: start }
    .feed-entry img { max-width: 25%; height: auto; border-radius: 4px }
    @media (width < 850px) {
      main { grid-template-columns: minmax(0,1fr) }
      .mobile { position: static; max-width: 390px; width: 100%; justify-self: center }
    }
  </style>
</head>
<body>
  <header>
    <h1>記事プレビュー <small>ローカル</small></h1>
    <select id="article" aria-label="記事を選択" ${entries.length ? "" : "disabled"}>${options.join("")}</select>
  </header>
  <main>${entries.length ? "" : "<p>プレビューできる記事がありません。</p>"}</main>
  ${views.join("")}
  <script>
    const select = document.getElementById("article")
    const templates = document.querySelectorAll("template")
    function showArticle() {
      const template = templates[select.selectedIndex]
      if (!template) return
      document.querySelector("main").replaceChildren(template.content.cloneNode(true))
    }
    select.addEventListener("change", showArticle)
    showArticle()
  </script>
</body>
</html>`
}

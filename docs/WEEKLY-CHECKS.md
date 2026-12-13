# プロフィール・ブラウザ・ページ容量の週次検査

GitHub Actions の `Weekly portfolio checks` は毎週水曜の日本時間8時37分と、`main` からの手動実行で動きます。読み取り権限だけを使い、デプロイや記事の変更はしません。通常の CI と公開処理には影響しません。

## 手元で実行する

依存関係と最新の `dist/` があれば、開発サーバーは不要です。ブラウザの初回準備にはダウンロードが発生します。共用キャッシュの別バージョンは残します。

```bash
PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright install firefox webkit chromium
node --test tests/academic-year.test.mjs
node scripts/check-academic-year.mjs
pnpm exec playwright test -c tests/weekly/playwright.config.ts
```

最後のコマンドに `--project=webkit`、`--project=firefox`、`--project=performance` を追加すると個別に実行できます。Playwright が `https://portfolio.test` のリクエストにローカルのファイルを返します。外部サイトへの通信と書き込みを遮断し、コメントとリアクションには空の応答を返します。ビルド時のリンクカード取得は別の処理です。

macOS で Firefox 起動時に `Could not find profile folder.` が出た場合は、一時ホームを指定して再実行できます。普段の Firefox の設定は変更しません。

```bash
profile=$(mktemp -d /private/tmp/portfolio-firefox.XXXXXX)
mkdir -p "$profile/Library/Application Support/Firefox/Profiles" "$profile/Library/Caches" "$profile/tmp"
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" \
  TMPDIR="$profile/tmp" CFFIXED_USER_HOME="$profile" HOME="$profile" \
  node_modules/.bin/playwright test -c tests/weekly/playwright.config.ts --project=firefox
```

## 結果の読み方

- **学年**　日本時間の4月1日に年度を切り替え、在学中の教育歴の開始年度と `yearOfStudy` を照合します。ずれがあれば `src/content/experience.json` の学年・在籍状況を確認してください。進級を仮定して書き換えることはありません。過去の記事にある当時の学年は対象外です。警告だけで検査は失敗しません。
- **動線**　Playwright の Firefox と WebKit で、日本語と英語、幅390pxと1280pxの組み合わせを確認します。プロフィールから制作物へ進み、ブログの配色変更、記事から著者への移動、WASAの検索結果までを検査します。WebKit は実機の Safari と環境が異なります。
- **容量と表示時間**　Chromium の幅390px・高さ844px・DPR 2で、毎回新しいブラウザコンテキストを使い3回測った中央値を Actions の実行概要に出します。JS は外部ファイルとインラインスクリプトの合計、画像は初期表示で要求したファイルの合計です。いずれも HTTP 圧縮前のサイズです。LCP はローカルの初期表示で最大のコンテンツが描画されるまでの時間です。実際の回線、端末、本番サーバーの速度は反映されません。

| ページ | JS 上限 | 画像上限 | LCP 上限 |
| --- | ---: | ---: | ---: |
| トップ | 40 KiB | 144 KiB | 1,500 ms |
| 自己紹介記事 | 48 KiB | 112 KiB | 1,500 ms |
| WASA Chat | 48 KiB | 224 KiB | 1,500 ms |

動線の失敗と上限超過は週次ジョブを失敗させ、GitHub Actions の通知設定に従って通知されます。失敗した検査のスクリーンショットとトレースは `weekly-check-failures` に7日間保存します。数値が悪化したら同じ条件で再実行し、追加された画像候補やスクリプトを確認します。上限の定義は `tests/weekly/performance.spec.ts` にあります。

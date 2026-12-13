# 植木敬太郎 / Keitaro Ueki

[ポートフォリオ](https://97kuek.pages.dev/) · [English](https://97kuek.pages.dev/en)

早稲田大学で情報通信を学び、neoAIでAIエンジニアのインターンをしています。開発したものや、仕事で学んだことを[ブログ](https://97kuek.pages.dev/blog)に書いています。

I study communications and computer engineering at Waseda University and work as an AI engineering intern at neoAI. My [blog](https://97kuek.pages.dev/en/blog) covers projects and lessons from practice.

| 制作物 | Project |
| --- | --- |
| [WASA Chat · 出典付きの資料検索](https://97kuek.pages.dev/projects/wasa-chat) | [Search assistant with citations](https://97kuek.pages.dev/en/projects/wasa-chat) |
| [星導 · スマートグラス向け星空アプリ](https://97kuek.pages.dev/blog/jigjp-sabera-internship) | [Hoshishirube for smart glasses](https://97kuek.pages.dev/en/blog/jigjp-sabera-internship) |
| [HRS · ホテル予約システム](https://97kuek.pages.dev/projects/hrs) | [Hotel reservation system](https://97kuek.pages.dev/en/projects/hrs) |

## Development

```bash
pnpm install
pnpm dev
```

For cloud workspaces, follow the [cloud development workflow](DEVELOPMENT.md#cloud-development).

Articles can be edited and published through a browser. See the
[publishing guide](docs/PUBLISHING.md) for the Pages CMS workflow.

## Validation

```bash
pnpm format:check
pnpm lint
pnpm lint:styles
pnpm test:unit
pnpm test:markdown
pnpm astro check
pnpm build
pnpm test:html
pnpm test:links
```

The last two read the built `dist/`, so they come after `pnpm build`.

## Deployment

The static Astro build is deployed to Cloudflare Pages at
<https://97kuek.pages.dev/>.

```bash
pnpm build
wrangler d1 migrations apply portfolio-interactions --remote
wrangler pages deploy dist --project-name 97kuek --branch main
```

Comments and reactions run as Pages Functions on a D1 database. See
[DEVELOPMENT.md](DEVELOPMENT.md) for the schema, the salt secret, and the
bilingual content convention.

## Credits

Built from the Apache-2.0 licensed
[My Scholar](https://github.com/mychiffonn/myscholar) Astro template.

import type { SiteLocale } from "@/lib/i18n"
import type {
  FooterConfig,
  LinkConfig,
  ProfileConfig,
  SiteConfig,
} from "@/types"

export const SITE: SiteConfig = {
  title: "植木 敬太郎",
  description:
    "植木敬太郎（Keitaro Ueki）のポートフォリオ。早稲田大学で情報通信を学び、neoAIでAIエンジニアとして働いています。WASA Chatなどの制作物、経歴、ブログを掲載しています。",
  href: "https://97kuek.pages.dev/",
  author: "Keitaro Ueki",
  dir: "ltr",

  locale: {
    lang: "ja-JP",
    options: {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    },
  },

  // Table of contents depth shared by blog posts and project detail pages.
  tocMaxDepth: 3,

  blog: {
    postsPerPage: 8,
    relatedPostCount: 3,
    shareActions: ["x"],
  },

  home: {
    careerHighlightCount: 4,
    projectCount: 3,
    postCount: 3,
  },

  analytics: {
    cloudflareToken: "c1261f35fd9748ebb88e9a13cb4d0757",
  },

  googleSiteVerification: "n8l_hpZbn9zBFE78jSSr43pyjAvthEAOpmfNAAmGjHE",

  favicon: "/favicon.ico",

  license: {
    label: "CC-BY-4.0",
    href: "https://creativecommons.org/licenses/by/4.0/",
  },
}

export const getSiteDescription = (locale: SiteLocale): string =>
  locale === "en"
    ? "Keitaro Ueki (植木敬太郎), AI engineering intern at neoAI and Waseda University student. Explore WASA Chat, other projects, my experience and writing."
    : SITE.description

export const PROFILE: ProfileConfig = {
  name: SITE.title,
  othernames: "Keitaro Ueki",
  tagline: "ML Researcher & AI Engineer",
  taglineJa: "MLリサーチャー・AIエンジニア",
  email: "ueki.keitaro@gmail.com",
  links: {
    github: "https://github.com/97kuek",
    linkedin:
      "https://www.linkedin.com/in/%E6%95%AC%E5%A4%AA%E9%83%8E-%E6%A4%8D%E6%9C%A8-5090a140a/",
    instagram: "https://www.instagram.com/97kuek_/",
  },
  highlightLinks: ["github"],
  linksPlacement: {
    header: ["github", "instagram", "email"],
    about: ["github", "linkedin", "instagram"],
    footer: ["github", "linkedin", "instagram", "email", "rss"],
  },
}

export const NAV_LINKS: LinkConfig[] = [
  { href: "/projects", label: "Projects" },
  { href: "/experience", label: "Experience" },
  { href: "/blog", label: "Blog" },
]

export const FOOTER: FooterConfig = {
  credits: true,
  sourceCode: "https://github.com/97kuek/portfolio",
  sourceContent: "https://github.com/97kuek/portfolio/tree/main/src/content",
  footerLinks: [],
}

if (import.meta.env.DEV && typeof window === "undefined") {
  const { FooterConfigSchema, ProfileConfigSchema, SiteConfigSchema } =
    await import("@/schemas")
  SiteConfigSchema.parse(SITE)
  ProfileConfigSchema.parse(PROFILE)
  FooterConfigSchema.parse(FOOTER)
}

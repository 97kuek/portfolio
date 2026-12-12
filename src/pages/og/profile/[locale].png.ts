import { profileCard } from "@/lib/social-card"

export { serveCard as GET } from "@/lib/og"

export const getStaticPaths = () =>
  (["ja", "en"] as const).map((locale) => ({
    params: { locale },
    props: profileCard(locale),
  }))

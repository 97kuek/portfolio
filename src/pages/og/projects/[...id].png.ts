import { getProjects } from "@/lib/projects"
import { entryCardPaths } from "@/lib/social-card"

export { serveCard as GET } from "@/lib/og"

export const getStaticPaths = async () => entryCardPaths(await getProjects())

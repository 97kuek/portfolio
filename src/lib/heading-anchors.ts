import { fileURLToPath } from "node:url"
import GithubSlugger from "github-slugger"
import { h } from "hastscript"
import { defineHastPlugin } from "satteri"

const SUBPOST = /\/blog\/[^/]+\/(?!index\.md$)([^/]+)\.md$/

// Satteri calls each factory per document so duplicate headings are numbered locally.
export const headingPlugins = [headingNamespace, headingAnchors]

function headingNamespace() {
  const slugger = new GithubSlugger()
  return defineHastPlugin({
    name: "heading-namespace",
    element: {
      filter: ["h1", "h2", "h3", "h4", "h5", "h6"],
      visit(node, ctx) {
        const path = ctx.fileURL ? fileURLToPath(ctx.fileURL) : ""
        const match = SUBPOST.exec(path)
        if (!match) return
        ctx.setProperty(
          node,
          "id",
          `${match[1]}-${slugger.slug(ctx.textContent(node))}`,
        )
      },
    },
  })
}

function headingAnchors() {
  const slugger = new GithubSlugger()
  return defineHastPlugin({
    name: "heading-anchors",
    element: {
      filter: ["h2", "h3", "h4", "h5", "h6"],
      visit(node, ctx) {
        // Structural edits are buffered, but guard anyway: wrapping a heading
        // that is already inside its own anchor would nest a second one.
        const parent = ctx.parent(node)
        if (
          parent &&
          parent.type === "element" &&
          parent.tagName === "a" &&
          "dataHeadingAnchor" in parent.properties
        ) {
          return
        }

        const existing = node.properties.id
        const id =
          typeof existing === "string" && existing
            ? existing
            : slugger.slug(ctx.textContent(node))
        if (!id) return
        if (existing !== id) ctx.setProperty(node, "id", id)
        /* The whole heading is the link, rather than a lone "#" beside it:
           a bigger target, and the link takes its accessible name from the
           heading text instead of needing one invented for it. The marker
           itself is drawn in the gutter by CSS. */
        ctx.wrapNode(node, h("a", { dataHeadingAnchor: "", href: `#${id}` }))
      },
    },
  })
}

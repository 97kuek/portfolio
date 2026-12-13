import { execFileSync } from "node:child_process"
import { git, publishedRoutesAt } from "./content-history.mjs"

function actions(path, filter) {
  return execFileSync(
    "gh",
    [
      "api",
      "--paginate",
      `repos/{owner}/{repo}/actions/${path}`,
      "--jq",
      filter,
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 30000 },
  ).trim()
}

function mainHistory(root) {
  if (git(root, "rev-parse", "--is-shallow-repository").trim() !== "false")
    return new Set()
  return new Set(
    git(root, "rev-list", "--first-parent", "refs/remotes/origin/main")
      .trim()
      .split("\n"),
  )
}

// A successful CI run may still have skipped deployment. Verify the production
// step before allowing any URL from a past version to leave the runner.
export function deployedPosts(
  root,
  known,
  api = actions,
  revisions = mainHistory(root),
) {
  if (!revisions.size) return []
  const runs = api(
    "workflows/ci.yml/runs?branch=main&status=success&per_page=100",
    '.workflow_runs[] | select(.event == "push" or .event == "workflow_dispatch") | [.head_sha, .id] | @tsv',
  )
  const posts = new Set()
  const blobs = new Map()
  for (const line of runs.split("\n")) {
    const [sha, run] = line.split("\t")
    if (!revisions.has(sha) || !/^\d+$/.test(run)) continue
    const candidates = Array.from(publishedRoutesAt(root, sha, blobs)).filter(
      (route) => !known.has(route) && !posts.has(route),
    )
    if (!candidates.length) continue
    const success = api(
      `runs/${run}/jobs?per_page=100`,
      '.jobs[] | select(.conclusion == "success") | .steps[]? | select(.name == "Deploy to Cloudflare Pages" and .conclusion == "success") | .conclusion',
    )
    if (success === "success") for (const route of candidates) posts.add(route)
  }
  return [...posts]
}

export function retiredPosts(active, manual, env = process.env) {
  const routes = new Set(manual.filter((route) => !active.has(route)))
  if (
    env.GITHUB_REF === "refs/heads/main" &&
    env.GITHUB_ACTIONS === "true" &&
    env.GH_TOKEN
  ) {
    try {
      const known = new Set([...active, ...routes])
      for (const route of deployedPosts(process.cwd(), known)) routes.add(route)
    } catch {
      console.warn(
        "::warning::Deployment history unavailable. Checking configured withdrawals only.",
      )
    }
  }
  return [...routes]
}

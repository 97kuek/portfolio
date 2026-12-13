// A PR tests GitHub's synthetic merge, whose commit ID differs from the
// eventual main merge. The tree ID covers all tracked files in both builds.
import { execFileSync } from "node:child_process"
import { appendFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

const sha = /^[0-9a-f]{40}$/
const browserStep = (tree) => `Browser regression tests (${tree})`

export async function verifiedBrowserRun(
  { event, ref, before, parents, tree, repository },
  api,
) {
  const [base, head] = parents
  if (
    event !== "push" ||
    ref !== "refs/heads/main" ||
    parents.length !== 2 ||
    base !== before ||
    !sha.test(base) ||
    !sha.test(head) ||
    !sha.test(tree) ||
    !repository
  )
    return

  try {
    const { workflow_runs: runs } = await api(
      `workflows/ci.yml/runs?event=pull_request&head_sha=${head}&status=success&per_page=5`,
    )
    for (const run of runs) {
      if (
        run.event !== "pull_request" ||
        run.conclusion !== "success" ||
        run.path !== ".github/workflows/ci.yml" ||
        run.head_repository?.full_name !== repository ||
        run.head_sha !== head ||
        !Number.isSafeInteger(run.id)
      )
        continue
      const { jobs } = await api(`runs/${run.id}/jobs`)
      if (
        jobs.some(
          (job) =>
            job.name === "check" &&
            job.conclusion === "success" &&
            job.steps?.some(
              (step) =>
                step.name === browserStep(tree) &&
                step.conclusion === "success",
            ),
        )
      )
        return run.id
    }
  } catch {
    console.warn("Could not verify the PR run. Running all browser tests.")
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const env = process.env
  const [tree, ...parents] = execFileSync(
    "git",
    ["log", "-1", "--format=%T %P", "HEAD"],
    { encoding: "utf8" },
  )
    .trim()
    .split(" ")
  const repository = env.GITHUB_REPOSITORY
  const signal = AbortSignal.timeout(8000)
  const validated = await verifiedBrowserRun(
    {
      event: env.GITHUB_EVENT_NAME,
      ref: env.GITHUB_REF,
      before: env.PREVIOUS_SHA,
      parents,
      tree,
      repository,
    },
    async (endpoint) => {
      const response = await fetch(
        `${env.GITHUB_API_URL}/repos/${repository}/actions/${endpoint}`,
        {
          headers: { Authorization: `Bearer ${env.GH_TOKEN}` },
          signal,
        },
      )
      if (!response.ok) throw new Error("Actions history unavailable")
      return response.json()
    },
  )
  if (validated)
    console.log(`Browser suite passed for tree ${tree} in PR run ${validated}.`)
  appendFileSync(
    env.GITHUB_OUTPUT,
    `step_name=${browserStep(tree)}\nverified=${Boolean(validated)}\n`,
  )
}

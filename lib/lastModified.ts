import { execFileSync } from "node:child_process"

/**
 * Last-modified dates for the sitemap, from Git history (build time only).
 *
 * A page's date is the most recent commit touching any of its source paths,
 * so the date changes only when the page's content or code changes.
 *
 * Cloudflare Pages builds from a shallow clone (a single commit). There, every
 * path "last changed" in that commit, so every URL would get the same date on
 * every deploy, and Google ignores lastmod values that aren't accurate. So on a
 * shallow clone the full history is fetched once (Cloudflare builds only), and
 * if Git or its history still isn't available, no date is returned and the
 * sitemap leaves lastmod out rather than publishing a wrong one.
 */
const cache = new Map<string, Date | undefined>()
let historyAvailable: boolean | undefined

function git(args: string[], timeout = 10_000): string {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout }).trim()
}

function hasFullHistory(): boolean {
  if (historyAvailable !== undefined) return historyAvailable
  try {
    if (git(["rev-parse", "--is-shallow-repository"]) === "true" && process.env.CF_PAGES === "1") {
      try {
        git(["fetch", "--unshallow", "--quiet"], 120_000)
      } catch {
        // No network or no access to the remote: checked again below
      }
    }
    historyAvailable = git(["rev-parse", "--is-shallow-repository"]) === "false"
  } catch {
    historyAvailable = false // Git not available
  }
  return historyAvailable
}

export function lastModified(paths: string[]): Date | undefined {
  const key = paths.join("|")
  if (cache.has(key)) return cache.get(key)

  let date: Date | undefined
  if (hasFullHistory()) {
    try {
      const iso = git(["log", "-1", "--format=%cI", "--", ...paths])
      const parsed = new Date(iso)
      if (iso && !isNaN(parsed.getTime())) date = parsed
    } catch {
      // leave the date out
    }
  }

  cache.set(key, date)
  return date
}

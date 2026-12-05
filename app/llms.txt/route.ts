import { getAllArticles } from "@/lib/blog/getAllArticles"
import { liveToolLinks } from "@/data/tools"
import { SITE_NAME, SITE_DESCRIPTION, absoluteUrl } from "@/lib/site"

/* Prerendered to out/llms.txt at build time (static export) */
export const dynamic = "force-static"

/**
 * /llms.txt (llmstxt.org): a plain Markdown map of the site for AI assistants and
 * answer engines. Built from the tool registry and content/learn, so it only lists
 * live tools and published guides and never goes stale.
 */
export function GET() {
  const tools = liveToolLinks()
  const guides = getAllArticles().sort((a, b) => a.title.localeCompare(b.title))

  const body = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "Every tool runs entirely in the browser: input is processed on the user's device and never uploaded. No sign-up.",
    "",
    "## Tools",
    "",
    ...tools.map((t) => `- [${t.name}](${absoluteUrl(t.href)}): ${t.description}`),
    "",
    "## Guides",
    "",
    ...guides.map((g) => `- [${g.title}](${absoluteUrl(`/learn/${g.slug}`)}): ${g.description}`),
    "",
    "## Reference",
    "",
    `- [HTTP status codes](${absoluteUrl("/http-status-codes")}): every HTTP status code with its meaning`,
    "",
    "## About",
    "",
    `- [About ${SITE_NAME}](${absoluteUrl("/about")})`,
    `- [Privacy policy](${absoluteUrl("/privacy-policy")})`,
    "",
  ].join("\n")

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } })
}

import { liveToolLinks, toolCategories, categoryHref, type ToolLink } from "@/data/tools"

/* Navigation data shared by the header and footer. Built only from working
   tools (liveToolLinks), so navigation can never link a placeholder. */

/** `top`: the category's best-known tools (up to TOP_PER_CATEGORY), for the compact header menu */
export type NavCategory = { id: string; name: string; href: string | null; tools: ToolLink[]; top: ToolLink[] }

export const TOP_PER_CATEGORY = 6

/**
 * Tools shown first in the header menu, per category. Kept here (not read from
 * data/categoryPages.ts) because the header ships to the browser. Slugs that
 * aren't live are skipped and the rest of the category fills the gaps.
 */
const TOP_TOOLS: Record<string, string[]> = {
  json: ["json-formatter", "json-validator", "json-minify", "json-compare", "json-schema-validator", "json-filter"],
  converter: ["json-to-csv", "csv-to-json", "excel-to-json", "json-to-excel", "json-to-xml", "yaml-to-json"],
  encoding: ["base64-encoder", "base64-decoder", "url-encoder", "url-decoder", "url-parser", "base64-to-image"],
  escape: ["json-escape", "html-escape", "javascript-escape", "sql-escape", "xml-escape", "csv-escape"],
  developer: ["jwt-decoder", "uuid-generator", "timestamp-converter", "regex-tester", "hash-generator", "cron-expression-parser"],
  text: ["text-diff", "word-counter", "text-case-converter", "text-sort", "lorem-ipsum-generator", "number-to-words"],
  formatter: ["html-formatter", "javascript-formatter", "css-formatter", "sql-formatter", "typescript-formatter", "scss-to-css"],
  xml: ["xml-formatter", "xml-validator", "xml-minify", "xml-viewer"],
  yaml: ["yaml-formatter", "yaml-validator", "yaml-viewer"],
  codegen: ["json-to-typescript", "json-to-go", "json-to-java", "json-to-csharp", "json-to-python", "json-to-kotlin"],
}

export function navCategories(): NavCategory[] {
  const live = liveToolLinks()
  return toolCategories
    .map((c) => {
      const tools = live.filter((t) => t.category === c.id)
      const picked = (TOP_TOOLS[c.id] ?? []).map((slug) => tools.find((t) => t.slug === slug)).filter((t) => t !== undefined)
      const top = [...picked, ...tools].filter((t, i, all) => all.indexOf(t) === i).slice(0, TOP_PER_CATEGORY)
      return { id: c.id, name: c.name, href: categoryHref(c.id), tools, top }
    })
    .filter((c) => c.tools.length > 0)
}

/** Top-level links next to the Tools menu. Kept short on purpose (reference pages live in the footer). */
export const PRIMARY_LINKS = [{ href: "/learn", label: "Guides" }]

/** Footer company and legal pages. Every route exists (see tests/unit/nav.test.ts). */
export const COMPANY_LINKS = [
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
]

export const LEGAL_LINKS = [
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/disclaimer", label: "Disclaimer" },
  { href: "/sitemap.xml", label: "Sitemap" },
]

export const RESOURCE_LINKS = [
  { href: "/tools", label: "All tools" },
  { href: "/learn", label: "Developer guides" },
  { href: "/http-status-codes", label: "HTTP status codes" },
]

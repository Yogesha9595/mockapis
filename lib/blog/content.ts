/**
 * Helpers shared by the /learn pages, the llms.txt route and the content tests.
 * Pure functions: no file system access here.
 */

export type Faq = { q: string; a: string }

/**
 * FAQ entries from frontmatter. Accepts both `{ q, a }` and `{ question, answer }`
 * and drops incomplete pairs, so the FAQ schema never has empty fields.
 */
export function normalizeFaqs(value: unknown): Faq[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null
      const r = item as Record<string, unknown>
      const q = typeof r.q === "string" ? r.q : typeof r.question === "string" ? r.question : ""
      const a = typeof r.a === "string" ? r.a : typeof r.answer === "string" ? r.answer : ""
      return q.trim() && a.trim() ? { q: q.trim(), a: a.trim() } : null
    })
    .filter((f): f is Faq => f !== null)
}

/** Anchor id for a heading. Used by the TOC and the rendered h2/h3, so they always match. */
export function headingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/** Markdown source without fenced code blocks (so "## " inside code is not a heading). */
export function stripCodeBlocks(source: string): string {
  return source.replace(/^```[\s\S]*?^```/gm, "")
}

/** The article's `## ` headings, in order, for the table of contents. */
export function extractHeadings(source: string): { text: string; id: string }[] {
  const matches = stripCodeBlocks(source).match(/^## (.+)$/gm) ?? []
  return matches.map((line) => {
    const text = line.replace(/^## /, "").replace(/[`*_]/g, "").trim()
    return { text, id: headingId(text) }
  })
}

/** Reading time from the real word count (200 words per minute). */
export function readingTime(source: string): string {
  const words = source.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length
  return `${Math.max(1, Math.round(words / 200))} min read`
}

/** "2026-12-05" → "5 December 2026" (fixed locale and UTC, so the build is deterministic). */
export function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
}

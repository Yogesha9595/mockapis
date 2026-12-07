import fs from "fs"
import path from "path"
import matter from "gray-matter"
import { normalizeFaqs, readingTime, type Faq } from "./content"

const CONTENT_PATH = path.join(process.cwd(), "content/learn")

export type Article = {
  slug: string
  title: string
  description: string
  /** First published (frontmatter `publishedAt`: the date git first added the file) */
  date: string
  category: string
  /** Last update (frontmatter `updatedAt`: the file's last commit date); falls back to `date` */
  updated: string
  readingTime: string
  tags: string[]
  keywords: string[]
  /** Slugs of live tools this guide links to (frontmatter `tools`) */
  tools: string[]
  faqs: Faq[]
  views: number
}

/* ---------------- HELPERS ---------------- */
function safeArray(value: any): string[] {
  if (Array.isArray(value)) return value
  if (typeof value === "string") return [value]
  return []
}

function safeString(value: any, fallback: string) {
  return typeof value === "string" && value.trim()
    ? value
    : fallback
}

/* ---------------- MAIN FUNCTION ---------------- */
export function getAllArticles(): Article[] {
  try {
    if (!fs.existsSync(CONTENT_PATH)) return []

    const files = fs.readdirSync(CONTENT_PATH)

    const articles: Article[] = files
      .filter((file) => file.endsWith(".mdx"))
      .map((file) => {
        const slug = file.replace(".mdx", "")
        const filePath = path.join(CONTENT_PATH, file)

        let source = ""
        try {
          source = fs.readFileSync(filePath, "utf-8")
        } catch {
          return null
        }

        const { data, content } = matter(source)

        return {
          slug,

          title: safeString(
            data.title,
            slug.replace(/-/g, " ")
          ),

          description: safeString(
            data.description,
            ""
          ),

          date: safeString(
            data.publishedAt,
            "2025-01-01"
          ),

          category: safeString(
            data.category,
            "General"
          ),

          updated: safeString(data.updatedAt, safeString(data.publishedAt, "2025-01-01")),

          // Always computed from the text, so it can't drift from the real length
          readingTime: readingTime(content),

          tags: safeArray(data.tags),
          keywords: safeArray(data.keywords),
          tools: safeArray(data.tools),
          faqs: normalizeFaqs(data.faqs),

          views:
            typeof data.views === "number"
              ? data.views
              : 0,
        }
      })
      .filter(Boolean) as Article[]

    /* ---------------- SORTING ---------------- */

    return articles
      .sort((a, b) => {
        // 🔥 Trending priority first
        if (b.views !== a.views) {
          return b.views - a.views
        }

        // 📅 Then latest
        return (
          new Date(b.date).getTime() -
          new Date(a.date).getTime()
        )
      })

  } catch (error) {
    console.error("getAllArticles error:", error)
    return []
  }
}
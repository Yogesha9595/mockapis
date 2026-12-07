import { test } from "node:test"
import assert from "node:assert/strict"
import { readdirSync, readFileSync, existsSync } from "node:fs"
import matter from "gray-matter"
import { getAllArticles } from "@/lib/blog/getAllArticles"
import { extractHeadings, normalizeFaqs, stripCodeBlocks, headingId, readingTime } from "@/lib/blog/content"
import { liveToolLinks } from "@/data/tools"

/*
 * Guards for the guides in content/learn. Earlier versions of these files were cut off
 * mid-code-block, had several H1s, and used FAQ keys the page didn't read (so no FAQ
 * schema was ever emitted). These tests keep that from happening again.
 */

const DIR = "content/learn"
const files = readdirSync(DIR).filter((f) => f.endsWith(".mdx"))
const articles = files.map((file) => {
  const raw = readFileSync(`${DIR}/${file}`, "utf-8")
  const { data, content } = matter(raw)
  return { file, slug: file.replace(/\.mdx$/, ""), data, content }
})
const liveSlugs = new Set(liveToolLinks().map((t) => t.slug))
const articleSlugs = new Set(articles.map((a) => a.slug))

test("there are guides to test", () => {
  assert.ok(articles.length >= 10, `only ${articles.length} guides found`)
})

test("every guide has complete frontmatter", () => {
  for (const { file, data } of articles) {
    assert.ok(typeof data.title === "string" && data.title.length >= 20, `${file}: title missing or too short`)
    // The page title adds " | DevUtilities Lab" (19 characters); Google shows roughly 60
    assert.ok(data.title.length <= 45, `${file}: title is ${data.title.length} characters (max 45)`)
    assert.ok(typeof data.description === "string", `${file}: description missing`)
    assert.ok(
      data.description.length >= 70 && data.description.length <= 165,
      `${file}: description is ${data.description.length} characters (aim for 70–165 so it isn't cut in results)`
    )
    assert.match(String(data.publishedAt), /^\d{4}-\d{2}-\d{2}$/, `${file}: publishedAt must be YYYY-MM-DD`)
    assert.match(String(data.updatedAt), /^\d{4}-\d{2}-\d{2}$/, `${file}: updatedAt must be YYYY-MM-DD`)
    assert.ok(String(data.updatedAt) >= String(data.publishedAt), `${file}: updatedAt is before publishedAt`)
    assert.equal(data.date, undefined, `${file}: use publishedAt, not date`)
    assert.equal(data.updated, undefined, `${file}: use updatedAt, not updated`)
    assert.ok(typeof data.category === "string" && data.category.trim(), `${file}: category missing`)
  }
})

test("titles and descriptions are unique", () => {
  const titles = articles.map((a) => a.data.title)
  const descriptions = articles.map((a) => a.data.description)
  assert.equal(new Set(titles).size, titles.length, "duplicate title")
  assert.equal(new Set(descriptions).size, descriptions.length, "duplicate description")
})

test("FAQs are complete and readable by the page (q/a or question/answer)", () => {
  for (const { file, data } of articles) {
    const raw = Array.isArray(data.faqs) ? data.faqs : []
    const faqs = normalizeFaqs(raw)
    assert.ok(faqs.length >= 3, `${file}: needs at least 3 complete FAQ entries`)
    assert.equal(faqs.length, raw.length, `${file}: some FAQ entries are incomplete`)
  }
})

test("guides are complete: balanced code fences, no H1 in the body, enough substance", () => {
  for (const { file, content } of articles) {
    const fences = content.match(/^```/gm)?.length ?? 0
    assert.equal(fences % 2, 0, `${file}: unclosed code block (odd number of \`\`\` fences)`)
    assert.ok(!/^# /m.test(stripCodeBlocks(content)), `${file}: has an H1; the page already renders the title as H1`)
    const words = stripCodeBlocks(content).split(/\s+/).filter(Boolean).length
    assert.ok(words >= 800, `${file}: only ${words} words of prose`)
    assert.ok(extractHeadings(content).length >= 5, `${file}: needs at least 5 ## sections`)
  }
})

test("section headings have unique anchors", () => {
  for (const { file, content } of articles) {
    const ids = extractHeadings(content).map((h) => h.id)
    assert.equal(new Set(ids).size, ids.length, `${file}: two ## headings produce the same anchor`)
    assert.ok(!ids.includes("faq") && !ids.includes("tools") && !ids.includes("related"), `${file}: heading clashes with a page section id`)
  }
})

test("every linked tool is live (ToolCTA and frontmatter tools)", () => {
  for (const { file, data, content } of articles) {
    const tools: string[] = Array.isArray(data.tools) ? data.tools : []
    for (const slug of tools) assert.ok(liveSlugs.has(slug), `${file}: tools lists "${slug}", which is not a live tool`)
    for (const [, slug] of content.matchAll(/<ToolCTA slug="([^"]+)"/g)) {
      assert.ok(liveSlugs.has(slug), `${file}: <ToolCTA slug="${slug}"> is not a live tool (it would render nothing)`)
    }
  }
})

test("internal links point to pages that exist", () => {
  for (const { file, content } of articles) {
    for (const [, href] of content.matchAll(/\]\((\/[^)\s#]*)/g)) {
      if (href.startsWith("/learn/")) {
        assert.ok(articleSlugs.has(href.slice("/learn/".length)), `${file}: links to missing guide ${href}`)
      } else if (href.startsWith("/tools/")) {
        assert.ok(liveToolLinks().some((t) => t.href === href), `${file}: links to ${href}, which is not a live tool`)
      } else {
        assert.ok(existsSync(`app${href}/page.tsx`), `${file}: links to ${href}, which has no route`)
      }
    }
  }
})

test("MDX-unsafe characters are not used in prose", () => {
  for (const { file, content } of articles) {
    // Outside code, "<" must start a tag and "{" would be a JS expression (stripped by next-mdx-remote)
    const prose = stripCodeBlocks(content).replace(/`[^`\n]*`/g, "")
    assert.ok(!/<(?![A-Za-z/!])/.test(prose), `${file}: a bare "<" in prose breaks MDX; use &lt;`)
    assert.ok(!/[{}]/.test(prose), `${file}: "{" or "}" in prose is treated as a JS expression; put it in code`)
  }
})

test("getAllArticles exposes the new fields", () => {
  const all = getAllArticles()
  assert.equal(all.length, articles.length)
  for (const a of all) {
    assert.ok(a.updated >= a.date)
    assert.match(a.readingTime, /^\d+ min read$/)
    assert.ok(a.faqs.length >= 3)
  }
})

test("helpers", () => {
  assert.equal(headingId("1. Model resources, not actions"), "1-model-resources-not-actions")
  assert.equal(headingId("PUT vs `PATCH`"), "put-vs-patch")
  assert.deepEqual(extractHeadings("## A\n```\n## not a heading\n```\n## B"), [
    { text: "A", id: "a" },
    { text: "B", id: "b" },
  ])
  assert.deepEqual(normalizeFaqs([{ question: "Q?", answer: "A." }, { q: "Q2?", a: "" }, null]), [{ q: "Q?", a: "A." }])
  assert.equal(readingTime("word ".repeat(400)), "2 min read")
})

test("guide images exist, have their real dimensions and a descriptive alt", () => {
  const sizeOf = (file: string): [number, number] => {
    const buf = readFileSync(file)
    if (file.endsWith(".png")) return [buf.readUInt32BE(16), buf.readUInt32BE(20)]
    const svg = buf.toString("utf8")
    return [Number(svg.match(/<svg[^>]*\swidth="(\d+)"/)?.[1]), Number(svg.match(/<svg[^>]*\sheight="(\d+)"/)?.[1])]
  }
  let count = 0
  for (const { file, content } of articles) {
    for (const m of content.matchAll(/<GuideImage\s([^>]*)\/>/g)) {
      const attr = (name: string) => m[1].match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1] ?? ""
      const src = attr("src")
      const disk = `public${src}`
      assert.ok(src.startsWith("/learn/") && existsSync(disk), `${file}: image ${src} not found in public/`)
      assert.deepEqual(sizeOf(disk), [Number(attr("width")), Number(attr("height"))], `${file}: ${src} width/height don't match the file`)
      assert.ok(attr("alt").length >= 40, `${file}: ${src} needs a descriptive alt text`)
      count++
    }
  }
  assert.ok(count > 0, "no guide images found")
})

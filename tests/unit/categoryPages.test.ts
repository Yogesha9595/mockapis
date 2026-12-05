import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { categoryPages } from "@/data/categoryPages"
import { liveToolLinks, tools, isLive } from "@/data/tools"
import { toolPages } from "@/data/toolPages"

const liveCategories = [...new Set(tools.filter(isLive).map((t) => t.category))]

test("every category with a live tool has complete, unique page content", () => {
  for (const id of liveCategories) {
    const page = categoryPages[id]
    assert.ok(page, `${id}: missing in data/categoryPages.ts`)
    assert.ok(page.intro.length >= 2, `${id}: at least 2 intro paragraphs`)
    assert.equal(page.faq.length, 3, `${id}: exactly 3 FAQ entries`)
    assert.ok(page.metaDescription.length >= 120 && page.metaDescription.length <= 165, `${id}: meta description length ${page.metaDescription.length}`)
    const inCategory = liveToolLinks().filter((t) => t.category === id).map((t) => t.slug)
    assert.deepEqual([...page.picks.map((p) => p.slug)].sort(), [...inCategory].sort(), `${id}: one "use it when" line per live tool`)
    for (const g of page.guides) assert.ok(existsSync(`content/learn/${g}.mdx`), `${id}: guide ${g} does not exist`)
  }
  const pages = liveCategories.map((id) => categoryPages[id])
  for (const key of ["title", "h1", "metaDescription"] as const) {
    assert.equal(new Set(pages.map((p) => p[key])).size, pages.length, `duplicate ${key}`)
  }
})

test("category text is not copied from other category or tool pages", () => {
  const seen = new Map<string, string>()
  for (const page of Object.values(toolPages)) {
    for (const s of [page.intro, ...(page.about ?? []), ...page.faq.map((f) => f.answer)]) seen.set(s, "tool page")
  }
  for (const [id, page] of Object.entries(categoryPages)) {
    for (const s of [...page.intro, ...page.picks.map((p) => p.when), ...page.faq.map((f) => f.answer)]) {
      assert.ok(!seen.has(s), `${id}: "${s.slice(0, 60)}…" also on ${seen.get(s)}`)
      seen.set(s, id)
    }
  }
})

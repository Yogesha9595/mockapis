import { test, expect, TOOLS, openTool } from "./fixtures"

/* Feature 9: Related tools and a category link list on every tool page, from the registry */

for (const tool of Object.values(TOOLS)) {
  test(`${tool.slug}: related tools and browse-by-category link only to live pages`, async ({ page, request }) => {
    await openTool(page, tool)

    const related = page.getByRole("complementary").filter({ has: page.getByRole("heading", { name: "Related tools" }) })
    const relatedLinks = await related.getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")!))
    expect(relatedLinks.length).toBeGreaterThanOrEqual(4)
    expect(relatedLinks).not.toContain(`/tools/${tool.slug}`)

    const browse = page.getByRole("navigation", { name: "Browse tools by category" })
    await expect(browse.getByRole("heading", { level: 3 }).first()).toBeVisible()
    await expect(browse.locator('[aria-current="page"]')).toHaveCount(1)
    const browseLinks = await browse.getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")!))
    expect(browseLinks.some((h) => h.startsWith("/tools/category/"))).toBe(true)
    expect(browseLinks.length).toBeGreaterThanOrEqual(15)

    // Every linked page exists (planned tools would be 404)
    for (const href of new Set([...relatedLinks, ...browseLinks])) {
      const res = await request.get(href)
      expect(res.status(), href).toBe(200)
    }

    // The site footer keeps its category column
    await expect(page.getByRole("contentinfo").getByText("Tool categories")).toBeVisible()
  })
}

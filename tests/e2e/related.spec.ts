import { test, expect, TOOLS, openTool } from "./fixtures"

/* Feature 9: Related tools on every tool page and a categorised tool directory above the footer, from the registry */

for (const tool of Object.values(TOOLS)) {
  test(`${tool.slug}: related tools and the footer tool directory link only to live pages`, async ({ page, request }) => {
    await openTool(page, tool)

    const related = page.getByRole("complementary").filter({ has: page.getByRole("heading", { name: "Related tools" }) })
    const relatedLinks = await related.getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")!))
    expect(relatedLinks.length).toBeGreaterThanOrEqual(4)
    expect(relatedLinks).not.toContain(`/tools/${tool.slug}`)

    // Site-wide directory of every live tool, grouped by category, above the footer links
    const browse = page.getByRole("region", { name: "All developer tools" })
    await expect(browse.getByRole("heading", { level: 3 }).first()).toBeVisible()
    await expect(browse.locator(`a[href="/tools/${tool.slug}"]`)).toHaveCount(1)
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

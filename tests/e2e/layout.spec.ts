import { mkdirSync } from "node:fs"
import { test, expect, TOOLS, openTool, toolbar } from "./fixtures"

/* Phone width and dark theme: no horizontal scrolling, panels fit */

test.use({ viewport: { width: 375, height: 800 } })

for (const theme of ["light", "dark"] as const) {
  for (const tool of Object.values(TOOLS)) {
    test(`${tool.slug}: phone width, ${theme} theme`, async ({ page }) => {
      if (theme === "dark") await page.addInitScript(() => localStorage.setItem("theme", "dark"))
      await openTool(page, tool)
      await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark/ : /^(?!.*dark)/)

      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(await overflow()).toBeLessThanOrEqual(0)

      await toolbar(page).getByRole("button", { name: tool.loadExample }).click()
      await toolbar(page).getByRole("button", { name: "Share" }).click()
      await expect(page.getByRole("region", { name: "Share link" }).getByLabel("Share link", { exact: true })).toBeVisible()
      expect(await overflow()).toBeLessThanOrEqual(0)

      mkdirSync("test-results/screens", { recursive: true })
      await page.screenshot({ path: `test-results/screens/${tool.slug}-${theme}.png`, fullPage: false })

      await toolbar(page).getByRole("button", { name: /^Recent/ }).click()
      await expect(page.getByRole("region", { name: "Recent inputs" })).toBeVisible()
      expect(await overflow()).toBeLessThanOrEqual(0)
    })
  }
}

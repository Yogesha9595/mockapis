import type { Page } from "@playwright/test"
import { test, expect, TOOLS, openTool, waitForEditors, editorValue, typeInput, feedback, toolbar, type ToolInfo } from "./fixtures"

/* Feature 5: recent inputs, saved only in this browser */

const recentButton = (page: Page) => toolbar(page).getByRole("button", { name: /^Recent/ })
const panel = (page: Page) => page.getByRole("region", { name: "Recent inputs" })

async function runWith(page: Page, tool: ToolInfo, input: string) {
  await typeInput(page, tool, input)
  await toolbar(page).getByRole("button", { name: tool.primary, exact: true }).click()
  await expect.poll(() => editorValue(page, tool, "output")).not.toBe("")
}

test("json-formatter: last inputs listed newest first, restorable, kept after reload, clearable", async ({ page }) => {
  const tool = TOOLS.json
  await openTool(page, tool)
  await runWith(page, tool, '{"first":1}')
  await runWith(page, tool, '{"second":"🚀"}')
  await expect(recentButton(page)).toHaveText("Recent (2)")

  await recentButton(page).click()
  await expect(panel(page)).toContainText("Saved only in this browser.")
  const items = panel(page).getByRole("listitem")
  await expect(items).toHaveCount(2)
  await expect(items.first()).toContainText('{"second":"🚀"}')
  await items.nth(1).getByRole("button").click()
  await expect.poll(() => editorValue(page, tool, "input")).toBe('{"first":1}')
  await expect(feedback(page)).toContainText("Restored from recent inputs.")
  await expect(panel(page)).toHaveCount(0)

  await page.reload()
  await waitForEditors(page, tool)
  await expect(recentButton(page)).toHaveText("Recent (2)")
  await recentButton(page).click()
  await panel(page).getByRole("button", { name: "Clear history" }).click()
  await expect(panel(page)).toContainText("Nothing saved yet.")
  await expect(recentButton(page)).toHaveText("Recent")
  expect(await page.evaluate(() => localStorage.getItem("dul:history:json-formatter"))).toBeNull()

  // Switching saving off for this tool
  await panel(page).getByLabel("Don't save on this tool").check()
  await runWith(page, tool, '{"third":3}')
  await expect(recentButton(page)).toHaveText("Recent")
  await page.reload()
  await waitForEditors(page, tool)
  await recentButton(page).click()
  await expect(panel(page).getByLabel("Don't save on this tool")).toBeChecked()
  await expect(panel(page)).toContainText("Saving is off for this tool.")
})

test("base64-decoder: saving is off by default and can be switched on", async ({ page }) => {
  const tool = TOOLS.base64
  await openTool(page, tool)
  await runWith(page, tool, "8J+agCBoaQ==")
  await expect(recentButton(page)).toHaveText("Recent")
  await recentButton(page).click()
  await expect(panel(page)).toContainText("Saving is off for this tool.")
  await expect(panel(page).getByLabel("Don't save on this tool")).toBeChecked()
  expect(await page.evaluate(() => localStorage.getItem("dul:history:base64-decoder"))).toBeNull()

  await panel(page).getByLabel("Don't save on this tool").uncheck()
  await runWith(page, tool, "aGk=")
  await expect(recentButton(page)).toHaveText("Recent (1)")
})

test("uuid-generator: the count is remembered", async ({ page }) => {
  const tool = TOOLS.uuid
  await openTool(page, tool)
  await runWith(page, tool, "5")
  await expect(recentButton(page)).toHaveText("Recent (1)")
  await recentButton(page).click()
  await expect(panel(page).getByRole("listitem")).toHaveText(/^5/)
})

test("json-formatter: blocked localStorage does not break the tool", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("The operation is insecure.", "SecurityError")
      },
    })
  })
  const tool = TOOLS.json
  await openTool(page, tool)
  await runWith(page, tool, '{"ok":true}')
  // Kept in memory for this page only
  await expect(recentButton(page)).toHaveText("Recent (1)")
})

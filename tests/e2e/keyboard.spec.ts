import type { Page } from "@playwright/test"
import { test, expect, TOOLS, openTool, editorValue, typeInput, inputEditor, toolbar, clipboardText } from "./fixtures"

/* Feature 7: Ctrl+Enter runs the main action; every button is keyboard-reachable with a visible focus outline */

async function focusInfo(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    if (!el) return null
    const s = getComputedStyle(el)
    return {
      text: (el.getAttribute("aria-label") || el.textContent || "").trim(),
      tag: el.tagName,
      inToolbar: !!el.closest('[aria-label="Tool actions"]'),
      outline: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2,
    }
  })
}

for (const tool of Object.values(TOOLS)) {
  test(`${tool.slug}: Ctrl+Enter in the input runs ${tool.primary}`, async ({ page }) => {
    await openTool(page, tool)
    await typeInput(page, tool, tool === TOOLS.json ? '{"a":1}' : tool === TOOLS.base64 ? "aGk=" : "2")
    await inputEditor(page, tool).click()
    await page.keyboard.press("Control+Enter")
    await expect.poll(() => editorValue(page, tool, "output")).not.toBe("")
  })

  test(`${tool.slug}: Tab reaches every toolbar button with a visible outline, panels close with Escape`, async ({ page }) => {
    await openTool(page, tool)
    const buttons = toolbar(page).locator("button:not([disabled])")
    const labels = (await buttons.allInnerTexts()).map((t) => t.trim())
    expect(labels.length).toBeGreaterThan(3)

    // Start at the top of the page and Tab until the first toolbar button
    await page.locator("body").press("Home")
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    let info = await focusInfo(page)
    for (let i = 0; i < 80 && !info?.inToolbar; i++) {
      await page.keyboard.press("Tab")
      info = await focusInfo(page)
    }
    const reached: string[] = []
    while (info?.inToolbar) {
      expect(info.outline, `visible outline on "${info.text}"`).toBe(true)
      reached.push(info.text)
      await page.keyboard.press("Tab")
      info = await focusInfo(page)
    }
    expect(reached).toEqual(labels)

    // Open Share from the keyboard, then close it with Escape
    await toolbar(page).getByRole("button", { name: "Share" }).focus()
    await page.keyboard.press("Enter")
    const panel = page.getByRole("region", { name: "Share link" })
    await expect(panel).toBeVisible()
    await panel.getByRole("button", { name: "Close share link" }).focus()
    expect((await focusInfo(page))?.outline).toBe(true)
    await page.keyboard.press("Escape")
    await expect(panel).toHaveCount(0)
    await expect(toolbar(page).getByRole("button", { name: "Share" })).toBeFocused()
  })
}

test("json-formatter: the tree is one Tab stop and works with arrow keys", async ({ page }) => {
  const tool = TOOLS.json
  await openTool(page, tool)
  await toolbar(page).getByRole("button", { name: tool.loadExample }).click()
  await page.getByRole("tab", { name: "Tree" }).click()
  const tree = page.getByRole("tree", { name: "JSON tree" })
  await expect(tree.getByRole("treeitem").first()).toBeVisible()
  await page.getByRole("tab", { name: "Tree" }).focus()
  await page.keyboard.press("Tab")
  await expect(tree).toBeFocused()
  expect((await focusInfo(page))?.outline).toBe(true)

  // Sample: {"name","version","tags","active","owner":{"id","team"}}
  await page.keyboard.press("End")
  await page.keyboard.press("ArrowRight")
  await expect(tree.getByRole("treeitem", { name: /"id"/ })).toBeVisible()
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("Enter")
  await expect.poll(() => clipboardText(page)).toBe("$.owner.id")
  await page.keyboard.press("ArrowLeft")
  await page.keyboard.press("ArrowLeft")
  await expect(tree.getByRole("treeitem", { name: /"id"/ })).toHaveCount(0)
})

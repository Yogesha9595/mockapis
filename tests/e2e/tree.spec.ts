import { mkdirSync, writeFileSync } from "node:fs"
import { test, expect, TOOLS, openTool, editorValue, typeInput, uploadText, feedback, toolbar, clipboardText } from "./fixtures"

/* Feature 8: JSON tree view with collapsible nodes, counts and click-to-copy paths */

for (const slug of ["json-formatter", "json-validator"]) {
  test(`${slug}: Tree tab shows counts, expands nodes and copies paths`, async ({ page }) => {
    // The validator's output is plain text, so it has one Monaco editor
    const tool = { ...TOOLS.json, slug, monaco: slug === "json-validator" ? 1 : 2 }
    await openTool(page, tool)
    await typeInput(page, tool, '{"name":"Lab","tags":["json","🚀"],"owner":{"id":42,"team name":"tools"}}')
    await page.getByRole("tab", { name: "Tree" }).click()
    await expect(page.getByRole("tab", { name: "Tree" })).toHaveAttribute("aria-selected", "true")
    const tree = page.getByRole("tree", { name: "JSON tree" })
    const rows = tree.getByRole("treeitem")
    await expect(rows).toHaveCount(4)
    await expect(rows.first()).toContainText("{3}")
    await expect(tree.getByRole("treeitem", { name: /"tags"/ })).toContainText("[2]")

    // The caret expands; clicking a row copies its path
    await tree.getByRole("treeitem", { name: /"owner"/ }).locator("span[aria-hidden]").first().click()
    const team = tree.getByRole("treeitem", { name: /"team name"/ })
    await expect(team).toBeVisible()
    await team.click()
    await expect(feedback(page)).toContainText('Copied path $.owner["team name"]')
    expect(await clipboardText(page)).toBe('$.owner["team name"]')
    await expect(page.getByLabel("Selected path")).toHaveText('$.owner["team name"]')

    // Invalid JSON shows the parser error instead of a tree
    await typeInput(page, tool, '{"a":1,}')
    await expect(page.getByRole("tabpanel")).toContainText("Invalid JSON")
    // Back to text view
    await page.getByRole("tab", { name: /Formatted JSON|Validation result/ }).click()
    await expect(tree).toHaveCount(0)
  })
}

test("json-formatter: a 5 MB document stays responsive in the tree", async ({ page }) => {
  test.setTimeout(120_000)
  const tool = TOOLS.json
  // ~5 MB of realistic JSON (below the 5 MB = 5,242,880 byte upload limit)
  const items = Array.from({ length: 35_000 }, (_, i) => ({
    id: i,
    name: `Item ${i} 🚀`,
    tags: ["alpha", "beta", "gamma"],
    price: Math.round(i * 1.37 * 100) / 100,
    active: i % 2 === 0,
    owner: { id: i % 97, team: `team-${i % 13}`, email: null },
  }))
  const text = JSON.stringify({ meta: { count: items.length }, items })
  expect(Buffer.byteLength(text)).toBeGreaterThan(4_500_000)
  expect(Buffer.byteLength(text)).toBeLessThan(5 * 1024 * 1024)

  await openTool(page, tool)
  await uploadText(page, "big.json", text, "application/json")
  await expect(feedback(page)).toContainText("Loaded big.json.")
  await expect.poll(async () => (await editorValue(page, tool, "input")).length, { timeout: 30_000 }).toBe(text.length)

  const tree = page.getByRole("tree", { name: "JSON tree" })
  const time = async (action: () => Promise<unknown>) => {
    const t = Date.now()
    await action()
    return Date.now() - t
  }

  const openMs = await time(async () => {
    await page.getByRole("tab", { name: "Tree" }).click()
    await expect(tree.getByRole("treeitem").first()).toContainText("{2}")
  })

  // Expand the 35,000-item array: only rows in view are in the DOM
  const expandMs = await time(async () => {
    await tree.getByRole("treeitem", { name: /"items"/ }).locator("span[aria-hidden]").first().click()
    await expect(tree.getByRole("treeitem", { name: /^\s*0:/ })).toBeVisible()
  })
  await expect(tree.getByRole("treeitem", { name: /"items"/ })).toContainText("[35,000]")
  const domRows = await tree.getByRole("treeitem").count()
  expect(domRows).toBeLessThan(100)

  // Jump to the last item with the keyboard
  await tree.focus()
  const endMs = await time(async () => {
    await page.keyboard.press("End")
    await expect(tree.getByRole("treeitem", { name: /34999:/ })).toBeVisible()
  })
  await page.keyboard.press("Enter")
  await expect.poll(() => clipboardText(page)).toBe("$.items[34999]")

  // Moving the selection stays fast with 35,000 rows
  const keyMs = await time(async () => {
    await page.keyboard.press("ArrowUp")
    await expect(page.getByLabel("Selected path")).toHaveText("$.items[34998]")
  })

  const expandAllMs = await time(async () => {
    await page.getByRole("button", { name: "Expand all" }).click()
    await expect(feedback(page)).toContainText(/Expanded/)
  })

  const timings = { bytes: Buffer.byteLength(text), openMs, expandMs, endMs, keyMs, expandAllMs, domRows }
  console.log("5 MB tree timings:", JSON.stringify(timings))
  mkdirSync("test-results", { recursive: true })
  writeFileSync("test-results/tree-timing.json", JSON.stringify(timings, null, 2))
  expect(openMs).toBeLessThan(3000)
  expect(expandMs).toBeLessThan(3000)
  expect(keyMs).toBeLessThan(1000)
})

test("base64-decoder and uuid-generator have no Tree tab", async ({ page }) => {
  for (const tool of [TOOLS.base64, TOOLS.uuid]) {
    await openTool(page, tool)
    await expect(page.getByRole("tab", { name: "Tree" })).toHaveCount(0)
    await expect(toolbar(page)).toBeVisible()
  }
})

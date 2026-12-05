import { test, expect, TOOLS, openTool, waitForEditors, editorValue, typeInput, inputEditor, toolbar } from "./fixtures"

/* Feature 6: each tool's options are remembered in localStorage */

test("json-formatter: indent choice is used by Format and remembered after reload", async ({ page }) => {
  const tool = TOOLS.json
  await openTool(page, tool)
  const indent = page.getByRole("group", { name: "Options" }).getByLabel("Indent")
  await expect(indent).toHaveValue("2")
  await indent.selectOption("4")
  await typeInput(page, tool, '{"a":{"b":1}}')
  await toolbar(page).getByRole("button", { name: "Format JSON" }).click()
  await expect.poll(() => editorValue(page, tool, "output")).toBe('{\n    "a": {\n        "b": 1\n    }\n}')

  await page.reload()
  await waitForEditors(page, tool)
  await expect(indent).toHaveValue("4")
  await indent.selectOption("tab")
  await typeInput(page, tool, '{"a":1}')
  // Ctrl+Enter works while focus is inside the tool (here: the input editor)
  await inputEditor(page, tool).click()
  await page.keyboard.press("Control+Enter")
  await expect.poll(() => editorValue(page, tool, "output")).toBe('{\n\t"a": 1\n}')
  expect(await page.evaluate(() => localStorage.getItem("dul:options:json-formatter"))).toBe('{"indent":"tab"}')
})

test("uuid-generator: Uppercase is remembered after reload", async ({ page }) => {
  const tool = TOOLS.uuid
  await openTool(page, tool)
  const upper = page.getByRole("group", { name: "Options" }).getByLabel("Uppercase")
  await upper.check()
  await page.reload()
  await expect(upper).toBeChecked()
  await typeInput(page, tool, "2")
  await toolbar(page).getByRole("button", { name: "Generate" }).click()
  await expect.poll(() => editorValue(page, tool, "output")).toMatch(/^[0-9A-F-]{36}\n[0-9A-F-]{36}$/)
})

test("base64-decoder: has no options, so no options bar is shown", async ({ page }) => {
  await openTool(page, TOOLS.base64)
  await expect(page.getByRole("group", { name: "Options" })).toHaveCount(0)
})

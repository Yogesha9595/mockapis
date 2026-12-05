import { mkdirSync } from "node:fs"
import type { Page } from "@playwright/test"
import { test, expect, TOOLS, openTool, editorValue, typeInput, uploadText, feedback, toolbar, inputEditor, clipboardText, type ToolInfo } from "./fixtures"

/* The JSON Formatter, Validator and Minifier in the "editor" layout */

const FORMATTER = TOOLS.json
const VALIDATOR: ToolInfo = { ...TOOLS.json, slug: "json-validator", monaco: 1, primary: "Validate JSON" }
const MINIFIER: ToolInfo = { ...TOOLS.json, slug: "json-minify", primary: "Minify JSON" }
const ALL = [FORMATTER, VALIDATOR, MINIFIER]

const runTool = (page: Page, tool: ToolInfo) => toolbar(page).getByRole("button", { name: tool.primary }).click()
const verdict = (page: Page) => page.getByRole("tabpanel")

const VALID: [string, string][] = [
  ["nested objects", '{"a":{"b":{"c":{"d":null}}}}'],
  ["arrays", "[[],{},[1,[2,[3]]]]"],
  ["Unicode", '{"emoji":"👨‍👩‍👧🚀","hi":"नमस्ते","rtl":"שלום"}'],
  ["whitespace", ' \n\t{ "a" :\t[ 1 ,\n 2 ] , "s" : "  two  " } \n'],
  ["top-level string", '"text"'],
]

for (const tool of ALL) {
  test(`${tool.slug}: only its own actions`, async ({ page }) => {
    await openTool(page, tool)
    const names = (await toolbar(page).getByRole("button").allInnerTexts()).map((t) => t.trim())
    expect(names).toEqual([tool.primary, "Load sample", "Clear", "Upload file", "Load URL", "Share", "Recent"])
    await expect(page.getByRole("button", { name: "Copy", exact: true })).toHaveCount(tool === VALIDATOR ? 0 : 1)
    await expect(page.getByRole("button", { name: "Download" })).toHaveCount(tool === VALIDATOR ? 0 : 1)
    await expect(page.getByLabel("Indent")).toHaveCount(tool === FORMATTER ? 1 : 0)
  })

  test(`${tool.slug}: valid JSON`, async ({ page }) => {
    await openTool(page, tool)
    for (const [name, input] of VALID) {
      await typeInput(page, tool, input)
      await runTool(page, tool)
      const value = JSON.parse(input)
      if (tool === VALIDATOR) {
        await expect(verdict(page), name).toContainText("Valid JSON")
        await expect(verdict(page), name).toContainText("The top-level value is")
      } else {
        const expected = tool === FORMATTER ? JSON.stringify(value, null, 2) : JSON.stringify(value)
        await expect.poll(() => editorValue(page, tool, "output"), { message: name }).toBe(expected)
        await expect(feedback(page).getByRole("status"), name).toContainText(tool === FORMATTER ? "JSON formatted." : /Minified/)
      }
    }
  })

  test(`${tool.slug}: invalid JSON shows line and column, and Go to line moves the cursor`, async ({ page }) => {
    await openTool(page, tool)
    await typeInput(page, tool, '{\n  "port": 8080,\n  "debug": true\n  "host": "x"\n}')
    await runTool(page, tool)
    const message = tool === VALIDATOR ? verdict(page) : feedback(page)
    await expect(message).toContainText("Invalid JSON")
    await expect(message).toContainText("(line 4 column 3)")
    await message.getByRole("button", { name: "Go to line 4" }).click()
    const position = await page.evaluate(() => {
      type Editor = { getPosition(): { lineNumber: number; column: number }; hasTextFocus(): boolean }
      const e = (window as unknown as { monaco: { editor: { getEditors(): Editor[] } } }).monaco.editor.getEditors()[0]
      return { ...e.getPosition(), focused: e.hasTextFocus() }
    })
    expect(position).toEqual({ lineNumber: 4, column: 3, focused: true })
    // Editing makes the old message disappear
    await page.keyboard.press("Space")
    await expect(message).not.toContainText("Invalid JSON")
  })

  test(`${tool.slug}: empty input, sample and Clear`, async ({ page }) => {
    await openTool(page, tool)
    await runTool(page, tool)
    await expect(tool === VALIDATOR ? verdict(page) : feedback(page)).toContainText("Enter some JSON first.")
    await typeInput(page, tool, "   ")
    await runTool(page, tool)
    await expect(tool === VALIDATOR ? verdict(page) : feedback(page)).toContainText("Enter some JSON first.")
    await toolbar(page).getByRole("button", { name: "Load sample" }).click()
    await expect(feedback(page)).toContainText(`Sample loaded. Press ${tool.primary} to run it.`)
    await runTool(page, tool)
    if (tool === VALIDATOR) await expect(verdict(page)).toContainText("The top-level value is an object with 5 keys.")
    await toolbar(page).getByRole("button", { name: "Clear" }).click()
    await expect.poll(() => editorValue(page, tool, "input")).toBe("")
    await expect(feedback(page)).toHaveText("")
    if (tool === VALIDATOR) await expect(verdict(page)).toContainText("Press Validate JSON to check the input.")
    else expect(await editorValue(page, tool, "output")).toBe("")
  })

  test(`${tool.slug}: large input (about 4 MB)`, async ({ page }) => {
    test.setTimeout(120_000)
    await openTool(page, tool)
    const text = JSON.stringify(Array.from({ length: 50_000 }, (_, i) => ({ id: i, name: `Item ${i}`, tags: ["a", "b"], nested: { n: i } })))
    await uploadText(page, "large.json", text, "application/json")
    await expect(feedback(page)).toContainText("Loaded large.json.")
    const started = Date.now()
    await runTool(page, tool)
    if (tool === VALIDATOR) await expect(verdict(page)).toContainText("an array with 50000 items", { timeout: 30_000 })
    else await expect(feedback(page)).toContainText(tool === FORMATTER ? "JSON formatted." : /Minified/, { timeout: 30_000 })
    console.log(`${tool.slug}: ${(text.length / 1024 / 1024).toFixed(1)} MB in ${Date.now() - started} ms`)
  })

  test(`${tool.slug}: labels are not duplicated and the keyboard is not trapped`, async ({ page }) => {
    await openTool(page, tool)
    await expect(page.getByRole("textbox", { name: "JSON input" })).toHaveCount(1)
    await expect(page.getByRole("heading", { name: "JSON input" })).toHaveCount(0)
    await expect(page.getByRole("heading", { name: "Output view" })).toHaveCount(0)
    if (tool !== VALIDATOR) await expect(page.getByRole("textbox", { name: `${tool === FORMATTER ? "Formatted" : "Minified"} JSON, read only` })).toHaveCount(1)
    // No live region inside another
    expect(await page.locator("[aria-live] [role=status], [aria-live] [role=alert], [role=status] [role=status], [role=alert] [role=alert]").evaluateAll((els) => els.filter((e) => e.closest("main")).length)).toBe(0)
    const ids = await page.locator("[id]").evaluateAll((els) => els.map((e) => e.id))
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
    // Tab and Shift+Tab leave the editor
    await inputEditor(page, tool).click()
    const inEditor = () => page.evaluate(() => !!document.activeElement?.closest('[data-testid="input-dropzone"] .monaco-editor'))
    expect(await inEditor()).toBe(true)
    await page.keyboard.press("Tab")
    expect(await inEditor()).toBe(false)
    await page.keyboard.press("Shift+Tab")
    expect(await inEditor()).toBe(true)
    expect(await editorValue(page, tool, "input")).toBe("")
  })

  for (const [name, width, height] of [["desktop", 1280, 900], ["tablet", 768, 1024], ["phone", 375, 800], ["small phone", 320, 640]] as const) {
    for (const theme of ["light", "dark"] as const) {
      test(`${tool.slug}: ${name}, ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        if (theme === "dark") await page.addInitScript(() => localStorage.setItem("theme", "dark"))
        await openTool(page, tool)
        const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(await overflow()).toBeLessThanOrEqual(0)
        await toolbar(page).getByRole("button", { name: "Load sample" }).click()
        await runTool(page, tool)
        const result = tool === VALIDATOR ? verdict(page) : page.locator("section").filter({ has: page.getByRole("button", { name: "Download" }) })
        await expect(result).toBeInViewport()
        expect(await overflow()).toBeLessThanOrEqual(0)
        mkdirSync("test-results/screens", { recursive: true })
        await page.screenshot({ path: `test-results/screens/${tool.slug}-${name.replace(" ", "-")}-${theme}.png` })
        await typeInput(page, tool, '{"a": [1, 2,, 3]}')
        await runTool(page, tool)
        const error = (tool === VALIDATOR ? verdict(page) : feedback(page)).getByText("Invalid JSON")
        await expect(error).toBeInViewport()
        expect(await overflow()).toBeLessThanOrEqual(0)
        await page.screenshot({ path: `test-results/screens/${tool.slug}-${name.replace(" ", "-")}-${theme}-error.png` })
      })
    }
  }
}

test("json-validator: an edit clears the verdict", async ({ page }) => {
  await openTool(page, VALIDATOR)
  await typeInput(page, VALIDATOR, "[1]")
  await runTool(page, VALIDATOR)
  await expect(verdict(page)).toContainText("Valid JSON")
  await inputEditor(page, VALIDATOR).click()
  await page.keyboard.press("Control+End")
  await page.keyboard.type("x")
  await expect(verdict(page)).not.toContainText("Valid JSON")
})

test("json-minify: copy and download", async ({ page }) => {
  await openTool(page, MINIFIER)
  await typeInput(page, MINIFIER, '{ "a": 1 }')
  await runTool(page, MINIFIER)
  await expect(feedback(page)).toContainText("Minified from 10 to 7 bytes (30% smaller).")
  await page.getByRole("button", { name: "Copy", exact: true }).click()
  await expect.poll(() => clipboardText(page)).toBe('{"a":1}')
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download" }).click()])
  expect(download.suggestedFilename()).toBe("json-minify-minify.json")
})

test("output tabs switch with the arrow keys", async ({ page }) => {
  await openTool(page, VALIDATOR)
  await page.getByRole("tab", { name: "Validation result" }).focus()
  await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("tab", { name: "Tree" })).toBeFocused()
  await expect(page.getByRole("tab", { name: "Tree" })).toHaveAttribute("aria-selected", "true")
})

test("no request or analytics event carries the JSON", async ({ page }) => {
  const seen: string[] = []
  page.on("request", (r) => seen.push(r.url() + (r.postData() ?? "")))
  await page.addInitScript(() => {
    const w = window as unknown as { __events: string[]; gtag: (...a: unknown[]) => void }
    w.__events = []
    Object.defineProperty(w, "gtag", { configurable: true, get: () => (...a: unknown[]) => w.__events.push(JSON.stringify(a)), set: () => {} })
  })
  for (const tool of ALL) {
    await openTool(page, tool)
    await typeInput(page, tool, '{"marker":"zq9secret"}')
    await runTool(page, tool)
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => (window as unknown as { __events: string[] }).__events.join())).not.toContain("zq9secret")
  }
  expect(seen.join()).not.toContain("zq9secret")
})

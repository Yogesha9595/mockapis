import { readFileSync } from "node:fs"
import { test, expect, TOOLS, openTool, editorValue, typeInput, uploadText, feedback, toolbar, clipboardText, type ToolInfo } from "./fixtures"
import type { Page } from "@playwright/test"

/* Feature 3: Copy, Download with a sensible name, character and line counts */

const stats = (text: string) => {
  const characters = Array.from(text).length
  const lines = text === "" ? 0 : text.split("\n").length
  return `${characters.toLocaleString("en-US")} ${characters === 1 ? "character" : "characters"} · ${lines.toLocaleString("en-US")} ${lines === 1 ? "line" : "lines"}`
}

const outputPanel = (page: Page) => page.locator("section").filter({ has: page.getByRole("button", { name: "Download" }) })
const inputPanel = (page: Page) => page.getByTestId("input-dropzone")

async function checkOutput(page: Page, tool: ToolInfo, expectedName: string) {
  const output = await editorValue(page, tool, "output")
  expect(output).not.toBe("")
  await expect(outputPanel(page)).toContainText(stats(output))
  await expect(inputPanel(page)).toContainText(stats(await editorValue(page, tool, "input")))

  await outputPanel(page).getByRole("button", { name: "Copy" }).click()
  await expect(feedback(page)).toContainText("Output copied to clipboard.")
  expect(await clipboardText(page)).toBe(output)

  const [download] = await Promise.all([page.waitForEvent("download"), outputPanel(page).getByRole("button", { name: "Download" }).click()])
  expect(download.suggestedFilename()).toBe(expectedName)
  expect(readFileSync(await download.path(), "utf8")).toBe(output)
  return output
}

test("json-formatter: counts, copy and download named after the uploaded file", async ({ page }) => {
  const tool = TOOLS.json
  await openTool(page, tool)
  await expect(outputPanel(page)).toContainText("0 characters · 0 lines")
  await uploadText(page, "data.json", '{"b":[1,2],"a":"🚀"}')
  await expect.poll(() => editorValue(page, tool, "input")).not.toBe("")
  await toolbar(page).getByRole("button", { name: "Format JSON" }).click()
  const out = await checkOutput(page, tool, "data-format.json")
  expect(out).toBe('{\n  "b": [\n    1,\n    2\n  ],\n  "a": "🚀"\n}')
  await expect(outputPanel(page)).toContainText("39 characters · 7 lines")

})

test("base64-decoder: counts emoji as one character, download is .txt", async ({ page }) => {
  const tool = TOOLS.base64
  await openTool(page, tool)
  await typeInput(page, tool, "8J+agCBoaQ==")
  await toolbar(page).getByRole("button", { name: "Decode", exact: true }).click()
  const out = await checkOutput(page, tool, "base64-decoder-decode.txt")
  expect(out).toBe("🚀 hi")
  await expect(outputPanel(page)).toContainText("4 characters · 1 line")
})

test("uuid-generator: counts, copy and download", async ({ page }) => {
  const tool = TOOLS.uuid
  await openTool(page, tool)
  await typeInput(page, tool, "3")
  await toolbar(page).getByRole("button", { name: "Generate" }).click()
  const out = await checkOutput(page, tool, "uuid-generator-generate.txt")
  expect(out.split("\n")).toHaveLength(3)
  await expect(outputPanel(page)).toContainText("110 characters · 3 lines")
})

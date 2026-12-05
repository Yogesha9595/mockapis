import type { Locator, Page } from "@playwright/test"
import { test, expect, TOOLS, openTool, editorValue, uploadText, feedback, toolbar, inputEditor } from "./fixtures"

/* Feature 1: Load example, Upload file (5 MB, read locally), drag-and-drop */

async function dropFile(page: Page, target: Locator, name: string, content: string) {
  const dataTransfer = await page.evaluateHandle(
    ({ name, content }) => {
      const dt = new DataTransfer()
      dt.items.add(new File([content], name, { type: "text/plain" }))
      return dt
    },
    { name, content },
  )
  await target.dispatchEvent("dragenter", { dataTransfer })
  await target.dispatchEvent("dragover", { dataTransfer })
  return async () => target.dispatchEvent("drop", { dataTransfer })
}

for (const tool of Object.values(TOOLS)) {
  test(`${tool.slug}: Load example fills the input`, async ({ page }) => {
    await openTool(page, tool)
    await toolbar(page).getByRole("button", { name: tool.loadExample }).click()
    await expect.poll(() => editorValue(page, tool, "input")).not.toBe("")
    await expect(feedback(page)).toContainText(`${tool.loadExample.replace("Load s", "S").replace("Load e", "E")} loaded. Press ${tool.primary} to run it.`)
  })
}

for (const [tool, name, content] of [
  [TOOLS.json, "data.json", '{"emoji":"🚀","hindi":"नमस्ते"}'],
  [TOOLS.base64, "token.txt", "8J+agCBoaQ=="],
] as const) {
  test(`${tool.slug}: upload and drag-and-drop read the file locally`, async ({ page }) => {
    const requests: string[] = []
    page.on("request", (r) => requests.push(r.url()))
    await openTool(page, tool)

    await uploadText(page, name, content)
    await expect.poll(() => editorValue(page, tool, "input")).toBe(content)
    await expect(feedback(page)).toContainText(`Loaded ${name}.`)

    // Files over 5 MB are refused before reading; the input stays as it was
    await uploadText(page, "huge.txt", Buffer.alloc(5 * 1024 * 1024 + 1, "a"))
    await expect(feedback(page)).toContainText("huge.txt is 5.0 MB. The limit is 5 MB.")
    expect(await editorValue(page, tool, "input")).toBe(content)

    // Drop onto the editor itself: the overlay appears and the file replaces the input
    const drop = await dropFile(page, inputEditor(page, tool), "dropped.txt", `${content}\n`)
    await expect(page.getByText("Drop the file to load it")).toBeVisible()
    await drop()
    await expect(page.getByText("Drop the file to load it")).toBeHidden()
    await expect.poll(() => editorValue(page, tool, "input")).toBe(`${content}\n`)
    await expect(feedback(page)).toContainText("Loaded dropped.txt.")

    // Nothing was uploaded anywhere: no request carries the file content
    const encoded = encodeURIComponent(content)
    expect(requests.filter((u) => u.includes(encoded) || u.includes(content))).toEqual([])
  })
}

test("uuid-generator: a count input has no upload, URL or drop", async ({ page }) => {
  const tool = TOOLS.uuid
  await openTool(page, tool)
  await expect(toolbar(page).getByRole("button", { name: "Upload file" })).toHaveCount(0)
  await expect(toolbar(page).getByRole("button", { name: "Load URL" })).toHaveCount(0)
  await expect(page.getByTestId("file-input")).toHaveCount(0)
  const drop = await dropFile(page, inputEditor(page, tool), "ids.txt", "999")
  await expect(page.getByText("Drop the file to load it")).toHaveCount(0)
  await drop()
  expect(await editorValue(page, tool, "input")).toBe("")
})

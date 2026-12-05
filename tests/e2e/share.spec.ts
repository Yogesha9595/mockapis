import { test, expect, TOOLS, openTool, waitForEditors, editorValue, typeInput, uploadText, feedback, toolbar, clipboardText } from "./fixtures"

/* Feature 4: share link in the URL hash, compressed, nothing stored */

for (const [tool, input] of [
  [TOOLS.json, '{"emoji":"🚀","hindi":"नमस्ते","n":1}'],
  [TOOLS.base64, "8J+agCBoaQ=="],
  [TOOLS.uuid, "7"],
] as const) {
  test(`${tool.slug}: share link restores the input without running it`, async ({ page, context, baseURL }) => {
    await openTool(page, tool)
    await typeInput(page, tool, input)
    await toolbar(page).getByRole("button", { name: "Share" }).click()
    const panel = page.getByRole("region", { name: "Share link" })
    const field = panel.getByLabel("Share link", { exact: true })
    await expect(field).toHaveValue(new RegExp(`^${baseURL}/tools/${tool.slug}#s=1\\.[A-Za-z0-9_-]+$`))
    const link = await field.inputValue()
    await expect(panel).toContainText(`Link length: ${link.length.toLocaleString("en-US")} of 8,000 characters.`)
    await panel.getByRole("button", { name: "Copy link" }).click()
    await expect(feedback(page)).toContainText("Share link copied to clipboard.")
    expect(await clipboardText(page)).toBe(link)

    // Open the link in a new tab. Record where the address bar stood whenever a
    // Google script was added: it must never contain the shared data.
    const other = await context.newPage()
    await other.addInitScript(() => {
      const w = window as unknown as { __hrefAtGoogle: string[] }
      w.__hrefAtGoogle = []
      const original = Node.prototype.appendChild
      Node.prototype.appendChild = function <T extends Node>(this: Node, node: T): T {
        if (node instanceof HTMLScriptElement && /google/.test(node.src)) w.__hrefAtGoogle.push(location.href)
        return original.call(this, node) as T
      }
    })
    const requests: string[] = []
    other.on("request", (r) => requests.push(r.url()))
    await other.goto(link)
    await waitForEditors(other, tool)
    await expect.poll(() => editorValue(other, tool, "input")).toBe(input)
    await expect(feedback(other)).toContainText("Input restored from the share link. Nothing was run yet.")
    expect(await editorValue(other, tool, "output")).toBe("")
    expect(other.url()).toBe(`${baseURL}/tools/${tool.slug}`)
    const data = link.split("#")[1]
    const hrefs = await other.evaluate(() => (window as unknown as { __hrefAtGoogle: string[] }).__hrefAtGoogle)
    expect(hrefs.length).toBeGreaterThan(0)
    for (const h of hrefs) expect(h).not.toContain(data)
    expect(requests.filter((u) => u.includes(data.slice(4, 24)))).toEqual([])
  })
}

test("base64-decoder: input too large for a link says so instead of creating one", async ({ page }) => {
  const tool = TOOLS.base64
  await openTool(page, tool)
  // Random Base64 does not compress, so 20,000 characters cannot fit in 8,000
  const random = Buffer.from(Array.from({ length: 15_000 }, (_, i) => (i * 7919 + ((i * i) % 251)) % 256)).toString("base64")
  await uploadText(page, "big.txt", random)
  await expect.poll(() => editorValue(page, tool, "input")).toBe(random)
  await toolbar(page).getByRole("button", { name: "Share" }).click()
  const panel = page.getByRole("region", { name: "Share link" })
  await expect(panel).toContainText(/This input is too large for a share link: the link would be [\d,]+ characters, and the limit is 8,000\./)
  await expect(panel.getByLabel("Share link", { exact: true })).toHaveCount(0)
})

test("json-formatter: a share link pasted into the same tab (hash change) restores the input", async ({ page, baseURL }) => {
  const tool = TOOLS.json
  await openTool(page, tool)
  await typeInput(page, tool, '{"same":"tab"}')
  await toolbar(page).getByRole("button", { name: "Share" }).click()
  const link = await page.getByRole("region", { name: "Share link" }).getByLabel("Share link", { exact: true }).inputValue()
  await typeInput(page, tool, "{}")
  await Promise.all([page.waitForEvent("load"), page.evaluate((h) => (location.hash = h), link.split("#")[1])])
  await waitForEditors(page, tool)
  await expect.poll(() => editorValue(page, tool, "input")).toBe('{"same":"tab"}')
  expect(page.url()).toBe(`${baseURL}/tools/${tool.slug}`)
})

test("json-formatter: a damaged share link shows an error", async ({ page }) => {
  await page.goto("/tools/json-formatter#s=1.%%%")
  await expect(feedback(page).getByRole("alert")).toContainText("This share link is incomplete or damaged")
})

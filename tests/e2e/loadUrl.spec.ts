import { test, expect, TOOLS, openTool, editorValue, feedback, toolbar } from "./fixtures"

/* Feature 2: Load URL — fetched by the browser directly from the other site (stubbed here) */

const ORIGIN = "https://data.example.test"

for (const [tool, path, body] of [
  [TOOLS.json, "/files/sample.json", '{"loaded":true,"emoji":"🚀"}'],
  [TOOLS.base64, "/files/secret.b64", "8J+agCBoaQ=="],
] as const) {
  test(`${tool.slug}: Load URL fetches from the browser, and CORS refusals are explained`, async ({ page }) => {
    const seen: { url: string; headers: Record<string, string> }[] = []
    await page.route(`${ORIGIN}/**`, (route) => {
      const req = route.request()
      seen.push({ url: req.url(), headers: req.headers() })
      // blocked.* answers without CORS headers, like most sites do
      const cors: Record<string, string> = req.url().includes("blocked") ? {} : { "Access-Control-Allow-Origin": "*" }
      return route.fulfill({ status: 200, body, headers: { "Content-Type": "text/plain; charset=utf-8", ...cors } })
    })
    await openTool(page, tool)

    await toolbar(page).getByRole("button", { name: "Load URL" }).click()
    const panel = page.getByRole("region", { name: "Load from URL" })
    await expect(panel).toContainText("Your browser requests this URL directly from that site. It does not go through DevUtilities Lab.")
    await expect(panel.getByLabel("Public URL")).toBeFocused()

    await panel.getByLabel("Public URL").fill(`${ORIGIN}${path}`)
    await panel.getByRole("button", { name: "Load", exact: true }).click()
    await expect.poll(() => editorValue(page, tool, "input")).toBe(body)
    const name = path.split("/").pop()!
    await expect(feedback(page)).toContainText(`Loaded ${name} from the URL.`)
    await expect(panel).toHaveCount(0)
    // The request went straight to that site, without cookies or a referrer
    expect(seen).toHaveLength(1)
    expect(seen[0].headers.referer).toBeUndefined()
    expect(seen[0].headers.cookie).toBeUndefined()

    // A site without CORS headers: clear message, input unchanged
    await toolbar(page).getByRole("button", { name: "Load URL" }).click()
    await panel.getByLabel("Public URL").fill(`${ORIGIN}/files/blocked.json`)
    await panel.getByRole("button", { name: "Load", exact: true }).click()
    await expect(feedback(page).getByRole("alert")).toContainText("does not allow other websites to read it (CORS)")
    expect(await editorValue(page, tool, "input")).toBe(body)

    // Escape closes the panel and returns focus to the button
    await panel.getByLabel("Public URL").press("Escape")
    await expect(panel).toHaveCount(0)
    await expect(toolbar(page).getByRole("button", { name: "Load URL" })).toBeFocused()
  })
}

test("uuid-generator: Load URL is not offered for a count input", async ({ page }) => {
  await openTool(page, TOOLS.uuid)
  await expect(toolbar(page).getByRole("button", { name: "Load URL" })).toHaveCount(0)
})

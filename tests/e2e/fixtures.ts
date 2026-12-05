import { test as base, expect, type Locator, type Page } from "@playwright/test"

/**
 * Shared setup for every browser test:
 *  - Google analytics/ad requests are blocked, so tests never send real hits
 *    (the local build includes GA when NEXT_PUBLIC_GA_ID is set).
 *  - CSP violations and uncaught page errors fail the test.
 */
const BLOCKED = /googletagmanager\.com|google-analytics\.com|googlesyndication\.com|adtrafficquality\.google|doubleclick\.net/

export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = []
      await page.route(BLOCKED, (route) => route.abort())
      // Parallel workers share the system clipboard, so each page gets its own:
      // writeText/readText keep the text in the page (the app's calls are unchanged)
      await page.addInitScript(() => {
        let text = ""
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: {
            writeText: async (t: string) => void (text = String(t)),
            readText: async () => text,
          },
        })
      })
      await page.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (e) => {
          console.error(`CSP violation: ${e.violatedDirective} blocked ${e.blockedURI}`)
        })
      })
      page.on("console", (msg) => {
        const text = msg.text()
        if (/Content Security Policy|CSP violation/i.test(text)) problems.push(text)
      })
      page.on("pageerror", (err) => problems.push(`page error: ${err.message}`))
      await use(problems)
      expect(problems, "CSP violations or page errors").toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** monaco = number of Monaco editors on the page (0: plain textareas; 1: Monaco input, textarea output) */
export type ToolInfo = { slug: string; monaco: number; inputLabel: string; primary: string; loadExample: string }

export const TOOLS: Record<"json" | "base64" | "uuid", ToolInfo> = {
  json: { slug: "json-formatter", monaco: 2, inputLabel: "JSON input", primary: "Format JSON", loadExample: "Load sample" },
  base64: { slug: "base64-decoder", monaco: 0, inputLabel: "Base64 to decode", primary: "Decode", loadExample: "Load example" },
  uuid: { slug: "uuid-generator", monaco: 0, inputLabel: "How many UUIDs? (1–1000, empty = 1)", primary: "Generate", loadExample: "Load example" },
}

export async function openTool(page: Page, tool: ToolInfo) {
  await page.goto(`/tools/${tool.slug}`)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await waitForEditors(page, tool)
}

/** Monaco loads from the CDN after the page; wait until the tool's editors exist. */
export async function waitForEditors(page: Page, tool: ToolInfo) {
  if (!tool.monaco) return
  await page.waitForFunction((n) => (window as unknown as MonacoWindow).monaco?.editor.getEditors().length === n, tool.monaco, { timeout: 45_000 })
}

type MonacoWindow = { monaco?: { editor: { getEditors(): { getValue(): string; setValue(v: string): void }[] } } }

/** Value of the input (index 0) or output (index 1) editor. */
export async function editorValue(page: Page, tool: ToolInfo, which: "input" | "output"): Promise<string> {
  const monacoIndex = which === "input" ? 0 : 1
  if (monacoIndex < tool.monaco) {
    // Monaco uses CRLF line endings on Windows; compare with LF
    const value = await page.evaluate((idx) => (window as unknown as MonacoWindow).monaco!.editor.getEditors()[idx].getValue(), monacoIndex)
    return value.replace(/\r\n/g, "\n")
  }
  // Plain textareas: the first is the input unless the input is Monaco
  const area = page.locator("textarea:not(.monaco-editor textarea)").nth(which === "input" ? 0 : tool.monaco ? 0 : 1)
  return area.inputValue()
}

/** Type into the input like a user (Monaco or textarea). */
export async function typeInput(page: Page, tool: ToolInfo, text: string) {
  if (tool.monaco) {
    // Typing into Monaco auto-closes brackets and quotes; set the text like a paste instead
    await page.evaluate((t) => (window as unknown as MonacoWindow).monaco!.editor.getEditors()[0].setValue(t), text)
  } else {
    await page.getByLabel(tool.inputLabel).fill(text)
  }
}

export function inputEditor(page: Page, tool: ToolInfo): Locator {
  return tool.monaco ? page.getByTestId("input-dropzone").locator(".monaco-editor").first() : page.getByLabel(tool.inputLabel)
}

export function toolbar(page: Page): Locator {
  // role "toolbar" in the standard layout, "group" in the JSON tools' layout
  return page.locator('[aria-label="Tool actions"]')
}

/** The workbench's message area (errors, notes, confirmations). */
export function feedback(page: Page): Locator {
  return page.getByTestId("feedback")
}

/** Upload text through the hidden file input, as if picked with "Upload file". */
export async function uploadText(page: Page, name: string, text: string | Buffer, mimeType = "text/plain") {
  await page.getByTestId("file-input").setInputFiles({ name, mimeType, buffer: Buffer.isBuffer(text) ? text : Buffer.from(text) })
}

export async function clipboardText(page: Page): Promise<string> {
  return page.evaluate(() => navigator.clipboard.readText())
}

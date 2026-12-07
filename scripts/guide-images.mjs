/*
 * Images for the guides in content/learn, saved to public/learn/<slug>/.
 * Not part of the build: run it when a guide is added or its example changes,
 * then commit the images.
 *
 *   node scripts/guide-images.mjs og [slug…]     1200×630 featured image (og.png) per guide
 *   node scripts/guide-images.mjs shots [slug…]  tool screenshots showing each guide's example
 *
 * "shots" needs the static export served locally first:
 *   npm run build && node tests/e2e/server.mjs 4599
 *
 * Uses Playwright's Chromium (already a devDependency). Nothing is sent anywhere.
 */
import fs from "node:fs"
import path from "node:path"
import matter from "gray-matter"
import { chromium } from "@playwright/test"

const ROOT = process.cwd()
const CONTENT = path.join(ROOT, "content/learn")
const PUBLIC = path.join(ROOT, "public/learn")
const BASE = process.env.GUIDE_IMAGES_BASE ?? "http://localhost:4599"

/*
 * Screenshots: open the tool, put the guide's example in the input, run an action
 * and capture both panels. Each example must match the text of its guide.
 */
const SHOTS = {
  "jwt-explained": [
    {
      file: "jwt-decoder.png",
      tool: "jwt-decoder",
      input:
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzEyMyIsIm5hbWUiOiJBZGEgTG92ZWxhY2UiLCJyb2xlIjoiYWRtaW4iLCJpYXQiOjE3NjcyMjU2MDAsImV4cCI6MTc2NzIyOTIwMH0.uIJsoWf2Ntcoa9KN-FcO5aRTaQF5imIdp3ok9oODKcA",
      action: "Decode",
    },
  ],
  "cron-expressions-explained": [
    { file: "cron-parser.png", tool: "cron-expression-parser", input: "*/15 9-17 * * 1-5", action: "Explain", toggle: "Show times in UTC" },
  ],
  "base64-encoding-explained": [{ file: "base64-encoder.png", tool: "base64-encoder", input: "café", action: "Encode" }],
  "url-encoding-explained": [{ file: "url-encoder.png", tool: "url-encoder", input: "rock & roll / 50% off?", action: "Encode" }],
  "unix-timestamps-explained": [{ file: "timestamp-converter.png", tool: "timestamp-converter", input: "1767225600", action: "Convert" }],
}

function guides(only) {
  return fs
    .readdirSync(CONTENT)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => {
      const { data } = matter(fs.readFileSync(path.join(CONTENT, f), "utf8"))
      return { slug: f.replace(/\.mdx$/, ""), title: String(data.title), category: String(data.category ?? "Guide") }
    })
    .filter((g) => only.length === 0 || only.includes(g.slug))
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/* One accent per category, so cards in a feed differ at a glance */
const ACCENTS = ["#22c55e", "#38bdf8", "#a78bfa", "#f59e0b", "#f472b6", "#2dd4bf"]
const accentFor = (category) => ACCENTS[[...category].reduce((n, c) => n + c.charCodeAt(0), 0) % ACCENTS.length]

function ogHtml({ title, category }) {
  const accent = accentFor(category)
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
    background: #0b0f19; color: #e5e7eb; position: relative; overflow: hidden; }
  .grid { position: absolute; inset: 0; background-image:
    linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px);
    background-size: 48px 48px; }
  .glow { position: absolute; width: 700px; height: 700px; right: -200px; top: -260px; border-radius: 50%;
    background: radial-gradient(circle, ${accent}55 0%, transparent 65%); }
  .wrap { position: absolute; inset: 0; padding: 64px 72px; display: flex; flex-direction: column; }
  .brand { display: flex; align-items: center; gap: 16px; font-size: 30px; font-weight: 700; }
  .brand .lab { color: #9ca3af; font-weight: 600; }
  .brand .u { color: #22c55e; }
  .tag { margin-top: 64px; display: inline-flex; align-self: flex-start; padding: 8px 18px; border-radius: 999px;
    border: 2px solid ${accent}; color: ${accent}; font-size: 22px; font-weight: 600; letter-spacing: .5px; }
  h1 { margin-top: 24px; font-size: 68px; line-height: 1.1; font-weight: 800; letter-spacing: -1px; color: #f9fafb; max-width: 1000px; }
  .foot { margin-top: auto; display: flex; justify-content: space-between; font-size: 24px; color: #9ca3af; }
  </style></head><body><div class="grid"></div><div class="glow"></div><div class="wrap">
  <div class="brand">
    <svg width="52" height="52" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#22c55e"/>
    <path d="M11.5 11 7 16l4.5 5M20.5 11 25 16l-4.5 5M17.6 9.5l-3.2 13" fill="none" stroke="#052e16" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span>Dev<span class="u">Utilities</span> <span class="lab">Lab</span></span>
  </div>
  <span class="tag">${esc(category)} guide</span>
  <h1>${esc(title)}</h1>
  <div class="foot"><span>By Yogesh Athawale</span><span>devutilitieslab.com/learn</span></div>
  </div></body></html>`
}

async function makeOg(browser, list) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  for (const g of list) {
    await page.setContent(ogHtml(g))
    // Long titles: shrink until the heading fits above the footer
    await page.evaluate(() => {
      const h = document.querySelector("h1")
      let size = 68
      while (h.getBoundingClientRect().bottom > 520 && size > 40) h.style.fontSize = `${(size -= 2)}px`
    })
    const dir = path.join(PUBLIC, g.slug)
    fs.mkdirSync(dir, { recursive: true })
    await page.screenshot({ path: path.join(dir, "og.png") })
    console.log("og", g.slug)
  }
  await page.close()
}

async function makeShots(browser, list) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 })
  // Light theme, and no saved history or options from earlier runs
  await context.addInitScript(() => {
    localStorage.clear()
    localStorage.setItem("theme", "light")
  })
  const page = await context.newPage()
  for (const g of list) {
    for (const shot of SHOTS[g.slug] ?? []) {
      await page.goto(`${BASE}/tools/${shot.tool}`, { waitUntil: "networkidle" })
      // Wait for every Monaco editor on the page (input and/or output) to mount
      await page.waitForFunction(() => document.querySelectorAll("pre[aria-hidden=true].absolute").length === 0, null, { timeout: 30_000 })
      const zone = page.locator("[data-testid=input-dropzone]")
      if ((await zone.locator(".monaco-editor").count()) > 0) {
        // The input editor is the first Monaco instance inside the drop zone
        await page.evaluate((t) => {
          const el = document.querySelector("[data-testid=input-dropzone] .monaco-editor")
          const ed = window.monaco.editor.getEditors().find((e) => el?.contains(e.getDomNode()))
          ed.setValue(t)
        }, shot.input)
      } else {
        await zone.locator("textarea").first().fill(shot.input)
      }
      if (shot.toggle) await page.getByLabel(shot.toggle).check()
      await page.getByRole("button", { name: shot.action, exact: true }).first().click()
      // Output panel: wait until its size line is no longer "0 characters"
      await page.waitForFunction(() => !/Output size: 0 characters/.test(document.body.innerText), null, { timeout: 10_000 }).catch(() => {})
      await page.waitForTimeout(400)
      // Both panels: the grid that holds the input drop zone
      const grid = page.locator("[data-testid=input-dropzone]").locator("xpath=..")
      const file = path.join(PUBLIC, g.slug, shot.file)
      fs.mkdirSync(path.dirname(file), { recursive: true })
      await grid.screenshot({ path: file })
      console.log("shot", g.slug, shot.file)
    }
  }
  await context.close()
}

const [mode, ...only] = process.argv.slice(2)
if (mode !== "og" && mode !== "shots") {
  console.error("Usage: node scripts/guide-images.mjs og|shots [slug…]")
  process.exit(1)
}
const browser = await chromium.launch()
try {
  if (mode === "og") await makeOg(browser, guides(only))
  else await makeShots(browser, guides(only.length ? only : Object.keys(SHOTS)))
} finally {
  await browser.close()
}

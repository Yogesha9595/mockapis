import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import vm from "node:vm"

import {
  createShareLink,
  fromBase64Url,
  isShareHash,
  MAX_SHARE_URL_LENGTH,
  readShareHash,
  SHARE_CAPTURE_SCRIPT,
  toBase64Url,
} from "@/lib/workbench/share"

const PAGE = "https://devutilitieslab.com/tools/json-formatter"

test("share: round trip keeps Unicode, emoji, whitespace and newlines exactly", async () => {
  const inputs = [
    '{"name":"José","emoji":"🚀👨‍👩‍👧","hindi":"नमस्ते"}',
    "  leading and trailing spaces  \n\ttab\r\nCRLF\n",
    "SGVsbG8sIFdvcmxkISDgpKjgpK7gpLjgpY3gpKTgpYcg8J+agA==",
    "5",
  ]
  for (const input of inputs) {
    const link = await createShareLink(PAGE, input)
    assert.ok(link.ok, `link for ${JSON.stringify(input)}`)
    if (!link.ok) continue
    assert.ok(link.url.startsWith(`${PAGE}#s=1.`))
    assert.equal(link.length, link.url.length)
    const hash = link.url.slice(link.url.indexOf("#"))
    assert.ok(isShareHash(hash))
    assert.deepEqual(await readShareHash(hash), { ok: true, input })
  }
})

test("share: an existing hash on the page URL is replaced, not appended to", async () => {
  const link = await createShareLink(`${PAGE}#s=1.old`, "x")
  assert.ok(link.ok && link.url.split("#").length === 2)
})

test("share: empty input makes no link", async () => {
  assert.deepEqual(await createShareLink(PAGE, ""), { ok: false, reason: "empty" })
})

test("share: input too large for the 8,000-character limit is refused with its length", async () => {
  // Random-looking text does not compress, so the link must exceed the limit
  let text = ""
  let seed = 7
  for (let i = 0; i < 20_000; i++) {
    seed = (seed * 1103515245 + 12345) % 2 ** 31
    text += String.fromCharCode(33 + (seed % 90))
  }
  const link = await createShareLink(PAGE, text)
  assert.equal(link.ok, false)
  if (!link.ok && link.reason === "too-long") assert.ok(link.length > MAX_SHARE_URL_LENGTH)
  else assert.fail("expected too-long")
})

test("share: repetitive input compresses well below the limit", async () => {
  const json = JSON.stringify(Array.from({ length: 2000 }, (_, i) => ({ id: i % 10, ok: true })))
  const link = await createShareLink(PAGE, json)
  assert.ok(link.ok && link.length < MAX_SHARE_URL_LENGTH, `json of ${json.length} chars`)
})

test("share: damaged, foreign and future links give a clear error instead of throwing", async () => {
  for (const hash of ["#s=1.", "#s=1.!!!", "#s=1.AAAA", "#other", "#s=1.a"]) {
    const r = await readShareHash(hash)
    assert.equal(r.ok, false, hash)
    if (!r.ok) assert.match(r.error, /damaged|incomplete/, hash)
  }
  const future = await readShareHash("#s=2.abc")
  assert.ok(!future.ok && /newer version/.test(future.error))
})

test("share: links that expand past the size cap are refused (compression bomb guard)", async () => {
  const link = await createShareLink(PAGE, "a".repeat(100_000))
  assert.ok(link.ok)
  if (!link.ok) return
  const r = await readShareHash(link.url.slice(link.url.indexOf("#")), 50_000)
  assert.ok(!r.ok && /more than 5 MB/.test(r.error))
})

test("share: base64url helpers round trip all byte values", () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, i) => i)
  const text = toBase64Url(bytes)
  assert.match(text, /^[A-Za-z0-9_-]+$/)
  assert.deepEqual(fromBase64Url(text), bytes)
  assert.equal(fromBase64Url("abc$"), null)
})

test("share capture script strips the hash on tool pages only, before other scripts run", () => {
  const run = (href: string) => {
    const url = new URL(href)
    const calls: string[] = []
    const window: Record<string, unknown> = {}
    const context = {
      window,
      location: { hash: url.hash, pathname: url.pathname, search: url.search },
      history: { state: null, replaceState: (_s: unknown, _t: string, u: string) => calls.push(u) },
    }
    vm.runInNewContext(SHARE_CAPTURE_SCRIPT, context)
    return { stored: window.__dulShare, calls }
  }
  assert.deepEqual(run("https://x.test/tools/json-formatter?a=1#s=1.abc"), { stored: "#s=1.abc", calls: ["/tools/json-formatter?a=1"] })
  assert.deepEqual(run("https://x.test/tools/json-formatter#section"), { stored: undefined, calls: [] })
  assert.deepEqual(run("https://x.test/learn/x#s=1.abc"), { stored: undefined, calls: [] })

  // It must be the first script in <head>, ahead of the Google tags bootstrap
  const layout = readFileSync("app/layout.tsx", "utf8")
  const capture = layout.indexOf('id="share-capture"')
  assert.ok(capture > 0 && capture < layout.indexOf('id="google-tags-bootstrap"'))
  assert.ok(capture < layout.indexOf("<script", layout.indexOf("<head>") + 1) + 40, "first <script> in head")
})

import { test } from "node:test"
import assert from "node:assert/strict"

import { loadUrl, nameFromUrl, parsePublicUrl } from "@/lib/workbench/loadUrl"

type Call = { url: string; init: RequestInit }

function fakeFetch(respond: (url: string, init: RequestInit) => Promise<Response> | Response) {
  const calls: Call[] = []
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return respond(url, init)
  }) as unknown as typeof fetch
  return { impl, calls }
}

test("parsePublicUrl: only http(s) without credentials", () => {
  assert.ok(parsePublicUrl(" https://example.com/a.json ").ok)
  assert.ok(parsePublicUrl("http://example.com").ok)
  for (const bad of ["", "example.com", "ftp://x.test/a", "javascript:alert(1)", "file:///etc/passwd", "data:text/plain,hi"]) {
    assert.equal(parsePublicUrl(bad).ok, false, bad)
  }
  const creds = parsePublicUrl("https://user:pw@example.com/")
  assert.ok(!creds.ok && /user name and password/.test(creds.error))
})

test("loadUrl: returns text, sends no cookies or referrer", async () => {
  const { impl, calls } = fakeFetch(() => new Response('{"emoji":"🚀"}', { status: 200 }))
  const r = await loadUrl("https://api.example.com/v1/data.json?x=1", { fetchImpl: impl })
  assert.deepEqual(r, { ok: true, text: '{"emoji":"🚀"}', name: "data.json" })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].init.credentials, "omit")
  assert.equal(calls[0].init.referrerPolicy, "no-referrer")
  assert.equal(calls[0].init.mode, "cors")
})

test("loadUrl: invalid address never calls fetch", async () => {
  const { impl, calls } = fakeFetch(() => new Response(""))
  const r = await loadUrl("not a url", { fetchImpl: impl })
  assert.equal(r.ok, false)
  assert.equal(calls.length, 0)
})

test("loadUrl: CORS/network failure gives the CORS explanation", async () => {
  const { impl } = fakeFetch(() => Promise.reject(new TypeError("Failed to fetch")))
  const r = await loadUrl("https://no-cors.example.com/file.json", { fetchImpl: impl })
  assert.ok(!r.ok)
  if (!r.ok) {
    assert.match(r.error, /no-cors\.example\.com/)
    assert.match(r.error, /CORS/)
    assert.match(r.error, /Upload file/)
  }
})

test("loadUrl: HTTP errors name the status", async () => {
  const { impl } = fakeFetch(() => new Response("nope", { status: 404, statusText: "Not Found" }))
  const r = await loadUrl("https://example.com/missing.json", { fetchImpl: impl })
  assert.deepEqual(r, { ok: false, error: "example.com answered with HTTP 404 Not Found, so nothing was loaded." })
})

test("loadUrl: responses over the limit are refused (declared or streamed)", async () => {
  const declared = fakeFetch(() => new Response("x", { headers: { "content-length": "999999999" } }))
  const a = await loadUrl("https://example.com/big", { fetchImpl: declared.impl })
  assert.ok(!a.ok && /larger than 5 MB/.test(a.error))

  const streamed = fakeFetch(() => new Response("y".repeat(2000)))
  const b = await loadUrl("https://example.com/big", { fetchImpl: streamed.impl, maxBytes: 1000 })
  assert.ok(!b.ok && /larger than/.test(b.error))
})

test("loadUrl: timeout and cancellation", async () => {
  const hang = fakeFetch(
    (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))
      }),
  )
  const t = await loadUrl("https://slow.example.com/", { fetchImpl: hang.impl, timeoutMs: 20 })
  assert.deepEqual(t, { ok: false, error: "slow.example.com did not answer within 1 second." })

  const controller = new AbortController()
  const pending = loadUrl("https://slow.example.com/", { fetchImpl: hang.impl, signal: controller.signal })
  controller.abort()
  assert.deepEqual(await pending, { ok: false, error: "Loading was cancelled." })
})

test("nameFromUrl: last path segment, decoded, or the host", () => {
  assert.equal(nameFromUrl(new URL("https://x.test/a/b/My%20File.json")), "My File.json")
  assert.equal(nameFromUrl(new URL("https://x.test/")), "x.test")
  assert.equal(nameFromUrl(new URL("https://x.test/%E0%A4")), "%E0%A4")
})

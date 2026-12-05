/**
 * "Load URL": fetch a public URL directly from the user's browser.
 * The request goes from the browser to that site, never through our servers.
 * Cookies and the referrer are not sent.
 */

export const MAX_URL_BYTES = 5 * 1024 * 1024
export const URL_TIMEOUT_MS = 15_000

export type LoadUrlResult = { ok: true; text: string; name: string } | { ok: false; error: string }

export function parsePublicUrl(raw: string): { ok: true; url: URL } | { ok: false; error: string } {
  const text = raw.trim()
  const invalid = { ok: false as const, error: "Enter a full web address that starts with https:// (or http://)." }
  if (!text) return invalid
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return invalid
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return invalid
  if (url.username || url.password) {
    return { ok: false, error: "Remove the user name and password from the address; this tool only loads public URLs." }
  }
  return { ok: true, url }
}

/** File name for downloads and messages: the last path segment, else the host. */
export function nameFromUrl(url: URL): string {
  const last = url.pathname.split("/").filter(Boolean).pop()
  try {
    return last ? decodeURIComponent(last) : url.hostname
  } catch {
    return last ?? url.hostname
  }
}

type Options = {
  fetchImpl?: typeof fetch
  timeoutMs?: number
  maxBytes?: number
  /** Lets the caller cancel (e.g. when the panel is closed) */
  signal?: AbortSignal
}

const tooLarge = (max: number) => `The response is larger than ${Math.round(max / 1024 / 1024)} MB, the most this tool loads.`

export async function loadUrl(raw: string, opts: Options = {}): Promise<LoadUrlResult> {
  const parsed = parsePublicUrl(raw)
  if (!parsed.ok) return parsed
  const { url } = parsed
  const { fetchImpl = fetch, timeoutMs = URL_TIMEOUT_MS, maxBytes = MAX_URL_BYTES, signal } = opts

  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const onCallerAbort = () => controller.abort()
  signal?.addEventListener("abort", onCallerAbort)

  try {
    const res = await fetchImpl(url.href, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      redirect: "follow",
      signal: controller.signal,
    })
    if (!res.ok) {
      const status = `${res.status}${res.statusText ? ` ${res.statusText}` : ""}`
      return { ok: false, error: `${url.hostname} answered with HTTP ${status}, so nothing was loaded.` }
    }
    const declared = Number(res.headers.get("content-length"))
    if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, error: tooLarge(maxBytes) }

    // Read in chunks so an endless or huge response is cut off at the limit
    const chunks: Uint8Array[] = []
    let total = 0
    if (res.body) {
      const reader = res.body.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        total += value.length
        if (total > maxBytes) {
          await reader.cancel().catch(() => {})
          return { ok: false, error: tooLarge(maxBytes) }
        }
        chunks.push(value)
      }
    } else {
      const buf = new Uint8Array(await res.arrayBuffer())
      if (buf.length > maxBytes) return { ok: false, error: tooLarge(maxBytes) }
      chunks.push(buf)
      total = buf.length
    }
    const bytes = new Uint8Array(total)
    let offset = 0
    for (const c of chunks) {
      bytes.set(c, offset)
      offset += c.length
    }
    return { ok: true, text: new TextDecoder("utf-8").decode(bytes), name: nameFromUrl(url) }
  } catch {
    if (timedOut) {
      const secs = Math.ceil(timeoutMs / 1000)
      return { ok: false, error: `${url.hostname} did not answer within ${secs} ${secs === 1 ? "second" : "seconds"}.` }
    }
    if (signal?.aborted) return { ok: false, error: "Loading was cancelled." }
    // Browsers report a CORS refusal and a network failure as the same TypeError
    return {
      ok: false,
      error:
        `Your browser could not read ${url.hostname}. Most often the site does not allow other websites to read it (CORS); ` +
        "it may also be offline, or the address may be wrong. Download the file and use Upload file instead.",
    }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener("abort", onCallerAbort)
  }
}

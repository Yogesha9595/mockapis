/**
 * Share links: the input is compressed (deflate-raw, built into browsers via
 * CompressionStream) and base64url-encoded into the URL hash, e.g.
 * https://devutilitieslab.com/tools/json-formatter#s=1.<data>
 *
 * The part after # is never sent to any server, and nothing is stored.
 * Opening a link only restores the input; it does not run the tool.
 */

/** Hash marker. Version "1" = deflate-raw + base64url of the UTF-8 input. */
export const SHARE_HASH_PREFIX = "#s="
const VERSION = "1."

/** Longest link we create. Longer links break in chat apps, email clients and some browsers. */
export const MAX_SHARE_URL_LENGTH = 8000

/** Opening a link refuses data that would expand beyond this (protects against compression bombs). */
export const MAX_SHARED_INPUT_BYTES = 5 * 1024 * 1024

export type ShareLinkResult =
  | { ok: true; url: string; length: number }
  | { ok: false; reason: "empty" | "unsupported" }
  | { ok: false; reason: "too-long"; length: number }

export type ShareReadResult = { ok: true; input: string } | { ok: false; error: string }

export function isShareHash(hash: string): boolean {
  return hash.startsWith(SHARE_HASH_PREFIX)
}

export function shareSupported(): boolean {
  return typeof CompressionStream !== "undefined" && typeof DecompressionStream !== "undefined"
}

/* ---------------- base64url ---------------- */

export function toBase64Url(bytes: Uint8Array): string {
  let binary = ""
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

export function fromBase64Url(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) return null
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "="))
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes
  } catch {
    return null
  }
}

/* ---------------- compression ---------------- */

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("deflate-raw"))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** Inflate, stopping as soon as the output passes `maxBytes`. Returns null for corrupt or oversized data. */
async function inflate(bytes: Uint8Array, maxBytes: number): Promise<Uint8Array | "too-large" | null> {
  try {
    const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader()
    const chunks: Uint8Array[] = []
    let total = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.length
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        return "too-large"
      }
      chunks.push(value)
    }
    const out = new Uint8Array(total)
    let offset = 0
    for (const c of chunks) {
      out.set(c, offset)
      offset += c.length
    }
    return out
  } catch {
    return null
  }
}

/* ---------------- public API ---------------- */

/** Build a share link for `input` on the page `pageUrl` (any existing hash is replaced). */
export async function createShareLink(pageUrl: string, input: string): Promise<ShareLinkResult> {
  if (input === "") return { ok: false, reason: "empty" }
  if (!shareSupported()) return { ok: false, reason: "unsupported" }
  const base = pageUrl.split("#")[0]
  const compressed = await deflate(new TextEncoder().encode(input))
  const url = `${base}${SHARE_HASH_PREFIX}${VERSION}${toBase64Url(compressed)}`
  if (url.length > MAX_SHARE_URL_LENGTH) return { ok: false, reason: "too-long", length: url.length }
  return { ok: true, url, length: url.length }
}

/** Decode a share hash ("#s=1.…" or "s=1.…") back into the input text. */
export async function readShareHash(hash: string, maxBytes = MAX_SHARED_INPUT_BYTES): Promise<ShareReadResult> {
  const data = hash.replace(/^#/, "")
  const broken: ShareReadResult = { ok: false, error: "This share link is incomplete or damaged, so its input could not be restored." }
  if (!data.startsWith("s=")) return broken
  const body = data.slice(2)
  if (!body.startsWith(VERSION)) {
    return { ok: false, error: "This share link was made with a newer version of the site. Reload the page and try again." }
  }
  if (!shareSupported()) return { ok: false, error: "Your browser cannot open share links. Update it to a current version." }
  const bytes = fromBase64Url(body.slice(VERSION.length))
  if (!bytes || bytes.length === 0) return broken
  const inflated = await inflate(bytes, maxBytes)
  if (inflated === "too-large") return { ok: false, error: "This share link expands to more than 5 MB, so it was not opened." }
  if (!inflated) return broken
  try {
    return { ok: true, input: new TextDecoder("utf-8", { fatal: true }).decode(inflated) }
  } catch {
    return broken
  }
}

/**
 * Inline script for <head>, run before any analytics or ad script: it moves a
 * share hash out of the address bar (into window.__dulShare), so third-party
 * scripts that read location.href never see the shared input.
 */
export const SHARE_CAPTURE_SCRIPT =
  "(function(){try{var h=location.hash;if(h.indexOf('#s=')!==0||location.pathname.indexOf('/tools/')!==0)return;" +
  "window.__dulShare=h;history.replaceState(history.state,'',location.pathname+location.search)}catch(e){}})();"

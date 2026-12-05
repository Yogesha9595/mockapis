import { ok, type ToolResult } from "./types"

/** SHA digests via the Web Crypto API (UTF-8 input, lowercase hex output). */
export const HASH_ALGORITHMS = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"] as const
export type HashAlgorithm = (typeof HASH_ALGORITHMS)[number]

export async function hashText(text: string, algorithm: HashAlgorithm): Promise<string> {
  const digest = await crypto.subtle.digest(algorithm, new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("")
}

/* ---------------- MD5 (RFC 1321) ----------------
   Web Crypto has no MD5, so it is implemented here. MD5 is broken for security
   (collisions are easy to create); it is offered for checksums and legacy systems. */

const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21]
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0)

export function md5(bytes: Uint8Array): string {
  const bitLength = bytes.length * 8
  const padded = new Uint8Array((((bytes.length + 8) >> 6) + 1) << 6)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(padded.length - 8, bitLength >>> 0, true)
  view.setUint32(padded.length - 4, Math.floor(bitLength / 2 ** 32), true)

  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476
  const M = new Uint32Array(16)
  for (let off = 0; off < padded.length; off += 64) {
    for (let j = 0; j < 16; j++) M[j] = view.getUint32(off + j * 4, true)
    let A = a0, B = b0, C = c0, D = d0
    for (let i = 0; i < 64; i++) {
      let F: number, g: number
      if (i < 16) [F, g] = [(B & C) | (~B & D), i]
      else if (i < 32) [F, g] = [(D & B) | (~D & C), (5 * i + 1) % 16]
      else if (i < 48) [F, g] = [B ^ C ^ D, (3 * i + 5) % 16]
      else [F, g] = [C ^ (B | ~D), (7 * i) % 16]
      F = (F + A + K[i] + M[g]) >>> 0
      A = D
      D = C
      C = B
      B = (B + ((F << S[i]) | (F >>> (32 - S[i])))) >>> 0
    }
    a0 = (a0 + A) >>> 0
    b0 = (b0 + B) >>> 0
    c0 = (c0 + C) >>> 0
    d0 = (d0 + D) >>> 0
  }
  const out = new DataView(new ArrayBuffer(16))
  ;[a0, b0, c0, d0].forEach((v, i) => out.setUint32(i * 4, v, true))
  return Array.from(new Uint8Array(out.buffer), (b) => b.toString(16).padStart(2, "0")).join("")
}

/* ---------------- Hash generator tool ---------------- */


/** MD5, SHA-1, SHA-256, SHA-384 and SHA-512 of the UTF-8 text, one per line. Empty text has hashes too. */
export async function generateHashes(input: string, { uppercase = false } = {}): Promise<ToolResult> {
  const bytes = new TextEncoder().encode(input)
  const sha = await Promise.all(HASH_ALGORITHMS.map((a) => hashText(input, a)))
  const rows: [string, string][] = [["MD5", md5(bytes)], ...HASH_ALGORITHMS.map((a, i): [string, string] => [a, sha[i]])]
  const output = rows.map(([name, hex]) => `${`${name}:`.padEnd(9)}${uppercase ? hex.toUpperCase() : hex}`).join("\n")
  const size = bytes.length.toLocaleString("en-US")
  return ok(output, input ? `Hashed ${size} ${bytes.length === 1 ? "byte" : "bytes"} of UTF-8 text.` : "Hashes of empty text (0 bytes).")
}

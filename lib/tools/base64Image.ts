import { fail, ok, type ToolResult } from "./types"
import { decodeBase64ToBytes } from "./base64"

/**
 * Base64 / data URI → image. The format is detected from the decoded bytes
 * (magic numbers), not trusted from the data URI, and the pixel size is read
 * from the file header without decoding the image.
 */

export type ImageFormat = { name: string; mime: string; ext: string }

export type DecodedImage = {
  format: ImageFormat
  bytes: Uint8Array
  width: number | null
  height: number | null
  /** MIME type written in the data URI, when one was given */
  declared: string | null
  base64Length: number
}

const FORMATS = {
  png: { name: "PNG", mime: "image/png", ext: "png" },
  jpeg: { name: "JPEG", mime: "image/jpeg", ext: "jpg" },
  gif: { name: "GIF", mime: "image/gif", ext: "gif" },
  webp: { name: "WebP", mime: "image/webp", ext: "webp" },
  bmp: { name: "BMP", mime: "image/bmp", ext: "bmp" },
  ico: { name: "ICO", mime: "image/x-icon", ext: "ico" },
  avif: { name: "AVIF", mime: "image/avif", ext: "avif" },
  svg: { name: "SVG", mime: "image/svg+xml", ext: "svg" },
} satisfies Record<string, ImageFormat>

const ascii = (b: Uint8Array, start: number, length: number) => String.fromCharCode(...b.subarray(start, start + length))
const u16be = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1]
const u16le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8)
const u24le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16)
const u32be = (b: Uint8Array, i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0
const i32le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)

/** Non-image files people often paste by mistake, so the error can name them. */
function otherFile(b: Uint8Array): string | null {
  if (ascii(b, 0, 5) === "%PDF-") return "a PDF document"
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) return "a ZIP archive (or an Office file, which is a ZIP)"
  if (b[0] === 0x1f && b[1] === 0x8b) return "a gzip-compressed file"
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a) || (b[0] === 0x4d && b[1] === 0x4d && b[3] === 0x2a)) return "a TIFF image, which browsers can't display"
  if (ascii(b, 4, 4) === "ftyp" && /^(heic|heix|mif1|hevc)/.test(ascii(b, 8, 4))) return "a HEIC photo, which most browsers can't display"
  if (ascii(b, 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && b[1] !== 0xff && b[1] !== 0xd8)) return "an MP3 audio file"
  if (ascii(b, 4, 4) === "ftyp") return "an MP4 or MOV video"
  return null
}

function svgSize(text: string): { width: number | null; height: number | null } {
  const tag = /<svg\b[^>]*>/i.exec(text)?.[0] ?? ""
  const num = (attr: string) => {
    const m = new RegExp(`\\s${attr}\\s*=\\s*["']\\s*([\\d.]+)(px)?\\s*["']`, "i").exec(tag)
    return m ? Math.round(Number(m[1])) : null
  }
  let width = num("width")
  let height = num("height")
  const vb = /\sviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(tag)
  if (vb) {
    width ??= Math.round(Number(vb[1]))
    height ??= Math.round(Number(vb[2]))
  }
  return { width, height }
}

function jpegSize(b: Uint8Array): { width: number; height: number } | null {
  let i = 2
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null
    const marker = b[i + 1]
    if (marker === 0xff) {
      i++
      continue
    }
    if (marker === 0xd9 || marker === 0xda) return null
    const length = u16be(b, i + 2)
    // SOF0–SOF15 except DHT (C4), JPG (C8) and DAC (CC)
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: u16be(b, i + 5), width: u16be(b, i + 7) }
    }
    i += 2 + length
  }
  return null
}

function webpSize(b: Uint8Array): { width: number; height: number } | null {
  const chunk = ascii(b, 12, 4)
  if (chunk === "VP8 " && b.length >= 30) return { width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff }
  if (chunk === "VP8L" && b.length >= 25) {
    const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24)
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  if (chunk === "VP8X" && b.length >= 30) return { width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 }
  return null
}

function avifSize(b: Uint8Array): { width: number; height: number } | null {
  // the "ispe" property box holds the image size
  for (let i = 0; i + 20 < b.length && i < 4096; i++) {
    if (b[i] === 0x69 && ascii(b, i, 4) === "ispe") return { width: u32be(b, i + 8), height: u32be(b, i + 12) }
  }
  return null
}

/** Detect the format and read the pixel size from the header. */
export function identifyImage(b: Uint8Array): { format: ImageFormat; width: number | null; height: number | null } | null {
  if (b.length >= 24 && b[0] === 0x89 && ascii(b, 1, 3) === "PNG") return { format: FORMATS.png, width: u32be(b, 16), height: u32be(b, 20) }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    const s = jpegSize(b)
    return { format: FORMATS.jpeg, width: s?.width ?? null, height: s?.height ?? null }
  }
  if (b.length >= 10 && /^GIF8[79]a$/.test(ascii(b, 0, 6))) return { format: FORMATS.gif, width: u16le(b, 6), height: u16le(b, 8) }
  if (b.length >= 16 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") {
    const s = webpSize(b)
    return { format: FORMATS.webp, width: s?.width ?? null, height: s?.height ?? null }
  }
  if (b.length >= 26 && ascii(b, 0, 2) === "BM") return { format: FORMATS.bmp, width: Math.abs(i32le(b, 18)), height: Math.abs(i32le(b, 22)) }
  if (b.length >= 8 && b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0 && u16le(b, 4) > 0) {
    return { format: FORMATS.ico, width: b[6] || 256, height: b[7] || 256 }
  }
  if (b.length >= 12 && ascii(b, 4, 4) === "ftyp" && /^avi[fs]$/.test(ascii(b, 8, 4))) {
    const s = avifSize(b)
    return { format: FORMATS.avif, width: s?.width ?? null, height: s?.height ?? null }
  }
  // SVG is text: look for an <svg> element near the start (after an optional XML declaration, comments or DOCTYPE)
  const head = new TextDecoder("utf-8", { fatal: false }).decode(b.subarray(0, 4096)).replace(/^﻿/, "")
  if (/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*|<!DOCTYPE[^>]*>\s*)*<svg[\s>]/i.test(head)) {
    const text = new TextDecoder().decode(b)
    return { format: FORMATS.svg, ...svgSize(text) }
  }
  return null
}

const NOT_BASE64 = "This is not valid Base64: it contains characters other than A–Z, a–z, 0–9, + / (or - _) and = padding. Paste only the Base64 text or a complete data URI."

/** Accepts raw Base64, a data URI, or a CSS url(…) / quoted value around either. */
export function decodeImage(input: string): { ok: true; image: DecodedImage } | { ok: false; error: string } {
  let text = input.trim()
  if (!text) return { ok: false, error: "Paste Base64 image data or a data:image/… URI first." }
  text = text.replace(/^url\(\s*([\s\S]*?)\s*\)$/i, "$1").replace(/^(["'])([\s\S]*)\1$/, "$2").trim()

  let declared: string | null = null
  if (/^data:/i.test(text)) {
    const comma = text.indexOf(",")
    if (comma === -1) return { ok: false, error: "The data URI has no comma; the Base64 data must follow \"base64,\"." }
    const meta = text.slice(5, comma)
    declared = meta.split(";")[0].trim().toLowerCase() || null
    if (!/;\s*base64\s*$/i.test(meta)) {
      // URL-encoded data URI, mainly used for SVG
      if (declared === "image/svg+xml") {
        let svg: string
        try {
          svg = decodeURIComponent(text.slice(comma + 1))
        } catch {
          return { ok: false, error: "The URL-encoded SVG in this data URI contains an invalid % escape." }
        }
        const bytes = new TextEncoder().encode(svg)
        const id = identifyImage(bytes)
        if (!id) return { ok: false, error: "The data URI says image/svg+xml, but its content has no <svg> element." }
        return { ok: true, image: { ...id, bytes, declared, base64Length: 0 } }
      }
      return { ok: false, error: "This data URI isn't Base64-encoded (\";base64\" is missing before the comma)." }
    }
    text = text.slice(comma + 1)
  }

  const compact = text.replace(/\s+/g, "")
  const bytes = decodeBase64ToBytes(compact)
  if (!bytes) return { ok: false, error: NOT_BASE64 }
  if (bytes.length === 0) return { ok: false, error: "The data URI contains no data after the comma." }
  const id = identifyImage(bytes)
  if (!id) {
    const other = otherFile(bytes)
    return {
      ok: false,
      error: other
        ? `The Base64 decodes to ${other}, not an image.`
        : `The Base64 is valid, but the ${bytes.length.toLocaleString("en-US")} decoded bytes aren't a PNG, JPEG, GIF, WebP, BMP, ICO, AVIF or SVG image.`,
    }
  }
  return { ok: true, image: { ...id, bytes, declared, base64Length: compact.replace(/=+$/, "").length } }
}

const fmtBytes = (n: number) =>
  n < 1024 ? `${n.toLocaleString("en-US")} bytes` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB (${n.toLocaleString("en-US")} bytes)` : `${(n / 1048576).toFixed(2)} MB (${n.toLocaleString("en-US")} bytes)`

/** Text summary of the decoded image: format, size, dimensions and any mismatch with the data URI. */
export function describeImage(img: DecodedImage): string {
  const lines = [
    `Format: ${img.format.name} (${img.format.mime})`,
    `Dimensions: ${img.width !== null && img.height !== null ? `${img.width.toLocaleString("en-US")} × ${img.height.toLocaleString("en-US")} px` : "not stated in the file"}`,
    `File size: ${fmtBytes(img.bytes.length)}`,
  ]
  if (img.base64Length) {
    lines.push(`Base64 length: ${img.base64Length.toLocaleString("en-US")} characters, ${Math.round((img.base64Length / img.bytes.length - 1) * 100)}% larger than the file`)
  }
  if (img.declared && img.declared !== img.format.mime && !(img.declared === "image/jpg" && img.format.ext === "jpg") && !(img.declared === "image/vnd.microsoft.icon" && img.format.ext === "ico")) {
    lines.push(`Note: the data URI says ${img.declared}, but the bytes are ${img.format.name}; most browsers display it anyway, but correct the prefix to data:${img.format.mime}.`)
  }
  return lines.join("\n")
}

export function base64ToImage(input: string): ToolResult {
  const r = decodeImage(input)
  if (!r.ok) return fail(r.error)
  return ok(describeImage(r.image), `Decoded ${/^[AEIOS]/.test(r.image.format.name) ? "an" : "a"} ${r.image.format.name} image.`)
}

/** data:<mime>;base64,<data> for bytes read from a file. */
export function toDataUri(bytes: Uint8Array, mime: string): string {
  let binary = ""
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${mime};base64,${btoa(binary)}`
}

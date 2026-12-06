import { test } from "node:test"
import assert from "node:assert/strict"
import { base64ToImage, decodeImage, identifyImage, toDataUri } from "@/lib/tools/base64Image"
import { JPEG, PNG, WEBP, WEBP_LOSSLESS } from "./imageFixtures"

const GIF = "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
const b64 = (s: string) => Buffer.from(s).toString("base64")

const info = (input: string) => {
  const r = decodeImage(input)
  assert.ok(r.ok, r.ok ? "" : r.error)
  return { name: r.image.format.name, ext: r.image.format.ext, w: r.image.width, h: r.image.height }
}
const png20x10 = { name: "PNG", ext: "png", w: 20, h: 10 }

test("base64 image: format and size come from the bytes", () => {
  assert.deepEqual(info(PNG), png20x10)
  assert.deepEqual(info(JPEG), { name: "JPEG", ext: "jpg", w: 20, h: 10 })
  assert.deepEqual(info(WEBP), { name: "WebP", ext: "webp", w: 20, h: 10 })
  assert.deepEqual(info(WEBP_LOSSLESS), { name: "WebP", ext: "webp", w: 20, h: 10 })
  assert.deepEqual(info(GIF), { name: "GIF", ext: "gif", w: 1, h: 1 })
  // raw Base64, URL-safe alphabet, line breaks, quotes and CSS url() are all accepted
  const raw = PNG.split(",")[1]
  assert.deepEqual(info(raw.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")), png20x10)
  assert.deepEqual(info(raw.replace(/(.{40})/g, "$1\n")), png20x10)
  assert.deepEqual(info(`url("${PNG}")`), png20x10)
  assert.deepEqual(info(`'${PNG}'`), png20x10)
})

test("base64 image: SVG as Base64 and URL-encoded, BMP, ICO and AVIF headers", () => {
  const svg = '<?xml version="1.0"?>\n<!-- logo -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40.5"><text>Grüße 👋</text></svg>'
  assert.deepEqual(info(b64(svg)), { name: "SVG", ext: "svg", w: 120, h: 41 })
  assert.deepEqual(info("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24px' height='16'%3E%3C/svg%3E"), { name: "SVG", ext: "svg", w: 24, h: 16 })
  const bmp = new Uint8Array(30)
  bmp.set([0x42, 0x4d])
  bmp.set([3, 0, 0, 0], 18)
  bmp.set([0xfe, 0xff, 0xff, 0xff], 22) // height -2: a top-down bitmap
  assert.deepEqual([identifyImage(bmp)?.format.name, identifyImage(bmp)?.width, identifyImage(bmp)?.height], ["BMP", 3, 2])
  const ico = new Uint8Array([0, 0, 1, 0, 1, 0, 0, 32, 0, 0]) // width byte 0 means 256
  assert.deepEqual([identifyImage(ico)?.format.ext, identifyImage(ico)?.width, identifyImage(ico)?.height], ["ico", 256, 32])
  const avif = new Uint8Array(64)
  avif.set([...Buffer.from("ftypavif")], 4)
  avif.set([...Buffer.from("ispe")], 30)
  avif.set([0, 0, 2, 0, 0, 0, 1, 0x2c], 38)
  assert.deepEqual([identifyImage(avif)?.format.name, identifyImage(avif)?.width, identifyImage(avif)?.height], ["AVIF", 512, 300])
})

test("base64 image: summary, mismatched prefix and round trip", () => {
  assert.deepEqual(base64ToImage(GIF), {
    ok: true,
    output: "Format: GIF (image/gif)\nDimensions: 1 × 1 px\nFile size: 42 bytes\nBase64 length: 56 characters, 33% larger than the file",
    note: "Decoded a GIF image.",
  })
  const wrong = base64ToImage(PNG.replace("image/png", "image/jpeg"))
  assert.ok(wrong.ok && wrong.output.endsWith("Note: the data URI says image/jpeg, but the bytes are PNG; most browsers display it anyway, but correct the prefix to data:image/png."))
  const jpg = base64ToImage(JPEG.replace("image/jpeg", "image/jpg"))
  assert.ok(jpg.ok && !jpg.output.includes("Note:"), "image/jpg is an accepted alias")
  assert.equal((base64ToImage(b64("<svg viewBox='0 0 8 8'/>")) as { note: string }).note, "Decoded an SVG image.")
  const r = decodeImage(PNG)
  assert.ok(r.ok)
  assert.equal(toDataUri(r.image.bytes, r.image.format.mime), PNG)
})

test("base64 image: clear errors for non-images and broken input", () => {
  assert.deepEqual(base64ToImage("  "), { ok: false, error: "Paste Base64 image data or a data:image/… URI first." })
  assert.deepEqual(base64ToImage(b64("%PDF-1.7 ...")), { ok: false, error: "The Base64 decodes to a PDF document, not an image." })
  assert.deepEqual(base64ToImage("UEsDBBQAAAAIAA=="), { ok: false, error: "The Base64 decodes to a ZIP archive (or an Office file, which is a ZIP), not an image." })
  assert.deepEqual(base64ToImage(b64("plain text 🚀")), { ok: false, error: "The Base64 is valid, but the 15 decoded bytes aren't a PNG, JPEG, GIF, WebP, BMP, ICO, AVIF or SVG image." })
  assert.match((base64ToImage("iVBOR*w0K") as { error: string }).error, /^This is not valid Base64/)
  assert.deepEqual(base64ToImage("data:image/png;base64"), { ok: false, error: 'The data URI has no comma; the Base64 data must follow "base64,".' })
  assert.deepEqual(base64ToImage("data:image/png,abc"), { ok: false, error: "This data URI isn't Base64-encoded (\";base64\" is missing before the comma)." })
  assert.deepEqual(base64ToImage("data:image/png;base64,"), { ok: false, error: "The data URI contains no data after the comma." })
  assert.deepEqual(base64ToImage("data:image/svg+xml,%E0%A4%A"), { ok: false, error: "The URL-encoded SVG in this data URI contains an invalid % escape." })
})

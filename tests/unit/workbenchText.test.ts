import { test } from "node:test"
import assert from "node:assert/strict"

import { downloadFileName, formatStats, textStats } from "@/lib/workbench/text"

test("textStats: code points and lines", () => {
  assert.deepEqual(textStats(""), { characters: 0, lines: 0 })
  assert.deepEqual(textStats("abc"), { characters: 3, lines: 1 })
  assert.deepEqual(textStats("a\nb\n"), { characters: 4, lines: 3 })
  assert.deepEqual(textStats("a\r\nb"), { characters: 4, lines: 2 })
  // 🚀 is one code point (two UTF-16 units); नमस्ते is 6 code points
  assert.deepEqual(textStats("🚀"), { characters: 1, lines: 1 })
  assert.deepEqual(textStats("नमस्ते 🚀"), { characters: 8, lines: 1 })
  // A lone surrogate still counts as one character
  assert.deepEqual(textStats("\udc00x\ud800"), { characters: 3, lines: 1 })
})

test("textStats: 5 MB in well under a frame budget", () => {
  const big = '{"k":"value 🚀"}\n'.repeat(320_000)
  const t = performance.now()
  const s = textStats(big)
  const ms = performance.now() - t
  assert.equal(s.lines, 320_001)
  assert.ok(ms < 200, `${ms.toFixed(1)} ms`)
})

test("formatStats: thousands separators and singulars", () => {
  assert.equal(formatStats({ characters: 1204, lines: 38 }), "1,204 characters · 38 lines")
  assert.equal(formatStats({ characters: 1, lines: 1 }), "1 character · 1 line")
  assert.equal(formatStats({ characters: 0, lines: 0 }), "0 characters · 0 lines")
})

test("downloadFileName: source stem + action + extension", () => {
  assert.equal(downloadFileName({ sourceName: "data.json", slug: "json-formatter", action: "Format", extension: "json" }), "data-format.json")
  assert.equal(downloadFileName({ slug: "base64-decoder", action: "Decode", extension: "txt" }), "base64-decoder-decode.txt")
  assert.equal(downloadFileName({ slug: "uuid-generator", action: null, extension: "txt" }), "uuid-generator-result.txt")
  assert.equal(
    downloadFileName({ sourceName: "My Report (final).v2.json", slug: "json-minify", action: "Encode form (+ for spaces)", extension: "txt" }),
    "my-report-final-v2-encode-form-for-spaces.txt",
  )
  // Names with no usable characters fall back to the slug
  assert.equal(downloadFileName({ sourceName: "数据.json", slug: "json-formatter", action: "Format", extension: "json" }), "json-formatter-format.json")
  assert.equal(downloadFileName({ sourceName: "Café.xml", slug: "xml-minify", action: "Minify", extension: "xml" }), "cafe-minify.xml")
})

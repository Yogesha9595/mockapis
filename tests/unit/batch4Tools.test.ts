import { test } from "node:test"
import assert from "node:assert/strict"
import { contrastRatio, convertColor, parseColor } from "@/lib/tools/color"
import { CSS_NAMED_COLORS } from "@/lib/tools/cssColors"
import { convertNumberBase, parseInteger } from "@/lib/tools/numberBase"
import { parseUrl } from "@/lib/tools/urlParse"
import { generateLorem } from "@/lib/tools/lorem"
import type { ToolResult } from "@/lib/tools/types"

const out = (r: ToolResult) => {
  assert.ok(r.ok, r.ok ? "" : r.error)
  return r.output
}
const note = (r: ToolResult) => (r.ok ? r.note : undefined)
const err = (r: ToolResult) => {
  assert.ok(!r.ok, "expected an error")
  return r.error
}
const rgb = (s: string) => {
  const p = parseColor(s)
  assert.ok(p.ok, s)
  return [p.color.r, p.color.g, p.color.b, p.color.a].map((v) => Math.round(v * 1000) / 1000)
}

/* ---------------- colour ---------------- */

test("colour: every notation of the same colour parses to the same value", () => {
  for (const s of ["#1e90ff", "1E90FF", "dodgerblue", "DodgerBlue", "rgb(30,144,255)", "rgb(30 144 255)", "rgba(30, 144, 255, 1)", "rgb(11.76% 56.47% 100%)"]) {
    assert.deepEqual(rgb(s).map(Math.round), [30, 144, 255, 1], s)
  }
  assert.deepEqual(rgb("#0f08"), [0, 255, 0, 0.533])
  assert.deepEqual(rgb("transparent"), [0, 0, 0, 0])
  assert.deepEqual(rgb("hsl(0.5turn 100% 50%)").map(Math.round), [0, 255, 255, 1])
  assert.deepEqual(rgb("hsl(-120deg, 100%, 50%)").map(Math.round), [0, 0, 255, 1])
  assert.deepEqual(rgb("hsla(120 100% 25% / 0.5)").map((v) => Math.round(v * 10) / 10), [0, 127.5, 0, 0.5])
})

test("colour: conversions and contrast match known values", () => {
  const o = out(convertColor("#ffffff"))
  assert.match(o, /^HEX: {3}#ffffff$/m)
  assert.match(o, /^HSL: {3}hsl\(0 0% 100%\)$/m)
  assert.match(o, /^CMYK: {2}0%, 0%, 0%, 0%$/m)
  assert.match(o, /^Name: {2}white$/m)
  assert.match(o, /Contrast with black: 21:1 \(AAA\)/)
  assert.match(out(convertColor("black")), /^CMYK: {2}0%, 0%, 0%, 100%$/m)
  assert.equal(Math.round(contrastRatio({ r: 118, g: 118, b: 118, a: 1 }, { r: 255, g: 255, b: 255, a: 1 }) * 100) / 100, 4.54)
  // every named colour round-trips through hex
  for (const [name, hex] of Object.entries(CSS_NAMED_COLORS)) assert.match(out(convertColor(name)), new RegExp(`^HEX: {3}${hex}$`, "m"), name)
})

test("colour: invalid input gives specific errors", () => {
  assert.match(err(convertColor("")), /^Enter a colour/)
  assert.match(err(convertColor("#12345")), /3, 4, 6 or 8 hex digits/)
  assert.match(err(convertColor("rgb(1, 2)")), /needs 3 values/)
  assert.match(err(convertColor("rgb(a, b, c)")), /numbers from 0 to 255/)
  assert.match(err(convertColor("hsl(red, 1, 2)")), /hue in degrees/)
  assert.match(err(convertColor("🎨")), /isn't a colour this tool understands/)
  assert.match(err(convertColor("oklch(0.6 0.1 200)")), /isn't a colour/)
})

/* ---------------- number base ---------------- */

test("number base: prefixes, separators, signs and big integers", () => {
  assert.equal(out(convertNumberBase("255")).split("\n")[1], "Hexadecimal:  0xFF")
  assert.match(out(convertNumberBase("0b1111_1111")), /^Decimal: +255$/m)
  assert.match(out(convertNumberBase("0O17")), /^Decimal: +15$/m)
  assert.match(out(convertNumberBase("1,000,000")), /^Hexadecimal: +0xF4240$/m)
  assert.match(out(convertNumberBase("-0x10")), /^Decimal: +-16$/m)
  assert.match(out(convertNumberBase("0")), /^Bits needed: +1$/m)
  assert.match(out(convertNumberBase("ff", 16)), /^Decimal: +255$/m)
  const big = "123456789012345678901234567890"
  assert.match(out(convertNumberBase(big)), /^Decimal: +123,456,789,012,345,678,901,234,567,890$/m)
  const p = parseInteger(big)
  assert.ok(p.ok && p.value.toString() === big)
  assert.equal(note(convertNumberBase("0x1f")), "Read as hexadecimal.")
})

test("number base: invalid input gives specific errors", () => {
  assert.match(err(convertNumberBase("")), /^Enter a number/)
  assert.match(err(convertNumberBase("12.5")), /whole numbers/)
  assert.match(err(convertNumberBase("0x")), /prefix has no digits/)
  assert.match(err(convertNumberBase("0xff", 2)), /means hexadecimal, but the input base is set to binary/)
  assert.match(err(convertNumberBase("102", 2)), /"2" is not a binary digit\. Allowed digits: 0–1\./)
  assert.match(err(convertNumberBase("1\n2")), /one number at a time/)
  assert.match(err(convertNumberBase("٣")), /not a decimal digit/)
  assert.match(err(convertNumberBase("1e3")), /"e" is not a decimal digit/)
})

/* ---------------- URL parser ---------------- */

test("url parser: parts, decoded parameters and Unicode", () => {
  const o = out(parseUrl("https://例え.jp/パス?名前=値&emoji=%F0%9F%9A%80#節"))
  assert.match(o, /^Host: +xn--r8jz45g\.jp$/m)
  assert.match(o, /^Path: +\/パス$/m)
  assert.match(o, /^Fragment: +節$/m)
  assert.match(o, /^ {2}名前 = 値$/m)
  assert.match(o, /^ {2}emoji = 🚀$/m)
  assert.match(out(parseUrl("http://a.example/")), /^Port: +\(default, 80\)$/m)
  const withPassword = out(parseUrl("ftp://bob:secret@files.example/"))
  assert.match(withPassword, /^Password: +\(present, not shown\)$/m)
  assert.doesNotMatch(withPassword, /secret/)
  assert.doesNotMatch(out(parseUrl("mailto:a@example.com")), /^Host:/m)
})

test("url parser: invalid input gives specific errors", () => {
  assert.match(err(parseUrl("")), /^Enter a URL/)
  assert.match(err(parseUrl("www.example.com")), /has no scheme/)
  assert.match(err(parseUrl("two words")), /contains spaces/)
  assert.match(err(parseUrl("/relative/path")), /not a valid absolute URL/)
  assert.match(err(parseUrl("https://exa mple.com")), /not a valid absolute URL/)
})

/* ---------------- lorem ipsum ---------------- */

test("lorem: units, counts, opening and repeatability", () => {
  const words = out(generateLorem("7", "words"))
  assert.equal(words, "Lorem ipsum dolor sit amet consectetur adipiscing")
  assert.equal(out(generateLorem("40", "words")).split(" ").length, 40)
  const paras = out(generateLorem("4"))
  assert.equal(paras.split("\n\n").length, 4)
  assert.ok(paras.startsWith("Lorem ipsum dolor sit amet, consectetur adipiscing elit."))
  assert.equal(out(generateLorem("")).split("\n\n").length, 3)
  const sentences = out(generateLorem("5", "sentences", false))
  assert.equal(sentences.match(/\./g)?.length, 5)
  assert.ok(!sentences.startsWith("Lorem ipsum dolor"))
  assert.equal(out(generateLorem("5", "sentences")), out(generateLorem("5", "sentences")))
  assert.equal(note(generateLorem("1", "words")), "1 word.")
  assert.match(note(generateLorem("2", "paragraphs")) ?? "", /^2 paragraphs, \d+ words\.$/)
})

test("lorem: invalid counts are refused", () => {
  assert.match(err(generateLorem("0")), /from 1 to 50/)
  assert.match(err(generateLorem("51")), /from 1 to 50/)
  assert.match(err(generateLorem("201", "sentences")), /from 1 to 200/)
  assert.match(err(generateLorem("2001", "words")), /from 1 to 2,000/)
  assert.match(err(generateLorem("-3")), /whole number/)
  assert.match(err(generateLorem("3.5")), /whole number/)
  assert.match(err(generateLorem("😀")), /whole number/)
})

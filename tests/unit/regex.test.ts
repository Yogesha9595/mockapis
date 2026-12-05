import { test } from "node:test"
import assert from "node:assert/strict"
import { groupNames, replaceRegex, runRegex, splitLiteral, testRegex } from "@/lib/tools/regex"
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

test("regex: group names follow the capture order, skipping non-capturing groups and classes", () => {
  assert.deepEqual(groupNames(String.raw`(a)(?:b)(?<x>c)(?=d)(?<!e)[(](\()(?<y>f)`), [null, "x", null, "y"])
  assert.deepEqual(groupNames(String.raw`\((x)\)`), [null])
})

test("regex: literals with flags", () => {
  assert.deepEqual(splitLiteral("/a\\/b/gi"), { pattern: "a\\/b", flags: "gi" })
  assert.deepEqual(splitLiteral("a/b"), { pattern: "a/b", flags: null })
  const r = testRegex("/^x/m", "x\nx", "")
  assert.equal(out(r), '1. "x" at 0–1')
  assert.match(note(r) ?? "", /Flags taken from the \/…\/m literal/)
})

test("regex: matches, groups, positions and Unicode", () => {
  assert.equal(out(testRegex("(\\d+)(x)?", "a1 b22", "g")), '1. "1" at 1–2\n   1: "1"\n   2: (no match)\n2. "22" at 4–6\n   1: "22"\n   2: (no match)')
  assert.equal(out(testRegex("(?<w>\\p{L}+)", "Grüße 🚀 мир", "gu")), '1. "Grüße" at 0–5\n   w: "Grüße"\n2. "мир" at 9–12\n   w: "мир"')
  assert.equal(out(testRegex("^", "a\nb", "gm")), '1. "" at 0–0\n2. "" at 2–2')
  assert.equal(out(testRegex("A", "aA", "gi")), '1. "a" at 0–1\n2. "A" at 1–2')
  assert.equal(out(testRegex("a.b", "a\nb", "gs")), '1. "a\\nb" at 0–3')
  assert.equal(out(testRegex("q", "abc", "g")), "No matches.")
  const single = testRegex("o", "foo", "")
  assert.equal(out(single), '1. "o" at 1–2')
  assert.match(note(single) ?? "", /Without the g flag only the first match is found/)
})

test("regex: long results are capped but counted", () => {
  const r = runRegex({ pattern: "a", flags: "g", text: "a".repeat(600) })
  assert.ok(r.ok)
  assert.equal(r.spans.length, 600)
  assert.match(r.details, /…and 100 more$/)
  assert.equal(r.note, "600 matches.")
})

test("regex: replacement patterns", () => {
  assert.equal(out(replaceRegex("(?<d>\\d+)-(?<m>\\d+)", "05-01 and 06-30", "g", "$<m>/$<d>")), "01/05 and 30/06")
  assert.equal(out(replaceRegex("o", "foo", "g", "[$&]")), "f[o][o]")
  assert.equal(out(replaceRegex("o", "foo", "", "0")), "f0o")
  assert.equal(note(replaceRegex("o", "foo", "g", "0")), "Replaced 2 matches.")
  assert.equal(note(replaceRegex("z", "foo", "g", "0")), "No matches, so the text is unchanged.")
})

test("regex: invalid input", () => {
  assert.equal(err(testRegex("", "text", "g")), "Enter a regular expression first.")
  assert.equal(err(testRegex("a", "", "g")), "Enter the text to test the pattern against.")
  assert.match(err(testRegex("(a", "text", "g")), /^Invalid regular expression: .*Unterminated group/)
  assert.match(err(testRegex("a{2,1}", "text", "g")), /^Invalid regular expression/)
  assert.match(err(testRegex("\\p{Nope}", "text", "gu")), /^Invalid regular expression/)
})

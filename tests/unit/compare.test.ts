import { test } from "node:test"
import assert from "node:assert/strict"
import { compareText, diffKeys } from "@/lib/tools/diff"
import { compareJson } from "@/lib/tools/jsonDiff"
import type { ToolResult } from "@/lib/tools/types"

const out = (r: ToolResult) => {
  assert.ok(r.ok, r.ok ? "" : r.error)
  return r.output
}
const err = (r: ToolResult) => {
  assert.ok(!r.ok, "expected an error")
  return r.error
}

/** Length of the longest common subsequence (simple DP), the size Myers must reach */
function lcs(a: string[], b: string[]): number {
  const row = new Array(b.length + 1).fill(0)
  for (let i = 1; i <= a.length; i++) {
    let prev = 0
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]
      row[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(row[j], row[j - 1])
      prev = tmp
    }
  }
  return row[b.length]
}

test("diff: ops rebuild both inputs and are minimal (random cases)", () => {
  let seed = 7
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
  for (let n = 0; n < 300; n++) {
    const a = Array.from({ length: Math.floor(rand() * 12) }, () => "abcd"[Math.floor(rand() * 4)])
    const b = Array.from({ length: Math.floor(rand() * 12) }, () => "abcd"[Math.floor(rand() * 4)])
    const { ops, exact } = diffKeys(a, b)
    assert.ok(exact)
    assert.deepEqual(ops.filter((o) => o.type !== "insert").map((o) => a[o.a]), a)
    assert.deepEqual(ops.filter((o) => o.type !== "delete").map((o) => b[o.b]), b)
    for (const o of ops) if (o.type === "equal") assert.equal(a[o.a], b[o.b])
    assert.equal(ops.filter((o) => o.type === "equal").length, lcs(a, b), `${a.join("")} / ${b.join("")}`)
  }
})

test("diff: very different large inputs fall back instead of hanging", () => {
  const a = Array.from({ length: 6000 }, (_, i) => `a${i}`)
  const b = Array.from({ length: 6000 }, (_, i) => `b${i}`)
  const started = Date.now()
  const { ops, exact } = diffKeys(a, b)
  assert.equal(exact, false)
  assert.equal(ops.length, 12000)
  assert.ok(Date.now() - started < 5000)
})

test("text compare: unified diff, context, Unicode and line endings", () => {
  assert.equal(
    out(compareText("a\nb\nc\nd\ne\nf\ng\nh", "a\nb\nc\nd\nE\nf\ng\nh", { context: 1 })),
    "--- Original\n+++ Changed\n@@ -4,3 +4,3 @@\n d\n-e\n+E\n f",
  )
  assert.equal(out(compareText("x", "x\ny 🚀")), "--- Original\n+++ Changed\n@@ -1 +1,2 @@\n x\n+y 🚀")
  assert.equal(out(compareText("x\ny", "y", { context: 0 })), "--- Original\n+++ Changed\n@@ -1 +0,0 @@\n-x")
  assert.equal(out(compareText("a\r\nb", "a\nb")), "No differences: the two texts are identical.")
  assert.equal(out(compareText("Ünïcode", "üNÏCODE", { ignoreCase: true })), "No differences apart from letter case.")
  assert.equal(out(compareText("a\tb", "a  b", { ignoreWhitespace: true })), "No differences apart from whitespace.")
  assert.equal(out(compareText("a\n", "a")), "The lines are identical; only the original text ends with a line break.")
  const r = compareText("1\n2\n3", "1\n3\n4\n5")
  assert.ok(r.ok && r.note === "2 lines added and 1 line removed, in 1 block.")
})

test("text compare: missing input", () => {
  assert.equal(err(compareText("", "b")), "Paste the original text in the left box first.")
  assert.equal(err(compareText("a", undefined)), "Paste the changed text in the right box to compare it with the original.")
})

test("json compare: changes by path, types, key order and arrays", () => {
  assert.equal(
    out(compareJson('{"a":1,"b":{"c":[1,2]},"d":"x","weird key":true}', '{"b":{"c":[1,3,4]},"a":"1","weird key":true,"e":null}')),
    '~ $.a: 1 → "1" (number → string)\n~ $.b.c[1]: 2 → 3\n+ $.b.c[2]: 4\n- $.d: "x"\n+ $.e: null',
  )
  assert.equal(out(compareJson('{"k":{"x":1,"y":2}}', '{ "k" : { "y":2, "x":1 } }')), "The two JSON documents hold the same data; only formatting or key order differs.")
  assert.equal(out(compareJson("[1]", "[1]")), "The two JSON documents are identical.")
  assert.equal(out(compareJson('{"name":"Zoë 🚀"}', '{"name":"Zoe 🚀"}')), '~ $.name: "Zoë 🚀" → "Zoe 🚀"')
  assert.equal(out(compareJson('{"constructor":1}', "{}")), "- $.constructor: 1")
  assert.equal(out(compareJson('{"a":[1,1,2]}', '{"a":[2,1]}', { ignoreArrayOrder: true })), "- $.a[*]: 1")
  assert.equal(out(compareJson('[{"id":1},{"id":2}]', '[{"id":2},{"id":1}]', { ignoreArrayOrder: true })), "The two JSON documents hold the same data; only formatting or key order differs.")
  assert.equal(out(compareJson('{"a":{"b":1}}', '{"a":[1]}')), '~ $.a: {"b":1} → [1] (object → array)')
})

test("json compare: errors name the side", () => {
  assert.equal(err(compareJson(" ", "{}")), "Paste the original JSON in the left box first.")
  assert.equal(err(compareJson("{}", "")), "Paste the changed JSON in the right box to compare it with the original.")
  assert.match(err(compareJson("{a:1}", "{}")), /^Original \(left\): Invalid JSON: /)
  assert.match(err(compareJson("{}", "[1,]")), /^Changed \(right\): Invalid JSON: /)
})

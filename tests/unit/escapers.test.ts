import { test } from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { jsEscape, jsUnescape, jsonEscape, jsonUnescape, sqlEscape, sqlUnescape } from "@/lib/tools/escape"
import { convertCase, splitWords } from "@/lib/tools/caseConvert"
import { sortJsonKeys } from "@/lib/tools/jsonSort"
import { generateHashes, md5 } from "@/lib/tools/hash"
import type { ToolResult } from "@/lib/tools/types"

const out = (r: ToolResult) => {
  assert.ok(r.ok, `expected success, got: ${!r.ok && r.error}`)
  return r.ok ? r.output : ""
}
const err = (r: ToolResult) => (r.ok ? "" : r.error)
const TRICKY = `It's "quoted" \`tick\` \${x} C:\\dir\n\ttab\r\u0000\u0001\u2028 é ß 🚀 नमस्ते`

test("json escape matches JSON.stringify and round-trips", () => {
  assert.equal(out(jsonEscape(TRICKY)), JSON.stringify(TRICKY).slice(1, -1))
  assert.equal(out(jsonUnescape(out(jsonEscape(TRICKY)))), TRICKY)
  assert.equal(out(jsonUnescape(`"${out(jsonEscape(TRICKY))}"`)), TRICKY, "surrounding quotes are accepted")
  assert.equal(out(jsonUnescape("\\ud83d\\ude80 \\/")), "🚀 /")
})

test("json unescape rejects what JSON.parse would, with a position", () => {
  assert.match(err(jsonUnescape("a\\x41")), /not a valid JSON escape.*column 2/)
  assert.match(err(jsonUnescape('a"b')), /double quote/)
  assert.match(err(jsonUnescape("a\nb")), /raw line break/)
  assert.match(err(jsonUnescape("\\u12g4")), /4 hex digits/)
  assert.ok(!jsonEscape("").ok && !jsonUnescape("").ok)
})

test("javascript escape round-trips and is valid in every quote style", () => {
  const escaped = out(jsEscape(TRICKY))
  assert.equal(out(jsUnescape(escaped)), TRICKY)
  for (const q of ["'", '"', "`"]) {
    assert.equal(new Function(`return ${q}${escaped}${q}`)(), TRICKY, `quote ${q}`)
  }
  assert.equal(out(jsEscape("\u00001")), "\\x001", "\\0 before a digit becomes \\x00")
})

test("javascript unescape: all escape forms, and clear errors", () => {
  assert.equal(out(jsUnescape("\\x41\\u00e9\\u{1F600}\\n\\'\\q\\\nnext")), "Aé😀\n'qnext")
  assert.match(err(jsUnescape("\\x4")), /2 hex digits/)
  assert.match(err(jsUnescape("\\u{110000}")), /code point in braces/)
  assert.match(err(jsUnescape("end\\")), /single backslash/)
})

test("sql escape doubles single quotes only; unescape finds lone quotes", () => {
  assert.equal(out(sqlEscape(`O'Brien "x" \\ 🚀`)), `O''Brien "x" \\ 🚀`)
  assert.equal(out(sqlUnescape("O''Brien''s")), "O'Brien's")
  assert.equal(out(sqlUnescape(out(sqlEscape("'''")))), "'''")
  assert.match(err(sqlUnescape("a''b'c")), /column 5/)
})

test("case conversion: word splitting, Unicode and every case", () => {
  assert.deepEqual(splitWords("XMLHttpRequest v2Api user's first-name"), ["XML", "Http", "Request", "v2", "Api", "users", "first", "name"])
  const line = "hello WORLD. éclair déjà"
  const expect: Record<string, string> = {
    upper: "HELLO WORLD. ÉCLAIR DÉJÀ",
    lower: "hello world. éclair déjà",
    title: "Hello World. Éclair Déjà",
    sentence: "Hello world. Éclair déjà",
    camel: "helloWorldÉclairDéjà",
    pascal: "HelloWorldÉclairDéjà",
    snake: "hello_world_éclair_déjà",
    kebab: "hello-world-éclair-déjà",
    constant: "HELLO_WORLD_ÉCLAIR_DÉJÀ",
  }
  for (const [c, v] of Object.entries(expect)) assert.equal(out(convertCase(line, c as never)), v, c)
  assert.equal(out(convertCase("a b\n\nc d", "snake")), "a_b\n\nc_d", "blank lines are kept")
  assert.ok(!convertCase(" \n ").ok)
})

test("json sorter: every level, integer-like keys, arrays untouched, minified", () => {
  const r = sortJsonKeys('{"b":{"y":1,"x":[{"d":1,"c":2}]},"10":0,"2":0,"A":0,"a":"🚀"}', "asc", "")
  assert.equal(out(r), '{"10":0,"2":0,"A":0,"a":"🚀","b":{"x":[{"c":2,"d":1}],"y":1}}')
  assert.equal(out(sortJsonKeys('{"a":1,"b":2}', "desc", "")), '{"b":2,"a":1}')
  assert.equal(out(sortJsonKeys("[3,1,2]", "asc", "")), "[3,1,2]")
  assert.deepEqual(JSON.parse(out(sortJsonKeys('{"k":{"z":null,"a":[true,1.5,"x"]}}'))), { k: { a: [true, 1.5, "x"], z: null } })
  assert.ok(!sortJsonKeys("{bad}").ok)
})

test("hashes: MD5 matches Node for padding edge cases; all five lines", async () => {
  for (const len of [0, 1, 55, 56, 63, 64, 65, 1000]) {
    const s = "é".repeat(len)
    assert.equal(md5(new TextEncoder().encode(s)), createHash("md5").update(s, "utf8").digest("hex"), `length ${len}`)
  }
  const lines = out(await generateHashes("नमस्ते 🚀")).split("\n")
  assert.deepEqual(lines.map((l) => l.split(":")[0]), ["MD5", "SHA-1", "SHA-256", "SHA-384", "SHA-512"])
  assert.ok(lines[2].endsWith(createHash("sha256").update("नमस्ते 🚀", "utf8").digest("hex")))
  assert.match(out(await generateHashes("a", { uppercase: true })), /^MD5: {5}0CC175B9C0F1B6A831C399E269772661$/m)
})

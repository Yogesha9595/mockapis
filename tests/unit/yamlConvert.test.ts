import { test } from "node:test"
import assert from "node:assert/strict"
import { jsonToYaml, validateYaml, yamlToJson } from "@/lib/tools/yamlConvert"
import type { ToolResult } from "@/lib/tools/types"

const out = (r: ToolResult) => {
  assert.ok(r.ok, r.ok ? "" : r.error)
  return r.output
}
const err = (r: ToolResult) => {
  assert.ok(!r.ok, "expected an error")
  return r.error
}

test("yaml → json: types, anchors, Unicode and indentation", async () => {
  const yaml = "name: Zoë 🚀\ncount: 3\nratio: 0.5\non: true\nnothing: ~\nbase: &b {x: 1}\ncopy: *b\ntext: |\n  line 1\n  line 2\n# comment\n"
  assert.deepEqual(JSON.parse(out(await yamlToJson(yaml))), {
    name: "Zoë 🚀",
    count: 3,
    ratio: 0.5,
    on: true,
    nothing: null,
    base: { x: 1 },
    copy: { x: 1 },
    text: "line 1\nline 2\n",
  })
  assert.equal(out(await yamlToJson("a: 1", 4)), '{\n    "a": 1\n}')
  assert.equal(out(await yamlToJson("a: 1", "\t")), '{\n\t"a": 1\n}')
  assert.equal(out(await yamlToJson("just a string")), '"just a string"')
  assert.equal(out(await yamlToJson("# only a comment")), "null")
})

test("yaml → json: multiple documents and non-finite numbers", async () => {
  const r = await yamlToJson("a: 1\n---\nb: .nan\n")
  assert.deepEqual(JSON.parse(out(r)), [{ a: 1 }, { b: null }])
  assert.ok(r.ok && /2 YAML documents/.test(r.note ?? "") && /\.nan values became null/.test(r.note ?? ""))
})

test("yaml → json: errors name the line", async () => {
  assert.equal(err(await yamlToJson("")), "Enter some YAML to convert to JSON first.")
  assert.match(err(await yamlToJson("a: 1\na: 2")), /^YAML error: Map keys must be unique at line 2, column 1$/)
  assert.match(err(await yamlToJson("a:\n\tb: 1")), /Tabs are not allowed as indentation at line 2/)
  assert.match(err(await yamlToJson('a: "open')), /Missing closing "quote/)
  assert.match(err(await yamlToJson("a: *nowhere")), /Unresolved alias/)
})

test("yaml → json: alias bombs are refused instead of freezing", async () => {
  const lines = ['a: &a ["x","x","x","x","x","x","x","x","x"]']
  for (let i = 1; i < 9; i++) {
    const prev = String.fromCharCode(96 + i)
    const name = String.fromCharCode(97 + i)
    lines.push(`${name}: &${name} [${Array(9).fill(`*${prev}`).join(",")}]`)
  }
  assert.match(err(await yamlToJson(lines.join("\n"))), /^YAML error: /)
  assert.match(err(await validateYaml(lines.join("\n"))), /^Invalid YAML \(1 error\)/)
})

test("json → yaml: readable output that round-trips", async () => {
  const data = { name: "Zoë 🚀", list: [1, { a: null }], empty: {}, none: [], tricky: ["yes", "On", "0123", "2024-01-01", "a: b", "x #y", "", "multi\nline", "1:20", "true"] }
  const yaml = out(await jsonToYaml(JSON.stringify(data)))
  assert.match(yaml, /^name: Zoë 🚀$/m)
  assert.match(yaml, /^empty: \{\}$/m)
  assert.match(yaml, /^ {2}- "yes"$/m)
  assert.match(yaml, /^ {2}- "0123"$/m)
  assert.ok(!yaml.endsWith("\n"))
  assert.deepEqual(JSON.parse(out(await yamlToJson(yaml))), data)
  assert.match(out(await jsonToYaml('{"a":{"b":[1]}}', 4)), /^a:\n {4}b:\n {8}- 1$/)
  assert.equal(out(await jsonToYaml("42")), "42")
})

test("json → yaml: invalid JSON is reported", async () => {
  assert.equal(err(await jsonToYaml("  ")), "Enter some JSON to convert to YAML first.")
  assert.match(err(await jsonToYaml("{'a': 1}")), /^Invalid JSON: .*line 1 column 2/)
})

test("yaml validator: summaries and full error lists", async () => {
  assert.equal(out(await validateYaml("a: 1\nb: [1, 2]")), "Valid YAML: 1 document.\nContents: a mapping with 2 top-level keys")
  assert.equal(out(await validateYaml("- one")), "Valid YAML: 1 document.\nContents: a list of 1 item")
  assert.equal(out(await validateYaml("---\n")), "Valid YAML: 1 document.\nContents: empty")
  const e = err(await validateYaml("a: 1\na: 2\nb: 1\nb: 2"))
  assert.match(e, /^Invalid YAML \(2 errors\):\n- Map keys must be unique at line 2, column 1\n- Map keys must be unique at line 4, column 1$/)
  const many = Array.from({ length: 12 }, (_, i) => `k: ${i}`).join("\n")
  assert.match(err(await validateYaml(many)), /Invalid YAML \(11 errors\)[\s\S]*…and 1 more$/)
  assert.equal(err(await validateYaml("")), "Paste the YAML you want to validate first.")
})

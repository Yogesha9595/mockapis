import { test } from "node:test"
import assert from "node:assert/strict"
import type { ToolResult } from "@/lib/tools/types"

/** These tools answer synchronously */
function sync(r: ToolResult | Promise<ToolResult>): ToolResult {
  assert.ok(!(r instanceof Promise), "expected a synchronous result")
  return r as ToolResult
}

import { defaultOptions, parseOptions, sanitizeOptions, serializeOptions, type ToolOption } from "@/lib/workbench/options"
import { getToolDefinition, toolDefinitions } from "@/lib/tools/engine"

const OPTIONS: ToolOption[] = [
  { id: "indent", label: "Indent", type: "select", choices: [{ value: "2", label: "2" }, { value: "tab", label: "Tab" }], default: "2" },
  { id: "uppercase", label: "Uppercase", type: "toggle", default: false },
]

test("options: defaults, round trip, and stale or hand-edited values fall back", () => {
  assert.deepEqual(defaultOptions(OPTIONS), { indent: "2", uppercase: false })
  assert.deepEqual(parseOptions(OPTIONS, serializeOptions({ indent: "tab", uppercase: true })), { indent: "tab", uppercase: true })
  assert.deepEqual(parseOptions(OPTIONS, null), { indent: "2", uppercase: false })
  assert.deepEqual(parseOptions(OPTIONS, "{broken"), { indent: "2", uppercase: false })
  assert.deepEqual(sanitizeOptions(OPTIONS, { indent: "8", uppercase: "yes", removed: 1 }), { indent: "2", uppercase: false })
  assert.deepEqual(sanitizeOptions(OPTIONS, [1, 2]), { indent: "2", uppercase: false })
  assert.deepEqual(parseOptions(undefined, '{"a":1}'), {})
})

test("options: every tool option has a valid default", () => {
  for (const [slug, def] of Object.entries(toolDefinitions)) {
    for (const o of def.options ?? []) {
      if (o.type === "select") assert.ok(o.choices.some((c) => c.value === o.default), `${slug}.${o.id}`)
    }
  }
})

test("JSON Format follows the remembered indent; default output is unchanged", () => {
  const def = getToolDefinition("json-formatter")!
  const input = '{"a":[1,{"b":"🚀"}]}'
  const run = (o?: Record<string, string>) => {
    const r = sync(def.primary.run(input, o))
    assert.ok(r.ok)
    return r.ok ? r.output : ""
  }
  assert.equal(run(), '{\n  "a": [\n    1,\n    {\n      "b": "🚀"\n    }\n  ]\n}')
  assert.equal(run({ indent: "2" }), run())
  assert.equal(run({ indent: "4" }), '{\n    "a": [\n        1,\n        {\n            "b": "🚀"\n        }\n    ]\n}')
  assert.equal(run({ indent: "tab" }), '{\n\t"a": [\n\t\t1,\n\t\t{\n\t\t\t"b": "🚀"\n\t\t}\n\t]\n}')
  // Each JSON tool offers only its own action, so only the formatter has an indent
  for (const slug of ["json-formatter", "json-minify", "json-validator"]) {
    assert.equal(getToolDefinition(slug)!.extra, undefined, slug)
    assert.equal(getToolDefinition(slug)!.options !== undefined, slug === "json-formatter", slug)
  }
  // Invalid JSON is still an error, whatever the option
  assert.equal(sync(def.primary.run("{", { indent: "4" })).ok, false)
})

test("UUID uppercase option", () => {
  const def = getToolDefinition("uuid-generator")!
  const lower = sync(def.primary.run("3"))
  const upper = sync(def.primary.run("3", { uppercase: true }))
  assert.ok(lower.ok && upper.ok)
  if (lower.ok) assert.match(lower.output, /^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\n?){3}$/)
  if (upper.ok) assert.match(upper.output, /^([0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}\n?){3}$/)
  assert.equal(sync(def.primary.run("0", { uppercase: true })).ok, false)
})

test("workbench flags: tree view on the JSON formatter and validator, count input on the UUID generator", () => {
  assert.equal(getToolDefinition("json-formatter")?.treeView, true)
  assert.equal(getToolDefinition("json-validator")?.treeView, true)
  assert.equal(getToolDefinition("json-minify")?.treeView, undefined)
  assert.equal(getToolDefinition("uuid-generator")?.inputKind, "count")
  assert.equal(getToolDefinition("base64-decoder")?.inputKind, undefined)
})

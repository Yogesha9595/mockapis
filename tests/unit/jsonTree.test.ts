import { test } from "node:test"
import assert from "node:assert/strict"

import { childPath, countLabel, expandAllPaths, flattenTree, jsonType, ROOT_PATH, valuePreview } from "@/lib/workbench/jsonTree"

const doc = { name: "DevUtilities Lab", tags: ["json", "🚀"], owner: { id: 42, "team name": "tools", "": null }, active: true }

test("childPath: identifiers, odd keys and indexes", () => {
  assert.equal(childPath("$", "owner"), "$.owner")
  assert.equal(childPath("$", "team name"), '$["team name"]')
  assert.equal(childPath("$", ""), '$[""]')
  assert.equal(childPath("$", "a.b"), '$["a.b"]')
  assert.equal(childPath("$", 'q"uote'), '$["q\\"uote"]')
  assert.equal(childPath("$", "नमस्ते"), '$["नमस्ते"]')
  assert.equal(childPath("$.tags", 0), "$.tags[0]")
})

test("flattenTree: only expanded nodes show children, in document order", () => {
  const collapsed = flattenTree(doc, new Set())
  assert.equal(collapsed.length, 1)
  assert.equal(collapsed[0].count, 4)

  const root = flattenTree(doc, new Set([ROOT_PATH]))
  assert.deepEqual(root.map((r) => r.path), ["$", "$.name", "$.tags", "$.owner", "$.active"])
  assert.deepEqual(root.map((r) => r.count), [4, 0, 2, 3, 0])

  const deep = flattenTree(doc, new Set([ROOT_PATH, "$.owner", "$.tags"]))
  assert.deepEqual(deep.map((r) => r.path), [
    "$", "$.name", "$.tags", "$.tags[0]", "$.tags[1]", "$.owner", "$.owner.id", '$.owner["team name"]', '$.owner[""]', "$.active",
  ])
  const team = deep.find((r) => r.label === "team name")!
  assert.equal(team.parentPath, "$.owner")
  assert.equal(team.depth, 2)
  assert.equal(deep.find((r) => r.path === "$.tags[1]")?.isIndex, true)
})

test("flattenTree: primitives and empty containers as the root", () => {
  for (const v of [42, "x", true, null, [], {}]) {
    const rows = flattenTree(v, new Set([ROOT_PATH]))
    assert.equal(rows.length, 1)
    assert.equal(rows[0].expanded, false)
  }
})

test("flattenTree: deep nesting does not overflow the stack", () => {
  let value: unknown = 1
  const expanded = new Set<string>([ROOT_PATH])
  let path = ROOT_PATH
  for (let i = 0; i < 5000; i++) value = [value]
  for (let i = 0; i < 5000; i++) {
    path = childPath(path, 0)
    expanded.add(path)
  }
  assert.equal(flattenTree(value, expanded).length, 5001)
})

test("flattenTree: a 5 MB document with the root expanded is fast", () => {
  const big = Array.from({ length: 60_000 }, (_, i) => ({ id: i, name: `item ${i}`, tags: ["a", "b"], nested: { ok: true, score: i / 3 } }))
  const text = JSON.stringify(big)
  assert.ok(text.length > 5_000_000, `${text.length}`)
  const value = JSON.parse(text)
  let t = performance.now()
  const rows = flattenTree(value, new Set([ROOT_PATH]))
  const rootMs = performance.now() - t
  assert.equal(rows.length, 60_001)
  t = performance.now()
  const { paths, complete } = expandAllPaths(value)
  const expandMs = performance.now() - t
  assert.equal(complete, false)
  assert.ok(flattenTree(value, paths).length <= 20_000 || paths.size === 0)
  assert.ok(rootMs < 500 && expandMs < 500, `root ${rootMs.toFixed(0)} ms, expand ${expandMs.toFixed(0)} ms`)
})

test("expandAllPaths: everything when it fits, level by level when it does not", () => {
  const all = expandAllPaths(doc)
  assert.equal(all.complete, true)
  assert.deepEqual([...all.paths].sort(), ["$", "$.owner", "$.tags"])

  const wide = { a: Array.from({ length: 10 }, () => [1, 2, 3]) }
  const limited = expandAllPaths(wide, 15)
  assert.equal(limited.complete, false)
  assert.deepEqual([...limited.paths], ["$", "$.a"])
  assert.equal(flattenTree(wide, limited.paths).length, 12)
})

test("valuePreview and countLabel", () => {
  const rows = flattenTree(doc, new Set([ROOT_PATH]))
  assert.deepEqual(rows.map((r) => valuePreview(r)), ["{4}", '"DevUtilities Lab"', "[2]", "{3}", "true"])
  assert.equal(valuePreview({ type: "string", value: "x".repeat(200), count: 0 }, 5), '"xxxxx…"')
  assert.equal(valuePreview({ type: "array", value: [], count: 12345 }), "[12,345]")
  assert.equal(countLabel({ type: "array", count: 1 }), "1 item")
  assert.equal(countLabel({ type: "object", count: 3 }), "3 keys")
  assert.equal(countLabel({ type: "number", count: 0 }), "")
  assert.equal(jsonType(null), "null")
  assert.equal(jsonType([]), "array")
})

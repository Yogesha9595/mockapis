import { test } from "node:test"
import assert from "node:assert/strict"
import { formatJson, jsonErrorLocation, minifyJson, minifyNote, parseJson, validateJson } from "@/lib/tools/json"

const TOOLS = { formatJson, minifyJson, validateJson }
const locate = (input: string) => {
  const r = parseJson(input)
  assert.equal(r.ok, false, input)
  return r.ok ? null : jsonErrorLocation(input, r.error)
}

test("JSON tools: empty and whitespace-only input ask for JSON", () => {
  for (const [name, run] of Object.entries(TOOLS)) {
    for (const input of ["", "   ", "\n\t\r\n"]) assert.deepEqual(run(input), { ok: false, error: "Enter some JSON first." }, name)
  }
  assert.equal(jsonErrorLocation("", "Enter some JSON first."), null)
})

test("JSON tools: nested objects, arrays, Unicode and top-level values keep their data", () => {
  const inputs = [
    '{"a":{"b":{"c":[{"d":null}]}}}',
    '[[],{},[1,[2,[3]]]]',
    '{"emoji":"👨‍👩‍👧🚀","hi":"नमस्ते","rtl":"שלום","zh":"数据"}',
    '"text"', "42", "true", "null", "-0.5e-3",
  ]
  for (const input of inputs) {
    const value = JSON.parse(input)
    for (const run of [formatJson, minifyJson]) {
      const r = run(input)
      assert.ok(r.ok && input)
      if (r.ok) assert.deepEqual(JSON.parse(r.output), value)
    }
    assert.equal(validateJson(input).ok, true, input)
  }
})

test("JSON tools: whitespace around and inside is handled, strings keep theirs", () => {
  const input = ' \r\n\t{ "a" :\t[ 1 ,\r\n 2 ] , "s" : "  two  spaces  " } \n'
  assert.deepEqual(minifyJson(input), { ok: true, output: '{"a":[1,2],"s":"  two  spaces  "}' })
  assert.equal(formatJson(input).ok, true)
  // Non-breaking spaces are not JSON whitespace
  assert.equal(locate('{\u00a0"a":1}')?.column, 2)
})

test("JSON tools: integer-like keys move first, as the page content says", () => {
  assert.deepEqual(minifyJson('{"b":1,"10":2,"a":3}'), { ok: true, output: '{"10":2,"b":1,"a":3}' })
})

test("error location: line, column and excerpt", () => {
  assert.deepEqual(locate('{\n  "port": 8080,\n  "debug": true\n  "host": "x"\n}'), { line: 4, column: 3, excerpt: '  "host": "x"', caret: 2 })
  assert.deepEqual(locate("[1, 2, 3,]"), { line: 1, column: 10, excerpt: "[1, 2, 3,]", caret: 9 })
  // Windows line endings and tabs
  assert.deepEqual(locate('{\r\n\t"a": x\r\n}'), { line: 2, column: 7, excerpt: ' "a": x', caret: 6 })
  // Unfinished input points at the end
  assert.deepEqual(locate('{"a":[1,2'), { line: 1, column: 10, excerpt: '{"a":[1,2', caret: 9 })
})

test("error location: long lines are cut around the error", () => {
  const loc = locate(`[${"1,".repeat(5000)}x]`)!
  assert.equal(loc.column, 10002)
  assert.ok(loc.excerpt.length <= 60)
  assert.equal(loc.excerpt[loc.caret], "x")
})

test("error location: text inside the input is never mistaken for a position", () => {
  const loc = locate('{"a": line 7 column 9 }')!
  assert.deepEqual([loc.line, loc.column], [1, 7])
})

test("minify note: sizes when smaller, plain message when not", () => {
  assert.match(minifyNote('{ "a": 1 }', '{"a":1}'), /^Minified from 10 to 7 bytes/)
  assert.equal(minifyNote("1e3", "1000"), "Minified. The output is not smaller than the input.")
})

test("large JSON: valid and invalid 5 MB input finish quickly", () => {
  const text = JSON.stringify(Array.from({ length: 60_000 }, (_, i) => ({ id: i, name: `Item ${i} 🚀`, tags: ["a", "b"], nested: { n: i } })))
  for (const input of [text, text.slice(0, -1), text.slice(0, -1) + ",]"]) {
    const t = performance.now()
    const r = validateJson(input)
    const ms = performance.now() - t
    if (!r.ok) assert.ok(jsonErrorLocation(input, r.error))
    assert.equal(r.ok, input === text)
    assert.ok(ms < 3000, `${Math.round(ms)} ms`)
  }
})

test("deeply nested input never throws", () => {
  for (const input of ["[".repeat(20_000) + "]".repeat(20_000), "[".repeat(20_000)]) {
    for (const run of Object.values(TOOLS)) assert.doesNotThrow(() => run(input))
  }
})

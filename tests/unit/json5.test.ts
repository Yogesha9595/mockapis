import { test } from "node:test"
import assert from "node:assert/strict"
import { formatJson5, json5ToJson, parseJson5, validateJson5 } from "@/lib/tools/json5"

const value = (text: string) => {
  const r = parseJson5(text)
  assert.ok(r.ok, r.ok ? "" : r.error)
  return r.value
}
const error = (text: string) => {
  const r = parseJson5(text)
  assert.ok(!r.ok, `expected an error for ${text}`)
  return r.error
}

test("json5: every JSON5 extension parses", () => {
  assert.deepEqual(
    value(`// comment
{
  unquoted: 'single', "double": "x", $id_1: 1, café: 2, \\u0061b: 3,
  trailing: [1, 2,], /* block */
  hex: 0xFF, neg: -0x10, lead: .5, trail: 5., plus: +1, exp: 1e3,
  multi: 'line one \\
line two',
  escapes: "\\x41\\u00e9\\0\\v\\q",
  emoji: '👋 Grüße',
}`),
    { unquoted: "single", double: "x", $id_1: 1, café: 2, ab: 3, trailing: [1, 2], hex: 255, neg: -16, lead: 0.5, trail: 5, plus: 1, exp: 1000, multi: "line one line two", escapes: "Aé\0\vq", emoji: "👋 Grüße" },
  )
  const special = value("[Infinity, -Infinity, NaN, +NaN]") as number[]
  assert.deepEqual(special.slice(0, 2), [Infinity, -Infinity])
  assert.ok(Number.isNaN(special[2]) && Number.isNaN(special[3]))
  assert.equal(value("'a b'"), "a b", "U+2028 is allowed inside strings")
  assert.equal(value("﻿  42  // done"), 42)
})

test("json5: __proto__ is an ordinary key", () => {
  const v = value('{__proto__: {polluted: true}, "constructor": 1}') as Record<string, unknown>
  assert.equal(Object.getPrototypeOf(v), Object.prototype)
  assert.deepEqual(Object.keys(v), ["__proto__", "constructor"])
  assert.equal(({} as Record<string, unknown>).polluted, undefined)
})

test("json5: errors name the problem and its position", () => {
  assert.equal(error("{a:1 b:2}"), "Invalid JSON5: Expected ',' or '}' after a property value (line 1 column 6)")
  assert.equal(error("{1: 2}"), "Invalid JSON5: Property names can't be numbers; put the name in quotes (line 1 column 2)")
  assert.equal(error("[1,,2]"), "Invalid JSON5: Empty array element; remove the extra comma (line 1 column 4)")
  assert.equal(error("{\n  a: undefined\n}"), "Invalid JSON5: undefined is not a JSON5 value; use null (line 2 column 6)")
  assert.equal(error("{a: True}"), "Invalid JSON5: True is not a JSON5 value; write true in lowercase (line 1 column 5)")
  assert.equal(error("{a: None}"), "Invalid JSON5: None is not a JSON5 value; write null in lowercase (line 1 column 5)")
  assert.equal(error("{a: 'x\nb'}"), "Invalid JSON5: Unterminated string; a line break inside quotes must be escaped with a backslash (line 1 column 7)")
  assert.equal(error("{a: 012}"), "Invalid JSON5: Numbers can't start with a leading zero (octal is not allowed) (line 1 column 5)")
  assert.equal(error("{a: 1px}"), "Invalid JSON5: Unexpected 'p' after a number (line 1 column 6)")
  assert.equal(error("{a: 1} /* open"), "Invalid JSON5: Unterminated /* comment; close it with */ (line 1 column 8)")
  assert.equal(error("{a: foo}"), "Invalid JSON5: Unexpected word foo; string values must be in quotes (line 1 column 5)")
  assert.equal(error("{max-size: 1}"), "Invalid JSON5: Expected ':' after the property name \"max\"; unquoted names can't contain '-', so put the whole name in quotes (line 1 column 5)")
  assert.equal(error("[1, 2"), "Invalid JSON5: Unexpected end of input; the array is not closed with ] (line 1 column 6)")
  assert.equal(error("{a: '\\1'}"), "Invalid JSON5: Invalid escape \\1; digits can't be escaped (line 1 column 6)")
  assert.equal(error("{a: '\\01'}"), "Invalid JSON5: Octal escapes such as \\01 are not allowed in JSON5 (line 1 column 6)")
  assert.equal(error("{a: 1} x"), "Invalid JSON5: Unexpected text after the end of the JSON5 value (line 1 column 8)")
  assert.equal(error("{a: 5e}"), "Invalid JSON5: Expected digits after the exponent (line 1 column 6)")
  assert.equal(error("{a: 1}\r\n/"), "Invalid JSON5: Unexpected '/'; comments start with // or /* (line 2 column 1)")
  assert.equal(error("  "), "Enter some JSON5 first.")
})

test("json5: validate says whether the input is also plain JSON", () => {
  assert.deepEqual(validateJson5('{"a": [1, 2]}'), { ok: true, output: "Valid JSON5: an object with 1 property.", note: "The input is also valid plain JSON." })
  assert.deepEqual(validateJson5("[1, 2,]"), {
    ok: true,
    output: "Valid JSON5: an array with 2 elements.",
    note: "It uses JSON5 features, so a strict JSON parser would reject it; use Convert to JSON for a plain JSON copy.",
  })
})

test("json5: convert to JSON, refusing Infinity and NaN", () => {
  assert.deepEqual(json5ToJson("{a: 'Zoë 👋', b: [0x10,], // c\n}"), {
    ok: true,
    output: '{\n  "a": "Zoë 👋",\n  "b": [\n    16\n  ]\n}',
    note: "Converted to plain JSON: comments removed, keys and strings double-quoted.",
  })
  assert.equal(json5ToJson("{a: 1}", "\t").ok && (json5ToJson("{a: 1}", "\t") as { output: string }).output, '{\n\t"a": 1\n}')
  assert.deepEqual(json5ToJson("{limits: {'max-size': [1, -Infinity]}}"), {
    ok: false,
    error: 'JSON has no Infinity or NaN, and $.limits["max-size"][1] is -Infinity. Replace it with a number, a string or null first.',
  })
})

test("json5: format keeps comments and applies quotes and indent", async () => {
  const input = "// settings\n{name:'x',list:[1,2,],/* why */ \"max-size\": 0x10}"
  assert.deepEqual(await formatJson5(input), { ok: true, output: '// settings\n{ name: "x", list: [1, 2], /* why */ "max-size": 0x10 }' })
  // a line break after { keeps the object expanded (Prettier's rule); single quotes unless that needs escaping
  assert.deepEqual(await formatJson5("{\na: \"it's\", b: \"x\"}", 4, true), { ok: true, output: "{\n    a: \"it's\",\n    b: 'x',\n}" })
  assert.deepEqual(await formatJson5("{a: 1,, }"), { ok: false, error: "Invalid JSON5: Expected a property name, found ',' (line 1 column 7)" })
})

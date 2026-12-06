import { test } from "node:test"
import assert from "node:assert/strict"
import { validateJsonSchema } from "@/lib/tools/jsonSchema"
import type { ToolResult } from "@/lib/tools/types"

const S = (v: unknown) => JSON.stringify(v)
const out = (r: ToolResult) => {
  assert.ok(r.ok, r.ok ? "" : r.error)
  return r.output
}
const err = (r: ToolResult) => {
  assert.ok(!r.ok, "expected an error")
  return r.error
}

const user = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  properties: {
    name: { type: "string", minLength: 1 },
    age: { type: "integer", minimum: 0 },
    address: { $ref: "#/$defs/address" },
  },
  required: ["name"],
  additionalProperties: false,
  $defs: { address: { type: "object", properties: { city: { type: "string" } }, required: ["city"] } },
}

test("json schema: valid data, with the draft named in the note", async () => {
  const r = await validateJsonSchema(S(user), S({ name: "Ada", age: 36, address: { city: "London" } }))
  assert.deepEqual(r, { ok: true, output: "Valid: the JSON data matches the schema.", note: "Checked with JSON Schema 2020-12 (from $schema)." })
  const d7 = await validateJsonSchema(S({ $schema: "http://json-schema.org/draft-07/schema#", type: "number" }), "1")
  assert.ok(d7.ok && d7.note === "Checked with JSON Schema draft-07 (from $schema).")
  const none = await validateJsonSchema("true", "null")
  assert.ok(none.ok && none.note?.includes("the default when $schema is missing"))
})

test("json schema: only the specific errors are listed, with paths", async () => {
  assert.equal(
    out(await validateJsonSchema(S(user), S({ name: "", age: 1.5, address: {}, extra: true }))),
    [
      "Invalid: 4 errors.",
      "",
      "1. /name: String is too short (0 < 1).",
      "   Schema: /properties/name/minLength",
      '2. /age: Instance type "number" is invalid. Expected "integer".',
      "   Schema: /properties/age/type",
      '3. /address: Instance does not have required property "city".',
      "   Schema: /properties/address/$ref/required",
      '4. (root): Property "extra" is not allowed (additionalProperties is false).',
      "   Schema: /additionalProperties",
      "",
      "Checked with JSON Schema 2020-12 (from $schema).",
    ].join("\n"),
  )
})

test("json schema: anyOf / oneOf report one summary, not every branch", async () => {
  const r = out(await validateJsonSchema(S({ oneOf: [{ type: "string" }, { type: "number", minimum: 10 }] }), "5"))
  assert.match(r, /^Invalid: 1 error\.\n\n1\. \(root\): Instance does not match exactly one subschema/)
})

test("json schema: Unicode keys and formats", async () => {
  const r = out(await validateJsonSchema(S({ properties: { "naïve 🚀": { type: "string" }, d: { format: "date" } } }), S({ "naïve 🚀": 1, d: "2026-02-30" })))
  assert.match(r, /1\. \/naïve 🚀: Instance type "number" is invalid/)
  assert.match(r, /2\. \/d: String does not match format "date"/)
})

test("json schema: invalid input", async () => {
  assert.equal(err(await validateJsonSchema("", "1")), "Paste the schema first.")
  assert.equal(err(await validateJsonSchema("{}", " ")), "Paste the JSON data first.")
  assert.match(err(await validateJsonSchema("{bad", "1")), /^The schema is not valid JSON: /)
  assert.match(err(await validateJsonSchema("{}", "{'a': 1}")), /^The JSON data is not valid JSON: /)
  assert.equal(err(await validateJsonSchema("[1]", "1")), "A schema must be a JSON object (or true or false).")
  assert.equal(err(await validateJsonSchema(S({ $schema: "http://json-schema.org/draft-03/schema#" }), "1")), "JSON Schema draft-03 is not supported. Use draft-04 or later.")
  assert.match(err(await validateJsonSchema(S({ $ref: "https://example.com/user.json" }), "{}")), /refers to "https:\/\/example.com\/user.json", which it doesn't define.*never fetched/)
  assert.match(err(await validateJsonSchema(S({ type: "string", pattern: "(" }), '"x"')), /^The schema could not be used: Invalid regular expression/)
})

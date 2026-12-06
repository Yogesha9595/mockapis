import { fail, ok, type ToolResult } from "./types"

/**
 * Validates JSON data against a JSON Schema with @cfworker/json-schema, which
 * interprets the schema directly (no eval or new Function, so it works under
 * the site's CSP). The library is loaded on first use.
 */

type Draft = "4" | "7" | "2019-09" | "2020-12"
type OutputUnit = { keyword: string; keywordLocation: string; instanceLocation: string; error: string }

const DRAFT_NAMES: Record<Draft, string> = { "4": "draft-04", "7": "draft-07", "2019-09": "2019-09", "2020-12": "2020-12" }

/** Wrapper keywords that only repeat the errors of their subschemas */
const WRAPPERS = new Set(["properties", "patternProperties", "items", "prefixItems", "additionalItems", "allOf", "$ref", "$recursiveRef", "dependentSchemas", "dependencies", "then", "else", "if", "contains", "propertyNames"])
/** Keywords whose subschema errors are noise: each branch's own failures */
const BRANCHES = new Set(["anyOf", "oneOf", "not"])

const MAX_ERRORS = 100

function parse(text: string, what: string): { value: unknown } | string {
  if (!text.trim()) return `Paste the ${what} first.`
  try {
    return { value: JSON.parse(text) }
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e)
    return `The ${what} is not valid JSON: ${detail}`
  }
}

function draftOf(schema: unknown): Draft | string {
  const uri = schema && typeof schema === "object" && typeof (schema as Record<string, unknown>).$schema === "string"
    ? ((schema as Record<string, unknown>).$schema as string)
    : ""
  if (!uri) return "2020-12"
  if (/draft-0?4\b/.test(uri)) return "4"
  if (/draft-0?[67]\b/.test(uri)) return "7"
  if (/2019-09/.test(uri)) return "2019-09"
  if (/2020-12/.test(uri)) return "2020-12"
  if (/draft-0?3\b/.test(uri)) return "JSON Schema draft-03 is not supported. Use draft-04 or later."
  return `Unknown $schema "${uri}". Use a draft-04, draft-06, draft-07, 2019-09 or 2020-12 meta-schema URI, or leave $schema out for 2020-12.`
}

/** "#/address/city" → "/address/city"; the root is shown as "(root)" */
const pointer = (loc: string) => (loc === "#" || loc === "" ? "(root)" : decodeURIComponent(loc.replace(/^#/, "")))

/** Keeps the specific failures and drops the wrappers that only repeat them. */
export function summarizeErrors(errors: OutputUnit[]): { at: string; message: string; schema: string }[] {
  const falseAt = new Set(errors.filter((e) => e.keyword === "false").map((e) => e.instanceLocation))
  const branchLocs = errors.filter((e) => BRANCHES.has(e.keyword)).map((e) => e.keywordLocation + "/")
  const kept: { at: string; message: string; schema: string }[] = []
  for (const e of errors) {
    if (e.keyword === "false") continue
    if (branchLocs.some((b) => e.keywordLocation.startsWith(b))) continue
    if (WRAPPERS.has(e.keyword) && errors.some((o) => o !== e && o.keyword !== "false" && o.keywordLocation.startsWith(e.keywordLocation + "/"))) continue
    let message = e.error
    const extra = /^Property "(.*)" does not match (additional|unevaluated) properties schema\.$/.exec(e.error)
    if (extra) {
      const child = `${e.instanceLocation}/${encodeURIComponent(extra[1])}`
      if (falseAt.has(child) || falseAt.has(`${e.instanceLocation}/${extra[1]}`)) {
        message = `Property "${extra[1]}" is not allowed (${extra[2]}Properties is false).`
      }
    }
    kept.push({ at: pointer(e.instanceLocation), message, schema: pointer(e.keywordLocation) })
  }
  return kept
}

export async function validateJsonSchema(schemaText: string, dataText: string): Promise<ToolResult> {
  const schema = parse(schemaText, "schema")
  if (typeof schema === "string") return fail(schema)
  if (typeof schema.value !== "boolean" && (schema.value === null || typeof schema.value !== "object" || Array.isArray(schema.value))) {
    return fail("A schema must be a JSON object (or true or false).")
  }
  const data = parse(dataText, "JSON data")
  if (typeof data === "string") return fail(data)
  const draft = draftOf(schema.value)
  if (!(draft in DRAFT_NAMES)) return fail(draft)
  const d = draft as Draft

  let result: { valid: boolean; errors: OutputUnit[] }
  try {
    const { Validator } = await import("@cfworker/json-schema")
    result = new Validator(schema.value as object, d, false).validate(data.value)
  } catch (e) {
    const message = e instanceof Error ? e.message.split("\n")[0] : String(e)
    const ref = /^Unresolved \$ref "([^"]*)"/.exec(message)
    if (ref) {
      return fail(`The schema refers to "${ref[1]}", which it doesn't define. Only references inside the schema (such as #/$defs/name) can be resolved; remote URLs are never fetched.`)
    }
    return fail(`The schema could not be used: ${message}`)
  }

  const draftNote = `Checked with JSON Schema ${DRAFT_NAMES[d]}${typeof schema.value === "object" && "$schema" in schema.value ? " (from $schema)" : " (the default when $schema is missing)"}.`
  if (result.valid) return ok("Valid: the JSON data matches the schema.", draftNote)

  const errors = summarizeErrors(result.errors)
  const shown = errors.slice(0, MAX_ERRORS)
  const lines = [`Invalid: ${errors.length} ${errors.length === 1 ? "error" : "errors"}.`, ""]
  shown.forEach((e, i) => lines.push(`${i + 1}. ${e.at}: ${e.message}`, `   Schema: ${e.schema}`))
  if (errors.length > shown.length) lines.push("", `…and ${errors.length - shown.length} more.`)
  lines.push("", draftNote)
  return ok(lines.join("\n"))
}

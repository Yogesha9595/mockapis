import { fail, ok, type ToolResult } from "./types"
import { parseJson } from "./json"

/**
 * YAML ↔ JSON conversion and YAML validation with the `yaml` package
 * (YAML 1.2, core schema). The parser is imported on first use, so other
 * tool pages never download it.
 */

type YamlModule = typeof import("yaml")
let loaded: Promise<YamlModule> | null = null
const loadYaml = () => (loaded ??= import("yaml"))

type YamlIssue = { message: string; line?: number }

/** "Map keys must be unique at line 2, column 1:\n\n…" → the first line, without the trailing colon */
function issue(e: { message: string; linePos?: [{ line: number; col: number }, ...unknown[]] }): YamlIssue {
  return { message: e.message.split("\n")[0].replace(/:$/, ""), line: e.linePos?.[0]?.line }
}

const MAX_ALIASES = 1000 // stops "billion laughs" alias bombs from freezing the tab

async function parseDocuments(input: string) {
  const YAML = await loadYaml()
  // merge: apply <<: *anchor merge keys, as Docker Compose and GitLab CI files expect
  const docs = YAML.parseAllDocuments(input, { merge: true })
  // parseAllDocuments returns an EmptyStream (no documents) for blank input
  const list = Array.isArray(docs) ? docs : []
  const errors = list.flatMap((d) => d.errors.map(issue))
  const warnings = list.flatMap((d) => d.warnings.map(issue))
  return { YAML, docs: list, errors, warnings }
}

/** Values JSON can't represent: .inf, -.inf and .nan become null */
function hasNonFinite(value: unknown): boolean {
  if (typeof value === "number") return !Number.isFinite(value)
  if (value && typeof value === "object") return Object.values(value).some(hasNonFinite)
  return false
}

export async function yamlToJson(input: string, indent: number | string = 2): Promise<ToolResult> {
  if (!input.trim()) return fail("Enter some YAML to convert to JSON first.")
  const { docs, errors } = await parseDocuments(input)
  if (errors.length) return fail(`YAML error: ${errors[0].message}`)
  let values: unknown[]
  try {
    values = docs.map((d) => d.toJS({ maxAliasCount: MAX_ALIASES }))
  } catch (e) {
    return fail(`YAML error: ${(e as Error).message.split("\n")[0]}`)
  }
  // a file with only comments has no documents: that is an empty value, not an empty list
  const value = values.length === 0 ? null : values.length === 1 ? values[0] : values
  const notes: string[] = []
  if (values.length > 1) notes.push(`${values.length} YAML documents, output as a JSON array with one item per document.`)
  if (hasNonFinite(value)) notes.push("JSON has no Infinity or NaN, so .inf and .nan values became null.")
  return ok(JSON.stringify(value, null, indent) ?? "null", notes.join(" ") || undefined)
}

export async function jsonToYaml(input: string, indent: 2 | 4 = 2): Promise<ToolResult> {
  if (!input.trim()) return fail("Enter some JSON to convert to YAML first.")
  const parsed = parseJson(input)
  if (!parsed.ok) return fail(parsed.error)
  const YAML = await loadYaml()
  // lineWidth 0: never fold long strings over several lines.
  // version 1.1 quotes strings such as yes, on, 0123 or 2024-01-01 that YAML 1.1
  // readers (PyYAML, older Kubernetes tooling) would turn into booleans, numbers
  // or dates; the output reads back identically under YAML 1.1 and 1.2.
  const output = YAML.stringify(parsed.value, { indent, lineWidth: 0, minContentWidth: 0, version: "1.1" })
  return ok(output.replace(/\n$/, ""))
}

function describeTop(value: unknown): string {
  if (Array.isArray(value)) return `a list of ${value.length} ${value.length === 1 ? "item" : "items"}`
  if (value && typeof value === "object") {
    const n = Object.keys(value).length
    return `a mapping with ${n} top-level ${n === 1 ? "key" : "keys"}`
  }
  if (value === null || value === undefined) return "empty"
  return `a single ${typeof value} value`
}

export async function validateYaml(input: string): Promise<ToolResult> {
  if (!input.trim()) return fail("Paste the YAML you want to validate first.")
  const { docs, errors, warnings } = await parseDocuments(input)
  if (errors.length) {
    const list = errors.slice(0, 10).map((e) => `- ${e.message}`)
    if (errors.length > 10) list.push(`- …and ${errors.length - 10} more`)
    return fail(`Invalid YAML (${errors.length} ${errors.length === 1 ? "error" : "errors"}):\n${list.join("\n")}`)
  }
  let lines: string[]
  try {
    lines = docs.map((d, i) => `${docs.length > 1 ? `Document ${i + 1}: ` : "Contents: "}${describeTop(d.toJS({ maxAliasCount: MAX_ALIASES }))}`)
  } catch (e) {
    return fail(`Invalid YAML (1 error):\n- ${(e as Error).message.split("\n")[0]}`)
  }
  if (docs.length === 0) return ok("Valid YAML, but it holds no data: only comments or blank lines.")
  const summary = [`Valid YAML: ${docs.length} ${docs.length === 1 ? "document" : "documents"}.`, ...lines]
  if (warnings.length) summary.push("", `Warnings (${warnings.length}):`, ...warnings.map((w) => `- ${w.message}`))
  return ok(summary.join("\n"))
}

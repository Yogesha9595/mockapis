import { test } from "node:test"
import assert from "node:assert/strict"
import { formatCode, describeFormatError } from "@/lib/tools/codeFormat"
import type { ToolResult } from "@/lib/tools/types"

const out = (r: ToolResult) => {
  assert.ok(r.ok, `expected success, got: ${!r.ok && r.error}`)
  return r.ok ? r.output : ""
}
const err = (r: ToolResult) => (r.ok ? "" : r.error)

test("javascript: Unicode and emoji survive; options change quotes, semicolons and indent", async () => {
  assert.equal(out(await formatCode('const s="Zoë 👋 नमस्ते"', "javascript")), 'const s = "Zoë 👋 नमस्ते";')
  assert.equal(out(await formatCode('let a="x"', "javascript", { singleQuote: true, semicolons: false })), "let a = 'x'")
  assert.equal(out(await formatCode("if(a){b()}", "javascript", { indent: 4 })), "if (a) {\n    b();\n}")
  assert.equal(out(await formatCode("if(a){b()}", "javascript", { indent: "\t" })), "if (a) {\n\tb();\n}")
  assert.equal(out(await formatCode("const A=()=><p>{x}</p>", "javascript")), "const A = () => <p>{x}</p>;")
})

test("every language rejects empty input with its own message", async () => {
  for (const lang of ["javascript", "typescript", "css", "scss", "less", "markdown", "graphql", "yaml"] as const) {
    const r = await formatCode("  \n ", lang)
    assert.equal(r.ok, false, lang)
    assert.match(err(r), /^Enter /, lang)
  }
})

test("syntax errors give a clean reason with line and column, never a code frame", async () => {
  const cases = [
    ["javascript", "const a = {b:1,,}"],
    ["typescript", "let x: = 1"],
    ["css", "a{color:red"],
    ["scss", ".a{"],
    ["graphql", "query{user(id:1){name"],
    ["yaml", "a: [1, 2\nb: 3"],
  ] as const
  for (const [lang, src] of cases) {
    const message = err(await formatCode(src, lang))
    assert.match(message, /\(line \d+, column \d+\)\.$/, `${lang}: ${message}`)
    assert.doesNotMatch(message, /\n|^> |CssSyntaxError|Syntax Error:/, `${lang}: ${message}`)
  }
})

test("css dialects, markdown tables, graphql and yaml keep their content", async () => {
  assert.equal(out(await formatCode("@c:red;.a{color:@c}", "less")), "@c: red;\n.a {\n  color: @c;\n}")
  assert.equal(out(await formatCode("|a|b|\n|-|-|\n|ü|🚀|", "markdown")), "| a   | b   |\n| --- | --- |\n| ü   | 🚀  |")
  assert.equal(out(await formatCode("{a{b}}", "graphql")), "{\n  a {\n    b\n  }\n}")
  assert.equal(out(await formatCode("# c\nk:    'v' # note\nl: [1,2]", "yaml")), '# c\nk: "v" # note\nl: [1, 2]')
  assert.match(err(await formatCode("k: 1\nk: 2", "yaml")), /Map keys must be unique/)
})

test("describeFormatError handles unknown error shapes", () => {
  assert.equal(describeFormatError(new Error("boom")), "boom.")
  assert.equal(describeFormatError({}), "[object Object].")
  assert.equal(describeFormatError({ message: "" }), "The code could not be parsed.")
  assert.equal(describeFormatError({ message: "Bad (3:4)\n> code", loc: { start: { line: 3, column: 4 } } }), "Bad (line 3, column 4).")
})

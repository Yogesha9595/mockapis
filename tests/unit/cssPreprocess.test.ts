import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { compileLess, compileScss, SASS_FUNCTION_SHIMS } from "@/lib/tools/cssPreprocess"

test("scss: every new self.Function(...) in the installed Dart Sass has a shim", () => {
  // The package's exports hide package.json; its Node entry sits next to sass.dart.js
  const entry = createRequire(import.meta.url).resolve("sass")
  const source = readFileSync(join(dirname(entry), "sass.dart.js"), "utf8")
  const literal = String.raw`("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')`
  const calls = [...source.matchAll(new RegExp(String.raw`new self\.Function\(${literal}, ${literal}\)`, "g"))]
  assert.equal(calls.length, source.split("new self.Function(").length - 1, "a Function call with an unexpected shape")
  assert.ok(calls.length > 0)
  // The literals are plain JS string literals; read them without eval
  const unquote = (s: string) => (s.startsWith('"') ? JSON.parse(s) : JSON.parse(`"${s.slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"')}"`))
  for (const [, args, body] of calls) {
    const key = `${unquote(args)}\0${unquote(body)}`
    assert.ok(SASS_FUNCTION_SHIMS.has(key), `no shim for new Function(${args}, ${body.slice(0, 60)}…)`)
  }
  assert.ok(!/[^\w.$]eval\(/.test(source), "sass.dart.js calls eval")
})

test("scss: compiles, and reports errors, when the Function constructor is blocked (as by the CSP)", async () => {
  await import("sass") // load it first, as the browser has by the time Compile runs
  const scope = globalThis as unknown as { Function: FunctionConstructor }
  const original = scope.Function
  const blocked = function () {
    throw new EvalError("blocked by CSP")
  } as unknown as FunctionConstructor
  ;(blocked as { prototype: unknown }).prototype = original.prototype
  scope.Function = blocked
  try {
    assert.deepEqual(await compileScss(".a { .b { color: red; } }", { style: "compressed" }), { ok: true, output: ".a .b{color:red}" })
    assert.deepEqual(await compileScss(".a {\n  color: $missing;\n}"), { ok: false, error: "Undefined variable (line 2, column 10)." })
    assert.equal(scope.Function, blocked, "the shim was left installed")
  } finally {
    scope.Function = original
  }
})

test("scss: overlapping compiles leave the real Function constructor in place", async () => {
  const original = globalThis.Function
  const results = await Promise.all([".a{b:c}", ".a{", "$x: 1px; .y{z:$x}"].map((s) => compileScss(s, { style: "compressed" })))
  assert.deepEqual(results.map((r) => r.ok), [true, false, true])
  assert.equal(globalThis.Function, original)
  assert.equal(new Function("a", "return a + 1")(1), 2)
})

test("scss: compiles nesting, variables and Unicode content", async () => {
  const r = await compileScss('$accent: #c00;\n.note {\n  &::before { content: "→ Grüße 👋"; color: $accent; }\n}')
  assert.deepEqual(r, { ok: true, output: '@charset "UTF-8";\n.note::before {\n  content: "→ Grüße 👋";\n  color: #c00;\n}' })
})

test("scss: indented syntax and compressed style", async () => {
  assert.deepEqual(await compileScss("$gap: 8px\n.card\n  padding: $gap * 2", { syntax: "indented", style: "compressed" }), { ok: true, output: ".card{padding:16px}" })
})

test("scss: errors carry a 1-based line and column; imports get a hint", async () => {
  assert.deepEqual(await compileScss(".a {\n  color: $missing;\n}"), { ok: false, error: "Undefined variable (line 2, column 10)." })
  const r = await compileScss('@use "variables";')
  assert.ok(!r.ok && r.error.startsWith("Can't find stylesheet to import (line 1, column 1). Only one file"))
  assert.deepEqual(await compileScss("  "), { ok: false, error: "Enter some SCSS first." })
  assert.deepEqual(await compileScss("", { syntax: "indented" }), { ok: false, error: "Enter some Sass first." })
})

test("scss: warnings go to the note, and unused mixins give an empty result", async () => {
  const warned = await compileScss(".a { width: (10px / 2); }")
  assert.ok(warned.ok && /^Compiled with 1 warning: .*\(line 1\)$/.test(warned.note ?? ""), JSON.stringify(warned))
  const empty = await compileScss("$x: 1;\n@mixin m { a: b; }")
  assert.ok(empty.ok && empty.output === "" && empty.note?.startsWith("Compiled, but the result is empty"))
})

test("less: compiles mixins, colour functions and Unicode", async () => {
  assert.deepEqual(await compileLess('@brand: #0a66c2;\n.btn {\n  color: darken(@brand, 10%);\n  &::after { content: "✓ fertig 🎉"; }\n}'), {
    ok: true,
    output: '.btn {\n  color: #084c91;\n}\n.btn::after {\n  content: "✓ fertig 🎉";\n}',
  })
})

test("less: imports, plugins and inline JavaScript are refused, not loaded or run", async () => {
  const imp = await compileLess('@import "theme.less";\n.a { color: red; }')
  assert.ok(!imp.ok && imp.error.startsWith("Can't import theme.less"), JSON.stringify(imp))
  const plugin = await compileLess('@plugin "my-plugin";\n.a { width: pi(); }')
  assert.ok(!plugin.ok && plugin.error.startsWith("Can't load the plugin"), JSON.stringify(plugin))
  const js = await compileLess("@x: `globalThis.ran = 1`;\n.a { width: @x; }")
  assert.ok(!js.ok && js.error.startsWith("Inline JavaScript in backticks is not run here"))
  assert.equal((globalThis as { ran?: number }).ran, undefined)
})

test("less: undefined variables and empty input", async () => {
  assert.deepEqual(await compileLess(".a {\n  color: @missing;\n}"), { ok: false, error: "Variable @missing is undefined (line 2, column 10)." })
  assert.deepEqual(await compileLess("\n"), { ok: false, error: "Enter some LESS first." })
})

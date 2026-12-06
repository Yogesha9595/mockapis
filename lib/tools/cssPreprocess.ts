import { fail, ok, type ToolResult } from "./types"

/**
 * SCSS / Sass and LESS to CSS, compiled in the browser.
 *
 * Sass: the official Dart Sass browser build. compileString is given no
 * importers, so @use and @import of other files fail instead of loading
 * anything; built-in modules such as sass:math work.
 *
 * LESS: the compiler core (less/lib/less) without the browser wrapper, which
 * would otherwise scan the page for stylesheets and fetch @import files over
 * XHR. With no file manager, imports and @plugin fail with an error, and
 * inline JavaScript stays disabled.
 */

export type CssOutputStyle = "expanded" | "compressed"

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

/**
 * Dart Sass's JavaScript build creates six small helpers with
 * `new self.Function(args, body)`, which the site's CSP (no 'unsafe-eval')
 * blocks. These are the same helpers written as ordinary functions, keyed by
 * the exact args and body (tests/unit/cssPreprocess.test.ts checks that every
 * call in the installed sass package is covered).
 */
export const SASS_FUNCTION_SHIMS = new Map<string, (...args: never[]) => unknown>([
  ["value\0return typeof value", (value: unknown) => typeof value],
  [
    "value\0    if (value && value.constructor && value.constructor.name) {\n      return value.constructor.name;\n    }\n    return \"object\";\n  ",
    (value: { constructor?: { name?: string } } | null) => (value && value.constructor && value.constructor.name ? value.constructor.name : "object"),
  ],
  [
    "\0    return class Exception extends Error {\n      constructor(dartException, message) {\n        super(message);\n\n        // Define this as non-enumerable so that it doesn't show up when the\n        // exception hits the top level.\n        Object.defineProperty(this, '_dartException', {\n          value: dartException,\n          enumerable: false\n        });\n      }\n\n      toString() {\n        return this.message;\n      }\n    }\n  ",
    () =>
      class Exception extends Error {
        constructor(dartException: unknown, message: string) {
          super(message)
          Object.defineProperty(this, "_dartException", { value: dartException, enumerable: false })
        }
        toString() {
          return this.message
        }
      },
  ],
  [
    "error\0throw error;",
    (error: unknown) => {
      throw error
    },
  ],
  ["value\0return value === undefined;", (value: unknown) => value === undefined],
  ["value\0return value === null;", (value: unknown) => value === null],
])

/*
 * While the shims are installed, globalThis.Function is a Proxy of the real
 * constructor: `new Function(args, body)` with one of Sass's known helpers
 * returns the shim, and everything else is passed through unchanged (so any
 * other string is still blocked by the CSP). They are installed only while
 * the Sass module loads (one of the helpers runs at load time) and during
 * each synchronous compileString call. Installs are counted so that
 * overlapping calls restore the real constructor exactly once.
 */
const scope = globalThis as unknown as { Function: FunctionConstructor }
let installs = 0
let realFunction: FunctionConstructor | null = null

function installSassFunctionShims() {
  if (installs++ > 0) return
  const real = scope.Function
  realFunction = real
  scope.Function = new Proxy(real, {
    construct(target, args: unknown[], newTarget) {
      const shim = args.every((a) => typeof a === "string") ? SASS_FUNCTION_SHIMS.get(args.join("\0")) : undefined
      return shim ?? Reflect.construct(target, args, newTarget === scope.Function ? target : newTarget)
    },
  })
}

function uninstallSassFunctionShims() {
  if (--installs > 0 || !realFunction) return
  scope.Function = realFunction
  realFunction = null
}

function withSassFunctionShims<T>(fn: () => T): T {
  installSassFunctionShims()
  try {
    return fn()
  } finally {
    uninstallSassFunctionShims()
  }
}

let sassModule: Promise<typeof import("sass")> | null = null

function loadSass(): Promise<typeof import("sass")> {
  if (!sassModule) {
    installSassFunctionShims()
    sassModule = import("sass").finally(uninstallSassFunctionShims)
    // A failed download can be retried on the next Compile
    sassModule.catch(() => {
      sassModule = null
    })
  }
  return sassModule
}

export async function compileScss(input: string, options: { syntax?: "scss" | "indented"; style?: CssOutputStyle } = {}): Promise<ToolResult> {
  const syntax = options.syntax ?? "scss"
  if (!input.trim()) return fail(syntax === "indented" ? "Enter some Sass first." : "Enter some SCSS first.")
  let sass: typeof import("sass")
  try {
    sass = await loadSass()
  } catch {
    return fail("The Sass compiler couldn't be loaded. Check your connection and reload the page.")
  }
  const warnings: string[] = []
  try {
    const result = withSassFunctionShims(() => sass.compileString(input, {
      syntax,
      style: options.style ?? "expanded",
      // Collect warnings for the note instead of printing them to the console
      logger: {
        warn(message, { span }) {
          // First sentence only: Sass appends suggestions and links on later lines
          const first = /^[\s\S]*?\.(?=\s|$)/.exec(message.trim())?.[0] ?? message.split("\n")[0]
          warnings.push(`${first.replace(/\.$/, "")}${span ? ` (line ${span.start.line + 1})` : ""}`)
        },
        debug() {},
      },
    }))
    const note = warnings.length ? `Compiled with ${plural(warnings.length, "warning")}: ${warnings.slice(0, 3).join("; ")}${warnings.length > 3 ? "; …" : ""}` : undefined
    if (!result.css.trim()) return ok("", "Compiled, but the result is empty: the input has only variables, mixins or placeholder selectors that nothing uses.")
    return ok(result.css, note)
  } catch (error) {
    const e = error as { sassMessage?: string; message?: string; span?: { start: { line: number; column: number } } }
    const message = (e.sassMessage ?? String(e.message ?? error).split("\n")[0]).replace(/\.$/, "")
    const at = e.span ? ` (line ${e.span.start.line + 1}, column ${e.span.start.column + 1})` : ""
    const hint = /Can't find stylesheet to import/.test(message) ? " Only one file is compiled here, so paste the imported file's contents in place of @use or @import." : ""
    return fail(`${message}${at}.${hint}`)
  }
}

export async function compileLess(input: string): Promise<ToolResult> {
  if (!input.trim()) return fail("Enter some LESS first.")
  let createLess: typeof import("less/lib/less/index.js").default
  try {
    createLess = (await import("less/lib/less/index.js")).default
  } catch {
    return fail("The LESS compiler couldn't be loaded. Check your connection and reload the page.")
  }
  // A new instance per run keeps nothing from an earlier compilation
  const less = createLess(undefined, [], "4.9.1")
  // The plugin manager needs a loader class; this one can't load anything (and @plugin
  // already fails earlier, because there is no file manager to read the plugin with)
  less.PluginLoader = class NoPluginLoader {}
  try {
    const { css } = await less.render(input, { javascriptEnabled: false })
    const output = css.replace(/\n$/, "")
    if (!output.trim()) return ok("", "Compiled, but the result is empty: the input has only variables or mixins that nothing uses.")
    return ok(output)
  } catch (error) {
    const e = error as { message?: string; line?: number | null; column?: number; type?: string }
    let message = String(e.message ?? error).split("\n")[0].replace(/\.$/, "")
    const missing = /^Could not find a file-manager for (.+)$/.exec(message)?.[1]
    if (missing) {
      const isPlugin = input.split(/\r?\n/).some((l) => /^\s*@plugin\b/.test(l) && l.includes(missing.replace(/\.js$/, "")))
      message = isPlugin
        ? `Can't load the plugin ${missing}: Less plugins run JavaScript and are not supported here`
        : `Can't import ${missing}: only one file is compiled here, so paste the imported file's contents in its place`
    } else if (/^Inline JavaScript is not enabled/.test(message)) {
      message = "Inline JavaScript in backticks is not run here, for safety; replace it with a Less function or a fixed value"
    } else if (/unsafe-eval|EvalError/i.test(message)) {
      message = "The LESS code could not be compiled"
    }
    const at = typeof e.line === "number" ? ` (line ${e.line}, column ${(e.column ?? 0) + 1})` : ""
    return fail(`${message.charAt(0).toUpperCase()}${message.slice(1)}${at}.`)
  }
}

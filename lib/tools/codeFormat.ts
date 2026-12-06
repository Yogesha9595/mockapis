import { fail, ok, type ToolResult } from "./types"

/**
 * Code formatters built on Prettier's browser build (prettier/standalone).
 * Each language loads only the parser plugins it needs, on first use, so a
 * tool page downloads one parser rather than all of them. Nothing is sent
 * over the network except those same-origin script chunks.
 */

export type CodeLanguage = "javascript" | "typescript" | "css" | "scss" | "less" | "markdown" | "graphql" | "yaml" | "html" | "json5"

export type CodeFormatOptions = {
  indent?: number | string
  /** JavaScript and TypeScript only */
  singleQuote?: boolean
  semicolons?: boolean
}

/* eslint-disable @typescript-eslint/no-explicit-any -- Prettier plugin modules are untyped objects */
const PARSERS: Record<CodeLanguage, { parser: string; plugins: () => Promise<any[]> }> = {
  javascript: { parser: "babel", plugins: () => Promise.all([import("prettier/plugins/babel"), import("prettier/plugins/estree")]) },
  typescript: { parser: "typescript", plugins: () => Promise.all([import("prettier/plugins/typescript"), import("prettier/plugins/estree")]) },
  css: { parser: "css", plugins: () => Promise.all([import("prettier/plugins/postcss")]) },
  scss: { parser: "scss", plugins: () => Promise.all([import("prettier/plugins/postcss")]) },
  less: { parser: "less", plugins: () => Promise.all([import("prettier/plugins/postcss")]) },
  markdown: { parser: "markdown", plugins: () => Promise.all([import("prettier/plugins/markdown")]) },
  graphql: { parser: "graphql", plugins: () => Promise.all([import("prettier/plugins/graphql")]) },
  yaml: { parser: "yaml", plugins: () => Promise.all([import("prettier/plugins/yaml")]) },
  json5: { parser: "json5", plugins: () => Promise.all([import("prettier/plugins/babel"), import("prettier/plugins/estree")]) },
  // HTML also loads the CSS and JavaScript parsers, for <style> and <script> blocks
  html: {
    parser: "html",
    plugins: () =>
      Promise.all([
        import("prettier/plugins/html"),
        import("prettier/plugins/postcss"),
        import("prettier/plugins/babel"),
        import("prettier/plugins/estree"),
      ]),
  },
}
const unwrap = (m: any) => m.default ?? m
/* eslint-enable @typescript-eslint/no-explicit-any */

const EMPTY: Record<CodeLanguage, string> = {
  javascript: "Enter some JavaScript first.",
  typescript: "Enter some TypeScript first.",
  css: "Enter some CSS first.",
  scss: "Enter some SCSS first.",
  less: "Enter some LESS first.",
  markdown: "Enter some Markdown first.",
  graphql: "Enter a GraphQL query or schema first.",
  yaml: "Enter some YAML first.",
  html: "Enter some HTML first.",
  json5: "Enter some JSON5 first.",
}

/**
 * Prettier's message is "Reason (line:column)" followed by a code frame.
 * Keep the reason, drop library prefixes and the frame, and spell out the position.
 */
export function describeFormatError(error: unknown): string {
  const e = error as { message?: unknown; loc?: { start?: { line?: number; column?: number } } }
  const first = String(e?.message ?? error).split("\n")[0]
  const reason = first
    .replace(/\s*\(\d+:\d+\)\s*$/, "")
    .replace(/^(CssSyntaxError|Syntax Error|SyntaxError):\s*/, "")
    .replace(/\s*For more info see \S+/, "")
    .replace(/[.:]\s*$/, "")
    .trim()
  const line = e?.loc?.start?.line
  const column = e?.loc?.start?.column
  return line && column ? `${reason} (line ${line}, column ${column}).` : `${reason || "The code could not be parsed"}.`
}

export async function formatCode(input: string, language: CodeLanguage, options: CodeFormatOptions = {}): Promise<ToolResult> {
  if (!input.trim()) return fail(EMPTY[language])
  const { parser, plugins } = PARSERS[language]
  const indent = options.indent ?? 2
  try {
    const [prettier, loaded] = await Promise.all([import("prettier/standalone"), plugins()])
    const output = await prettier.format(input, {
      parser,
      plugins: loaded.map(unwrap),
      useTabs: indent === "\t",
      tabWidth: typeof indent === "number" ? indent : 2,
      singleQuote: options.singleQuote ?? false,
      semi: options.semicolons ?? true,
      // Markdown prose is never re-wrapped, so paragraphs keep their line breaks
      proseWrap: "preserve",
    })
    // Prettier ends files with a newline; the result box doesn't need it
    return ok(output.replace(/\n$/, ""))
  } catch (error) {
    return fail(describeFormatError(error))
  }
}

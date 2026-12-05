import { base64DecodeTool, base64EncodeTool } from "./base64"
import { minifyCss } from "./cssMinify"
import { minifyHtml } from "./htmlMinify"
import { minifyXml } from "./xmlMinify"
import { formatJson, minifyJson, minifyNote, validateJson } from "./json"
import { decodeJwt } from "./jwt"
import { countWords, sortLines } from "./text"
import { convertTimestamp } from "./timestamp"
import { urlDecode, urlEncode } from "./url"
import { generateUuids } from "./uuid"
import type { ToolResult } from "./types"
import type { OptionValues, ToolOption } from "@/lib/workbench/options"

export type EditorLanguage = "json" | "plaintext" | "html" | "css" | "xml" | "yaml"

export type ToolAction = {
  label: string
  /** Options are the tool's remembered settings; omitted = every option at its default */
  run: (input: string, options?: OptionValues) => ToolResult
}

/**
 * Everything the generic tool page needs to render a tool's working area.
 * Only tools with a definition get action buttons; registry entries without
 * one are shown as "not available yet" instead of a fake button.
 */
export type ToolDefinition = {
  /** Primary action (first button) */
  primary: ToolAction
  /** Additional actions that make sense for this tool only */
  extra?: ToolAction[]
  inputLabel: string
  outputLabel: string
  inputLanguage: EditorLanguage
  outputLanguage: EditorLanguage
  inputPlaceholder: string
  /** Sample input loaded by the "Load example" button */
  sample: string
  /** File types offered by "Upload file" (drag-and-drop accepts any text file); default: text files */
  accept?: string
  /** "count" = the input is a number, not content: no upload, drag-and-drop or Load URL */
  inputKind?: "text" | "count"
  /** Settings shown above the editors and remembered per tool */
  options?: ToolOption[]
  /** Offer a Tree tab that shows the input JSON as a collapsible tree */
  treeView?: boolean
  /**
   * "editor" = the JSON tool layout: one labelled main button, secondary actions
   * set apart, results and errors with line and column. Omitted = the standard layout.
   */
  layout?: "editor"
  /** Text of the main button, when it differs from the primary action's label ("editor" layout) */
  buttonLabel?: string
  /** Show a valid/invalid verdict instead of an output editor ("editor" layout) */
  verdict?: boolean
  /** Message after a successful run ("editor" layout) */
  successNote?: (input: string, output: string) => string
}

const jsonBase = {
  inputLabel: "JSON input",
  outputLabel: "Result",
  inputLanguage: "json",
  outputLanguage: "json",
  inputPlaceholder: '{"name": "DevUtilities Lab", "tools": ["json", "base64"]}',
  sample: '{"name":"DevUtilities Lab","version":1,"tags":["json","formatter"],"active":true,"owner":{"id":42,"team":"tools"}}',
  accept: ".json,application/json,text/plain",
  layout: "editor",
} as const

/* Indent used by Format; the default (2 spaces) is what the page content describes */
const indentOption: ToolOption = {
  id: "indent",
  label: "Indent",
  type: "select",
  choices: [
    { value: "2", label: "2 spaces" },
    { value: "4", label: "4 spaces" },
    { value: "tab", label: "Tab" },
  ],
  default: "2",
}
const indentOf = (o?: OptionValues): number | string => (o?.indent === "tab" ? "\t" : o?.indent === "4" ? 4 : 2)

const format: ToolAction = { label: "Format", run: (i, o) => formatJson(i, indentOf(o)) }
const minify: ToolAction = { label: "Minify", run: minifyJson }
const validate: ToolAction = { label: "Validate", run: validateJson }

const textInput = { inputLanguage: "plaintext", outputLanguage: "plaintext", accept: ".txt,text/plain" } as const

export const toolDefinitions: Record<string, ToolDefinition> = {
  /* ---------------- JSON ---------------- */
  "json-formatter": {
    ...jsonBase,
    primary: format,
    buttonLabel: "Format JSON",
    outputLabel: "Formatted JSON",
    options: [indentOption],
    treeView: true,
    successNote: () => "JSON formatted.",
  },
  "json-minify": { ...jsonBase, primary: minify, buttonLabel: "Minify JSON", outputLabel: "Minified JSON", successNote: minifyNote },
  "json-validator": {
    ...jsonBase,
    primary: validate,
    buttonLabel: "Validate JSON",
    outputLabel: "Validation result",
    outputLanguage: "plaintext",
    treeView: true,
    verdict: true,
  },

  /* ---------------- ENCODING ---------------- */
  "base64-encoder": {
    ...textInput,
    primary: { label: "Encode", run: base64EncodeTool },
    extra: [{ label: "Decode", run: base64DecodeTool }],
    inputLabel: "Text to encode",
    outputLabel: "Base64",
    inputPlaceholder: "Type or paste text (any language or emoji)",
    sample: "Hello, World! नमस्ते 🚀",
  },
  "base64-decoder": {
    ...textInput,
    primary: { label: "Decode", run: base64DecodeTool },
    extra: [{ label: "Encode", run: base64EncodeTool }],
    inputLabel: "Base64 to decode",
    outputLabel: "Decoded text",
    inputPlaceholder: "Paste Base64 (standard or URL-safe)",
    sample: "SGVsbG8sIFdvcmxkISDgpKjgpK7gpLjgpY3gpKTgpYcg8J+agA==",
  },
  "url-encoder": {
    ...textInput,
    primary: { label: "Encode", run: (i) => urlEncode(i, "component") },
    // Modes carried over from the former /tools/url-encoder-decoder page (lib/tools/url.ts)
    extra: [
      { label: "Encode full URL", run: (i) => urlEncode(i, "full") },
      { label: "Encode form (+ for spaces)", run: (i) => urlEncode(i, "form") },
      { label: "Decode", run: (i) => urlDecode(i, "component") },
    ],
    inputLabel: "Text to encode",
    outputLabel: "Percent-encoded",
    inputPlaceholder: "e.g. name=José & co/2024",
    sample: "search query=café & co/2024?",
  },
  "url-decoder": {
    ...textInput,
    primary: { label: "Decode", run: (i) => urlDecode(i, "component") },
    extra: [
      { label: "Decode form (+ as space)", run: (i) => urlDecode(i, "form") },
      { label: "Encode", run: (i) => urlEncode(i, "component") },
    ],
    inputLabel: "Percent-encoded text",
    outputLabel: "Decoded text",
    inputPlaceholder: "e.g. caf%C3%A9%20%26%20co",
    sample: "search%20query%3Dcaf%C3%A9%20%26%20co%2F2024%3F",
  },

  /* ---------------- DEVELOPER ---------------- */
  "uuid-generator": {
    primary: { label: "Generate", run: (i, o) => generateUuids(i, { uppercase: o?.uppercase === true }) },
    inputLabel: "How many UUIDs? (1–1000, empty = 1)",
    outputLabel: "UUID v4",
    inputLanguage: "plaintext",
    outputLanguage: "plaintext",
    inputPlaceholder: "1",
    sample: "5",
    inputKind: "count",
    options: [{ id: "uppercase", label: "Uppercase", type: "toggle", default: false }],
  },
  "jwt-decoder": {
    ...textInput,
    primary: { label: "Decode", run: (i) => decodeJwt(i) },
    inputLabel: "JWT",
    outputLabel: "Decoded header & payload",
    outputLanguage: "json",
    inputPlaceholder: "eyJhbGciOi...",
    sample:
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkphbmUgRG9lIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE3MDAwMDM2MDB9.signature",
  },
  "timestamp-converter": {
    ...textInput,
    primary: { label: "Convert", run: (i) => convertTimestamp(i) },
    inputLabel: "Unix timestamp or date",
    outputLabel: "Converted",
    inputPlaceholder: "1700000000 or 2024-01-31T12:00:00Z",
    sample: "1700000000",
  },

  /* ---------------- MINIFIERS ---------------- */
  "html-minify": {
    primary: { label: "Minify", run: minifyHtml },
    inputLabel: "HTML input",
    outputLabel: "Minified HTML",
    inputLanguage: "html",
    outputLanguage: "html",
    inputPlaceholder: "<!DOCTYPE html> …",
    sample: [
      "<!DOCTYPE html>",
      "<html lang=\"en\">",
      "  <head>",
      "    <!-- Page metadata -->",
      "    <title>  My   Page  </title>",
      "    <style>",
      "      body { margin : 0 ; font-family : system-ui, sans-serif ; }",
      "    </style>",
      "  </head>",
      "  <body>",
      "    <main>",
      "      <h1>Hello,   world</h1>",
      "      <p>",
      "        Some <b>bold</b>   and <i>italic</i> text.",
      "      </p>",
      "      <pre>",
      "  keep   this   spacing",
      "      </pre>",
      "    </main>",
      "  </body>",
      "</html>",
    ].join("\n"),
    accept: ".html,.htm,text/html,text/plain",
  },
  "css-minify": {
    primary: { label: "Minify", run: minifyCss },
    inputLabel: "CSS input",
    outputLabel: "Minified CSS",
    inputLanguage: "css",
    outputLanguage: "css",
    inputPlaceholder: ".card { color: red; }",
    sample: [
      "/*! Theme v1.0 | MIT License */",
      "/* Card component */",
      ".card ,",
      ".panel > h2 {",
      "  color : #333 ;",
      "  margin : 0 auto ;",
      "  padding: calc( 1rem + 2px ) ;",
      "}",
      "",
      ".card::before {",
      "  content : \"  → \" ;",
      "}",
      "",
      "@media (min-width: 640px) {",
      "  .card { padding : 2rem ; }",
      "}",
    ].join("\n"),
    accept: ".css,text/css,text/plain",
  },
  "xml-minify": {
    primary: { label: "Minify", run: minifyXml },
    inputLabel: "XML input",
    outputLabel: "Minified XML",
    inputLanguage: "xml",
    outputLanguage: "xml",
    inputPlaceholder: "<?xml version=\"1.0\"?> …",
    sample: [
      "<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
      "<!-- Product catalog -->",
      "<catalog>",
      "  <book id=\"bk101\" lang=\"en\">",
      "    <title>XML Developer's Guide</title>",
      "    <price currency=\"USD\">44.95</price>",
      "  </book>",
      "  <book id=\"bk102\"   lang=\"hi\"   >",
      "    <title>हिंदी पुस्तक</title>",
      "    <price currency=\"INR\">499</price>",
      "  </book>",
      "</catalog>",
    ].join("\n"),
    accept: ".xml,.svg,.rss,.atom,application/xml,text/xml,text/plain",
  },

  /* ---------------- TEXT ---------------- */
  "text-sort": {
    ...textInput,
    primary: { label: "Sort A → Z", run: (i) => sortLines(i, "asc") },
    extra: [{ label: "Sort Z → A", run: (i) => sortLines(i, "desc") }],
    inputLabel: "Lines to sort",
    outputLabel: "Sorted lines",
    inputPlaceholder: "One item per line",
    sample: "banana\nApple\nitem10\ncherry\nitem2",
  },
  "word-counter": {
    ...textInput,
    primary: { label: "Count", run: countWords },
    inputLabel: "Text",
    outputLabel: "Statistics",
    inputPlaceholder: "Paste or type text",
    sample: "DevUtilities Lab provides free developer tools. Everything runs in your browser!\n\nNo sign-up needed.",
  },
}

export function getToolDefinition(slug: string): ToolDefinition | undefined {
  return toolDefinitions[slug]
}

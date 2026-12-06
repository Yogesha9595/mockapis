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
import { csvToJson, jsonToCsv, jsonToTsv } from "./csv"
import { formatXml, jsonToXml, xmlToJson } from "./xml"
import { htmlEscape, htmlUnescape } from "./htmlEscape"
import { formatCode, formatPhp, type CodeLanguage } from "./codeFormat"
import { formatSql, SQL_DIALECTS } from "./sqlFormat"
import { compileLess, compileScss } from "./cssPreprocess"
import { jsonToExcelPreview, sheetToCsv, sheetToJson } from "./spreadsheet"
import { jsEscape, jsUnescape, jsonEscape, jsonUnescape, sqlEscape, sqlUnescape } from "./escape"
import { sortJsonKeys } from "./jsonSort"
import { generateHashes } from "./hash"
import { CASES, convertCase, type CaseId } from "./caseConvert"
import { convertColor } from "./color"
import { convertNumberBase, type Base } from "./numberBase"
import { parseUrl } from "./urlParse"
import { generateLorem, type LoremUnit } from "./lorem"
import { jsonToYaml, validateYaml, yamlToJson } from "./yamlConvert"
import { validateXml } from "./xmlValidate"
import { validateHtml } from "./htmlValidate"
import { validateSchemaMarkup } from "./schemaValidator"
import { compareText } from "./diff"
import { compareJson } from "./jsonDiff"
import { REGEX_FLAGS, replaceRegex, testRegex } from "./regex"
import { explainCron } from "./cron"
import { validateJsonSchema } from "./jsonSchema"
import { htmlToMarkdown } from "./htmlToMarkdown"
import { csvToMarkdownTable, type DelimiterOption } from "./csvView"
import { jsonToCode, jsonToSchema, type CodeLanguage as GenLanguage } from "./jsonToCode"
import { jsonPathQuery } from "./jsonPath"
import { base64ToImage } from "./base64Image"
import { csharpEscape, csharpUnescape, csharpVerbatim, csvEscape, csvUnescape, javaEscape, javaUnescape, xmlEscape, xmlUnescape } from "./langEscape"
import { csvToHtml, csvToXml, csvToYaml, xmlToCsv, xmlToYaml, yamlToCsv, yamlToXml } from "./dataConvert"
import { formatJson5, json5ToJson, validateJson5 } from "./json5"
import { rssToJson } from "./rss"
import { describeHtml } from "./htmlPreview"
import { lettersToNumbers, numbersToLetters, numbersToWords, type WordCase, type WordStyle } from "./numberWords"
import type { ToolResult } from "./types"
import type { OptionValues, ToolOption } from "@/lib/workbench/options"

export type TreeSource = {
  /** Accessible name of the tree, e.g. "XML tree" */
  label: string
  /** Shown while the input is empty */
  empty: string
  parse: (input: string) => Promise<{ ok: true; value: unknown } | { ok: false; error: string }>
}

export type EditorLanguage =
  | "json" | "plaintext" | "html" | "css" | "xml" | "yaml"
  | "javascript" | "typescript" | "scss" | "less" | "markdown" | "graphql"
  | "go" | "java" | "csharp" | "python" | "kotlin" | "swift" | "rust" | "dart" | "json5" | "handlebars" | "php" | "sql"

export type ToolAction = {
  label: string
  /** Options are the tool's remembered settings; omitted = every option at its default */
  /** Most tools answer synchronously; the code formatters load a parser on first use and return a Promise */
  /** `second` is the right-hand input of a compare tool (definitions with `second`) */
  run: (input: string, options?: OptionValues, second?: string) => ToolResult | Promise<ToolResult>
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
  /** Picks the input highlighting from the text, when a tool accepts two languages (JSON-LD or page HTML) */
  inputLanguageFor?: (input: string) => EditorLanguage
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
  /** With treeView: read non-JSON input (XML, YAML) for the Tree tab, which then opens first */
  tree?: TreeSource
  /**
   * "editor" = the JSON tool layout: one labelled main button, secondary actions
   * set apart, results and errors with line and column. Omitted = the standard layout.
   */
  layout?: "editor" | "regex" | "table" | "image" | "preview" | "spreadsheet"
  /** "spreadsheet" layout: "read" turns an uploaded .xlsx into text; "write" turns JSON into an .xlsx download */
  spreadsheet?: "read" | "write"
  /** Extension of downloaded results when it differs from the output language's (e.g. .vue for HTML-highlighted output) */
  fileExtension?: string
  /** Text of the main button, when it differs from the primary action's label ("editor" layout) */
  buttonLabel?: string
  /** Show a valid/invalid verdict instead of an output editor ("editor" layout) */
  verdict?: boolean
  /** Message after a successful run ("editor" layout) */
  successNote?: (input: string, output: string) => string
  /**
   * Compare tools: a second input shown next to the first (original left,
   * changed right). The page then uses the compare workbench and shows the
   * result as a coloured diff below both inputs.
   */
  second?: {
    label: string
    placeholder: string
    sample: string
    /**
     * Set for two-input tools that aren't comparisons (e.g. schema + data):
     * the result's name and the action verb replace "differences" and "compare",
     * and the inputs can't be swapped.
     */
    result?: { noun: string; verb: string }
    /** Editor language of the second input when it differs from the first (e.g. a query) */
    language?: EditorLanguage
  }
  /** "regex" layout: replacement loaded with the example */
  replacementSample?: string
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
/** Same choices, defaulting to 4 spaces (the PHP and Java convention) */
const indent4Of = (o?: OptionValues): number | string => (o?.indent === "tab" ? "\t" : o?.indent === "2" ? 2 : 4)

const format: ToolAction = { label: "Format", run: (i, o) => formatJson(i, indentOf(o)) }
const minify: ToolAction = { label: "Minify", run: minifyJson }
const validate: ToolAction = { label: "Validate", run: validateJson }

/* Shared fields of the Prettier-based code formatters */
function codeTool(language: CodeLanguage & EditorLanguage, name: string) {
  return {
    inputLabel: `${name} input`,
    outputLabel: `Formatted ${name}`,
    inputLanguage: language,
    outputLanguage: language,
  } as const
}
const scriptOptionList: ToolOption[] = [
  indentOption,
  {
    id: "quotes",
    label: "Quotes",
    type: "select",
    choices: [
      { value: "double", label: "Double" },
      { value: "single", label: "Single" },
    ],
    default: "double",
  },
  { id: "semicolons", label: "Semicolons", type: "toggle", default: true },
]
const scriptOptions = (o?: OptionValues) => ({
  indent: indentOf(o),
  singleQuote: o?.quotes === "single",
  semicolons: o?.semicolons !== false,
})
const cssDialect = (o?: OptionValues): CodeLanguage => (o?.dialect === "scss" ? "scss" : o?.dialect === "less" ? "less" : "css")

const caseOf = (o?: OptionValues): CaseId => CASES.find((c) => c.id === o?.case)?.id ?? "title"

const baseOf = (o?: OptionValues): Base | "auto" => {
  const b = Number(o?.base)
  return b === 2 || b === 8 || b === 10 || b === 16 ? b : "auto"
}
const loremUnitOf = (o?: OptionValues): LoremUnit =>
  o?.unit === "sentences" || o?.unit === "words" ? o.unit : "paragraphs"

const yamlIndentOption: ToolOption = {
  id: "indent",
  label: "Indent",
  type: "select",
  choices: [
    { value: "2", label: "2 spaces" },
    { value: "4", label: "4 spaces" },
  ],
  default: "2",
}
const csvDelimiterOption: ToolOption = {
  id: "delimiter",
  label: "Delimiter",
  type: "select",
  choices: [
    { value: "comma", label: "Comma" },
    { value: "semicolon", label: "Semicolon" },
    { value: "tab", label: "Tab" },
  ],
  default: "comma",
}
const csvDelimiterOf = (o?: OptionValues): "," | ";" | "\t" => (o?.delimiter === "semicolon" ? ";" : o?.delimiter === "tab" ? "\t" : ",")
const XML_ROWS_SAMPLE = [
  "<orders>",
  '  <order id="A-1001" status="shipped">',
  "    <customer>Ada Lovelace</customer>",
  '    <total currency="EUR">42.50</total>',
  "  </order>",
  '  <order id="A-1002" status="pending">',
  "    <customer>Zoë O'Brien, Ltd.</customer>",
  '    <total currency="USD">7.00</total>',
  "  </order>",
  "</orders>",
].join("\n")
const YAML_ACCEPT =".yaml,.yml,application/yaml,text/yaml,text/plain"
const YAML_SAMPLE = [
  "# Deployment settings",
  "service: checkout-api",
  "replicas: 3",
  "image:",
  "  name: shop/checkout",
  "  tag: \"2.4.1\"",
  "env:",
  "  - name: REGION",
  "    value: eu-west-1",
  "  - name: GREETING",
  "    value: Grüße 👋",
  "healthCheck: &probe",
  "  path: /healthz",
  "  intervalSeconds: 10",
  "readiness: *probe",
].join("\n")

const contextOf = (o?: OptionValues): number | "all" => (o?.context === "all" ? "all" : o?.context === "0" ? 0 : o?.context === "10" ? 10 : 3)

/** Regex flags from the toggles; g is on unless switched off */
const flagsOf = (o?: OptionValues) => REGEX_FLAGS.filter((f) => (o?.[f] === undefined ? f === "g" : o[f] === true)).join("")
const FLAG_LABELS: Record<(typeof REGEX_FLAGS)[number], string> = {
  g: "Global (g)",
  i: "Ignore case (i)",
  m: "Multiline (m)",
  s: "Dot matches newline (s)",
  u: "Unicode (u)",
}

const textInput = { inputLanguage: "plaintext", outputLanguage: "plaintext", accept: ".txt,text/plain" } as const

/** Sample shared by the JSON → code generators: nesting, an array of objects, an optional field and a null */
const CODEGEN_SAMPLE = JSON.stringify(
  {
    id: 1042,
    customer: { name: "Ada Lovelace", email: "ada@example.com", vip: true },
    items: [
      { sku: "BK-101", title: "Notebook", price: 12.5, quantity: 2 },
      { sku: "PN-220", title: "Fountain pen", price: 48, quantity: 1, engraving: "A.L." },
    ],
    shippedAt: null,
  },
  null,
  2,
)

function codegenTool(language: GenLanguage, label: string, editorLanguage: EditorLanguage): ToolDefinition {
  return {
    primary: { label: `Generate ${label}`, run: (i) => jsonToCode(i, language) },
    inputLabel: "JSON sample",
    outputLabel: label,
    inputLanguage: "json",
    outputLanguage: editorLanguage,
    inputPlaceholder: '{ "id": 1, "name": "Ada" }',
    sample: CODEGEN_SAMPLE,
    accept: ".json,application/json",
  }
}

/** The Excel tools' example sheet; Load example writes it to a real .xlsx file (dates as Excel dates) and reads it back */
const SPREADSHEET_SAMPLE = JSON.stringify([
  ["Order", "Customer", "City", "Date", "Total (€)", "Paid"],
  [1001, "Zoë Martin", "Lyon", "2026-03-14", 73.5, true],
  [1002, "Kenji Sato", "Osaka", "2026-03-15", 129, false],
  [1003, "Amara Obi", "Lagos", "2026-03-15", 18.25, true],
])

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
  },  "url-parser": {
    ...textInput,
    primary: { label: "Parse URL", run: parseUrl },
    inputLabel: "URL",
    outputLabel: "URL parts",
    inputPlaceholder: "https://example.com/path?q=1#top",
    sample: "https://user@shop.example.com:8443/search/caf%C3%A9?q=red+shoes&size=42&tag=sale&tag=new#results",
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

  /* ---------------- CONVERTERS ---------------- */
  "json-to-csv": {
    primary: { label: "Convert", run: (i, o) => jsonToCsv(i, o?.delimiter === "semicolon" ? ";" : o?.delimiter === "tab" ? "\t" : ",") },
    inputLabel: "JSON input",
    outputLabel: "CSV",
    inputLanguage: "json",
    outputLanguage: "plaintext",
    inputPlaceholder: '[{"id": 1, "name": "Ada"}]',
    sample:
      '[{"id":1,"name":"Ada Lovelace","email":"ada@example.com","address":{"city":"London","country":"UK"},"tags":["admin","author"]},' +
      '{"id":2,"name":"Grace Hopper, Rear Adm.","email":null,"address":{"city":"Arlington","country":"US"},"tags":[]}]',
    accept: ".json,application/json,text/plain",
    options: [
      {
        id: "delimiter",
        label: "Delimiter",
        type: "select",
        choices: [
          { value: "comma", label: "Comma" },
          { value: "semicolon", label: "Semicolon" },
          { value: "tab", label: "Tab" },
        ],
        default: "comma",
      },
    ],
  },
  "json-to-tsv": {
    primary: { label: "Convert to TSV", run: jsonToTsv },
    inputLabel: "JSON input",
    outputLabel: "TSV (tab-separated)",
    inputLanguage: "json",
    outputLanguage: "plaintext",
    inputPlaceholder: '[{"id": 1, "name": "Ada"}]',
    sample:
      '[{"sku":"TEA-01","name":"Green tea, 50 bags","price":4.5,"stock":{"warehouse":120,"store":8}},' +
      '{"sku":"MUG-07","name":"Mug “Morning”","price":12,"stock":{"warehouse":30,"store":0},"tags":["gift"]}]',
    accept: ".json,application/json,text/plain",
  },
  "csv-to-json": {
    primary: { label: "Convert", run: (i) => csvToJson(i) },
    extra: [{ label: "Convert (keep all values as text)", run: (i) => csvToJson(i, { inferTypes: false }) }],
    inputLabel: "CSV input (first row = column names)",
    outputLabel: "JSON",
    inputLanguage: "plaintext",
    outputLanguage: "json",
    inputPlaceholder: "name,age\nAda,36",
    sample: 'id,name,city,active,zip\n1,Ada Lovelace,"London, UK",true,007\n2,"Grace ""Amazing"" Hopper",Arlington,false,22201',
    accept: ".csv,.tsv,text/csv,text/tab-separated-values,text/plain",
  },
  "xml-to-json": {
    primary: { label: "Convert", run: (i) => xmlToJson(i) },
    inputLabel: "XML input",
    outputLabel: "JSON",
    inputLanguage: "xml",
    outputLanguage: "json",
    inputPlaceholder: "<catalog>…</catalog>",
    sample: [
      "<catalog>",
      "  <book id=\"bk101\" lang=\"en\">",
      "    <title>XML Developer's Guide</title>",
      "    <price currency=\"USD\">44.95</price>",
      "  </book>",
      "  <book id=\"bk102\" lang=\"hi\">",
      "    <title>हिंदी पुस्तक</title>",
      "    <price currency=\"INR\">499</price>",
      "  </book>",
      "</catalog>",
    ].join("\n"),
    accept: ".xml,application/xml,text/xml,text/plain",
  },
  "yaml-to-json": {
    primary: { label: "Convert to JSON", run: (i, o) => yamlToJson(i, indentOf(o)) },
    inputLabel: "YAML input",
    outputLabel: "JSON",
    inputLanguage: "yaml",
    outputLanguage: "json",
    inputPlaceholder: "name: value",
    sample: YAML_SAMPLE,
    accept: YAML_ACCEPT,
    options: [indentOption],
  },
  "json-to-yaml": {
    primary: { label: "Convert to YAML", run: (i, o) => jsonToYaml(i, o?.indent === "4" ? 4 : 2) },
    inputLabel: "JSON input",
    outputLabel: "YAML",
    inputLanguage: "json",
    outputLanguage: "yaml",
    inputPlaceholder: '{"name": "value"}',
    sample: '{"service":"checkout-api","replicas":3,"image":{"name":"shop/checkout","tag":"2.4.1"},"ports":[8080,8443],"debug":false,"owner":null,"description":"Handles carts & payments: EU only","greeting":"Grüße 👋"}',
    accept: ".json,application/json,text/plain",
    options: [yamlIndentOption],
  },
  "json-to-xml": {
    primary: { label: "Convert", run: jsonToXml },
    inputLabel: "JSON input",
    outputLabel: "XML",
    inputLanguage: "json",
    outputLanguage: "xml",
    inputPlaceholder: '{"order": {"@id": "A-1", "item": "Tea"}}',
    sample: '{"order":{"@id":"A-1001","customer":"Ada & Co","items":[{"sku":"TEA-01","qty":2},{"sku":"MUG-07","qty":1}],"gift":true,"note":null}}',
    accept: ".json,application/json,text/plain",
  },
  "xml-viewer": {
    primary: { label: "Format XML", run: (i) => formatXml(i) },
    extra: [{ label: "Show as JSON", run: (i) => xmlToJson(i) }],
    inputLabel: "XML input",
    outputLabel: "Formatted XML",
    inputLanguage: "xml",
    outputLanguage: "xml",
    inputPlaceholder: "<catalog>…</catalog>",
    sample: XML_ROWS_SAMPLE.replace("<orders>", '<?xml version="1.0" encoding="UTF-8"?>\n<orders>'),
    accept: ".xml,.svg,.rss,.atom,.xsd,.wsdl,.config,application/xml,text/xml,text/plain",
    treeView: true,
    tree: {
      label: "XML tree",
      empty: "Enter or load XML in the input to see it as a tree.",
      parse: async (i) => {
        const r = xmlToJson(i)
        return r.ok ? { ok: true, value: JSON.parse(r.output) } : r
      },
    },
  },
  "yaml-viewer": {
    primary: { label: "Format YAML", run: (i) => formatCode(i, "yaml") },
    extra: [{ label: "Show as JSON", run: (i) => yamlToJson(i) }],
    inputLabel: "YAML input",
    outputLabel: "Formatted YAML",
    inputLanguage: "yaml",
    outputLanguage: "yaml",
    inputPlaceholder: "name: value",
    sample: YAML_SAMPLE,
    accept: YAML_ACCEPT,
    treeView: true,
    tree: {
      label: "YAML tree",
      empty: "Enter or load YAML in the input to see it as a tree.",
      parse: async (i) => {
        const r = await yamlToJson(i)
        return r.ok ? { ok: true, value: JSON.parse(r.output) } : r
      },
    },
  },
  "xml-to-csv": {
    primary: { label: "Convert to CSV", run: (i, o) => xmlToCsv(i, csvDelimiterOf(o)) },
    inputLabel: "XML input",
    outputLabel: "CSV",
    inputLanguage: "xml",
    outputLanguage: "plaintext",
    inputPlaceholder: "<orders><order>…</order></orders>",
    sample: XML_ROWS_SAMPLE,
    accept: ".xml,application/xml,text/xml,text/plain",
    options: [csvDelimiterOption],
  },
  "xml-to-yaml": {
    primary: { label: "Convert to YAML", run: (i, o) => xmlToYaml(i, o?.indent === "4" ? 4 : 2) },
    inputLabel: "XML input",
    outputLabel: "YAML",
    inputLanguage: "xml",
    outputLanguage: "yaml",
    inputPlaceholder: "<config>…</config>",
    sample: [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<server env="production">',
      "  <host>api.example.com</host>",
      '  <port protocol="https">443</port>',
      "  <feature>search</feature>",
      "  <feature>checkout</feature>",
      "  <motd>Grüße &amp; welcome 👋</motd>",
      "</server>",
    ].join("\n"),
    accept: ".xml,application/xml,text/xml,text/plain",
    options: [yamlIndentOption],
  },
  "yaml-to-xml": {
    primary: { label: "Convert to XML", run: yamlToXml },
    inputLabel: "YAML input",
    outputLabel: "XML",
    inputLanguage: "yaml",
    outputLanguage: "xml",
    inputPlaceholder: "order:\n  id: A-1001",
    sample: [
      "order:",
      '  "@id": A-1001',
      "  customer: Ada & Co",
      "  items:",
      "    - sku: TEA-01",
      "      qty: 2",
      "    - sku: MUG-07",
      "      qty: 1",
      "  note: Leave at the door 🚪",
    ].join("\n"),
    accept: YAML_ACCEPT,
  },
  "yaml-to-csv": {
    primary: { label: "Convert to CSV", run: (i, o) => yamlToCsv(i, csvDelimiterOf(o)) },
    inputLabel: "YAML input (a list of mappings)",
    outputLabel: "CSV",
    inputLanguage: "yaml",
    outputLanguage: "plaintext",
    inputPlaceholder: "- name: Ada\n  role: admin",
    sample: [
      "users:",
      "  - name: Ada Lovelace",
      "    role: admin",
      "    address:",
      "      city: London",
      "  - name: José Müller",
      "    role: editor, billing",
      "    address:",
      "      city: Zürich",
    ].join("\n"),
    accept: YAML_ACCEPT,
    options: [csvDelimiterOption],
  },
  "csv-to-xml": {
    primary: { label: "Convert to XML", run: csvToXml },
    inputLabel: "CSV input (first row = column names)",
    outputLabel: "XML",
    inputLanguage: "plaintext",
    outputLanguage: "xml",
    inputPlaceholder: "sku,name\nTEA-01,Green tea",
    sample: 'sku,product name,price,notes\nTEA-01,Green tea,4.50,"Organic, 50 bags"\nMUG-07,Mug <Morning>,12.00,Café & co ☕',
    accept: ".csv,.tsv,text/csv,text/tab-separated-values,text/plain",
  },
  "csv-to-yaml": {
    primary: { label: "Convert to YAML", run: (i) => csvToYaml(i) },
    extra: [{ label: "Convert (keep all values as text)", run: (i) => csvToYaml(i, false) }],
    inputLabel: "CSV input (first row = column names)",
    outputLabel: "YAML",
    inputLanguage: "plaintext",
    outputLanguage: "yaml",
    inputPlaceholder: "name,replicas\napi,3",
    sample: "name,replicas,public,port\ncheckout-api,3,true,8080\nsearch-worker,1,false,0080",
    accept: ".csv,.tsv,text/csv,text/tab-separated-values,text/plain",
  },
  "csv-to-html": {
    primary: { label: "Convert to HTML table", run: (i) => csvToHtml(i) },
    extra: [{ label: "Convert (no header row)", run: (i) => csvToHtml(i, false) }],
    inputLabel: "CSV input",
    outputLabel: "HTML table",
    inputLanguage: "plaintext",
    outputLanguage: "html",
    inputPlaceholder: "name,price\nTea,4.50",
    sample: 'plan,price,features\nFree,$0,"1 project"\nPro,$12,"Unlimited projects, <priority> support"\nTeam,$49',
    accept: ".csv,.tsv,text/csv,text/tab-separated-values,text/plain",
  },

  "csv-viewer": {
    primary: {
      label: "Markdown table",
      run: (i, o) =>
        csvToMarkdownTable(i, {
          delimiter: (typeof o?.delimiter === "string" ? o.delimiter : "auto") as DelimiterOption,
          header: o?.header !== false,
        }),
    },
    inputLabel: "CSV data",
    outputLabel: "Table",
    inputLanguage: "plaintext",
    outputLanguage: "markdown",
    inputPlaceholder: "name,email,city\nAda,ada@example.com,London",
    sample:
      'id,product,category,price,stock,updated\n1001,Espresso beans 1 kg,Coffee,18.50,42,2026-11-28\n1002,"Filter papers, 100 pack",Accessories,4.20,310,2026-11-30\n1003,Ceramic dripper,Brewing,24.00,0,2026-10-02\n1004,Café au lait mug,Accessories,9.90,76,2026-12-01\n1005,Decaf beans 500 g,Coffee,11.75,18,2026-11-15\n1006,Gooseneck kettle,Brewing,59.00,7,2026-11-20',
    layout: "table",
    accept: ".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain",
    options: [
      {
        id: "delimiter",
        label: "Delimiter",
        type: "select",
        choices: [
          { value: "auto", label: "Auto-detect" },
          { value: ",", label: "Comma" },
          { value: ";", label: "Semicolon" },
          { value: "\t", label: "Tab" },
          { value: "|", label: "Pipe" },
        ],
        default: "auto",
      },
      { id: "header", label: "First row is the header", type: "toggle", default: true },
    ],
  },
  "html-to-markdown": {
    primary: { label: "Convert to Markdown", run: htmlToMarkdown },
    inputLabel: "HTML",
    outputLabel: "Markdown",
    inputLanguage: "html",
    outputLanguage: "markdown",
    inputPlaceholder: "<h1>Title</h1>\n<p>Some <strong>bold</strong> text.</p>",
    sample: '<h2>Release 2.4</h2>\n<p>This release adds <strong>dark mode</strong> and fixes <a href="https://example.com/issues/42">a crash on start-up</a>.</p>\n<ul>\n  <li>Faster search</li>\n  <li>New <code>--quiet</code> flag</li>\n</ul>\n<pre><code class="language-bash">npm install app@2.4\n</code></pre>',
    accept: ".html,.htm,text/html",
  },

  /* ---------------- XML ---------------- */
  "xml-formatter": {
    primary: { label: "Format", run: (i, o) => formatXml(i, indentOf(o)) },
    extra: [{ label: "Minify", run: minifyXml }],
    inputLabel: "XML input",
    outputLabel: "Formatted XML",
    inputLanguage: "xml",
    outputLanguage: "xml",
    inputPlaceholder: "<?xml version=\"1.0\"?> …",
    sample:
      '<?xml version="1.0" encoding="UTF-8"?><!-- Store --><store><book id="bk101" lang="en"><title>XML Developer\'s Guide</title><price currency="USD">44.95</price></book>' +
      '<book id="bk102"><title>Fish &amp; Chips</title><description>A <b>quick</b> guide.</description></book></store>',
    accept: ".xml,.svg,.rss,.atom,application/xml,text/xml,text/plain",
    options: [indentOption],
  },  "xml-validator": {
    primary: { label: "Validate XML", run: validateXml },
    inputLabel: "XML to check",
    outputLabel: "Result",
    inputLanguage: "xml",
    outputLanguage: "plaintext",
    inputPlaceholder: '<?xml version="1.0"?> …',
    sample: [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<catalog xmlns="urn:example:shop" xmlns:p="urn:example:price">',
      "  <!-- Spring range -->",
      '  <product id="p1" lang="fr">',
      "    <name>Café crème</name>",
      '    <p:price currency="EUR">3.20</p:price>',
      "  </product>",
      '  <product id="p2">',
      "    <name>Fish &amp; Chips</name>",
      '    <p:price currency="GBP">9.50</p:price>',
      "  </product>",
      "</catalog>",
    ].join("\n"),
    accept: ".xml,.svg,.rss,.atom,application/xml,text/xml,text/plain",
  },


  "base64-to-image": {
    primary: { label: "Decode", run: base64ToImage },
    inputLabel: "Base64 or data URI",
    outputLabel: "Preview",
    inputLanguage: "plaintext",
    outputLanguage: "plaintext",
    inputPlaceholder: "data:image/png;base64,iVBORw0KGgo…",
    sample: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAADSklEQVR4AcRWe0hTURj/nZuGPagpbZQWSzDwAVFYKlQmUdqs6EV/BKYl/hH2oqckZihFUGYUNQoUTU3CCovIV1QqPcSCgtJAKg0rcBJKIFrTnc433LjX7nXTNr3w7Xzf73v8fpydezYJskdXFKczlJhy9KWmWrF2GUoTuUesxNQ1PDOHOGSUcArQl5lMvj7TWsBYNgOLF6tBXvhfPmOG4ZnZxEFcjnl2AYaS9QmMsypRFOhIeGslDuJyiJBm39rgzxkr8hah5lyOglkVCQGS75AtRaiap1nopYTgDJw6ICVLDIjxEofLscQtMcYmT4DgpkNodCnVewVGEuCV8WsCI9G8pRAPEy5gcUCIJodXBIT7B6NodRaMM+ciSh+OgtiTkJg6lTqqqdd1YpbvDJTEZcNvylRnsY3bQOYEZI7HBZhXHsOCGcpLNP/9bRml0vWogAMRO7AuKErBcKf9KSq+PFFg8sBjApbNCUXmkmT5bLT2tOPIq8sKbGTgEQF6Px2K47IUB61vsB+76nPxxzY4klMRawpYG7QcDZvMqN9oxvbgOEWTPJgiTndhbCb0fv5yGPte5OFbn0WBqQWqAmhofsxBhM42IkxnhHnFcSSFJKj1I2vpHkQbIhQ5c+s9VHc2KTCtQFUAFXNwWpx2UQgaKSJeHLj08G3OGnJed3/EmbfF5LplqgKGxHt7+k3BPwNIRMoikx2nS+bGqgy77/joHuhFauNZUL8Dc7WqCqCm+18bcaL5GrkKOx+9H3vDtopDdwrTffycOdqxtMZzsPT3ODF3HE0B1HyzrQpHm66Qq7CcyDSE6xYqMNr2JssHBeZOMKoAGlD2qRYZzWZyNe3x92ZcbbmrmR8t4VIANRe3PVLdCcp1ilct/XkeueMytwTQZNqJkV/Hb5sVyc9y8MvaRyXjMrcF0HQScVhcrVZxu5EdenkJrb0dlBq3kYCusXSXf67D/PLNdqvsaBhLq1ptl8Q5f6eWmQiMuCUwTJoA4pasPvw65+jFBD/ESdxS786aDibZUieYX/xFw27ilojYklRTyRlP5OA/KPamEQdx/UypekA8dgHkdCdVV1sH+yPAea4oqhOr6x9zanRh9jTnluGZucRBXHYcwF8AAAD///hCqukAAAAGSURBVAMAE9Qyvr/nxAkAAAAASUVORK5CYII=",
    accept: "image/png,image/jpeg,image/gif,image/webp,image/bmp,image/x-icon,image/avif,image/svg+xml,.ico,.svg",
    layout: "image",
  },
  "json-filter": {
    primary: {
      label: "Run query",
      run: (json, o, query) => jsonPathQuery(json, query ?? "", o?.output === "paths" ? "paths" : o?.output === "both" ? "both" : "values"),
    },
    inputLabel: "JSON data",
    outputLabel: "Matches",
    inputLanguage: "json",
    outputLanguage: "json",
    inputPlaceholder: '{ "store": { "book": [ … ] } }',
    sample: JSON.stringify(
      {
        store: {
          book: [
            { category: "reference", author: "Nigel Rees", title: "Sayings of the Century", price: 8.95 },
            { category: "fiction", author: "Evelyn Waugh", title: "Sword of Honour", price: 12.99 },
            { category: "fiction", author: "Herman Melville", title: "Moby Dick", isbn: "0-553-21311-3", price: 8.99 },
            { category: "fiction", author: "J. R. R. Tolkien", title: "The Lord of the Rings", isbn: "0-395-19395-8", price: 22.99 },
          ],
          bicycle: { color: "red", price: 399 },
        },
      },
      null,
      2,
    ),
    second: {
      label: "JSONPath query",
      placeholder: "$.store.book[?@.price < 10].title",
      sample: "$.store.book[?@.price < 10].title",
      result: { noun: "matches", verb: "run the query" },
      language: "plaintext",
    },
    options: [
      {
        id: "output",
        label: "Show",
        type: "select",
        choices: [
          { value: "values", label: "Values" },
          { value: "paths", label: "Paths" },
          { value: "both", label: "Paths and values" },
        ],
        default: "values",
      },
    ],
    accept: ".json,application/json,text/plain",
  },
  "json-schema-validator": {
    primary: { label: "Validate", run: (schema, _o, data) => validateJsonSchema(schema, data ?? "") },
    inputLabel: "JSON Schema",
    outputLabel: "Validation result",
    inputLanguage: "json",
    outputLanguage: "plaintext",
    inputPlaceholder: '{ "type": "object", "required": ["id"] }',
    sample: JSON.stringify(
      {
        $schema: "https://json-schema.org/draft/2020-12/schema",
        type: "object",
        properties: {
          id: { type: "integer", minimum: 1 },
          email: { type: "string", format: "email" },
          plan: { enum: ["free", "pro", "team"] },
          tags: { type: "array", items: { type: "string" }, uniqueItems: true },
        },
        required: ["id", "email"],
        additionalProperties: false,
      },
      null,
      2,
    ),
    second: {
      label: "JSON data",
      placeholder: '{ "id": 1 }',
      sample: JSON.stringify({ id: 0, email: "ada.example.com", plan: "enterprise", tags: ["beta", "beta"], nickname: "Ada" }, null, 2),
      result: { noun: "validation result", verb: "validate" },
    },
    accept: ".json,application/json,application/schema+json",
  },

  /* ---------------- CODE GENERATORS ---------------- */
  "json-to-typescript": codegenTool("typescript", "TypeScript interfaces", "typescript"),
  "json-to-go": codegenTool("go", "Go structs", "go"),
  "json-to-java": codegenTool("java", "Java records", "java"),
  "json-to-csharp": codegenTool("csharp", "C# classes", "csharp"),
  "json-to-python": codegenTool("python", "Python dataclasses", "python"),
  "json-to-kotlin": codegenTool("kotlin", "Kotlin data classes", "kotlin"),
  "json-to-swift": codegenTool("swift", "Swift structs", "swift"),
  "json-to-rust": codegenTool("rust", "Rust structs", "rust"),
  "json-to-dart": codegenTool("dart", "Dart classes", "dart"),
  "json-to-json-schema": {
    ...codegenTool("typescript", "JSON Schema", "json"),
    primary: { label: "Generate JSON Schema", run: jsonToSchema },
    inputPlaceholder: '{ "id": 1, "email": "ada@example.com" }',
  },

  "json5-formatter": {
    ...jsonBase,
    primary: { label: "Format", run: (i, o) => formatJson5(i, indentOf(o), o?.quotes === "single") },
    extra: [
      { label: "Validate", run: validateJson5 },
      { label: "Convert to JSON", run: (i, o) => json5ToJson(i, indentOf(o)) },
    ],
    buttonLabel: "Format JSON5",
    inputLabel: "JSON5 input",
    outputLabel: "Result",
    inputLanguage: "json5",
    outputLanguage: "json5",
    options: [
      indentOption,
      { id: "quotes", label: "Quotes", type: "select", choices: [{ value: "double", label: "Double" }, { value: "single", label: "Single" }], default: "double" },
    ],
    inputPlaceholder: "{ name: 'value', list: [1, 2,], // comments are fine\n}",
    sample: [
      "// Build settings for the docs site",
      "{",
      "  name: 'devutilities-lab', siteUrl: \"https://devutilitieslab.com\",",
      "  features: ['json', 'yaml', 'regex',],",
      "  limits: {maxUploadBytes: 0x500000, ratio: .75, retries: +3},",
      "  /* shown on the home page */",
      "  greeting: 'Grüße 👋',",
      "}",
    ].join("\n"),
    accept: ".json5,.json,application/json5,text/plain",
  },

  "rss-to-json": {
    primary: { label: "Convert to JSON", run: (i, o) => rssToJson(i, indentOf(o)) },
    inputLabel: "RSS or Atom XML",
    outputLabel: "JSON Feed",
    inputLanguage: "xml",
    outputLanguage: "json",
    options: [indentOption],
    inputPlaceholder: '<rss version="2.0"><channel>…</channel></rss>',
    sample: [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">',
      "  <channel>",
      "    <title>Example Dev Blog</title>",
      "    <link>https://blog.example.com/</link>",
      "    <description>Notes on web development</description>",
      "    <language>en</language>",
      "    <item>",
      "      <title>Parsing JSON safely</title>",
      "      <link>https://blog.example.com/parsing-json</link>",
      "      <guid>https://blog.example.com/parsing-json</guid>",
      "      <pubDate>Mon, 30 Nov 2026 08:00:00 +0100</pubDate>",
      "      <dc:creator>Zoë O'Brien</dc:creator>",
      "      <category>JSON</category>",
      "      <description>Why JSON.parse needs a try/catch.</description>",
      "      <content:encoded><![CDATA[<p>Always wrap <code>JSON.parse</code> in try/catch.</p>]]></content:encoded>",
      "    </item>",
      "    <item>",
      "      <title>Episode 12: Regular expressions</title>",
      '      <guid isPermaLink="false">episode-12</guid>',
      "      <pubDate>Fri, 27 Nov 2026 16:30:00 GMT</pubDate>",
      "      <description>Lookaheads and named groups, explained.</description>",
      '      <enclosure url="https://cdn.example.com/ep12.mp3" length="24986239" type="audio/mpeg"/>',
      "    </item>",
      "  </channel>",
      "</rss>",
    ].join("\n"),
    accept: ".xml,.rss,.atom,application/rss+xml,application/atom+xml,text/xml,text/plain",
  },

  "number-to-words": {
    ...textInput,
    primary: {
      label: "Convert to words",
      run: (i, o) =>
        numbersToWords(i, {
          style: (["words", "ordinal", "cheque"].includes(String(o?.style)) ? o?.style : "words") as WordStyle,
          letterCase: (["lower", "sentence", "title", "upper"].includes(String(o?.case)) ? o?.case : "lower") as WordCase,
          british: o?.british === true,
        }),
    },
    extra: [
      { label: "Numbers to letters (1 = A)", run: numbersToLetters },
      { label: "Letters to numbers (A = 1)", run: lettersToNumbers },
    ],
    inputLabel: "Numbers (one per line)",
    outputLabel: "Result",
    inputPlaceholder: "1234\n-42.5\n1,000,000",
    // whole positive numbers, so the sample works in every style (ordinals and cheques reject some others)
    sample: "7\n42\n1,250\n2026\n1000001",
    options: [
      {
        id: "style",
        label: "Style",
        type: "select",
        choices: [
          { value: "words", label: "Words" },
          { value: "ordinal", label: "Ordinal (first)" },
          { value: "cheque", label: "Cheque amount" },
        ],
        default: "words",
      },
      {
        id: "case",
        label: "Case",
        type: "select",
        choices: [
          { value: "lower", label: "lower case" },
          { value: "sentence", label: "Sentence case" },
          { value: "title", label: "Title Case" },
          { value: "upper", label: "UPPER CASE" },
        ],
        default: "lower",
      },
      { id: "british", label: "British “and”", type: "toggle", default: false },
    ],
  },

  /* ---------------- ESCAPERS ---------------- */
  "html-escape": {
    ...textInput,
    primary: { label: "Escape", run: htmlEscape },
    extra: [{ label: "Unescape", run: htmlUnescape }],
    inputLabel: "Text or HTML",
    outputLabel: "Result",
    inputPlaceholder: `<a href="/?q=1&page=2">Tom's page</a>`,
    sample: `<p class="note">Fish & chips < £5 — "Tom's" café</p>`,
    accept: ".html,.htm,.txt,text/html,text/plain",
  },
  "json-escape": {
    ...textInput,
    primary: { label: "Escape", run: jsonEscape },
    extra: [{ label: "Unescape", run: jsonUnescape }],
    inputLabel: "Text or escaped JSON string",
    outputLabel: "Result",
    inputPlaceholder: 'He said "hi"',
    sample: 'Path: C:\\Users\\Zoë\nQuote: "Ship it" 🚀\tDone',
    accept: ".txt,.json,text/plain,application/json",
  },
  "javascript-escape": {
    ...textInput,
    primary: { label: "Escape", run: jsEscape },
    extra: [{ label: "Unescape", run: jsUnescape }],
    inputLabel: "Text or escaped JavaScript string",
    outputLabel: "Result",
    inputPlaceholder: "It's a \"test\"",
    sample: "It's `${user}`'s \"first\" login\nC:\\temp ✓",
    accept: ".txt,.js,text/plain",
  },
  "sql-escape": {
    ...textInput,
    primary: { label: "Escape", run: sqlEscape },
    extra: [{ label: "Unescape", run: sqlUnescape }],
    inputLabel: "Text or escaped SQL string",
    outputLabel: "Result",
    inputPlaceholder: "O'Brien",
    sample: "Rock 'n' roll at O'Reilly's café",
    accept: ".txt,.sql,text/plain",
  },
  "xml-escape": {
    ...textInput,
    primary: { label: "Escape", run: xmlEscape },
    extra: [{ label: "Unescape", run: xmlUnescape }],
    inputLabel: "Text or XML-escaped text",
    outputLabel: "Result",
    inputPlaceholder: 'Tom & Jerry <"cartoon">',
    sample: `<note lang="fr">Crème brûlée & "café" < 5€ — it's done ✓</note>`,
    accept: ".txt,.xml,text/plain,application/xml,text/xml",
  },
  "csv-escape": {
    ...textInput,
    primary: { label: "Escape", run: (i, o) => csvEscape(i, csvDelimiterOf(o)) },
    extra: [{ label: "Unescape", run: csvUnescape }],
    inputLabel: "One value, or one quoted CSV field",
    outputLabel: "Result",
    inputPlaceholder: 'Smith, "Jr."',
    sample: 'Müller, Anna "Annie"\n2nd floor, desk 4 📦',
    accept: ".txt,.csv,text/plain,text/csv",
    options: [csvDelimiterOption],
  },
  "java-escape": {
    ...textInput,
    primary: { label: "Escape", run: (i) => javaEscape(i) },
    extra: [
      { label: "Unescape", run: javaUnescape },
      { label: "Escape (non-ASCII as \\uXXXX)", run: (i) => javaEscape(i, true) },
    ],
    inputLabel: "Text or escaped Java string",
    outputLabel: "Result",
    inputPlaceholder: 'He said "hi"',
    sample: 'Path: C:\\Program Files\\App\nGreeting: "Grüß dich" 👋',
    accept: ".txt,.java,.properties,text/plain",
  },
  "csharp-escape": {
    ...textInput,
    primary: { label: "Escape", run: csharpEscape },
    extra: [
      { label: "Unescape", run: csharpUnescape },
      { label: 'Escape for verbatim @"…"', run: csharpVerbatim },
    ],
    inputLabel: "Text or escaped C# string",
    outputLabel: "Result",
    inputPlaceholder: 'C:\\temp\\"new"',
    sample: 'Log path: C:\\logs\\app.log\n\tStatus: "OK" ✔ – naïve café',
    accept: ".txt,.cs,text/plain",
  },
  "json-sorter": {
    ...jsonBase,
    primary: { label: "Sort A → Z", run: (i, o) => sortJsonKeys(i, "asc", indentOf(o)) },
    extra: [{ label: "Sort Z → A", run: (i, o) => sortJsonKeys(i, "desc", indentOf(o)) }],
    buttonLabel: "Sort keys A → Z",
    outputLabel: "Sorted JSON",
    sample: '{"version":2,"name":"api","dependencies":{"zod":"^3.23","express":"^4.19","@types/node":"^20"},"author":{"name":"Zoë","email":"zoe@example.com"},"tags":["b","a"]}',
    options: [indentOption],
  },  "json-compare": {
    primary: { label: "Compare JSON", run: (a, o, b) => compareJson(a, b, { ignoreArrayOrder: o?.arrayOrder === true }) },
    inputLabel: "Original JSON",
    outputLabel: "Differences by path",
    inputLanguage: "json",
    outputLanguage: "plaintext",
    inputPlaceholder: '{"name": "api", "version": 1}',
    sample: '{\n  "name": "checkout-api",\n  "version": 1,\n  "replicas": 2,\n  "owner": { "team": "payments", "email": "pay@example.com" },\n  "tags": ["eu", "beta"]\n}',
    second: {
      label: "Changed JSON",
      placeholder: '{"name": "api", "version": 2}',
      sample: '{\n  "version": 2,\n  "name": "checkout-api",\n  "replicas": "3",\n  "owner": { "team": "payments" },\n  "tags": ["eu", "beta", "pci"],\n  "region": "eu-west-1"\n}',
    },
    accept: ".json,application/json,text/plain",
    options: [{ id: "arrayOrder", label: "Ignore array order", type: "toggle", default: false }],
  },

  "hash-generator": {
    ...textInput,
    primary: { label: "Generate hashes", run: (i, o) => generateHashes(i, { uppercase: o?.uppercase === true }) },
    inputLabel: "Text to hash",
    outputLabel: "Hashes",
    inputPlaceholder: "Type or paste text",
    sample: "DevUtilities Lab 🚀",
    options: [{ id: "uppercase", label: "Uppercase hex", type: "toggle", default: false }],
  },
  "schema-validator": {
    primary: { label: "Validate schema", run: validateSchemaMarkup },
    inputLabel: "JSON-LD or page HTML",
    outputLabel: "Result",
    inputLanguage: "json",
    inputLanguageFor: (input) => (input.trimStart().startsWith("<") ? "html" : "json"),
    outputLanguage: "plaintext",
    inputPlaceholder: '{ "@context": "https://schema.org", "@type": "Product", … }  or paste a page\'s HTML source',
    sample: JSON.stringify(
      {
        "@context": "https://schema.org",
        "@type": "Product",
        name: "Ceramic pour-over coffee dripper",
        image: "https://example.com/images/dripper.jpg",
        description: "Hand-glazed ceramic dripper for one or two cups.",
        sku: "DRP-02",
        brand: { "@type": "Brand", name: "Café Zoë" },
        aggregateRating: { "@type": "AggregateRating", ratingValue: "4.7", reviewCount: "128" },
        offers: {
          "@type": "Offer",
          price: "24.90",
          priceCurrency: "EUR",
          availability: "https://schema.org/InStock",
          url: "https://example.com/dripper",
        },
      },
      null,
      2,
    ),
    accept: ".json,.jsonld,.html,.htm,application/ld+json,application/json,text/html,text/plain",
  },
  "text-case-converter": {
    ...textInput,
    primary: { label: "Convert", run: (i, o) => convertCase(i, caseOf(o)) },
    inputLabel: "Text (each line is converted separately)",
    outputLabel: "Converted text",
    inputPlaceholder: "user first name",
    sample: "user first name\nHTMLParser config\nwhat's new in v2? release notes",
    options: [
      {
        id: "case",
        label: "Convert to",
        type: "select",
        choices: CASES.map((c) => ({ value: c.id, label: c.label })),
        default: "title",
      },
    ],
  },

  "color-converter": {
    ...textInput,
    primary: { label: "Convert colour", run: convertColor },
    inputLabel: "Colour (hex, rgb(), hsl() or a CSS name)",
    outputLabel: "Colour in every format",
    inputPlaceholder: "#15803d",
    sample: "#15803d",
  },
  "number-base-converter": {
    ...textInput,
    primary: { label: "Convert number", run: (i, o) => convertNumberBase(i, baseOf(o)) },
    inputLabel: "Number (prefix 0x, 0o or 0b, or choose the input base)",
    outputLabel: "Decimal, hex, octal and binary",
    inputPlaceholder: "255 or 0xff",
    sample: "0xFF_FF",
    options: [
      {
        id: "base",
        label: "Input base",
        type: "select",
        choices: [
          { value: "auto", label: "Auto (prefix, else decimal)" },
          { value: "2", label: "Binary (2)" },
          { value: "8", label: "Octal (8)" },
          { value: "10", label: "Decimal (10)" },
          { value: "16", label: "Hexadecimal (16)" },
        ],
        default: "auto",
      },
    ],
  },  "regex-tester": {
    primary: { label: "Test", run: (pattern, o, text) => testRegex(pattern, text, flagsOf(o)) },
    extra: [
      {
        label: "Replace",
        run: (pattern, o, text) => replaceRegex(pattern, text, flagsOf(o), typeof o?.replacement === "string" ? o.replacement : ""),
      },
    ],
    inputLabel: "Regular expression",
    outputLabel: "Match details",
    inputLanguage: "plaintext",
    outputLanguage: "plaintext",
    inputPlaceholder: String.raw`\b\d{4}-\d{2}-\d{2}\b`,
    sample: String.raw`(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})`,
    second: {
      label: "Test text",
      placeholder: "Paste the text to search",
      sample: "Release 2.4 shipped on 2024-05-01.\nThe hotfix followed on 2024-05-14, and 2.5 is planned for 2024-06-30.",
    },
    replacementSample: "$<day>.$<month>.$<year>",
    layout: "regex",
    accept: ".txt,.log,.csv,.md,.json,.xml,.html,text/plain",
    options: REGEX_FLAGS.map((f) => ({ id: f, label: FLAG_LABELS[f], type: "toggle" as const, default: f === "g" })),
  },
  "cron-expression-parser": {
    ...textInput,
    primary: { label: "Explain", run: (i, o) => explainCron(i, { utc: o?.utc === true }) },
    inputLabel: "Cron expression",
    outputLabel: "Schedule",
    inputPlaceholder: "*/15 * * * *",
    sample: "*/15 9-17 * * 1-5",
    options: [{ id: "utc", label: "Show times in UTC", type: "toggle", default: false }],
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
  },  "lorem-ipsum-generator": {
    primary: { label: "Generate", run: (i, o) => generateLorem(i, loremUnitOf(o), o?.lorem !== false) },
    inputLabel: "How many? (empty = 3)",
    outputLabel: "Placeholder text",
    inputLanguage: "plaintext",
    outputLanguage: "plaintext",
    inputPlaceholder: "3",
    sample: "2",
    inputKind: "count",
    options: [
      {
        id: "unit",
        label: "Generate",
        type: "select",
        choices: [
          { value: "paragraphs", label: "Paragraphs (up to 50)" },
          { value: "sentences", label: "Sentences (up to 200)" },
          { value: "words", label: "Words (up to 2,000)" },
        ],
        default: "paragraphs",
      },
      { id: "lorem", label: "Start with “Lorem ipsum”", type: "toggle", default: true },
    ],
  },  "text-diff": {
    primary: {
      label: "Compare",
      run: (a, o, b) =>
        compareText(a, b, { ignoreWhitespace: o?.whitespace === true, ignoreCase: o?.case === true, context: contextOf(o) }),
    },
    inputLabel: "Original text",
    outputLabel: "Differences (unified diff)",
    inputLanguage: "plaintext",
    outputLanguage: "plaintext",
    inputPlaceholder: "Paste the original text",
    sample: [
      "# Release checklist",
      "1. Run the tests",
      "2. Update the changelog",
      "3. Tag the release",
      "4. Publish to npm",
      "5. Announce it",
    ].join("\n"),
    second: {
      label: "Changed text",
      placeholder: "Paste the changed text",
      sample: [
        "# Release checklist",
        "1. Run the tests and the linter",
        "2. Update the changelog",
        "3. Tag the release",
        "4. Publish to npm",
        "5. Announce it on the blog",
        "6. Close the milestone",
      ].join("\n"),
    },
    accept: ".txt,.md,.csv,.log,.json,.xml,.yaml,.yml,.js,.ts,.css,.html,text/plain",
    options: [
      {
        id: "context",
        label: "Context",
        type: "select",
        choices: [
          { value: "3", label: "3 lines" },
          { value: "0", label: "Changes only" },
          { value: "10", label: "10 lines" },
          { value: "all", label: "Whole text" },
        ],
        default: "3",
      },
      { id: "whitespace", label: "Ignore whitespace", type: "toggle", default: false },
      { id: "case", label: "Ignore case", type: "toggle", default: false },
    ],
  },



  /* ---------------- CODE FORMATTERS (Prettier) ---------------- */
  "javascript-formatter": {
    ...codeTool("javascript", "JavaScript"),
    primary: { label: "Format", run: (i, o) => formatCode(i, "javascript", scriptOptions(o)) },
    inputPlaceholder: "const total = items.reduce((sum, i) => sum + i.price, 0)",
    sample:
      'import {readFile} from "node:fs/promises"\nconst greet=(name)=>{ if(!name){throw new Error("name required")}\n  return `Hello, ${name} 👋` }\nexport async function load(path){const text=await readFile(path,"utf8");return JSON.parse(text)}',
    accept: ".js,.mjs,.cjs,.jsx,text/javascript,text/plain",
    options: scriptOptionList,
  },
  "typescript-formatter": {
    ...codeTool("typescript", "TypeScript"),
    primary: { label: "Format", run: (i, o) => formatCode(i, "typescript", scriptOptions(o)) },
    inputPlaceholder: "interface User { id: number; name: string }",
    sample:
      'type Role="admin"|"editor"\ninterface User{id:number;name:string;roles:Role[];email?:string}\nexport function isAdmin(user:User):boolean{return user.roles.includes("admin")}\nconst users:User[]=[{id:1,name:"Zoë",roles:["admin"]}]',
    accept: ".ts,.tsx,.mts,.cts,text/plain",
    options: scriptOptionList,
  },
  "html-formatter": {
    ...codeTool("html", "HTML"),
    primary: { label: "Format", run: (i, o) => formatCode(i, "html", { indent: indentOf(o) }) },
    inputPlaceholder: "<div><p>Hello</p></div>",
    sample:
      '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Café – Menu</title><style>body{margin:0;font-family:system-ui}.menu a{color:#15803d}</style></head>' +
      '<body><nav class="menu"><ul><li><a href="/">Home</a></li><li><a href="/menu" class="active">Menu</a></li></ul></nav>' +
      '<main><h1>Today’s specials</h1><p>Fresh <strong>cakes</strong> and <em>coffee</em> every day.</p><button type="button" onclick="order()">Order</button></main>' +
      '<script>function order(){alert("Thanks!")}</script></body></html>',
    accept: ".html,.htm,.xhtml,.vue,.svelte,text/html,text/plain",
    options: [indentOption],
  },
  "css-formatter": {
    ...codeTool("css", "CSS"),
    primary: { label: "Format", run: (i, o) => formatCode(i, cssDialect(o), { indent: indentOf(o) }) },
    inputPlaceholder: "a{color:red}",
    sample:
      ':root{--brand:#15803d}body{margin:0;font-family:system-ui,sans-serif}.card{padding:1rem;border:1px solid #e5e7eb}.card:hover{border-color:var(--brand)}@media (max-width:600px){.card{padding:.5rem}}',
    accept: ".css,.scss,.less,text/css,text/plain",
    options: [
      {
        id: "dialect",
        label: "Language",
        type: "select",
        choices: [
          { value: "css", label: "CSS" },
          { value: "scss", label: "SCSS" },
          { value: "less", label: "LESS" },
        ],
        default: "css",
      },
      indentOption,
    ],
  },
  "markdown-formatter": {
    ...codeTool("markdown", "Markdown"),
    primary: { label: "Format", run: (i) => formatCode(i, "markdown") },
    inputPlaceholder: "# Title",
    sample:
      "Release notes\n===\n* Faster search\n* Dark mode 🌙\n\n|Version|Date|\n|-|-|\n|2.1|2026-11-30|\n\n```js\nconsole.log('hi')\n```",
    accept: ".md,.markdown,text/markdown,text/plain",
  },
  "vue-formatter": {
    primary: { label: "Format", run: (i, o) => formatCode(i, "vue", scriptOptions(o)) },
    inputLabel: "Vue component",
    outputLabel: "Formatted Vue",
    inputLanguage: "html",
    outputLanguage: "html",
    fileExtension: "vue",
    inputPlaceholder: "<template><p>{{ message }}</p></template>",
    sample: [
      '<template><div class="cart"><h2 v-if="title">{{title}}</h2><ul><li v-for="item in items" :key="item.id">{{item.name}} – {{item.price.toFixed(2)}} €</li></ul><button @click="count++" :disabled="count>=max">Add 👍 ({{count}})</button></div></template>',
      '<script setup lang="ts">import {ref} from \'vue\'',
      "const props=defineProps<{title?:string,max:number,items:{id:number,name:string,price:number}[]}>()",
      "const count=ref<number>(0)</script>",
      "<style scoped>.cart{padding:1rem;border:1px solid #e5e7eb}.cart button{margin-top:.5rem}</style>",
    ].join("\n"),
    accept: ".vue,text/plain",
    options: scriptOptionList,
  },
  "angular-formatter": {
    primary: { label: "Format", run: (i, o) => formatCode(i, "angular", { indent: indentOf(o), whitespace: o?.whitespace === "ignore" ? "ignore" : "css" }) },
    inputLabel: "Angular template",
    outputLabel: "Formatted template",
    inputLanguage: "html",
    outputLanguage: "html",
    inputPlaceholder: '<li *ngFor="let item of items">{{item.name}}</li>',
    sample: [
      '<h2>{{title|uppercase}}</h2><ul class="list"><li *ngFor="let item of items;trackBy:trackById" [class.active]="item.id===selectedId" (click)="select(item)">{{item.name|titlecase}} – {{item.price|currency:\'EUR\'}}</li></ul>',
      "@if (items.length===0){<p>No items yet 👋</p>} @else {<button type=\"button\" (click)=\"clear()\" [disabled]=\"busy\">Clear all</button>}",
    ].join("\n"),
    accept: ".html,.component.html,text/html,text/plain",
    options: [
      indentOption,
      {
        id: "whitespace",
        label: "Whitespace",
        type: "select",
        choices: [
          { value: "css", label: "Keep inline spacing" },
          { value: "ignore", label: "Ignore (cleaner)" },
        ],
        default: "css",
      },
    ],
  },
  "lwc-formatter": {
    primary: { label: "Format", run: (i, o) => formatCode(i, "lwc", { indent: indentOf(o), whitespace: o?.whitespace === "css" ? "css" : "ignore" }) },
    inputLabel: "LWC template",
    outputLabel: "Formatted template",
    inputLanguage: "html",
    outputLanguage: "html",
    inputPlaceholder: "<template><p>{greeting}</p></template>",
    sample:
      '<template><lightning-card title={cardTitle} icon-name="standard:contact"><template lwc:if={contacts}><template for:each={contacts} for:item="contact"><p key={contact.Id} class="slds-p-horizontal_small">{contact.Name} – {contact.Email}</p></template></template><template lwc:else><p class="slds-text-color_weak">No contacts found 🔍</p></template><lightning-button label="Refresh" onclick={handleRefresh}></lightning-button></lightning-card></template>',
    accept: ".html,text/html,text/plain",
    options: [
      indentOption,
      {
        id: "whitespace",
        label: "Whitespace",
        type: "select",
        choices: [
          { value: "ignore", label: "Ignore (cleaner)" },
          { value: "css", label: "Keep inline spacing" },
        ],
        default: "ignore",
      },
    ],
  },
  "mdx-formatter": {
    primary: { label: "Format", run: (i) => formatCode(i, "mdx") },
    inputLabel: "MDX input",
    outputLabel: "Formatted MDX",
    inputLanguage: "markdown",
    outputLanguage: "markdown",
    fileExtension: "mdx",
    inputPlaceholder: "# Title\n\n<Callout>Hello</Callout>",
    sample: [
      "import {Chart} from '../components/Chart'",
      "import Callout from '../components/Callout'",
      "export const meta={title:'Q4 report',author:'Zoë'}",
      "",
      "Q4 report",
      "===",
      "* Revenue up **12%**",
      "* New users: 4,210 🚀",
      "",
      "<Chart data={[12,19,7]} color=\"green\" height={240}/>",
      "",
      "<Callout type=\"warning\">Figures are *unaudited*.</Callout>",
    ].join("\n"),
    accept: ".mdx,.md,text/markdown,text/plain",
  },
  "flow-formatter": {
    primary: { label: "Format", run: (i, o) => formatCode(i, "flow", scriptOptions(o)) },
    inputLabel: "Flow code",
    outputLabel: "Formatted code",
    inputLanguage: "javascript",
    outputLanguage: "javascript",
    inputPlaceholder: "// @flow\nfunction add(a: number, b: number): number { return a + b }",
    sample: [
      "// @flow",
      "import type {Node} from 'react'",
      "type User={|id:number,name:string,email?:?string|}",
      "export type Status='active'|'invited'|'blocked'",
      "function greet(user:User,status:Status='active'):string{if(status==='blocked'){return 'Access denied'}return `Hi ${user.name} 👋`}",
      "export default greet",
    ].join("\n"),
    accept: ".js,.jsx,.mjs,.flow,text/javascript,text/plain",
    options: scriptOptionList,
  },
  "handlebars-formatter": {
    primary: { label: "Format", run: (i, o) => formatCode(i, "handlebars", { indent: indentOf(o), singleQuote: o?.quotes === "single" }) },
    inputLabel: "Handlebars template",
    outputLabel: "Formatted template",
    inputLanguage: "handlebars",
    outputLanguage: "handlebars",
    inputPlaceholder: "{{#if user}}<p>Hello {{user.name}}</p>{{/if}}",
    sample: [
      '<div class="entry">',
      "{{#if author}}",
      "<h1>{{author.firstName}}   {{author.lastName}}</h1>",
      "{{else}}",
      "<h1>Unknown author</h1>",
      "{{/if}}",
      "<ul>",
      "{{#each comments as |comment index|}}",
      '<li class="{{if comment.pinned \'pinned\'}}">{{comment.body}} 💬</li>',
      "{{/each}}",
      "</ul>",
      "</div>",
    ].join("\n"),
    accept: ".hbs,.handlebars,.html,text/plain",
    options: [
      indentOption,
      {
        id: "quotes",
        label: "Quotes",
        type: "select",
        choices: [
          { value: "double", label: "Double" },
          { value: "single", label: "Single" },
        ],
        default: "double",
      },
    ],
  },
  "php-formatter": {
    primary: { label: "Format", run: (i, o) => formatPhp(i, { indent: indent4Of(o), singleQuote: o?.quotes === "single" }) },
    inputLabel: "PHP code",
    outputLabel: "Formatted PHP",
    inputLanguage: "php",
    outputLanguage: "php",
    inputPlaceholder: "<?php\nfunction greet($name){return \"Hello $name\";}",
    sample: [
      "<?php",
      "namespace App\\Http\\Controllers;",
      "use App\\Models\\Order;use Illuminate\\Http\\Request;",
      "class OrderController extends Controller{",
      "public function __construct(private readonly OrderService $orders){}",
      "public function show(Request $request,int $id):array{$order=Order::with(['items','customer'])->findOrFail($id);",
      "if($order->status==='cancelled'){return ['error'=>'Order cancelled','id'=>$id];}",
      "return ['id'=>$order->id,'total'=>number_format($order->total,2),'note'=>\"Merci, {$order->customer->name} 👋\"];}}",
    ].join("\n"),
    accept: ".php,.phtml,.inc,text/x-php,text/plain",
    options: [
      { ...indentOption, default: "4" },
      {
        id: "quotes",
        label: "Quotes",
        type: "select",
        choices: [
          { value: "double", label: "Double" },
          { value: "single", label: "Single" },
        ],
        default: "double",
      },
    ],
  },
  "java-formatter": {
    primary: { label: "Format", run: (i, o) => formatCode(i, "java", { indent: indent4Of(o) }) },
    inputLabel: "Java code",
    outputLabel: "Formatted Java",
    inputLanguage: "java",
    outputLanguage: "java",
    inputPlaceholder: "public class Main { public static void main(String[] args) { System.out.println(\"Hello\"); } }",
    sample: [
      "package com.example.shop;",
      "import java.util.*;import java.util.stream.*;",
      "public record Item(String name,int quantity,double price){}",
      "class Basket{private final List<Item> items=new ArrayList<>();",
      "public void add(Item item){if(item.quantity()<=0){throw new IllegalArgumentException(\"Quantity must be positive\");}items.add(item);}",
      "public double total(){return items.stream().mapToDouble(i->i.quantity()*i.price()).sum();}",
      "public String label(){return switch(items.size()){case 0->\"Empty basket\";case 1->\"1 item\";default->items.size()+\" items · Grüße\";};}}",
    ].join("\n"),
    accept: ".java,text/x-java,text/plain",
    options: [{ ...indentOption, default: "4" }],
  },
  "sql-formatter": {
    primary: {
      label: "Format",
      run: (i, o) =>
        formatSql(i, {
          dialect: SQL_DIALECTS.find((d) => d.value === o?.dialect)?.value ?? "sql",
          indent: indentOf(o),
          keywordCase: o?.case === "lower" ? "lower" : o?.case === "preserve" ? "preserve" : "upper",
        }),
    },
    inputLabel: "SQL query",
    outputLabel: "Formatted SQL",
    inputLanguage: "sql",
    outputLanguage: "sql",
    inputPlaceholder: "select id, name from users where active = 1 order by name",
    sample:
      "select c.id,c.name,count(o.id) as orders,sum(o.total) as revenue from customers c left join orders o on o.customer_id=c.id and o.status<>'cancelled' where c.country in ('DE','FR') and c.created_at>='2026-01-01' group by c.id,c.name having sum(o.total)>500 order by revenue desc limit 20;",
    accept: ".sql,.ddl,text/x-sql,text/plain",
    options: [
      { id: "dialect", label: "Dialect", type: "select", choices: SQL_DIALECTS.map((d) => ({ value: d.value, label: d.label })), default: "sql" },
      {
        id: "case",
        label: "Keywords",
        type: "select",
        choices: [
          { value: "upper", label: "UPPERCASE" },
          { value: "lower", label: "lowercase" },
          { value: "preserve", label: "Keep as typed" },
        ],
        default: "upper",
      },
      indentOption,
    ],
  },
  "scss-to-css": {
    primary: {
      label: "Compile",
      run: (i, o) => compileScss(i, { syntax: o?.syntax === "indented" ? "indented" : "scss", style: o?.style === "compressed" ? "compressed" : "expanded" }),
    },
    inputLabel: "SCSS input",
    outputLabel: "CSS output",
    inputLanguage: "scss",
    outputLanguage: "css",
    inputPlaceholder: "$brand: #0ea5e9;\n.button { color: $brand; &:hover { color: darken($brand, 10%); } }",
    sample: [
      '@use "sass:color";',
      "",
      "$brand: #0ea5e9;",
      "$radius: 8px;",
      "",
      "@mixin focus-ring($color: $brand) {",
      "  outline: 2px solid color.adjust($color, $alpha: -0.4);",
      "  outline-offset: 2px;",
      "}",
      "",
      ".button {",
      "  padding: 0.5rem 1rem;",
      "  border-radius: $radius;",
      "  background: $brand;",
      "  color: white;",
      "",
      "  &:hover { background: color.adjust($brand, $lightness: -8%); }",
      "  &:focus-visible { @include focus-ring; }",
      "  &--ghost { background: transparent; color: $brand; }",
      "",
      "  @media (max-width: 640px) { width: 100%; }",
      "}",
    ].join("\n"),
    accept: ".scss,.sass,text/x-scss,text/plain",
    options: [
      {
        id: "syntax",
        label: "Syntax",
        type: "select",
        choices: [
          { value: "scss", label: "SCSS (braces)" },
          { value: "indented", label: "Sass (indented)" },
        ],
        default: "scss",
      },
      {
        id: "style",
        label: "Output",
        type: "select",
        choices: [
          { value: "expanded", label: "Expanded" },
          { value: "compressed", label: "Compressed" },
        ],
        default: "expanded",
      },
    ],
  },
  "less-to-css": {
    primary: {
      label: "Compile",
      run: async (i, o) => {
        const r = await compileLess(i)
        return r.ok && o?.minify === true ? minifyCss(r.output) : r
      },
    },
    inputLabel: "LESS input",
    outputLabel: "CSS output",
    inputLanguage: "less",
    outputLanguage: "css",
    inputPlaceholder: "@brand: #0ea5e9;\n.button { color: @brand; &:hover { color: darken(@brand, 10%); } }",
    sample: [
      "@brand: #0ea5e9;",
      "@radius: 8px;",
      "",
      ".rounded(@r: @radius) { border-radius: @r; }",
      "",
      ".button {",
      "  .rounded();",
      "  padding: 0.5rem 1rem;",
      "  background: @brand;",
      "  color: white;",
      "",
      "  &:hover { background: darken(@brand, 8%); }",
      "  &-ghost { background: transparent; color: @brand; }",
      "",
      "  @media (max-width: 640px) { width: 100%; }",
      "}",
    ].join("\n"),
    accept: ".less,text/x-less,text/plain",
    options: [{ id: "minify", label: "Minify output", type: "toggle", default: false }],
  },
  "excel-to-json": {
    primary: { label: "Convert to JSON", run: (i, o) => sheetToJson(i, { header: o?.header !== false, indent: indentOf(o) }) },
    inputLabel: "Sheet cells (one array per row)",
    outputLabel: "JSON",
    inputLanguage: "json",
    outputLanguage: "json",
    inputPlaceholder: "",
    layout: "spreadsheet",
    spreadsheet: "read",
    sample: SPREADSHEET_SAMPLE,
    accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    options: [{ id: "header", label: "First row is the header", type: "toggle", default: true }, indentOption],
  },
  "excel-to-csv": {
    primary: { label: "Convert to CSV", run: (i, o) => sheetToCsv(i, { delimiter: o?.delimiter === "semicolon" ? ";" : o?.delimiter === "tab" ? "\t" : "," }) },
    inputLabel: "Sheet cells (one array per row)",
    outputLabel: "CSV",
    inputLanguage: "json",
    outputLanguage: "plaintext",
    fileExtension: "csv",
    inputPlaceholder: "",
    layout: "spreadsheet",
    spreadsheet: "read",
    sample: SPREADSHEET_SAMPLE,
    accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    options: [
      {
        id: "delimiter",
        label: "Delimiter",
        type: "select",
        choices: [
          { value: "comma", label: "Comma" },
          { value: "semicolon", label: "Semicolon" },
          { value: "tab", label: "Tab" },
        ],
        default: "comma",
      },
    ],
  },
  "json-to-excel": {
    primary: { label: "Preview", run: jsonToExcelPreview },
    inputLabel: "JSON input",
    outputLabel: "Sheet preview",
    inputLanguage: "json",
    outputLanguage: "markdown",
    inputPlaceholder: '[{ "name": "Ada", "role": "Engineer" }]',
    layout: "spreadsheet",
    spreadsheet: "write",
    sample: JSON.stringify(
      [
        { id: 1001, customer: "Zoë Martin", email: "zoe@example.com", total: 73.5, paid: true, address: { city: "Lyon", country: "FR" } },
        { id: 1002, customer: "Kenji Sato", email: "kenji@example.com", total: 129, paid: false, address: { city: "Osaka", country: "JP" } },
        { id: 1003, customer: "Amara Obi", email: "amara@example.com", total: 18.25, paid: true, address: { city: "Lagos", country: "NG" } },
      ],
      null,
      2,
    ),
    accept: ".json,application/json,text/plain",
  },
  "html-validator": {
    primary: { label: "Validate HTML", run: validateHtml },
    inputLabel: "HTML to check",
    outputLabel: "Result",
    inputLanguage: "html",
    outputLanguage: "plaintext",
    inputPlaceholder: "<!DOCTYPE html>\n<html lang=\"en\"> …",
    sample: [
      "<!DOCTYPE html>",
      '<html lang="en">',
      "<head>",
      '  <meta charset="utf-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1">',
      "  <title>Menu – Café Zoë</title>",
      "</head>",
      "<body>",
      "  <header>",
      '    <a href="/"><img src="/logo.svg" alt="Café Zoë"></a>',
      "    <nav>",
      "      <ul>",
      '        <li><a href="/menu">Menu</a>',
      '        <li><a href="/visit">Visit us</a>',
      "      </ul>",
      "    </nav>",
      "  </header>",
      "  <main>",
      '    <h1 id="menu">Today\'s menu ☕</h1>',
      "    <p>Fresh every morning.",
      "    <table>",
      "      <tr><th>Item<th>Price",
      "      <tr><td>Flat white<td>€3.40",
      "      <tr><td>Croissant<td>€2.10",
      "    </table>",
      '    <form action="/order" method="post">',
      '      <label for="qty">Quantity</label>',
      '      <input id="qty" name="qty" type="number" min="1" value="1">',
      "      <button>Order</button>",
      "    </form>",
      "  </main>",
      "</body>",
      "</html>",
    ].join("\n"),
    accept: ".html,.htm,.xhtml,text/html,text/plain",
  },
  "html-viewer": {
    primary: { label: "Preview", run: describeHtml },
    inputLabel: "HTML input",
    outputLabel: "Preview",
    inputLanguage: "html",
    outputLanguage: "plaintext",
    layout: "preview",
    inputPlaceholder: "<h1>Hello</h1>\n<p>Paste or type HTML to see it rendered.</p>",
    sample: [
      "<!DOCTYPE html>",
      '<html lang="en">',
      "<head>",
      '  <meta charset="utf-8">',
      "  <title>Order confirmation</title>",
      "  <style>",
      "    body { font-family: system-ui, sans-serif; margin: 2rem; color: #1f2937; }",
      "    .card { max-width: 32rem; padding: 1.5rem; border: 1px solid #e5e7eb; border-radius: .75rem; }",
      "    h1 { color: #15803d; margin-top: 0; }",
      "    table { width: 100%; border-collapse: collapse; }",
      "    td { padding: .4rem 0; border-bottom: 1px solid #f3f4f6; }",
      "    td:last-child { text-align: right; }",
      "    .button { display: inline-block; margin-top: 1rem; padding: .6rem 1rem; background: #15803d; color: #fff; border-radius: .5rem; text-decoration: none; }",
      "  </style>",
      "</head>",
      "<body>",
      '  <div class="card">',
      "    <h1>Thanks for your order, Zoë! 🎉</h1>",
      "    <p>Order <strong>#A-1042</strong> is on its way.</p>",
      "    <table>",
      "      <tr><td>Notebook × 2</td><td>€25.00</td></tr>",
      "      <tr><td>Fountain pen</td><td>€48.00</td></tr>",
      "      <tr><td><strong>Total</strong></td><td><strong>€73.00</strong></td></tr>",
      "    </table>",
      '    <a class="button" href="https://example.com/orders/A-1042">Track your parcel</a>',
      "  </div>",
      '  <script>console.log("tracking pixel")</script>',
      "</body>",
      "</html>",
    ].join("\n"),
    accept: ".html,.htm,.xhtml,.svg,text/html,text/plain",
  },
  "graphql-formatter": {
    ...codeTool("graphql", "GraphQL"),
    primary: { label: "Format", run: (i, o) => formatCode(i, "graphql", { indent: indentOf(o) }) },
    inputPlaceholder: "query { user(id: 1) { name } }",
    sample: 'query GetUser($id:ID!){user(id:$id){id name email posts(first:5){edges{node{title publishedAt}}}}}',
    accept: ".graphql,.gql,text/plain",
    options: [indentOption],
  },
  "yaml-formatter": {
    ...codeTool("yaml", "YAML"),
    primary: { label: "Format", run: (i) => formatCode(i, "yaml") },
    inputPlaceholder: "name: app",
    sample:
      "version: '3.8'\nservices:\n    web:\n        image:   nginx:1.27\n        ports: [ \"8080:80\" ]\n        environment:\n            - GREETING=Hello 👋\n    db:\n        image: postgres:16",
    accept: ".yaml,.yml,text/yaml,text/plain",
  },  "yaml-validator": {
    primary: { label: "Validate YAML", run: validateYaml },
    inputLabel: "YAML to check",
    outputLabel: "Result",
    inputLanguage: "yaml",
    outputLanguage: "plaintext",
    inputPlaceholder: "key: value",
    sample: YAML_SAMPLE,
    accept: YAML_ACCEPT,
  },

}

export function getToolDefinition(slug: string): ToolDefinition | undefined {
  return toolDefinitions[slug]
}

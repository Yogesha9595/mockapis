/**
 * Tool registry.
 *
 * status (audited against lib/tools/engine.ts with real inputs):
 *  - "live"    → does what its name says for typical input. Indexable, linked from the hub.
 *  - "partial" → runs, but produces wrong/incomplete output for common input.
 *  - "planned" → not built yet.
 * Only "live" tools get a /tools/<slug> page (others 404) and appear in any listing.
 */
export type ToolStatus = "live" | "partial" | "planned"

export type Tool = {
  slug: string
  name: string
  description: string
  category: string
  status: ToolStatus
}

/** A tool with its own hand-built route outside /tools/[slug] */
export type StandaloneTool = Tool & { href: string }

export function isLive(tool: Pick<Tool, "status">): boolean {
  return tool.status === "live"
}

export const tools: Tool[] = [

/* ---------------- JSON TOOLS (HIGH SEO) ---------------- */

{ slug:"json-formatter", name:"JSON Formatter & Beautifier", description:"Format, validate and beautify JSON data instantly online.", category:"json", status:"live"},
{ slug:"json-validator", name:"JSON Validator Online", description:"Validate JSON structure and detect errors instantly.", category:"json", status:"live"},
{ slug:"json-minify", name:"JSON Minifier", description:"Minify JSON data to reduce file size.", category:"json", status:"live"},
{ slug:"json-sorter", name:"JSON Sorter", description:"Sort JSON object keys alphabetically at every level, A to Z or Z to A.", category:"json", status:"live"},
// placeholder: "coming soon"
{ slug:"json-filter", name:"JSON Filter (JSONPath)", description:"Query JSON with JSONPath: pick keys, array items and filtered matches, with their paths.", category:"json", status:"live"},
{ slug:"json-schema-validator", name:"JSON Schema Validator", description:"Validate JSON data against a JSON Schema (draft-04 to 2020-12) and list every error with its path.", category:"json", status:"live"},
{ slug:"json-compare", name:"JSON Compare (Diff)", description:"Compare two JSON documents and list every changed, added and removed value by path.", category:"json", status:"live"},
{ slug:"json5-formatter", name:"JSON5 Formatter & Validator", description:"Format JSON5 with comments kept, validate it against the spec and convert it to strict JSON.", category:"json", status:"live"},
// placeholder: engine returns "Conversion ... initiated (Library required)"
{ slug:"json-to-csv", name:"JSON to CSV Converter", description:"Turn a JSON array of objects into CSV, with nested fields flattened into columns.", category:"converter", status:"live"},
{ slug:"json-to-typescript", name:"JSON to TypeScript", description:"Generate TypeScript interfaces from a JSON sample, with optional and nested types.", category:"codegen", status:"live"},
{ slug:"json-to-go", name:"JSON to Go Struct", description:"Generate Go structs with json tags and omitempty from a JSON sample.", category:"codegen", status:"live"},
{ slug:"json-to-java", name:"JSON to Java", description:"Generate Java records with Jackson annotations from a JSON sample.", category:"codegen", status:"live"},
{ slug:"json-to-csharp", name:"JSON to C#", description:"Generate C# classes with System.Text.Json attributes from a JSON sample.", category:"codegen", status:"live"},
{ slug:"json-to-python", name:"JSON to Python", description:"Generate Python dataclasses with type hints from a JSON sample.", category:"codegen", status:"live"},
{ slug:"json-to-kotlin", name:"JSON to Kotlin", description:"Generate Kotlin data classes for kotlinx.serialization from a JSON sample.", category:"codegen", status:"live"},
{ slug:"json-to-swift", name:"JSON to Swift", description:"Generate Swift Codable structs with CodingKeys from a JSON sample.", category:"codegen", status:"live"},
{ slug:"json-to-rust", name:"JSON to Rust", description:"Generate Rust structs with serde derives from a JSON sample.", category:"codegen", status:"live"},
{ slug:"json-to-dart", name:"JSON to Dart", description:"Generate null-safe Dart classes with fromJson and toJson for Flutter.", category:"codegen", status:"live"},
{ slug:"json-to-json-schema", name:"JSON to JSON Schema", description:"Generate a draft 2020-12 JSON Schema with types, required keys and formats from sample JSON.", category:"codegen", status:"live"},
{ slug:"csv-viewer", name:"CSV Viewer", description:"Open a CSV file as a sortable, filterable table and copy it as a Markdown table.", category:"converter", status:"live"},
{ slug:"csv-to-json", name:"CSV to JSON Converter", description:"Convert CSV with a header row into a JSON array of objects.", category:"converter", status:"live"},
{ slug:"excel-to-json", name:"Excel to JSON Converter", description:"Convert an .xlsx sheet to a JSON array of objects keyed by the header row, in your browser.", category:"converter", status:"live"},
{ slug:"excel-to-csv", name:"Excel to CSV Converter", description:"Save any sheet of an .xlsx workbook as CSV, with comma, semicolon or tab delimiters.", category:"converter", status:"live"},
{ slug:"json-to-excel", name:"JSON to Excel Converter", description:"Turn a JSON array of objects into an .xlsx file with a bold header row, previewed first.", category:"converter", status:"live"},
{ slug:"json-to-tsv", name:"JSON to TSV Converter", description:"Convert a JSON array of objects to tab-separated values for spreadsheets and databases.", category:"converter", status:"live"},
{ slug:"json-to-xml", name:"JSON to XML Converter", description:"Convert JSON to XML, with @keys as attributes and arrays as repeated elements.", category:"converter", status:"live"},
{ slug:"xml-to-json", name:"XML to JSON Converter", description:"Convert XML to JSON, keeping attributes and turning repeated elements into arrays.", category:"converter", status:"live"},
{ slug:"rss-to-json", name:"RSS to JSON Converter", description:"Convert RSS 2.0, RSS 1.0 and Atom feeds to JSON Feed 1.1 with items, authors, tags and enclosures.", category:"converter", status:"live"},
{ slug:"html-to-markdown", name:"HTML to Markdown Converter", description:"Turn HTML into clean Markdown with headings, lists, links, code blocks and GitHub tables.", category:"converter", status:"live"},
{ slug:"json-to-yaml", name:"JSON to YAML Converter", description:"Convert JSON to clean, readable YAML with 2- or 4-space indentation.", category:"converter", status:"live"},
{ slug:"xml-to-csv", name:"XML to CSV Converter", description:"Turn repeated XML elements into CSV rows, with attributes and child elements as columns.", category:"converter", status:"live"},
{ slug:"xml-to-yaml", name:"XML to YAML Converter", description:"Convert XML to YAML, with attributes as @keys and repeated elements as lists.", category:"converter", status:"live"},
{ slug:"yaml-to-xml", name:"YAML to XML Converter", description:"Convert YAML to well-formed XML, with lists as repeated elements and @keys as attributes.", category:"converter", status:"live"},
{ slug:"yaml-to-csv", name:"YAML to CSV Converter", description:"Convert a YAML list of mappings into CSV rows with dotted columns for nested keys.", category:"converter", status:"live"},
{ slug:"csv-to-xml", name:"CSV to XML Converter", description:"Turn CSV rows into XML row elements, with header names repaired to valid XML names.", category:"converter", status:"live"},
{ slug:"csv-to-yaml", name:"CSV to YAML Converter", description:"Convert CSV with a header row into a YAML list of mappings, typed or as text.", category:"converter", status:"live"},
{ slug:"csv-to-html", name:"CSV to HTML Table", description:"Generate escaped HTML table markup from CSV, with a thead from the header row.", category:"converter", status:"live"},
{ slug:"yaml-to-json", name:"YAML to JSON Converter", description:"Convert YAML, including anchors and multi-document files, to JSON.", category:"converter", status:"live"},

/* ---------------- ENCODING TOOLS ---------------- */

// live: UTF-8 Base64 (lib/tools/base64.ts), tested in tests/unit/base64.test.ts
{ slug:"base64-encoder", name:"Base64 Encoder Online", description:"Encode text in any language, including emoji, to standard UTF-8 Base64.", category:"encoding", status:"live"},
{ slug:"base64-decoder", name:"Base64 Decoder Online", description:"Decode Base64 encoded strings easily.", category:"encoding", status:"live"},
{ slug:"url-parser", name:"URL Parser", description:"Split a URL into scheme, host, port, path, query parameters and fragment.", category:"encoding", status:"live"},
{ slug:"base64-to-image", name:"Base64 to Image Converter", description:"Preview and download images from Base64 or data URIs, or turn an image into Base64.", category:"encoding", status:"live"},
{ slug:"url-encoder", name:"URL Encoder Tool", description:"Encode URLs safely for web usage.", category:"encoding", status:"live"},
{ slug:"url-decoder", name:"URL Decoder Tool", description:"Decode encoded URLs instantly.", category:"encoding", status:"live"},
{ slug:"html-escape", name:"HTML Escape & Unescape", description:"Escape < > & and quotes as HTML entities, or decode entities back to text.", category:"escape", status:"live"},
{ slug:"json-escape", name:"JSON Escape & Unescape", description:"Escape text for a JSON string (quotes, backslashes, line breaks) or unescape it.", category:"escape", status:"live"},
{ slug:"javascript-escape", name:"JavaScript String Escape", description:"Escape text for JavaScript strings and template literals, or turn escape sequences back into text.", category:"escape", status:"live"},
{ slug:"xml-escape", name:"XML Escape & Unescape", description:"Escape & < > \" ' as XML entities, or decode entities and &#…; references back to text.", category:"escape", status:"live"},
{ slug:"csv-escape", name:"CSV Escape & Unescape", description:"Quote a value for a CSV field with doubled quotes (RFC 4180), or unquote a field.", category:"escape", status:"live"},
{ slug:"java-escape", name:"Java String Escape", description:"Escape text for Java string literals, optionally as \\uXXXX, or decode Java escape sequences.", category:"escape", status:"live"},
{ slug:"csharp-escape", name:"C# / .NET String Escape", description:"Escape text for regular or verbatim C# strings, or decode \\n, \\x, \\u and \\U escapes.", category:"escape", status:"live"},
{ slug:"sql-escape", name:"SQL String Escape", description:"Escape single quotes for SQL string literals by doubling them, or unescape them.", category:"escape", status:"live"},

/* ---------------- DEVELOPER UTILITIES ---------------- */

{ slug:"uuid-generator", name:"UUID Generator Tool", description:"Generate random UUID (v4) instantly.", category:"developer", status:"live"},
{ slug:"jwt-decoder", name:"JWT Decoder Tool", description:"Decode and inspect JWT tokens easily.", category:"developer", status:"live"},
{ slug:"cron-expression-parser", name:"Cron Expression Parser", description:"Explain a cron schedule in plain English and list its next run times.", category:"developer", status:"live"},
{ slug:"regex-tester", name:"Regex Tester", description:"Test a JavaScript regular expression live: highlighted matches, capture groups and replace.", category:"developer", status:"live"},
{ slug:"timestamp-converter", name:"Unix Timestamp Converter", description:"Convert Unix timestamps to readable dates.", category:"developer", status:"live"},
{ slug:"number-base-converter", name:"Number Base Converter", description:"Convert integers between decimal, hexadecimal, octal and binary.", category:"developer", status:"live"},
{ slug:"hash-generator", name:"Hash Generator (MD5, SHA-256)", description:"MD5, SHA-1, SHA-256, SHA-384 and SHA-512 hashes of any text, at once.", category:"developer", status:"live"},
{ slug:"schema-validator", name:"Schema Markup Validator", description:"Check Schema.org JSON-LD for syntax errors and missing required properties, from JSON or a page's HTML.", category:"developer", status:"live"},

/* ---------------- HTML TOOLS ---------------- */

{ slug:"html-formatter", name:"HTML Formatter & Beautifier", description:"Beautify HTML with Prettier, including the CSS and JavaScript inside it.", category:"formatter", status:"live"},
// live: lib/tools/htmlMinify.ts — unit-tested; browser-verified rendered text/structure unchanged
{ slug:"html-minify", name:"HTML Minifier Tool", description:"Remove comments and extra whitespace from HTML without changing how it renders.", category:"formatter", status:"live"},
{ slug:"html-validator", name:"HTML Validator", description:"Check HTML for unclosed and stray tags, invalid nesting, duplicate ids and missing alt text, with line numbers.", category:"formatter", status:"live"},
{ slug:"html-viewer", name:"HTML Viewer", description:"Preview HTML live in a sandbox where scripts don't run and nothing loads from the network.", category:"formatter", status:"live"},

/* ---------------- CSS TOOLS ---------------- */

{ slug:"css-formatter", name:"CSS Formatter & Beautifier", description:"Beautify CSS, SCSS and LESS with consistent indentation and one declaration per line.", category:"formatter", status:"live"},
{ slug:"scss-to-css", name:"SCSS to CSS Compiler", description:"Compile SCSS or indented Sass to plain CSS with Dart Sass, expanded or compressed.", category:"formatter", status:"live"},
{ slug:"less-to-css", name:"LESS to CSS Compiler", description:"Compile LESS variables, mixins, nesting and functions to CSS, optionally minified.", category:"formatter", status:"live"},
{ slug:"javascript-formatter", name:"JavaScript Formatter & Beautifier", description:"Format and beautify JavaScript with Prettier: indentation, quotes and semicolons.", category:"formatter", status:"live"},
{ slug:"typescript-formatter", name:"TypeScript Formatter", description:"Format TypeScript and TSX code with Prettier, with clear syntax errors.", category:"formatter", status:"live"},
// live: lib/tools/cssMinify.ts — unit-tested; browser-verified identical computed styles
{ slug:"css-minify", name:"CSS Minifier Tool", description:"Remove comments and whitespace from CSS without changing what it does.", category:"formatter", status:"live"},
{ slug:"css-beautifier", name:"CSS Beautifier Online", description:"Format CSS code instantly.", category:"formatter", status:"planned"},

/* ---------------- MARKDOWN / GRAPHQL ---------------- */

{ slug:"markdown-formatter", name:"Markdown Formatter", description:"Tidy Markdown: consistent headings, lists and aligned tables.", category:"formatter", status:"live"},
{ slug:"graphql-formatter", name:"GraphQL Formatter", description:"Beautify GraphQL queries, mutations and schemas, and catch syntax errors.", category:"formatter", status:"live"},
{ slug:"vue-formatter", name:"Vue Formatter", description:"Format Vue single-file components: template, script setup with TypeScript and styles.", category:"formatter", status:"live"},
{ slug:"angular-formatter", name:"Angular Formatter", description:"Format Angular templates with bindings, pipes, *ngFor and @if / @for blocks.", category:"formatter", status:"live"},
{ slug:"lwc-formatter", name:"LWC Formatter", description:"Format Salesforce Lightning Web Component templates with unquoted {bindings} kept.", category:"formatter", status:"live"},
{ slug:"mdx-formatter", name:"MDX Formatter", description:"Format MDX: Markdown, JSX components and import/export lines together.", category:"formatter", status:"live"},
{ slug:"flow-formatter", name:"Flow Formatter", description:"Format JavaScript with Flow type annotations, exact objects and opaque types.", category:"formatter", status:"live"},
{ slug:"handlebars-formatter", name:"Handlebars Formatter", description:"Format Handlebars and Ember Glimmer templates with indented block helpers.", category:"formatter", status:"live"},
{ slug:"php-formatter", name:"PHP Formatter", description:"Format PHP 8 code with Prettier's PHP plugin: classes, attributes, match, arrays and mixed HTML templates.", category:"formatter", status:"live"},
{ slug:"java-formatter", name:"Java Formatter", description:"Format Java with Prettier Java, including records, sealed types, switch expressions and text blocks.", category:"formatter", status:"live"},
{ slug:"sql-formatter", name:"SQL Formatter", description:"Format SQL queries for MySQL, PostgreSQL, SQL Server, Oracle, SQLite, BigQuery and more, with keyword case options.", category:"formatter", status:"live"},

/* ---------------- TEXT TOOLS ---------------- */

{ slug:"text-diff", name:"Text Compare (Diff Checker)", description:"Compare two texts line by line and see what was added, removed or changed.", category:"text", status:"live"},
{ slug:"text-sort", name:"Text Sort Tool", description:"Sort text lines alphabetically.", category:"text", status:"live"},
// partial: only converts to UPPERCASE
{ slug:"lorem-ipsum-generator", name:"Lorem Ipsum Generator", description:"Generate lorem ipsum placeholder paragraphs, sentences or words.", category:"text", status:"live"},
{ slug:"text-case-converter", name:"Text Case Converter", description:"Convert text to UPPER, lower, Title, Sentence, camelCase, snake_case and more.", category:"text", status:"live"},
{ slug:"word-counter", name:"Word Counter Tool", description:"Count words, characters, and sentences.", category:"text", status:"live"},
{ slug:"number-to-words", name:"Number to Words Converter", description:"Spell numbers out in English words, ordinals or cheque amounts, and convert numbers to letters (1 = A).", category:"text", status:"live"},

/* ---------------- XML TOOLS ---------------- */

// placeholder: engine returns the input unchanged
{ slug:"xml-formatter", name:"XML Formatter & Beautifier", description:"Pretty-print XML with your choice of indent and check that it is well-formed.", category:"xml", status:"live"},
// live: lib/tools/xmlMinify.ts — unit-tested; browser-verified same parsed document, same rejections
{ slug:"xml-minify", name:"XML Minifier Tool", description:"Remove comments and indentation from XML and check it is well-formed.", category:"xml", status:"live"},
{ slug:"xml-parser", name:"XML Parser Tool", description:"Parse XML data into readable structure.", category:"xml", status:"planned"},
{ slug:"xml-validator", name:"XML Validator", description:"Check that XML is well-formed, with every error and its line number.", category:"xml", status:"live"},
{ slug:"xml-viewer", name:"XML Viewer", description:"Explore XML as a collapsible tree of elements and attributes, then format it or view it as JSON.", category:"xml", status:"live"},

/* ---------------- YAML TOOLS ---------------- */

// placeholder: engine returns the input unchanged
{ slug:"yaml-formatter", name:"YAML Formatter & Validator", description:"Format YAML with consistent indentation and check its syntax, with line numbers.", category:"yaml", status:"live"},
{ slug:"yaml-parser", name:"YAML Parser Tool", description:"Parse YAML data easily.", category:"yaml", status:"planned"},
{ slug:"yaml-validator", name:"YAML Validator", description:"Check YAML syntax and list every error with its line and column.", category:"yaml", status:"live"},
{ slug:"yaml-viewer", name:"YAML Viewer", description:"Explore YAML as a collapsible tree with anchors and merge keys resolved, then format it.", category:"yaml", status:"live"},

/* ---------------- COLOR / EXTRA ---------------- */

{ slug:"color-converter", name:"Color Converter (HEX, RGB, HSL)", description:"Convert a colour between HEX, RGB, HSL, HSV and CMYK and check its contrast.", category:"developer", status:"live"}

]

/**
 * Hand-built tools with their own routes (app/tools/<slug>/).
 * Listed on the /tools hub when live; not part of /tools/[slug] static params.
 */
export const standaloneTools: StandaloneTool[] = [
  // live: paste-HTML beautify, sandboxed preview, DOM tree and SEO insights, all client-side.
  // (Fetching a page by URL is not offered: it needs a server.)
  { slug:"view-source", href:"/tools/view-source", name:"View Source & HTML Beautifier", description:"Beautify pasted HTML and inspect its structure and SEO tags.", category:"formatter", status:"live"},
]

/* ---------------- CATEGORIES ---------------- */

export type ToolCategory = { id: string; name: string; description: string }

/** Display order and copy for tool categories (shared by the homepage and /tools). */
export const toolCategories: ToolCategory[] = [
  { id: "json", name: "JSON Tools", description: "Format, validate, minify and view JSON." },
  { id: "converter", name: "Converters", description: "Convert between JSON, CSV, Excel, XML and YAML." },
  { id: "encoding", name: "Encoding Tools", description: "Base64 and URL percent-encoding, both directions." },
  { id: "escape", name: "Escapers", description: "Escape and unescape strings for HTML, XML, JSON, CSV, JavaScript, Java, C# and SQL." },
  { id: "developer", name: "Developer Utilities", description: "UUIDs, JWT decoding and Unix timestamps." },
  { id: "text", name: "Text Tools", description: "Sort lines and count words, characters and sentences." },
  { id: "formatter", name: "Code Formatters", description: "Beautify JavaScript, TypeScript, CSS, Markdown, GraphQL, Vue, Angular and more, compile SCSS and LESS, preview HTML, and minify HTML and CSS." },
  { id: "xml", name: "XML Tools", description: "Format and minify XML and check that it is well-formed." },
  { id: "yaml", name: "YAML Tools", description: "Format and validate YAML." },
  { id: "codegen", name: "Code Generators", description: "Turn a JSON sample into TypeScript, Go, Java, C#, Python, Kotlin, Swift, Rust or Dart types, or a JSON Schema." },
]

/* ---------------- WORKING-TOOL CATALOG ---------------- */

export type ToolLink = { slug: string; name: string; description: string; category: string; href: string }

/**
 * Every working tool (generic + standalone) with its real URL.
 * Use this whenever a page links to tools, so only working tools are linked.
 */
export function liveToolLinks(): ToolLink[] {
  const toLink = (t: Tool | StandaloneTool): ToolLink => ({
    slug: t.slug,
    name: t.name,
    description: t.description,
    category: t.category,
    href: "href" in t ? t.href : `/tools/${t.slug}`,
  })
  return [...standaloneTools, ...tools].filter(isLive).map(toLink)
}

/**
 * URL of a category's listing page, or null when that page would not help
 * (no working generic tools there, so /tools/category/<id> is noindex).
 */
export function categoryHref(categoryId: string): string | null {
  return tools.some((t) => t.category === categoryId && isLive(t)) ? `/tools/category/${categoryId}` : null
}

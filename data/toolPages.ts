/**
 * Per-tool page content for /tools/<slug>. Every live tool needs an entry here:
 * without one it gets no page (see app/tools/[slug]/page.tsx).
 *
 * Rules for content (enforced in tests/unit/toolPages.test.ts):
 *  - Describe what the tool actually does (see lib/tools/*). No claims that
 *    are not implemented or tested. Unsure facts are marked TODO.
 *  - Every example output and every error with `verifyWith` is checked against
 *    the real engine, so the page can never show output the tool doesn't produce.
 *  - No sentence may appear on more than one tool page.
 *  - Limitations must be stated, not hidden.
 */

export type ToolFaq = { question: string; answer: string }

export type ToolExample = {
  title: string
  /** One or two sentences explaining what the example shows */
  note: string
  input: string
  /** Compare tools: the second (changed) input */
  input2?: string
  /** Exact output (or error message when `error` is true) of the action */
  output: string
  /** Label of the action used, when it is not the primary one */
  action?: string
  /** Tool options used, when not the defaults (mention them in `note`) */
  options?: Record<string, string | boolean>
  /** The output is the tool's error message */
  error?: boolean
  /**
   * The output can't be identical for every reader: "uuid" = random,
   * "local-time" = the Local time line depends on the viewer's time zone,
   * "next-runs" = the run times depend on today's date.
   * Tests then check the shape (uuid), every other line (local-time) or
   * everything above the "Next … runs" list (next-runs).
   */
  variable?: "uuid" | "local-time" | "next-runs"
}

export type ToolError = {
  /** The exact message the tool shows, or a short description of the symptom */
  message: string
  cause: string
  fix: string
  /** Input that makes the primary action fail with exactly `message` (checked by tests) */
  verifyWith?: string
  /** Compare tools: second input for `verifyWith` */
  verifyWith2?: string
}

export type ToolPageContent = {
  /** <title> (the site name is appended by the root layout) */
  title: string
  /** Visible H1 */
  h1: string
  metaDescription: string
  /** One-line summary under the H1 */
  intro: string
  /** What the tool does, in one or two short paragraphs */
  about?: string[]
  /** Ordered usage steps (3 to 5) */
  howTo: string[]
  /** What input is accepted and what output is produced */
  formats: string[]
  /** Honest limits of the implementation */
  limitations: string[]
  /** Exactly 2 worked examples */
  examples: ToolExample[]
  errors: ToolError[]
  /** Exactly 4 questions; FAQPage structured data mirrors them */
  faq: ToolFaq[]
  /** Related tool slugs to prefer (working tools only are shown) */
  related?: string[]
  /** Send GA4 `tool_used` events (slug + action only, never input) — see lib/analytics.ts */
  trackUsage?: boolean
}

export const toolPages: Record<string, ToolPageContent> = {
  /* ======================================================================
     JSON
     ====================================================================== */

  "json-formatter": {
    title: "JSON Formatter – Beautify and Indent JSON",
    h1: "JSON Formatter",
    metaDescription:
      "Format and beautify JSON with 2 spaces, 4 spaces or tabs. Syntax errors show the line and column, and a tree view lets you explore the result, all in your browser.",
    intro:
      "Turn compact or messy JSON into neatly indented text that is easy to read.",
    about: [
      "JSON from APIs and log files often arrives as one long line. This formatter parses it and writes it back with one key or item per line, indented by how deeply it is nested.",
      "The tree tab shows the same data as folding branches, so you can find one value in a large document and copy the path that leads to it.",
    ],
    howTo: [
      "Paste or type JSON into the input, upload a .json file, or press Load sample.",
      "Choose 2 spaces, 4 spaces or a tab under Indent, then press Format JSON (or Ctrl+Enter).",
      "If the JSON has a mistake, read the line and column in the message and press Go to line to jump there.",
      "Open the Tree tab to fold large documents, see how many items each array holds, and click a node to copy its path.",
      "Copy or download the result from the output panel.",
    ],
    formats: [
      "Input: standard JSON (RFC 8259): objects, arrays, strings, numbers, true, false and null. Any Unicode text, including emoji.",
      "Output: JSON indented with 2 spaces by default, or 4 spaces or tabs. Keys keep their order, except that whole-number keys such as \"10\" move to the front of their object.",
      "Files: .json or plain-text files up to 5 MB.",
    ],
    limitations: [
      "Strict JSON only: comments, trailing commas, single-quoted strings and unquoted keys (JSON5/JSONC) are reported as errors.",
      "Numbers beyond JavaScript's safe integer range (above 9007199254740991) lose precision when formatted, e.g. 9007199254740993 becomes 9007199254740992. Keep such IDs as strings.",
      "If an object repeats a key, only the last value is kept in the output.",
      "Escapes and number spellings are normalized on output: \\u00fc is written as ü, \\/ as /, and 1.50 as 1.5.",
      "The error messages quoted on this page are the wording of Chrome and Edge; Firefox and Safari phrase the same problem differently, but the line and column are always included.",
    ],
    examples: [
      {
        title: "Indenting a compact API response",
        note: "Each nested object and array gets its own indentation level, which makes it obvious that count belongs to stock and not to the top-level object.",
        input: '{"id":7,"tags":["new","sale"],"stock":{"warehouse":"B2","count":0}}',
        output: '{\n  "id": 7,\n  "tags": [\n    "new",\n    "sale"\n  ],\n  "stock": {\n    "warehouse": "B2",\n    "count": 0\n  }\n}',
      },
      {
        title: "Escaped characters come out readable",
        note: "Unicode escapes are written as the characters they stand for, and the optional escape \\/ becomes a plain slash. The parsed values are identical before and after.",
        input: '{"city":"Z\\u00fcrich","emoji":"\\u2705","path":"a\\/b"}',
        output: '{\n  "city": "Zürich",\n  "emoji": "✅",\n  "path": "a/b"\n}',
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Expected double-quoted property name in JSON at position 15 (line 1 column 16)",
        cause: 'A trailing comma after the last property, as in {"name": "Ada",}, makes the parser expect another key.',
        fix: "Delete the comma before the closing brace or bracket.",
        verifyWith: '{"name": "Ada",}',
      },
      {
        message: "Invalid JSON: Expected property name or '}' in JSON at position 1 (line 1 column 2)",
        cause: "Keys or strings are wrapped in single quotes, which is how Python dictionaries and JavaScript object literals are often printed.",
        fix: "Replace every single quote around keys and strings with a double quote; in Python, json.dumps() produces valid JSON directly.",
        verifyWith: "{'name': 'Ada'}",
      },
      {
        message: "Invalid JSON: Bad control character in string literal in JSON at position 15 (line 1 column 16)",
        cause: "A real line break or tab sits inside a string value, which often happens when multi-line text is pasted into JSON by hand.",
        fix: "Write the line break as \\n and a tab as \\t inside the quotes.",
        verifyWith: '{"note":"line 1\nline 2"}',
      },
    ],
    faq: [
      {
        question: "Why do I get “Unexpected token” or “Expected property name”?",
        answer:
          "The input is not valid JSON at the reported line and column. The most common causes are a trailing comma after the last item, single quotes instead of double quotes, unquoted keys, or comments, none of which JSON allows.",
      },
      {
        question: "Does formatting change my data?",
        answer:
          "The values stay the same, but their spelling can change: whitespace is replaced, numbers are written in their shortest form and escapes become real characters. Two cases do change values, as listed under limitations: integers larger than 9007199254740991 lose precision, and duplicate keys keep only the last value.",
      },
      {
        question: "Is my JSON uploaded anywhere?",
        answer:
          "The formatting itself happens in your browser with JavaScript's built-in JSON parser and does not upload your text. Inputs you format are listed under Recent in this browser, up to 200 KB each, unless you switch that off. A share link you create contains the JSON, so anyone who has the link can read it.",
      },
      {
        question: "What is the difference between formatting and minifying?",
        answer:
          "Formatting adds line breaks and indentation so people can read the structure. Minifying removes them again to save space; the JSON Minifier on this site does that.",
      },
    ],
    related: ["json-validator", "json-minify", "base64-encoder", "jwt-decoder", "url-encoder"],
    trackUsage: true, // first tool reporting GA4 tool_used events
  },

  "json-validator": {
    title: "JSON Validator – Find Errors by Line and Column",
    h1: "JSON Validator",
    metaDescription:
      "Check whether JSON is valid and find the exact line and column of the first syntax error. Valid input gets a summary of its top-level value. Runs entirely in your browser.",
    intro:
      "Paste JSON to find out whether it parses and, if it does not, exactly where it breaks.",
    about: [
      "This validator answers one question: will a strict JSON parser accept this text? It either confirms that the document is valid and says what its top-level value is, or stops at the first character that breaks the rules.",
      "For invalid input, the result shows the line, the column and the text around the mistake.",
    ],
    howTo: [
      "Paste the JSON you want to check, upload a .json file, or press Load sample to try a known-good document.",
      "Press Validate JSON (or Ctrl+Enter); this button never modifies the input.",
      "If the result says Invalid JSON, press Go to line, fix the character there and validate again, because only the first error is reported.",
      "Once the document is valid, open the Tree tab to check that every value sits where you expected.",
    ],
    formats: [
      "Checks against strict JSON as defined in RFC 8259 and ECMA-404, the same grammar that JSON.parse and most API servers use.",
      "A valid result names the top-level value, for example an object with 3 keys or an array with 12 items.",
      "Any top-level value counts as valid, including a bare string, number, true, false or null.",
      "Uploads: .json or text files of at most 5 MB.",
    ],
    limitations: [
      "Only the first syntax error is reported, so a document with several mistakes needs several rounds.",
      "This is a syntax check, not JSON Schema validation: required fields, types and allowed values are not checked.",
      "Duplicate keys pass without a warning, because JSON.parse accepts them and silently keeps the last value.",
      "Error wording comes from your browser's parser, so Firefox and Safari describe a mistake in other words than the Chrome wording shown in the examples.",
    ],
    examples: [
      {
        title: "A valid array of order lines",
        note: "The summary counts only the top level, so the two objects inside the array are reported as 2 items however many keys each one has.",
        input: '[{"sku":"A1","qty":2},{"sku":"B4","qty":1}]',
        output: "✓ Valid JSON — an array with 2 items.",
      },
      {
        title: "A missing comma between properties",
        note: 'The error points to line 4, column 3, where the parser met "host" while still expecting a comma or a closing brace after true on the line above.',
        input: '{\n  "port": 8080,\n  "debug": true\n  "host": "localhost"\n}',
        output: "Invalid JSON: Expected ',' or '}' after property value in JSON at position 36 (line 4 column 3)",
        error: true,
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Unexpected non-whitespace character after JSON at position 15 (line 1 column 16)",
        cause: "Something follows the end of a complete JSON value, here a // comment after the closing brace.",
        fix: "Remove comments and trailing text; JSON has no comment syntax, so notes have to live in a separate field or file.",
        verifyWith: '{"retries": 3} // max',
      },
      {
        message: "Invalid JSON: Bad escaped character in JSON at position 13 (line 1 column 14)",
        cause: "A lone backslash inside a string, as in a Windows path like C:\\Users\\ada written with single backslashes.",
        fix: "Double every backslash (C:\\\\Users\\\\ada) or use forward slashes, which Windows accepts in most places.",
        verifyWith: '{"path": "C:\\Users\\ada"}',
      },
      {
        message: "Enter some JSON first.",
        cause: "The input is empty or contains only spaces and line breaks.",
        fix: "Paste or upload the document again; an empty file loads as an empty input.",
        verifyWith: "   ",
      },
    ],
    faq: [
      {
        question: "Is a single string or number valid JSON?",
        answer:
          'Yes, under RFC 8259 any JSON value can stand alone, so "hello", 42 and null are all valid documents. Some older parsers required an object or array at the top, which is why you may see this disputed.',
      },
      {
        question: "Does this validate against a JSON Schema?",
        answer:
          "It does not. The check stops at syntax; to test that fields exist or have the right types you need a JSON Schema validator and a schema for your data.",
      },
      {
        question: "Why does the error point after the real mistake?",
        answer:
          "The parser reports the first character it cannot accept, which can come later than the actual cause. A missing comma at the end of line 3 is reported at the start of line 4, so check the line before the reported position too.",
      },
      {
        question: "Why is my JSON valid here but rejected by my application?",
        answer:
          "Applications often add rules on top of JSON: a required root object, a maximum size, specific fields, or integer IDs larger than JavaScript can hold. Valid syntax is necessary but not always sufficient for a particular API.",
      },
    ],
    related: ["json-formatter", "json-minify", "xml-minify", "jwt-decoder"],
  },

  "json-minify": {
    title: "JSON Minifier – Remove Whitespace from JSON",
    h1: "JSON Minifier",
    metaDescription:
      "Minify JSON to a single line by removing indentation and line breaks. Shows the bytes saved, reports invalid JSON with line and column, and runs in your browser.",
    intro: "Collapse formatted JSON into one compact line for payloads, environment variables or test fixtures.",
    about: [
      "Spaces and line breaks between JSON tokens help people but mean nothing to a parser. The minifier drops them and returns the same data on one line.",
      "To get a readable layout back later, paste the result into the JSON Formatter. The original spacing itself is not kept.",
    ],
    howTo: [
      "Paste indented JSON, upload a .json file, or press Load sample.",
      "Press Minify JSON (or Ctrl+Enter) to strip every space and line break that sits outside a string.",
      "Check the message above the editors for the size before and after.",
      "Copy the single-line result, or download it as a .json file.",
    ],
    formats: [
      "Input: any valid JSON text, however it is indented.",
      "Output: one line with no spaces between tokens, while spaces inside string values are kept.",
      "Array items and ordinary keys stay in input order; whole-number keys such as \"2\" are moved to the front of their object.",
      "Upload limit: 5 MB per JSON or plain-text file.",
    ],
    limitations: [
      "The input is parsed and serialized again, so numbers are rewritten in JavaScript's shortest form, for example 1e3 becomes 1000.",
      "Integers larger than 9007199254740991 are rounded, as the 20-digit number in the second example shows.",
      "JSON Lines (NDJSON) files with one object per line are not supported as a whole; minify each line separately.",
      "Minifying is not compression: for transfer, gzip or Brotli on the server saves far more than removing whitespace.",
    ],
    examples: [
      {
        title: "Turning a config file into one line",
        note: "The 8-line document becomes a single line that can go into an environment variable or a curl command without worrying about line breaks.",
        input: '{\n  "name": "web",\n  "replicas": 3,\n  "ports": [80, 443],\n  "env": {\n    "LOG_LEVEL": "info"\n  }\n}',
        output: '{"name":"web","replicas":3,"ports":[80,443],"env":{"LOG_LEVEL":"info"}}',
      },
      {
        title: "How number formatting changes",
        note: "1.50 and 1e3 keep their values but are written differently, while the 20-digit integer is rounded because it exceeds the largest integer JavaScript stores exactly. Quote such numbers if every digit matters.",
        input: '{ "price": 1.50, "ratio": 1e3, "big": 12345678901234567890 }',
        output: '{"price":1.5,"ratio":1000,"big":12345678901234567000}',
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Unexpected non-whitespace character after JSON at position 8 (line 2 column 1)",
        cause: "The input holds several JSON documents, one per line, as in a JSON Lines or log file.",
        fix: "Minify one line at a time, or wrap the objects in [ ] with commas between them to make a single array.",
        verifyWith: '{"a":1}\n{"a":2}',
      },
      {
        message: "Invalid JSON: Unexpected token ']' (line 1 column 10)",
        cause: "A comma right before the closing bracket of an array.",
        fix: "Remove the last comma, since JSON allows commas only between items.",
        verifyWith: "[1, 2, 3,]",
      },
      {
        message: "Invalid JSON: Unexpected token 'N' (line 1 column 11)",
        cause: "NaN, Infinity and undefined are JavaScript values with no JSON equivalent, and they appear when an object is printed rather than serialized.",
        fix: "Replace them with null or a string, or produce the JSON with JSON.stringify(), which writes null for NaN and Infinity.",
        verifyWith: '{"ratio": NaN}',
      },
    ],
    faq: [
      {
        question: "How much smaller does minified JSON get?",
        answer:
          "Savings depend entirely on the indentation that was there. Tab- or 4-space-indented files with deep nesting shrink the most, while JSON that was already compact barely changes.",
      },
      {
        question: "Is minified JSON still valid JSON?",
        answer:
          "Yes, whitespace between tokens is optional in JSON, so the one-line output parses to the same structure in any language.",
      },
      {
        question: "Can I minify JSON that contains comments?",
        answer:
          "Comments are not part of JSON, so input containing // or /* */ is reported as invalid instead of being stripped. Remove the comments first, or have the tool that wrote them export plain JSON.",
      },
      {
        question: "Should I minify JSON before sending it from my API?",
        answer:
          "Most frameworks already serialize without indentation, and HTTP compression removes most of the remaining redundancy. Minifying matters more for JSON stored where size is limited, such as cookies or URL parameters.",
      },
    ],
    related: ["json-formatter", "json-validator", "css-minify", "html-minify"],
  },

  /* ======================================================================
     ENCODING
     ====================================================================== */

  "base64-encoder": {
    title: "Base64 Encoder – UTF-8 Text and Emoji to Base64",
    h1: "Base64 Encoder",
    metaDescription:
      "Encode text to standard Base64 using UTF-8, so accented letters, Hindi and emoji work. Output is padded and unwrapped. Free, and the text stays in your browser.",
    intro: "Type or paste text to get its Base64 form, with every character converted to UTF-8 bytes first.",
    howTo: [
      "Type or paste the text, upload a .txt file, or press Load example to try a sentence in mixed scripts.",
      "Press Encode (or Ctrl+Enter); the result is one unbroken line, ending in = or == padding where needed.",
      "Copy the Base64 or download it, for example to paste into a config file, a data URI or an Authorization header.",
      "To reverse the process, paste Base64 into the input and press Decode.",
    ],
    formats: [
      "Input: any text, converted to UTF-8 bytes before encoding, which matches the base64 command on Linux and macOS for UTF-8 files.",
      "Output: the standard Base64 alphabet from RFC 4648 (A–Z, a–z, 0–9, + and /) with = padding and no line breaks.",
      "Uploaded files are read as text, up to 5 MB.",
    ],
    limitations: [
      "Binary files such as images or PDFs cannot be encoded correctly, because uploads are read as text and invalid byte sequences are replaced.",
      "There is no URL-safe output option; to make one, replace + with -, / with _ and drop the trailing = signs.",
      "Line breaks in the input are encoded too, including a final newline that is easy to miss.",
      "Output is never wrapped at 76 characters, so systems that require MIME line lengths need the breaks added separately.",
    ],
    examples: [
      {
        title: "Credentials for an HTTP Basic Authorization header",
        note: "Basic authentication sends Base64 of username:password, so the header becomes Authorization: Basic dXNlcjpwQHNz. The encoding only avoids special characters; it hides nothing.",
        input: "user:p@ss",
        output: "dXNlcjpwQHNz",
      },
      {
        title: "Accented letters and an emoji",
        note: "The 12 characters become 17 UTF-8 bytes, because ï and é take 2 bytes each and the tea emoji takes 4, and 17 bytes need 24 Base64 characters.",
        input: "naïve café 🍵",
        output: "bmHDr3ZlIGNhZsOpIPCfjbU=",
      },
    ],
    errors: [
      {
        message: "The result differs from another tool's in the last few characters",
        cause: "The input ends with a line break that the other tool did not include: Hello encodes to SGVsbG8= but Hello followed by a newline encodes to SGVsbG8K. Shell commands such as echo add that newline.",
        fix: "Delete the trailing line break here, or use echo -n or printf on the command line so both sides encode the same bytes.",
      },
      {
        message: "Accented letters show up as Ã© in the program that decodes the Base64",
        cause: "This tool encodes UTF-8, and the receiving program interprets the bytes as Latin-1 or Windows-1252.",
        fix: "Tell the receiving program to decode the bytes as UTF-8, because the Base64 itself is correct.",
      },
      {
        message: "An uploaded image or PDF gives Base64 that does not open",
        cause: "Files are read as text, so bytes that are not valid UTF-8 are replaced before encoding and the original file cannot be rebuilt.",
        fix: "For anything that is not plain text, use a tool that reads raw bytes, such as the base64 command on Linux and macOS.",
      },
    ],
    faq: [
      {
        question: "Why is the Base64 longer than my text?",
        answer:
          "Every 3 bytes of input become 4 output characters, so Base64 is about a third larger than the UTF-8 bytes it encodes. Non-Latin scripts grow more relative to their character count, because each of their characters already takes 2 to 4 bytes.",
      },
      {
        question: "Is it safe to put passwords or API keys in Base64?",
        answer:
          "Only if they are protected some other way, such as HTTPS. Base64 is a reversible format, not a cipher, and anyone who sees the string can recover the secret instantly.",
      },
      {
        question: "Which Base64 variant does this produce?",
        answer:
          "Standard Base64 from RFC 4648, section 4, with padding. URL-safe Base64 (section 5) and MIME line wrapping are not produced, but the Base64 Decoder on this site reads both alphabets.",
      },
      {
        question: "Does the text I encode leave my computer?",
        answer:
          "It stays in this browser tab. The conversion uses the browser's built-in TextEncoder and btoa functions, and the page makes no network request with your input.",
      },
    ],
    related: ["base64-decoder", "url-encoder", "jwt-decoder", "json-formatter"],
  },

  "base64-decoder": {
    title: "Base64 Decoder – Standard and URL-Safe to Text",
    h1: "Base64 Decoder",
    metaDescription:
      "Decode Base64 back to readable UTF-8 text in your browser. Accepts standard and URL-safe alphabets, missing padding and line breaks, and tells you when the data is binary rather than text.",
    intro: "Paste a Base64 string to recover the text it encodes, including accented letters, Hindi script and emoji.",
    howTo: [
      "Paste the Base64 string into the input box, upload a .txt file that contains it, or press Load example.",
      "Press Decode (or Ctrl+Enter). Spaces and line breaks inside the string are skipped, so Base64 that was wrapped across several lines can be pasted unchanged.",
      "Read the decoded text in the output panel, then copy it or save it as a .txt file.",
      "To check a round trip, put plain text in the input and press Encode, which gives standard Base64 with = padding.",
    ],
    formats: [
      "Input: the standard alphabet (A–Z, a–z, 0–9, + and /) and the URL-safe alphabet (- and _ instead of + and /), with or without = padding.",
      "Output: the decoded bytes shown as UTF-8 text.",
      "Files: plain-text files up to 5 MB, read as text.",
    ],
    limitations: [
      "Decoded bytes are always read as UTF-8. Text saved as Windows-1252 with accented letters is reported as non-text, and UTF-16 text shows up with invisible NUL characters between letters.",
      "Images, PDFs and archives can't be previewed or saved as files. Download saves only the text output.",
      "Data URIs must have everything up to and including base64, removed first.",
      "The whole string is decoded at once in your browser, so input of several megabytes may take a moment.",
    ],
    examples: [
      {
        title: "A JSON payload",
        note: 'Base64 that begins with eyJ is almost always JSON, because {" encodes to those three characters.',
        input: "eyJ1c2VyIjoiYWRhIiwicm9sZSI6ImFkbWluIn0=",
        output: '{"user":"ada","role":"admin"}',
      },
      {
        title: "URL-safe Base64 with the padding removed",
        note: "The _ stands in for /, and the two missing = characters are added back before decoding.",
        input: "R3LDvMOfZSBhdXMgS8O2bG4_IOKckw",
        output: "Grüße aus Köln? ✓",
      },
    ],
    errors: [
      {
        message:
          "This is not valid Base64. Base64 may only contain A–Z, a–z, 0–9, + and / (or - and _ for URL-safe Base64), optionally ending with = padding.",
        cause: "A character outside the alphabet, such as the @ in SGVsbG8@d29ybGQ=, text after the = padding, or a data:text/plain;base64, prefix copied from a data URI.",
        fix: "Delete the stray characters or the prefix. If the string still fails, check whether it was cut off, because a length that leaves one character over (such as A on its own) can't be valid Base64.",
        verifyWith: "SGVsbG8@d29ybGQ=",
      },
      {
        message:
          "The Base64 is valid, but the decoded 8 bytes are not UTF-8 text (it is probably binary data such as an image or archive).",
        cause: "The input decodes to binary data, not text. For example, iVBORw0KGgo= is the 8-byte signature at the start of every PNG file.",
        fix: "Decode binary files with a tool that saves raw bytes. This page only shows text.",
        verifyWith: "iVBORw0KGgo=",
      },
      {
        message: "The output is another Base64 string.",
        cause: "The data was encoded twice.",
        fix: "Copy the output into the input and press Decode again.",
      },
    ],
    faq: [
      {
        question: "Is Base64 a form of encryption?",
        answer:
          "No. Base64 has no key, so anyone with the string can reverse it in one step. Treat a Base64 secret as unprotected. Decoding on this page happens on your device, and the string is not uploaded.",
      },
      {
        question: "What is the difference between standard and URL-safe Base64?",
        answer:
          "URL-safe Base64 replaces + with - and / with _, so the string can sit in a URL or file name without escaping. It often drops the trailing = as well. This decoder accepts either form, even both mixed in one string.",
      },
      {
        question: "Why do some Base64 strings end in = or ==?",
        answer:
          "Base64 writes every 3 bytes as 4 characters. When the data doesn't divide evenly, = fills out the last group: one = means it held 2 bytes, two mean it held 1. The padding is optional here, and missing padding is added for you.",
      },
      {
        question: "Can I decode a Base64 image with this tool?",
        answer:
          "No. Image data isn't text, so you get the binary-data message with the byte count instead of output. It still confirms the Base64 is well-formed.",
      },
    ],
    related: ["base64-encoder", "jwt-decoder", "url-decoder", "json-formatter"],
  },

  "url-encoder": {
    title: "URL Encoder – Percent-Encode Text and URLs",
    h1: "URL Encoder",
    metaDescription:
      "Percent-encode a query value, a whole URL, or form data. UTF-8 aware, so é becomes %C3%A9 and emoji work. Three modes, all running in your browser.",
    intro:
      "Make text safe to put in a URL, either as a single value, as a complete address, or as HTML form data.",
    howTo: [
      "Paste the text to encode, or press Load example to try a value with spaces, an ampersand and an accent.",
      "Press Encode (or Ctrl+Enter) for a single value such as a query parameter or a path segment.",
      "Press Encode full URL instead when the input is a complete address whose : / ? & = and # must stay as they are.",
      "Press Encode form (+ for spaces) for application/x-www-form-urlencoded data, the format browsers use when submitting HTML forms.",
      "Copy the result, or press Decode to reverse a percent-encoded value in the input.",
    ],
    formats: [
      "Encode: everything except A–Z, a–z, 0–9 and - _ . ! ~ * ' ( ) is escaped, like JavaScript's encodeURIComponent.",
      "Encode full URL: additionally keeps ; , / ? : @ & = + $ and # unescaped, like encodeURI, so the URL keeps its structure.",
      "Encode form: like Encode, but spaces become + and ! ' ( ) ~ are escaped too, matching URLSearchParams.",
      "Characters are converted to UTF-8 bytes first, so é becomes %C3%A9 and 😀 becomes %F0%9F%98%80.",
    ],
    limitations: [
      "Encode full URL cannot tell which parts are already encoded and escapes every % sign, so a%20b becomes a%2520b.",
      "Non-ASCII domain names are percent-encoded rather than converted to Punycode (xn--…), so encode only the path and query of such URLs.",
      "Text containing a broken emoji (an unpaired UTF-16 surrogate) cannot be encoded and is reported as an error.",
      "The whole input box is encoded with the mode you choose; the tool does not detect which part of a URL you meant.",
    ],
    examples: [
      {
        title: "A search term as a query value",
        note: "The ampersand, slash and percent sign would otherwise be read as URL syntax; escaped as %26, %2F and %25 they stay part of the value.",
        input: "Tom & Jerry/50% off",
        output: "Tom%20%26%20Jerry%2F50%25%20off",
      },
      {
        title: "Encoding a complete URL",
        note: "The scheme, slashes, ? and & survive, while the spaces and accented letters in the search term are escaped, so the link can be pasted anywhere.",
        input: "https://example.com/search?q=crème brûlée&page=2",
        output: "https://example.com/search?q=cr%C3%A8me%20br%C3%BBl%C3%A9e&page=2",
        action: "Encode full URL",
      },
    ],
    errors: [
      {
        message: "The text contains an invalid Unicode character (an unpaired surrogate), which cannot be URL-encoded.",
        cause: "Half of an emoji or another character outside the Basic Multilingual Plane, usually left behind when text was cut at a fixed length.",
        fix: "Delete the broken character at the start or end of the text, or paste it again from the original.",
        verifyWith: "\ud83d",
      },
      {
        message: "The whole URL came out as https%3A%2F%2F…",
        cause: "Encode treats the input as one value and escapes : and / as well.",
        fix: "Use Encode full URL for complete addresses, and Encode only for the individual values you insert into one.",
      },
      {
        message: "The server receives a literal %20 or %2520",
        cause: "The value was encoded twice, once here and once by a library or framework that encodes query parameters automatically.",
        fix: "Pass the raw text to libraries such as URLSearchParams or axios params and let them encode it once.",
      },
    ],
    faq: [
      {
        question: "When should I use Encode instead of Encode full URL?",
        answer:
          "Use Encode for anything that goes inside a URL, such as one query value or one path segment, because it escapes & = / ? that would otherwise end the value early. Use Encode full URL only on an address that is already assembled.",
      },
      {
        question: "Should spaces be %20 or +?",
        answer:
          "Both mean a space in a query string submitted by a form, but only %20 is a space everywhere else in a URL. Encode writes %20, and Encode form writes + for form bodies and query strings built like HTML forms.",
      },
      {
        question: "Why is é encoded as two escapes?",
        answer:
          "URLs carry bytes, and é is two bytes in UTF-8 (C3 A9), so it becomes %C3%A9. Old systems that used Latin-1 encoded it as %E9, which modern servers usually reject or misread.",
      },
      {
        question: "Which characters never need encoding?",
        answer:
          "Letters, digits and - . _ ~ are unreserved in RFC 3986 and mean the same encoded or not. Encode also leaves ! * ' ( ) alone, as encodeURIComponent always has, although RFC 3986 reserves them.",
      },
    ],
    related: ["url-decoder", "base64-encoder", "json-minify", "jwt-decoder"],
  },

  "url-decoder": {
    title: "URL Decoder – Decode %20 and Percent-Escapes",
    h1: "URL Decoder",
    metaDescription:
      "Decode percent-encoded URLs and query strings back to readable UTF-8 text, with an option to read + as a space and clear errors for broken escapes. Nothing you paste is uploaded.",
    intro: "Paste a percent-encoded value or URL to read it as plain text, including accented letters and emoji.",
    howTo: [
      "Paste the encoded text, for example a query string copied from the address bar or a server log, or press Load example.",
      "Press Decode (or Ctrl+Enter) to turn every %XX escape back into the character it stands for.",
      "If the text came from an HTML form or uses + between words, press Decode form (+ as space) instead.",
      "If the output still contains escapes such as %20, the value was encoded twice; copy the output into the input and decode again.",
    ],
    formats: [
      "Input: any text with %XX escapes, where XX is two hexadecimal digits in upper or lower case.",
      "Escapes are read as UTF-8 bytes, so %C3%A9 becomes é and %F0%9F%9A%80 becomes 🚀.",
      "Decode leaves + unchanged, while Decode form turns each + into a space before decoding.",
      "Characters that were never encoded pass through as they are.",
    ],
    limitations: [
      "Each press decodes one level only, so double-encoded text needs two passes.",
      "Decoding a full URL can turn %26 or %3D inside a value into & or =, which changes how the query string reads.",
      "Bytes from legacy encodings, such as %E9 for é in Latin-1, are rejected because they are not valid UTF-8.",
      "Text files up to 5 MB can be loaded with Upload file.",
    ],
    examples: [
      {
        title: "A percent-encoded phrase",
        note: "%C3%A9 is the two-byte UTF-8 form of é, %20 is a space and %3F is a question mark.",
        input: "caf%C3%A9%20au%20lait%3F",
        output: "café au lait?",
      },
      {
        title: "A query string from an HTML form",
        note: "Forms send spaces as +, so the form decoder turns them back into spaces. The decoded %26 now looks like a parameter separator, which is why values are best decoded one at a time.",
        input: "q=red+shoes+%26+socks&size=42",
        output: "q=red shoes & socks&size=42",
        action: "Decode form (+ as space)",
      },
    ],
    errors: [
      {
        message:
          'Malformed escape "%" at position 4: "%" must be followed by two hexadecimal digits (for a literal percent sign, use %25).',
        cause: "A percent sign that does not start an escape, such as 100% in a campaign name.",
        fix: "Replace the bare % with %25 if the text is meant to be decoded, or leave the text alone if it was never encoded.",
        verifyWith: "100%",
      },
      {
        message:
          "The percent-encoded bytes do not form valid UTF-8 text (for example, an incomplete multi-byte sequence such as %E0%A4 without its final byte).",
        cause: "The text was cut in the middle of a multi-byte character, or it was encoded with a legacy character set like Latin-1.",
        fix: "Copy the complete value again; if it comes from an old system, convert it to UTF-8 at the source.",
        verifyWith: "%E0%A4",
      },
      {
        message: "Plus signs stay in the output",
        cause: "Decode follows RFC 3986, where + is an ordinary character, so q=red+shoes is returned unchanged.",
        fix: "Use Decode form (+ as space) for query strings and form bodies.",
      },
    ],
    faq: [
      {
        question: "Why does %2541 decode to %41 and not A?",
        answer:
          "%25 is the escape for the percent sign itself, so one pass produces %41 and a second pass turns that into A. Escapes left in the output are the typical sign of double encoding.",
      },
      {
        question: "Is + a space or a plus sign?",
        answer:
          "In a query string produced by an HTML form, + means a space and a real plus sign is sent as %2B. In paths and in values encoded with encodeURIComponent, + is a literal plus, which is why there are two decode buttons.",
      },
      {
        question: "Can I decode a whole URL at once?",
        answer:
          "For reading it, yes. For processing, split the URL into its parameters first and decode each value, because escaped & = and ? inside values look like URL syntax once decoded.",
      },
      {
        question: "Is the URL I paste sent anywhere?",
        answer:
          "Decoding uses the browser's decodeURIComponent function inside this page, so URLs containing tokens or personal data are never sent to a server. Your last decoded inputs are listed under Recent in this browser only; tick Don't save on this tool to stop that.",
      },
    ],
    related: ["url-encoder", "base64-decoder", "jwt-decoder", "json-formatter"],
  },

  /* ======================================================================
     DEVELOPER UTILITIES
     ====================================================================== */

  "uuid-generator": {
    title: "UUID v4 Generator – Up to 1,000 at Once",
    h1: "UUID Generator",
    metaDescription:
      "Generate random version 4 UUIDs with the browser's cryptographic random generator. Create 1 to 1,000 at a time, one per line, ready to copy or download.",
    intro: "Generate random version 4 UUIDs for database keys, test data or request IDs, from one to a thousand at a time.",
    howTo: [
      "Enter how many UUIDs you need, from 1 to 1000; an empty box generates one.",
      "Press Generate (or Ctrl+Enter), and press it again whenever you want a fresh batch.",
      "Copy the list, or download it as a .txt file with one UUID per line.",
    ],
    formats: [
      "Input: a whole number from 1 to 1000, or nothing.",
      "Output: UUIDs in the 8-4-4-4-12 hexadecimal form, one per line, in lowercase unless Uppercase is ticked.",
      "Every UUID is version 4 with the RFC 9562 variant (formerly RFC 4122), so the third group starts with 4 and the fourth with 8, 9, a or b.",
    ],
    limitations: [
      "Only version 4 (random) UUIDs are generated; time-ordered version 7 and name-based versions 3 and 5 are not available.",
      "Output is always hyphenated; uppercase is an option, but braces and a urn:uuid: prefix are not.",
      "Version 4 UUIDs are random, so they do not sort by creation time and can fragment B-tree indexes when used as primary keys.",
      "Batches larger than 1000 have to be generated in several runs.",
    ],
    examples: [
      {
        title: "Three IDs for seed data",
        note: "Your UUIDs will be different on every run. Each line is independent, so the list can go straight into a SQL INSERT statement or a fixture file.",
        input: "3",
        output: "d6a32f48-838b-4d40-a504-386985e9980d\n25a42ca9-e2f8-480e-b32c-0a8c76c221e2\ndcc51d9f-bcdf-46c0-8b9f-428d58701651",
        variable: "uuid",
      },
      {
        title: "Asking for too many",
        note: "Counts outside 1 to 1000 are refused rather than silently capped, so you always get exactly the number you asked for.",
        input: "1001",
        output: "Enter how many UUIDs to generate: a whole number from 1 to 1000 (leave empty for 1).",
        error: true,
      },
    ],
    errors: [
      {
        message: "Enter how many UUIDs to generate: a whole number from 1 to 1000 (leave empty for 1).",
        cause: "The count is a decimal, a word, a negative number or more than 1000.",
        fix: "Type a plain whole number such as 25, without separators or units.",
        verifyWith: "2.5",
      },
      {
        message: "Pressing Generate does nothing",
        cause:
          "The browser lacks crypto.randomUUID, which arrived in Chrome 92, Firefox 95 and Safari 15.4, so older versions cannot generate UUIDs here.", // TODO: confirm minimum versions on MDN before publishing
        fix: "Update the browser, or open the page in a current version of any major browser.",
      },
    ],
    faq: [
      {
        question: "Can two generated UUIDs ever be the same?",
        answer:
          "In theory, but not in practice: a version 4 UUID has 122 random bits, so you would need to generate about 2.7 quintillion of them for a 50% chance of a single duplicate.",
      },
      {
        question: "Are these UUIDs secure enough for tokens?",
        answer:
          "They come from crypto.randomUUID, which uses the browser's cryptographically secure generator, so they are unpredictable. Still, a dedicated token with more entropy is the better choice for secrets such as password-reset links.",
      },
      {
        question: "What is the difference between a UUID and a GUID?",
        answer:
          "GUID is Microsoft's name for the same 128-bit format. Windows tools often print GUIDs in uppercase and inside braces, which is only a difference in formatting.",
      },
      {
        question: "Should I use version 4 or version 7 for database keys?",
        answer:
          "Version 7 starts with a timestamp, so new keys sort after old ones and insert into indexes more efficiently. Version 4 reveals nothing about when it was created; choose it when that matters more than index locality.",
      },
    ],
    related: ["timestamp-converter", "jwt-decoder", "base64-encoder", "json-formatter"],
  },

  "jwt-decoder": {
    title: "JWT Decoder – Read Token Header and Payload",
    h1: "JWT Decoder",
    metaDescription:
      "Decode a JSON Web Token to read its header and payload claims, with exp, iat and nbf shown as dates and an expiry check. Does not verify signatures; runs in your browser.",
    intro: "Paste a JWT to see the JSON inside its header and payload, and when it was issued and expires.",
    howTo: [
      "Paste the token, with or without the Bearer prefix copied from an Authorization header.",
      "Press Decode (or Ctrl+Enter) to see the header and payload as indented JSON.",
      "Check the dates at the end of the output: exp, iat and nbf are converted from Unix seconds to UTC, and exp is compared with your device's clock.",
      "Copy the decoded JSON when you need to compare claims between two tokens.",
    ],
    formats: [
      "Input: a compact JWS token, three Base64URL segments separated by dots.",
      "A leading Bearer prefix and surrounding whitespace are removed automatically.",
      "Output: header and payload as JSON, followed by the time claims as ISO 8601 dates in UTC.",
    ],
    limitations: [
      "The signature is never checked, so the output does not prove who issued the token or that it was not altered.",
      "Encrypted tokens (JWE, with five segments) cannot be read without the decryption key.",
      "The expired label uses this device's clock, which may differ from the server's clock.",
      "Claims other than exp, iat and nbf are shown as raw values without interpretation.",
    ],
    examples: [
      {
        title: "An expired access token",
        note: "The exp claim, 1700003600, is one hour after iat and lies in the past, so the token is marked expired and an API checking exp would refuse it.",
        input:
          "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzg4MTIiLCJyb2xlIjoiZWRpdG9yIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE3MDAwMDM2MDB9.c2lnbmF0dXJl",
        output:
          '// Header\n{\n  "alg": "HS256",\n  "typ": "JWT"\n}\n\n// Payload\n{\n  "sub": "user_8812",\n  "role": "editor",\n  "iat": 1700000000,\n  "exp": 1700003600\n}\n\n// Expires (exp): 2023-11-14T23:13:20.000Z  (expired)\n// Issued at (iat): 2023-11-14T22:13:20.000Z\n\n// Signature: not verified. Decoding does not prove the token is authentic.',
      },
      {
        title: "An encrypted token",
        note: "Five segments means the payload is encrypted with JWE rather than just signed, so the claims cannot be shown without the recipient's key.",
        input: "eyJhbGciOiJSU0EtT0FFUCIsImVuYyI6IkEyNTZHQ00ifQ.a.b.c.d",
        output:
          "A JWT has 3 parts separated by dots (header.payload.signature); this has 5. Five parts means an encrypted JWE, which cannot be decoded without the key.",
        error: true,
      },
    ],
    errors: [
      {
        message: "A JWT has 3 parts separated by dots (header.payload.signature); this has 2.",
        cause: "The token was cut off when copied, often at a line break in a log or terminal.",
        fix: "Copy the token again in one piece, making sure the last segment after the second dot is included.",
        verifyWith: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0",
      },
      {
        message: "The payload does not decode to JSON.",
        cause: "The middle segment is valid Base64URL but holds something other than JSON, which happens with opaque tokens that only look like JWTs.",
        fix: "Check whether your provider issues opaque access tokens; those can only be inspected through its token introspection endpoint.",
        verifyWith: "eyJhbGciOiJIUzI1NiJ9.bm90IGpzb24.sig",
      },
      {
        message: "The header is not valid Base64URL.",
        cause: "The first segment contains characters outside the Base64URL alphabet, often a quote or comma picked up from surrounding JSON or code.",
        fix: "Remove quotes and punctuation around the token, since a JWT contains only letters, digits, - and _ plus the two dots.",
        verifyWith: "abc@.eyJzdWIiOiIxIn0.sig",
      },
    ],
    faq: [
      {
        question: "Is it safe to paste a production token here?",
        answer:
          "Decoding happens inside this page and the token is not sent anywhere. Even so, a valid token is a credential, so prefer expired or test tokens and revoke any token you have shared.",
      },
      {
        question: "Why does the tool not verify the signature?",
        answer:
          "Verification needs the issuer's secret or public key, and HS256 secrets should never be pasted into a web page. Verify tokens in your backend with a JWT library and the issuer's published keys.",
      },
      {
        question: "Why are the times shown in UTC?",
        answer:
          "JWT time claims count seconds since 1970-01-01 UTC, and showing them in UTC avoids time-zone confusion. The Unix Timestamp Converter shows the same values in your local time.",
      },
      {
        question: "What does alg: none mean in the header?",
        answer:
          "It declares an unsigned token. Servers must reject such tokens unless they explicitly expect them, because anyone can create one with arbitrary claims.",
      },
    ],
    related: ["base64-decoder", "timestamp-converter", "json-formatter", "url-decoder"],
  },

  "timestamp-converter": {
    title: "Unix Timestamp Converter – Epoch to Date",
    h1: "Unix Timestamp Converter",
    metaDescription:
      "Convert Unix timestamps in seconds or milliseconds to ISO 8601, UTC and local time, or turn a date back into epoch time. Detects the unit automatically; runs in your browser.",
    intro:
      "Paste a Unix timestamp or a date to see it as ISO 8601, UTC, your local time, and epoch seconds and milliseconds.",
    howTo: [
      "Enter a Unix timestamp such as 1700000000 or a date such as 2024-01-31T12:00:00Z, or press Load example.",
      "Press Convert (or Ctrl+Enter); the first line of the result says whether the input was read as seconds, milliseconds or a date.",
      "Read the row you need: ISO 8601 for APIs and logs, Local time for your own time zone, or the Unix rows for code.",
      "Copy the whole block, or select a single line from the output.",
    ],
    formats: [
      "Numbers with up to 11 digits are read as seconds and longer numbers as milliseconds; decimals and negative values (dates before 1970) are accepted.",
      "Dates are parsed by your browser, and ISO 8601 with a Z or an offset such as +05:30 is read the same way everywhere.",
      "Output: ISO 8601 in UTC, the HTTP date format, local time in your browser's language and time zone, and Unix time in seconds and milliseconds.",
    ],
    limitations: [
      "Microsecond and nanosecond timestamps (16 or 19 digits) are read as milliseconds and give dates thousands of years ahead, so divide them by 1000 or 1000000 first.",
      "A date and time without Z or an offset is taken as local time, while a date alone, such as 2024-03-10, is taken as midnight UTC, as the JavaScript Date rules specify.",
      "Formats such as 31/12/2024 are not recognised, because the order of day and month is ambiguous.",
      "There is no time-zone picker: the Local time row always uses the time zone of the device you are on.",
    ],
    examples: [
      {
        title: "Seconds since 1970",
        note: "Ten digits are read as seconds. The Local time row shows your own time zone and language, so on your screen it will differ from this copy, which was made in UTC.",
        input: "1700000000",
        output:
          "Input:              Unix timestamp in seconds\nISO 8601 (UTC):     2023-11-14T22:13:20.000Z\nUTC:                Tue, 14 Nov 2023 22:13:20 GMT\nLocal time:         Tuesday, 14 November 2023 at 10:13:20 pm UTC\nUnix seconds:       1700000000\nUnix milliseconds:  1700000000000",
        variable: "local-time",
      },
      {
        title: "A date with a time-zone offset",
        note: "11:30 pm in India (UTC+05:30) is 18:00 UTC on the same day, and the Unix rows give the values to store or compare in code.",
        input: "2024-02-29T23:30:00+05:30",
        output:
          "Input:              Date string\nISO 8601 (UTC):     2024-02-29T18:00:00.000Z\nUTC:                Thu, 29 Feb 2024 18:00:00 GMT\nLocal time:         Thursday, 29 February 2024 at 6:00:00 pm UTC\nUnix seconds:       1709229600\nUnix milliseconds:  1709229600000",
        variable: "local-time",
      },
    ],
    errors: [
      {
        message:
          '"31/12/2024" is not a valid timestamp or date. Use digits for Unix time, or an ISO 8601 date such as 2024-01-31T12:00:00Z.',
        cause: "Dates written with slashes, or with month names in many languages, are not reliably understood by browsers.",
        fix: "Rewrite the date as year-month-day, for example 2024-12-31 or 2024-12-31T09:00:00Z.",
        verifyWith: "31/12/2024",
      },
      {
        message: "The year comes out as 55840 or similar",
        cause: "The timestamp has 16 digits because it is in microseconds, as some databases and tracing tools store it.",
        fix: "Remove the last three digits to get milliseconds, then convert again.",
      },
      {
        message: "The result is off by a few hours",
        cause: "A date without Z or an offset was read in your local time zone while you expected UTC, or the other way round.",
        fix: "Add Z for UTC, or an explicit offset such as -04:00, to the input.",
      },
    ],
    faq: [
      {
        question: "How do I know if a timestamp is in seconds or milliseconds?",
        answer:
          "Current dates have 10 digits in seconds and 13 in milliseconds. The converter makes this call for you and names the unit it used on the first line of the result.",
      },
      {
        question: "What is the Year 2038 problem?",
        answer:
          "Systems that store Unix seconds in a signed 32-bit integer overflow after 2038-01-19T03:14:07Z, the value 2147483647. This converter uses JavaScript numbers, which handle dates far beyond that.",
      },
      {
        question: "Do leap seconds affect Unix time?",
        answer:
          "Unix time ignores leap seconds and counts every day as exactly 86400 seconds. That keeps calculations simple but means Unix time is not a precise count of elapsed SI seconds.",
      },
      {
        question: "Which time zone is used for Local time?",
        answer:
          "The one your operating system or browser reports, together with its daylight saving rules. On a laptop set to India it shows IST, and the same timestamp on a computer in London shows GMT or BST.",
      },
    ],
    related: ["uuid-generator", "jwt-decoder", "json-formatter", "word-counter"],
  },

  /* ======================================================================
     TEXT
     ====================================================================== */

  "text-sort": {
    title: "Sort Lines Alphabetically – A to Z or Z to A",
    h1: "Sort Lines",
    metaDescription:
      "Sort lines of text alphabetically from A to Z or Z to A with natural number order, so item2 comes before item10. Ignores case and accents; runs in your browser.",
    intro: "Put a list in alphabetical order, one item per line, with numbers inside the text compared as numbers.",
    howTo: [
      "Paste the list with one item per line, upload a .txt file, or press Load example.",
      "Press Sort A → Z (or Ctrl+Enter) for ascending order, or Sort Z → A for descending order.",
      "Copy the sorted list, or download it as a text file.",
    ],
    formats: [
      "Input: plain text, one item per line; Windows (CRLF) and Unix (LF) line endings are both understood.",
      "Comparison follows your browser's language rules, with numbers compared by value and capitals, small letters and accents treated as equal.",
      "Output: the same lines in the new order, joined with Unix line endings.",
    ],
    limitations: [
      "Duplicate lines are kept and blank lines are sorted to the top; neither is removed.",
      "Leading spaces count, so an indented line sorts before unindented ones.",
      "Lines that differ only in case or accents, such as Apple and apple, keep their original relative order.",
      "Each line is compared as a whole from its first character; sorting by a column or field is not supported.",
    ],
    examples: [
      {
        title: "Natural number order",
        note: "item2 lands before item10 because the numbers are compared by value, and Item1 sits among the lowercase items because case is ignored.",
        input: "item10\nItem1\nbanana\nitem2\nApple",
        output: "Apple\nbanana\nItem1\nitem2\nitem10",
      },
      {
        title: "Descending order with accented letters",
        note: "Ö sorts as O and é as e, so accented words land next to their unaccented neighbours instead of after Z.",
        input: "Ölfarbe\nzebra\nAdler\némile",
        output: "zebra\nÖlfarbe\némile\nAdler",
        action: "Sort Z → A",
      },
    ],
    errors: [
      {
        message: "Empty lines appear at the top of the result",
        cause: "Blank lines, including one left by a trailing line break, are empty strings, and an empty string sorts before any text.",
        fix: "Delete blank lines before sorting, or remove them from the top of the output afterwards.",
      },
      {
        message: "The order differs from a spreadsheet or the sort command",
        cause: "Other tools may compare raw character codes, which puts all capitals before small letters and item10 before item2.",
        fix: "That difference is intentional here; use the command-line sort with LC_ALL=C if you need code-point order.",
      },
    ],
    faq: [
      {
        question: "Why does item10 come after item9?",
        answer:
          "Numeric collation reads each run of digits as a number, so 9 is compared with 10 as values rather than as the characters 9 and 1. That matches how people number files and versions.",
      },
      {
        question: "Is the sort case-sensitive?",
        answer:
          "It is not: Apple, apple and APPLE compare as equal, and equal lines keep the order they had in the input.",
      },
      {
        question: "Can it remove duplicate lines?",
        answer:
          "Not at the moment. Sorting places duplicates next to each other, which makes them easy to spot and delete by hand.",
      },
      {
        question: "Which language's alphabet is used?",
        answer:
          "The sort uses your browser's language through the Intl.Collator API, so letters such as å, ä and ö follow the conventions of that language. Swedish places them after z, while English sorts them with a and o.",
      },
    ],
    related: ["word-counter", "json-formatter", "url-decoder", "uuid-generator"],
  },

  "word-counter": {
    title: "Word Counter – Words, Characters, Sentences",
    h1: "Word Counter",
    metaDescription:
      "Count words, characters, sentences, lines and paragraphs, with an estimated reading time. Handles emoji, Hindi, Chinese and other scripts correctly. Runs in your browser.",
    intro:
      "Paste text to count its words, characters, sentences, lines and paragraphs, and see roughly how long it takes to read.",
    howTo: [
      "Paste or type the text, upload a .txt file, or press Load example.",
      "Press Count (or Ctrl+Enter) to see all seven statistics at once.",
      "Edit the text and press Count again, because the numbers do not update while you type.",
    ],
    formats: [
      "Characters are counted as you see them, so an emoji, a flag or a Hindi conjunct counts once even when it is made of several code points.",
      "Words are found with the browser's Intl.Segmenter, which also splits Chinese, Japanese and Thai text that has no spaces.",
      "Paragraphs are blocks separated by an empty line, and lines are counted at every line break.",
    ],
    limitations: [
      "Reading time assumes 200 words per minute and is rounded to whole minutes, with a minimum of one minute for any text.",
      "Abbreviations can affect the sentence count, because the browser decides where sentences end.",
      "Numbers count as words, while punctuation and emoji do not.",
      "Word boundaries come from the browser's language data, so Chrome, Firefox and Safari can disagree slightly for languages written without spaces.",
    ],
    examples: [
      {
        title: "A short English text",
        note: "The 5 counts as a word and p.m. as one more, and the full stop inside p.m. does not end a sentence, so there are 3 sentences.",
        input: "Ship it today. Tests pass!\n\nDeploy at 5 p.m.?",
        output:
          "Words:                     9\nCharacters:                45\nCharacters (no spaces):    36\nSentences:                 3\nLines:                     3\nParagraphs:                2\nReading time (~200 wpm):   1 min",
      },
      {
        title: "Mixed scripts and an emoji",
        note: "Hindi words are recognised without any setting, the rocket emoji counts as a character but not as a word, and ß is a single character.",
        input: "नमस्ते दुनिया 🚀 Grüße",
        output:
          "Words:                     3\nCharacters:                15\nCharacters (no spaces):    12\nSentences:                 1\nLines:                     1\nParagraphs:                1\nReading time (~200 wpm):   1 min",
      },
    ],
    errors: [
      {
        message: "The character count is lower than in another editor",
        cause: "Many editors count UTF-16 code units, where an emoji counts as 2 and a family emoji as up to 11, while this tool counts each visible character once.",
        fix: "Use the other tool's number for limits defined in code units, such as some database column sizes, and this one for limits people read.",
      },
      {
        message: "The reading time says 1 min for very short text",
        cause: "The estimate is rounded and never drops below one minute once there is at least one word.",
        fix: "For short copy, go by the word count instead: at 200 words per minute, 50 words take about 15 seconds.",
      },
    ],
    faq: [
      {
        question: "Does the word count match Microsoft Word or Google Docs?",
        answer:
          "For ordinary English prose it usually matches. Differences appear with hyphenated words, URLs and numbers with separators, which each program splits in its own way.",
      },
      {
        question: "Are spaces counted as characters?",
        answer:
          "The Characters row includes spaces and line breaks, and the row below it leaves out all whitespace, which is the number some submission forms ask for.",
      },
      {
        question: "How are sentences detected?",
        answer:
          "The browser's sentence segmenter looks for closing punctuation followed by a new start, and a segment only counts if it contains a letter or digit. A line made only of emoji is therefore not a sentence.",
      },
      {
        question: "Is my text stored or analysed anywhere?",
        answer:
          "The counts are computed by your browser in this tab, and the text is never uploaded. The last texts you count stay under Recent in this browser only, and Clear history or Don't save on this tool removes them.",
      },
    ],
    related: ["text-sort", "html-minify", "json-formatter", "url-encoder"],
  },

  /* ======================================================================
     MINIFIERS
     ====================================================================== */

  "html-minify": {
    title: "HTML Minifier – Remove Comments and Whitespace",
    h1: "HTML Minifier",
    metaDescription:
      "Minify HTML online: remove comments and extra whitespace without changing how the page renders. Keeps <pre>, <textarea> and scripts intact. Free, runs in your browser.",
    intro:
      "Shrink HTML by removing comments and unnecessary whitespace while keeping how the page renders. Code blocks, text areas and scripts are kept exactly as written.",
    howTo: [
      "Paste HTML, upload an .html file, or press Load example.",
      "Press Minify (or Ctrl+Enter). The message above the editors shows how many bytes were saved.",
      "Copy or download the minified HTML from the output panel.",
    ],
    formats: [
      "Input: full HTML documents or fragments, including inline SVG.",
      "Output: comments removed (except IE conditional comments), whitespace collapsed, spacing inside tags tidied, and CSS inside <style> minified.",
      "Kept exactly: <pre>, <textarea> and <script> content, attribute values, entities and the case of tag names (important for SVG).",
      "Files: .html or plain-text files up to 5 MB.",
    ],
    limitations: [
      "Conservative by design: attribute quotes and optional closing tags are not removed, and JavaScript inside <script> is not minified.",
      "Whitespace next to block-level elements (div, p, li, td, …) is removed because browsers don't render it there. If your CSS makes such elements inline or inline-block, for example menu items, the small gaps between them can disappear.",
      "All comments are removed, including ones some frameworks use as markers (such as Knockout's <!-- ko -->).",
      "If the CSS inside a <style> block is invalid, that block is kept unminified.",
      "Only unclosed comments, tags and script/style/textarea elements are reported; the HTML structure is not validated.",
    ],
    examples: [
      {
        title: "A navigation list with a comment",
        note: "The comment and the indentation between list items disappear, saving 40 of 123 bytes, because browsers do not render whitespace between <li> elements.",
        input:
          '<ul class="nav">\n  <!-- primary links -->\n  <li><a href="/">Home</a></li>\n  <li>\n    <a href="/blog">Blog</a>\n  </li>\n</ul>',
        output: '<ul class="nav"><li><a href="/">Home</a></li><li><a href="/blog">Blog</a></li></ul>',
      },
      {
        title: "Inline text next to a <pre> block",
        note: "Runs of spaces inside the paragraph shrink to one, exactly as a browser would display them, while the spacing inside <pre> is kept character for character.",
        input: "<p>Run   <code>npm   test</code>  first.</p>\n<pre>\n  a   b\n</pre>",
        output: "<p>Run <code>npm test</code> first.</p><pre>\n  a   b\n</pre>",
      },
    ],
    errors: [
      {
        message: 'Unclosed comment "<!--" on line 2.',
        cause: "A comment was opened and never closed with -->, often when a block was commented out temporarily.",
        fix: "Add --> where the comment should end, because a browser would hide everything after an unclosed <!-- as well.",
        verifyWith: "<div>\n<!-- TODO: remove\n<p>Hi</p>\n</div>",
      },
      {
        message: "Unclosed tag <a> on line 1 (an attribute value's quote is never closed).",
        cause: "An attribute value is missing its closing quote, so the tag swallows the text after it.",
        fix: 'Add the missing quote, in this case after /x in href="/x".',
        verifyWith: '<a href="/x>Link</a>',
      },
      {
        message: "<textarea> on line 1 is never closed with </textarea>.",
        cause: "A <textarea>, <script> or <style> element has no closing tag, so the minifier cannot tell where its protected content ends.",
        fix: "Close the element, since browsers would otherwise treat the rest of the page as its content.",
        verifyWith: '<textarea name="bio">\n  hello',
      },
    ],
    faq: [
      {
        question: "Will minifying change how my page looks?",
        answer:
          "With default styles, no: only whitespace the browser would not display is removed, and a single space is kept between inline elements such as links and bold text. The one exception is described under limitations: block elements that your CSS turns into inline-block can lose the gap between them.",
      },
      {
        question: "Is the JavaScript in my page minified too?",
        answer:
          "It is not. Script content is copied exactly, because minifying JavaScript safely requires a full JavaScript parser, so use a JavaScript minifier for scripts.",
      },
      {
        question: "Should I minify HTML if my server already uses gzip?",
        answer:
          "Compression already removes much of the repeated whitespace, so the transfer saving after gzip is smaller than the byte count shown here suggests. Minifying still helps for HTML that is stored, inlined into other files, or served without compression.",
      },
      {
        question: "Does it fix invalid HTML?",
        answer:
          "It does not repair markup: missing closing tags for ordinary elements, wrong nesting and invalid attributes pass through as they are. Only unclosed comments, tags and raw-text elements stop the minifier with an error.",
      },
    ],
    related: ["css-minify", "view-source", "xml-minify", "json-minify"],
  },

  "css-minify": {
    title: "CSS Minifier – Strip Comments and Whitespace",
    h1: "CSS Minifier",
    metaDescription:
      "Minify CSS online: remove comments and whitespace without changing what your styles do. Keeps strings, url() and /*! license */ comments. Free, and processed entirely on your device.",
    intro:
      "Remove comments and unnecessary whitespace from CSS without changing what it does. Strings, url() values and license comments are kept exactly.",
    howTo: [
      "Paste CSS, upload a .css file, or press Load example.",
      "Press Minify (or Ctrl+Enter) to get a single-line stylesheet and see the bytes saved.",
      "If there is a syntax problem, such as a missing }, the error shows the line to fix.",
      "Copy or download the minified CSS.",
    ],
    formats: [
      "Input: standard CSS, including media queries, @font-face, @import, custom properties (variables) and native CSS nesting.",
      "Output: the same rules without comments and redundant whitespace, with the last semicolon in each block removed.",
      "Kept exactly: strings, url(…) values and /*! … */ license comments.",
      "Files: .css or plain-text files up to 5 MB.",
    ],
    limitations: [
      "Whitespace and comment removal only: rules are not merged, colours are not shortened (#ffffff stays #ffffff) and values are not rewritten, so build tools such as cssnano can produce smaller output.",
      "Spaces before a colon in selectors are kept on purpose, because “a :hover” and “a:hover” mean different things.",
      "Sass, SCSS and Less are not supported; convert them to CSS first.",
      "Checks cover unbalanced braces and parentheses and unclosed strings or comments; property names and values are not validated.",
    ],
    examples: [
      {
        title: "Ordinary rules",
        note: "Spaces around colons and semicolons go, as does the last semicolon in each block, but the colour #ffffff is not shortened to #fff.",
        input: "/* Buttons */\n.btn {\n  padding : 8px 16px ;\n  color : #ffffff ;\n}\n\n.btn:hover { opacity : 0.9 ; }",
        output: ".btn{padding:8px 16px;color:#ffffff}.btn:hover{opacity:0.9}",
      },
      {
        title: "A license comment, a string and url()",
        note: "The /*! comment survives, and the spaces inside the content string and the url() path are kept because they are part of the values.",
        input: '/*! Brand kit v2 | MIT */\n.logo::after {\n  content : "  ★  " ;\n  background : url( "img/bg tile.png" ) ;\n}',
        output: '/*! Brand kit v2 | MIT */.logo::after{content:"  ★  ";background:url("img/bg tile.png")}',
      },
    ],
    errors: [
      {
        message: 'Missing "}": the block opened on line 1 is never closed.',
        cause: "A rule or @media block is missing its closing brace, so the rules after it would end up nested inside it.",
        fix: "Add } at the end of the block that the message names.",
        verifyWith: ".card {\n  margin: 0;\n\n.title { color: red; }",
      },
      {
        message: 'Unexpected "}" on line 1: there is no matching "{".',
        cause: "An extra closing brace, typically left over after deleting a rule or a media query.",
        fix: "Delete the surplus brace on the reported line.",
        verifyWith: ".a { color: red; } }",
      },
      {
        message: "Unclosed string starting on line 1.",
        cause: "A quoted value, such as a content string or a font name, is missing its closing quote.",
        fix: "Add the matching quote before the semicolon.",
        verifyWith: '.q::before { content: "open; }',
      },
    ],
    faq: [
      {
        question: "Why are some comments kept?",
        answer:
          "Comments that start with /*! are a widely used convention for license and copyright notices that must stay in distributed files, so they are preserved. All other comments are removed.",
      },
      {
        question: "Is minified CSS different in behaviour?",
        answer:
          "It behaves the same, because only comments and whitespace that CSS ignores are removed. Strings, url() values and selector spacing that matters are left untouched, and the browser parses the result into the same rules.",
      },
      {
        question: "Why is my minified stylesheet still large?",
        answer:
          "This minifier only removes comments and whitespace. Unused selectors, duplicate rules and long values stay, and they often make up most of a stylesheet, so removing them needs a build tool such as PurgeCSS or cssnano.",
      },
      {
        question: "Can I minify CSS that uses nesting or container queries?",
        answer:
          "Yes, the minifier does not need to understand individual selectors or at-rules. It only removes comments and whitespace that CSS ignores, so newer syntax passes through intact.",
      },
    ],
    related: ["html-minify", "view-source", "json-minify", "xml-minify"],
  },

  "xml-minify": {
    title: "XML Minifier – Compact XML and Check It",
    h1: "XML Minifier",
    metaDescription:
      "Minify XML online and check it is well-formed: removes comments and indentation, keeps text values, attributes and CDATA exactly. Free, with no upload.",
    intro:
      "Remove comments and indentation from XML and check that it is well-formed. Text values, attributes and CDATA are kept exactly.",
    howTo: [
      "Paste XML, upload a file (.xml, .svg, .rss, .atom), or press Load example.",
      "Press Minify (or Ctrl+Enter); if the XML is not well-formed, the error names the tag and line.",
      "Copy or download the minified XML.",
    ],
    formats: [
      "Input: XML 1.0 documents with one root element, including the XML declaration, DOCTYPE (with an internal subset), namespaces, CDATA, processing instructions and xml:space. Works for SVG, RSS, Atom and sitemaps.",
      "Output: the same document without comments, whitespace-only text between elements, or extra spacing inside tags.",
      "Files: XML or plain-text files up to 5 MB.",
    ],
    limitations: [
      "Whitespace-only text between elements is removed. In mixed content such as <p><b>a</b> <i>b</i></p>, that space is meaningful; add xml:space=\"preserve\" to the element to keep it.",
      "Text that contains other characters is never trimmed: <name>  Alice </name> keeps its spaces.",
      "Well-formedness checks cover matching and nested tags, a single root element, duplicate attributes, and unescaped & and <. The XML is not validated against a schema or DTD.",
      "Comments inside elements with xml:space=\"preserve\" are kept.",
    ],
    examples: [
      {
        title: "An RSS feed",
        note: "The comment and indentation are removed, while the XML declaration and the em dash in the item title are kept as written.",
        input:
          '<?xml version="1.0"?>\n<!-- feed -->\n<rss version="2.0">\n  <channel>\n    <title>Release notes</title>\n    <item>\n      <title>v2.1 — faster search</title>\n    </item>\n  </channel>\n</rss>',
        output:
          '<?xml version="1.0"?><rss version="2.0"><channel><title>Release notes</title><item><title>v2.1 — faster search</title></item></channel></rss>',
      },
      {
        title: "Entities stay escaped",
        note: "&amp; is copied as-is rather than turned into a bare &, so the output is still well-formed and parses to the same text.",
        input: "<note>\n  <to>Ana</to>\n  <body>Fish &amp; chips</body>\n</note>",
        output: "<note><to>Ana</to><body>Fish &amp; chips</body></note>",
      },
    ],
    errors: [
      {
        message: "Closing tag </itme> does not match <item> opened on line 2 (line 2).",
        cause: "A typo or a missing closing tag makes the nesting inconsistent.",
        fix: "Correct the closing tag so it matches the most recently opened element.",
        verifyWith: "<order>\n  <item>Tea</itme>\n</order>",
      },
      {
        message: '"&" must be written as &amp; unless it starts an entity such as &lt; (line 2).',
        cause: "A bare ampersand in text, common in company names and in URLs with query strings.",
        fix: "Replace & with &amp;, or wrap the text in a CDATA section.",
        verifyWith: "<menu>\n  <dish>Fish & chips</dish>\n</menu>",
      },
      {
        message: "A document can only have one root element; <b> is a second one (line 2).",
        cause: "Two or more top-level elements, for example when fragments from several files are pasted together.",
        fix: "Wrap everything in a single parent element.",
        verifyWith: "<a/>\n<b/>",
      },
    ],
    faq: [
      {
        question: "Does minifying change my data?",
        answer:
          "It leaves the data intact: element text with any non-space characters, attribute values, CDATA sections and entity references are copied exactly. Only comments and whitespace that sits alone between elements are removed.",
      },
      {
        question: "Does it validate my XML against an XSD or DTD?",
        answer:
          "It checks well-formedness (the rules every XML document must follow), not validity against a schema.",
      },
      {
        question: "Can I minify SVG files with this tool?",
        answer:
          "Yes, SVG is XML, so comments and indentation are removed and the drawing stays the same. Editor metadata such as Inkscape or Illustrator attributes is kept, because only whitespace and comments are touched.",
      },
      {
        question: "Why does a mismatched-tag error mention two lines?",
        answer:
          "The first line is where the element was opened, and the one in brackets is where the wrong closing tag was found. Both places are worth checking.",
      },
    ],
    related: ["html-minify", "css-minify", "json-minify", "json-formatter"],
  },

  /* ======================================================================
     CONVERTERS
     ====================================================================== */

  "json-to-csv": {
    title: "JSON to CSV Converter – Flatten JSON to a Spreadsheet",
    h1: "JSON to CSV Converter",
    metaDescription:
      "Convert a JSON array of objects to CSV online. Nested objects become dotted columns, values are quoted per RFC 4180. Comma, semicolon or tab. Converted locally in your browser.",
    intro:
      "Turn a JSON array of objects into CSV with a header row, ready for Excel, Google Sheets or a database import.",
    about: [
      "A JSON to CSV converter turns each object in a JSON array into one CSV row and each distinct key into a column. This tool collects the columns from every object (not just the first), so rows with extra or missing keys still line up; a missing value becomes an empty cell.",
      "Nested objects are flattened into dotted column names such as address.city, and arrays are written into a single cell as JSON text. The conversion happens in your browser tab, so the data you paste is never uploaded.",
    ],
    howTo: [
      "Paste a JSON array of objects, upload a .json file, or press Load example.",
      "Pick the delimiter: comma for most tools, semicolon for spreadsheets in locales that use a decimal comma, or tab for TSV.",
      "Press Convert; the note under the result shows how many rows and columns were written.",
      "Copy the CSV or download it and open it in your spreadsheet app.",
    ],
    formats: [
      "Input: a JSON array of objects, or a single object (converted to one row).",
      "Output: CSV with a header row. Fields that contain the delimiter, a double quote, a line break or leading or trailing spaces are wrapped in double quotes, and inner quotes are doubled (RFC 4180).",
      "Column order follows the order in which keys first appear across all objects.",
    ],
    limitations: [
      "Arrays are not expanded into extra rows or columns; a tags array is written as JSON text such as [\"admin\",\"author\"] inside one cell.",
      "null becomes an empty cell, so null and an empty string look the same in the CSV.",
      "Top-level arrays of numbers or strings are rejected, because there are no column names to use.",
      "No byte order mark is added. If Excel shows accented letters wrongly, use its Data > From Text/CSV import and choose UTF-8.",
    ],
    examples: [
      {
        title: "Nested address flattened",
        note: "The address object turns into two columns, address.city and address.zip, so each user fits on one row.",
        input: '[{"id":1,"name":"Ada","address":{"city":"London","zip":"W1"}},{"id":2,"name":"Grace","address":{"city":"Arlington","zip":"22201"}}]',
        output: "id,name,address.city,address.zip\n1,Ada,London,W1\n2,Grace,Arlington,22201",
      },
      {
        title: "Commas and quotes inside values",
        note: "A comma inside a product name and quotes inside a note force those fields into double quotes. The null note becomes an empty last field.",
        input: '[{"product":"Mug, large","note":"Say \\"hi\\""},{"product":"Tea","note":null}]',
        output: 'product,note\n"Mug, large","Say ""hi"""\nTea,',
      },
    ],
    errors: [
      {
        message: 'Item 1 of the array is not an object. Each row must be an object such as {"name": "Ada"}.',
        cause: "The array holds plain values such as numbers or strings, so there are no keys to turn into columns.",
        fix: 'Wrap each value in an object, for example [{"value": 1}, {"value": 2}].',
        verifyWith: "[1, 2, 3]",
      },
      {
        message: "The JSON array is empty, so there are no rows to convert.",
        cause: "The input is [] (often an API response with no results).",
        fix: "Check the request or filter that produced the data, then paste a response that has at least one object.",
        verifyWith: "[]",
      },
      {
        message: "A JSON syntax error with a line and column",
        cause: "The input is not valid JSON: a trailing comma, single quotes or an unquoted key are the usual culprits.",
        fix: "Run the input through the JSON Validator to find and fix the error, then convert again.",
      },
    ],
    faq: [
      {
        question: "How are nested JSON objects converted to CSV columns?",
        answer:
          "Each nested key path becomes one column joined with dots, so {\"address\": {\"city\": \"Pune\"}} becomes a column named address.city. Nesting of any depth is flattened the same way.",
      },
      {
        question: "What happens when objects have different keys?",
        answer:
          "Every key found in any object becomes a column. Objects that lack a key get an empty cell in that column, so no data is dropped and no row shifts.",
      },
      {
        question: "Which delimiter should I choose for Excel?",
        answer:
          "Comma works for Excel in English locales. In locales where the decimal separator is a comma (much of Europe and South America), Excel expects semicolons, so pick Semicolon there.",
      },
      {
        question: "Can I convert the CSV back to JSON?",
        answer:
          "Yes, the CSV to JSON converter reads the header row back as keys. Dotted column names stay flat keys such as \"address.city\" rather than becoming nested objects again.",
      },
    ],
    related: ["csv-to-json", "json-formatter", "json-validator", "json-to-xml"],
  },

  "csv-to-json": {
    title: "CSV to JSON Converter – Header Row to JSON Objects",
    h1: "CSV to JSON Converter",
    metaDescription:
      "Convert CSV to a JSON array of objects online. Detects comma, semicolon, tab or pipe, handles quoted fields and line breaks, and types numbers. Nothing is uploaded.",
    intro:
      "Turn CSV or TSV with a header row into a JSON array of objects, with numbers and booleans typed or every value kept as text.",
    about: [
      "A CSV to JSON converter reads the first row as column names and turns every following row into a JSON object with those names as keys. This tool follows RFC 4180, so quoted fields may contain the delimiter, doubled quotes and even line breaks.",
      "The delimiter is detected from the header row (comma, semicolon, tab or pipe). By default 12 becomes a number and true becomes a boolean; values that would lose information, such as 007 or a 19-digit ID, stay strings.",
    ],
    howTo: [
      "Paste CSV whose first row holds the column names, upload a .csv or .tsv file, or press Load example.",
      "Press Convert to get typed values, or Convert (keep all values as text) when every value must stay a string.",
      "Read the note under the output to confirm the row count, column count and detected delimiter.",
      "Copy the JSON or download it as a .json file.",
    ],
    formats: [
      "Input: CSV or TSV with a header row, separated by comma, semicolon, tab or pipe. A leading byte order mark is ignored, and both Windows (CRLF) and Unix (LF) line endings work.",
      "Output: a JSON array with one object per data row, indented with 2 spaces.",
      "Typing: whole numbers within JavaScript's safe range, decimals, true, false and null are converted; everything else, including empty cells, stays a string.",
    ],
    limitations: [
      "The first row is always treated as the header. Duplicate column names get a suffix (name, name_2) and blank ones become column1, column2 and so on.",
      "Rows with fewer fields than the header get empty strings for the missing columns; rows with more fields are an error.",
      "Dotted headers such as address.city are not turned back into nested objects.",
      "The delimiter is guessed from the first line only, so a header with a single column always counts as comma-separated.",
    ],
    examples: [
      {
        title: "Numbers and booleans typed",
        note: "price becomes a JSON number and in_stock a boolean, while the SKU codes stay strings.",
        input: "sku,price,in_stock\nTEA-01,4.5,true\nMUG-07,12,false",
        output:
          '[\n  {\n    "sku": "TEA-01",\n    "price": 4.5,\n    "in_stock": true\n  },\n  {\n    "sku": "MUG-07",\n    "price": 12,\n    "in_stock": false\n  }\n]',
      },
      {
        title: "Keeping ZIP codes as text",
        note: "With every value kept as text, the ID is the string \"1\" and the ZIP code keeps its leading zero.",
        action: "Convert (keep all values as text)",
        input: "id,zip\n1,02134\n2,10001",
        output: '[\n  {\n    "id": "1",\n    "zip": "02134"\n  },\n  {\n    "id": "2",\n    "zip": "10001"\n  }\n]',
      },
    ],
    errors: [
      {
        message: "Row 2 has 3 fields but the header has 2. Check for an unquoted comma inside a value.",
        cause: "A value contains the delimiter but is not wrapped in double quotes, so it was split into two fields.",
        fix: "Quote that value (\"Smith, Jr.\") or export the file again with quoting turned on.",
        verifyWith: "a,b\n1,2,3",
      },
      {
        message: 'A quoted field that starts on line 2 is never closed with ".',
        cause: "A field opens with a double quote but the closing quote is missing, so the rest of the file looks like one value.",
        fix: "Add the closing quote on the line named in the error. A literal quote inside a quoted field must be written twice (\"\").",
        verifyWith: 'name,quote\nAda,"Hello',
      },
      {
        message: "Enter CSV with a header row first.",
        cause: "The input box is empty or contains only spaces and blank lines.",
        fix: "Paste the CSV text or upload the file before converting.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "Why did my ZIP code or phone number lose its leading zero?",
        answer:
          "It didn't here: values with a leading zero such as 007 stay strings even with typing on. If you want every column as a string, press Convert (keep all values as text).",
      },
      {
        question: "Does it handle semicolon-separated files from Excel?",
        answer:
          "Yes. The header row is checked for commas, semicolons, tabs and pipes, and the most frequent one is used; the note under the result tells you which. A value like 7,500,000 in a semicolon file is kept as one string.",
      },
      {
        question: "Can a CSV field contain a line break?",
        answer:
          "Yes, when the field is wrapped in double quotes. The line break is kept inside the JSON string as \\n, and the row still counts as one record.",
      },
      {
        question: "Is my CSV file uploaded anywhere?",
        answer:
          "Nothing leaves your device. Choosing a file reads it with your browser's File API, and the conversion is plain JavaScript in the page; nothing is sent to our server or any other.",
      },
    ],
    related: ["json-to-csv", "json-formatter", "json-validator", "xml-to-json"],
  },

  "xml-to-json": {
    title: "XML to JSON Converter – Attributes, Lists and Text",
    h1: "XML to JSON Converter",
    metaDescription:
      "Convert XML to JSON online: attributes become @keys, repeated elements become arrays, mixed text becomes #text. Checks the XML first and shows the line of any error.",
    intro:
      "Convert an XML document to readable JSON, keeping attributes, repeated elements and text values.",
    about: [
      "An XML to JSON converter maps elements to object keys and their content to values. XML has attributes and repeated elements, which JSON does not, so this tool follows a common convention: attributes become keys starting with @, an element that appears more than once under the same parent becomes an array, and text next to attributes or child elements goes under #text.",
      "The XML is checked for well-formedness first, so a mismatched tag is reported with its line number instead of producing half-converted JSON.",
    ],
    howTo: [
      "Paste XML, upload an .xml file, or press Load example.",
      "Press Convert to check the XML and turn it into JSON.",
      "Fix any reported tag or line if the XML is not well-formed, then convert again.",
      "Copy the JSON or download it.",
    ],
    formats: [
      "Input: a well-formed XML document with one root element. The declaration, comments and DOCTYPE are allowed and skipped.",
      "Output: a JSON object with the root element's name as its only key, indented with 2 spaces.",
      "Values: every text and attribute value is a JSON string; &lt;, &gt;, &amp;, &quot;, &apos; and numeric character references are decoded, and CDATA content is copied as is.",
    ],
    limitations: [
      "Numbers and booleans are not detected: <qty>2</qty> becomes \"qty\": \"2\".",
      "An element that appears only once is an object or string, not an array, so the shape can change between documents with one item and documents with several.",
      "In mixed content such as <p>Hi <b>there</b></p>, the text pieces are joined into #text and their position relative to child elements is lost.",
      "Namespace prefixes are kept in key names (soap:Body) and not resolved. Entities defined in a DTD are left as written.",
    ],
    examples: [
      {
        title: "Repeated elements become an array",
        note: "The two book elements become a two-item array, and each id attribute becomes an @id key.",
        input: '<library>\n  <book id="1"><title>Dune</title></book>\n  <book id="2"><title>Emma</title></book>\n</library>',
        output:
          '{\n  "library": {\n    "book": [\n      {\n        "@id": "1",\n        "title": "Dune"\n      },\n      {\n        "@id": "2",\n        "title": "Emma"\n      }\n    ]\n  }\n}',
      },
      {
        title: "Text next to an attribute",
        note: "Because price has an attribute, its text can't be the plain value, so it is stored under #text.",
        input: '<price currency="USD">44.95</price>',
        output: '{\n  "price": {\n    "@currency": "USD",\n    "#text": "44.95"\n  }\n}',
      },
    ],
    errors: [
      {
        message: "Closing tag </iten> does not match <item> opened on line 2 (line 2).",
        cause: "The closing tag is misspelled or closes a different element than the one opened last.",
        fix: "Make the closing tag match the element opened on the line the error names.",
        verifyWith: "<shop>\n  <item>Tea</iten>\n</shop>",
      },
      {
        message: "A document can only have one root element; <y> is a second one (line 2).",
        cause: "Several top-level elements were pasted, for example records copied from a larger file.",
        fix: "Wrap the elements in one parent element such as <items>…</items>.",
        verifyWith: "<x/>\n<y/>",
      },
    ],
    faq: [
      {
        question: "How are XML attributes represented in JSON?",
        answer:
          "Each attribute becomes a key with an @ in front of its name, next to the element's child keys. <book id=\"7\"> becomes \"book\": {\"@id\": \"7\"}.",
      },
      {
        question: "Why is a single item not an array?",
        answer:
          "Without a schema, a lone <item> can't be told apart from a field that only ever appears once, so it becomes a plain value. Code reading the JSON should accept both shapes, or wrap the value in an array when it isn't one.",
      },
      {
        question: "Are numbers converted to JSON numbers?",
        answer:
          "No, XML has no data types without a schema, so all values stay strings. That also protects values such as 007 or long account numbers from being changed.",
      },
      {
        question: "Can I turn the JSON back into XML?",
        answer:
          "Yes, the JSON to XML converter understands the same @attribute and #text convention, so a simple document makes the round trip. Comments, the declaration and the original whitespace are not kept.",
      },
    ],
    related: ["json-to-xml", "xml-formatter", "xml-minify", "json-formatter"],
  },

  "xml-to-csv": {
    title: "XML to CSV Converter – Repeated XML Elements to Rows",
    h1: "XML to CSV Converter",
    metaDescription: "Convert XML to CSV online: repeated elements become rows, attributes and child tags become columns, nested tags get dotted names. Comma, semicolon or tab output.",
    intro: "Turn an XML list such as <orders><order>…</order></orders> into a CSV file with one row per repeated element, ready for Excel or Google Sheets.",
    about: [
      "XML stores records as repeated elements, while a spreadsheet wants one record per line. This converter looks for the repeated element under the root (each <order> inside <orders>, each <item> inside <channel>) and writes one CSV row for each of them. Attributes such as id=\"A-1001\" and child elements such as <customer> both become columns.",
      "Deeper elements get dotted column names, so <author><name> becomes author.name, and an attribute on an element with text, like <total currency=\"EUR\">42.50</total>, gives two columns: total for the text and total.currency for the attribute. Every value stays text exactly as written in the XML.",
    ],
    howTo: [
      "Paste the XML document, upload an .xml file, or press Load example.",
      "Pick comma, semicolon or tab as the delimiter; semicolon suits Excel in locales that use a decimal comma.",
      "Press Convert to CSV and read the note, which names the element that became the rows.",
      "Copy the CSV or download it as a file and open it in your spreadsheet program.",
    ],
    formats: [
      "Input: a well-formed XML document with one root element, pasted or uploaded (.xml, .rss, text).",
      "Output: CSV with a header row; values containing the delimiter, a quote or a line break are wrapped in double quotes, as RFC 4180 specifies.",
      "Columns: attribute names without the @, child element names, and dotted paths for nested elements, in the order they first appear.",
    ],
    limitations: [
      "Rows are found by stepping through wrapper elements that have a single child type; XML with several different repeated lists at the same level becomes a single row.",
      "A child element repeated inside one record, such as two <tag> elements, ends up in one cell as a JSON array like [\"a\",\"b\"].",
      "Namespace prefixes stay part of the column name (dc:creator), and comments and processing instructions are dropped.",
    ],
    examples: [
      {
        title: "A product list with an attribute column",
        note: "The sku attribute became the first column, and \"Mug, large\" was quoted because it contains a comma.",
        input: "<products>\n  <product sku=\"TEA-01\">\n    <name>Green tea</name>\n    <price>4.50</price>\n  </product>\n  <product sku=\"MUG-07\">\n    <name>Mug, large</name>\n    <price>12.00</price>\n  </product>\n</products>",
        output: "sku,name,price\nTEA-01,Green tea,4.50\nMUG-07,\"Mug, large\",12.00",
      },
      {
        title: "Feed entries with a nested author, semicolon-separated",
        note: "The nested <author><name> became the author.name column, and the title holding a semicolon was quoted.",
        input: "<feed>\n  <entry>\n    <title>Release 2.0</title>\n    <author><name>Ada</name></author>\n  </entry>\n  <entry>\n    <title>Hotfix; urgent</title>\n    <author><name>Grace</name></author>\n  </entry>\n</feed>",
        options: {
          delimiter: "semicolon",
        },
        output: "title;author.name\nRelease 2.0;Ada\n\"Hotfix; urgent\";Grace",
      },
    ],
    errors: [
      {
        message: "Closing tag </itm> does not match <item> opened on line 3 (line 3).",
        cause: "A closing tag is misspelled, so it does not match the element it should close.",
        fix: "Correct the tag name on the reported line so the pair matches exactly; XML tag names are case-sensitive.",
        verifyWith: "<items>\n  <item>A</item>\n  <item>B</itm>\n</items>",
      },
      {
        message: "Paste the XML you want as CSV first.",
        cause: "The converter was run with an empty input box.",
        fix: "Paste the XML text or upload the .xml file, then convert again.",
        verifyWith: "",
      },
      {
        message: "Every value ends up in a single row.",
        cause: "The root holds several different element types, or only one record, so there is no repeated element to split into rows.",
        fix: "Wrap the records in one parent element, such as <orders> around every <order>, and convert again.",
      },
    ],
    faq: [
      {
        question: "Which XML element becomes a row?",
        answer: "The converter starts at the root and steps into any element whose content is a single kind of child element. When it reaches a list of repeated elements, each of them becomes a row. The note under the output says which element was used, for example \"Each <order> element inside <orders> became a row\".",
      },
      {
        question: "What happens to XML attributes?",
        answer: "They become ordinary columns named without the @ sign. If an attribute and a child element share a name, the attribute keeps its @ so neither column is lost.",
      },
      {
        question: "Will Excel open the CSV correctly?",
        answer: "Excel in English locales opens comma-separated files directly. Where Excel expects semicolons (most of Europe), pick Semicolon before converting, or use Data › From Text/CSV and choose the delimiter there.",
      },
      {
        question: "Can I convert an RSS feed to CSV?",
        answer: "You can: an RSS file is XML whose <channel> holds repeated <item> elements, so each item becomes a row with title, link, pubDate and description columns. Paste the feed text itself; the tool does not download URLs.",
      },
    ],
    related: [
      "xml-to-json",
      "csv-viewer",
      "csv-to-xml",
      "xml-formatter",
    ],
  },
  "xml-to-yaml": {
    title: "XML to YAML Converter – Convert XML Config to YAML",
    h1: "XML to YAML Converter",
    metaDescription: "Convert XML to YAML online. Attributes become @keys, repeated elements become YAML lists and text stays as strings. 2- or 4-space indent, fully in your browser.",
    intro: "Convert an XML document into readable YAML, with attributes, repeated elements and mixed content mapped by fixed, documented rules.",
    about: [
      "Moving configuration from XML (Maven, Spring, .NET app.config, Android resources) to YAML is mostly mechanical, and this converter does the mechanical part. Each element becomes a key, its children become nested keys, and elements that repeat under the same parent become a YAML list.",
      "Attributes are kept as keys starting with @, and an element that has both attributes and text keeps its text under #text, so no information from the XML is dropped. Values stay strings: 443 becomes \"443\" in quotes because XML itself has no number type.",
    ],
    howTo: [
      "Paste the XML document you want in YAML, upload an .xml file, or press Load example.",
      "Choose 2- or 4-space indentation for the YAML.",
      "Press Convert to YAML to see the result.",
      "Copy the YAML, or download it as a .yaml file, then rename the @ and #text keys if your target format doesn't use them.",
    ],
    formats: [
      "Input: a well-formed XML document; the XML declaration, comments and DOCTYPE are ignored.",
      "Output: a YAML 1.2 mapping whose single top-level key is the root element's name.",
      "Mapping: attribute → \"@name\" key, repeated element → list, element text next to attributes or children → \"#text\" key, empty element → empty string.",
    ],
    limitations: [
      "An element that appears once is a mapping and one that repeats is a list, so the same element can change shape between two documents.",
      "Strings such as 443, true or 2024-01-01 are quoted in the YAML, because the XML gave no type; remove the quotes by hand where you want numbers or booleans.",
      "Comments and processing instructions are not carried over, and text around child elements is joined into a single #text value.",
    ],
    examples: [
      {
        title: "A server element with one attribute",
        note: "The env attribute became the \"@env\" key, and the port stays the quoted string \"443\" because XML values carry no type.",
        input: "<server env=\"prod\">\n  <host>api.example.com</host>\n  <port>443</port>\n</server>",
        output: "server:\n  \"@env\": prod\n  host: api.example.com\n  port: \"443\"",
      },
      {
        title: "Repeated songs as a YAML list, 4-space indent",
        note: "Two <song> elements under the same parent turned into a list, indented with 4 spaces.",
        input: "<playlist>\n  <song>Intro</song>\n  <song>Outro</song>\n</playlist>",
        options: {
          indent: "4",
        },
        output: "playlist:\n    song:\n        - Intro\n        - Outro",
      },
    ],
    errors: [
      {
        message: "<config> opened on line 1 is never closed.",
        cause: "The document ends before the root element's closing tag, often because a file was cut off when copied.",
        fix: "Add the missing closing tag, here </config>, at the end of the document.",
        verifyWith: "<config>\n  <debug>true</debug>\n",
      },
      {
        message: "\"&\" must be written as &amp; unless it starts an entity such as &lt; (line 1).",
        cause: "A bare ampersand appears in text; XML reserves & for entities such as &amp; and &lt;.",
        fix: "Write the ampersand as &amp;, or wrap the text in a CDATA section.",
        verifyWith: "<a>Fish & chips</a>",
      },
      {
        message: "Paste the XML you want as YAML first.",
        cause: "Nothing was entered before pressing Convert to YAML.",
        fix: "Paste the XML document or upload it, then try again.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "Why do some keys start with @ in the YAML?",
        answer: "Those were XML attributes. YAML has no attributes, so the converter keeps them as keys with an @ prefix, which tells them apart from child elements of the same name. The JSON converters on this site use the same convention.",
      },
      {
        question: "Why are numbers quoted in the output?",
        answer: "An XML parser reads <port>443</port> as the text \"443\". Writing it unquoted would make YAML read a number, changing the data, so the converter keeps it a string. Remove the quotes yourself where the target expects a number.",
      },
      {
        question: "Can it convert a Maven pom.xml or Spring XML config?",
        answer: "It converts the structure of any well-formed XML file, including pom.xml and Spring bean files. Tools that read YAML configuration expect their own key names, though, so treat the result as a starting point and rename keys to match the target's schema.",
      },
      {
        question: "Is my XML sent anywhere?",
        answer: "It stays in this browser tab: the page's JavaScript parses the XML and writes the YAML locally, so even confidential configuration files can be converted safely.",
      },
    ],
    related: [
      "xml-to-json",
      "yaml-to-xml",
      "json-to-yaml",
      "yaml-formatter",
    ],
  },
  "yaml-to-xml": {
    title: "YAML to XML Converter – Convert YAML to XML Online",
    h1: "YAML to XML Converter",
    metaDescription: "Convert YAML to XML in your browser. Lists become repeated elements, \"@key\" entries become attributes, anchors and merge keys are expanded and special characters escaped.",
    intro: "Turn a YAML file into well-formed XML, with lists written as repeated elements and @-prefixed keys written as attributes.",
    about: [
      "Some systems still only accept XML: SOAP services, older enterprise integrations, feed formats and many build tools. This converter reads YAML (including anchors, aliases and <<: merge keys) and writes XML with an XML declaration, two-space indentation and every &, < and > escaped.",
      "Each mapping key becomes an element. A list repeats the element once per item, so tags: [craft, java] becomes two <tags> elements. A key that starts with @ becomes an attribute of its parent, and a #text key becomes the element's text, which makes the output round-trip with the XML to YAML converter.",
    ],
    howTo: [
      "Paste the YAML document to convert, upload a .yaml or .yml file, or press Load example.",
      "Press Convert to XML to build the document.",
      "Check the note for renamed keys: XML names can't contain spaces or start with a digit.",
      "Copy the XML or download it as an .xml file.",
    ],
    formats: [
      "Input: YAML 1.2 with block or flow style, comments, anchors, aliases and merge keys; several documents separated by --- are accepted.",
      "Output: XML 1.0 with a UTF-8 declaration. A mapping with one top-level key uses that key as the root element; anything else is wrapped in <root>.",
      "Values: strings, numbers and booleans become element text; null becomes an empty element such as <note/>.",
    ],
    limitations: [
      "A key that isn't a valid XML name is changed: spaces and other characters become _, and a leading digit gets _ in front.",
      "A list nested directly inside another list uses the element name item, because there is no key to name it after.",
      "XML has no types, so the output can't distinguish the number 1 from the string \"1\"; the YAML comments are not kept either.",
    ],
    examples: [
      {
        title: "A book with an ISBN attribute and a tag list",
        note: "The \"@isbn\" key became an attribute of <book>, and the two-item list became two <tags> elements.",
        input: "book:\n  \"@isbn\": 978-0-13-235088-4\n  title: Clean Code\n  tags:\n    - craft\n    - java",
        output: "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<book isbn=\"978-0-13-235088-4\">\n  <title>Clean Code</title>\n  <tags>craft</tags>\n  <tags>java</tags>\n</book>",
      },
      {
        title: "A top-level YAML list wrapped in root",
        note: "A YAML list has no name, so it was wrapped in <root> with one <item> element per entry.",
        input: "- name: Ada\n  born: 1815\n- name: Grace\n  born: 1906",
        output: "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<root>\n  <item>\n    <name>Ada</name>\n    <born>1815</born>\n  </item>\n  <item>\n    <name>Grace</name>\n    <born>1906</born>\n  </item>\n</root>",
      },
    ],
    errors: [
      {
        message: "YAML error: Map keys must be unique at line 3, column 1",
        cause: "The same key appears twice in one mapping, which YAML forbids; here id is defined on lines 1 and 3.",
        fix: "Delete or rename the second key. If you meant a list, write each record as an item starting with -.",
        verifyWith: "id: 1\nname: a\nid: 2",
      },
      {
        message: "YAML error: All mapping items must start at the same column at line 3, column 1",
        cause: "One key is indented by a different number of spaces than its siblings, so YAML can't tell which mapping it belongs to.",
        fix: "Indent every key in the same mapping by exactly the same number of spaces, and never use tabs.",
        verifyWith: "server:\n  host: x\n port: 80",
      },
      {
        message: "Paste the YAML you want as XML first.",
        cause: "The YAML box was empty when Convert to XML was pressed.",
        fix: "Paste your YAML document or upload the file before converting.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "How do I make an XML attribute from YAML?",
        answer: "Prefix the key with @ and quote it, because @ can't start a plain YAML key: \"@id\": A-1001 under order gives <order id=\"A-1001\">. Use a \"#text\" key for the element's own text when it also has attributes.",
      },
      {
        question: "Why does a list become several elements with the same name?",
        answer: "XML has no list type; a list is written as repeated sibling elements. items: with two entries therefore becomes two <items> elements. Rename the key to the singular (item) before converting if you prefer <item> tags.",
      },
      {
        question: "Are YAML anchors and aliases supported?",
        answer: "They are expanded: every *alias is replaced by a full copy of the anchored value, and <<: merge keys are applied, so the XML contains the complete data with no references left.",
      },
      {
        question: "What root element does the XML get?",
        answer: "If the YAML is a mapping with exactly one key, such as order:, that key is the root element. A list, a scalar or a mapping with several top-level keys is wrapped in a <root> element instead.",
      },
    ],
    related: [
      "xml-to-yaml",
      "json-to-xml",
      "yaml-to-json",
      "xml-formatter",
    ],
  },
  "yaml-to-csv": {
    title: "YAML to CSV Converter – YAML List to Spreadsheet Rows",
    h1: "YAML to CSV Converter",
    metaDescription: "Convert a YAML list of mappings to CSV online. Each item becomes a row, nested keys become dotted columns, and values with commas are quoted, without uploading the file.",
    intro: "Turn a YAML list of records into a CSV table: one row per list item, one column per key.",
    about: [
      "YAML is often used for data that is really a table: a list of users, servers, products or test cases. This converter reads such a list and writes CSV that opens in Excel, Google Sheets or a database import, with a header row built from every key that appears in any item.",
      "The list can be at the top of the file or under a key such as users: or servers: (wrapper keys holding a single list are stepped into automatically). Nested mappings become dotted columns like address.city, and items that lack a key simply get an empty cell in that column.",
    ],
    howTo: [
      "Paste YAML whose data is a list of mappings, upload a .yaml file, or press Load example.",
      "Choose the delimiter: comma, semicolon or tab.",
      "Press Convert to CSV and check the row and column count in the note.",
      "Copy the CSV or download it and open it in a spreadsheet.",
    ],
    formats: [
      "Input: YAML 1.2; the records may be a top-level list or a list under a single wrapper key. A single mapping becomes one row.",
      "Output: CSV with a header row in the order keys first appear, quoted per RFC 4180 where needed.",
      "Values: numbers and booleans are written as YAML read them (3, true); null and missing keys give an empty cell.",
    ],
    limitations: [
      "A list inside an item, such as langs: [en, fr], is written into one cell as JSON text.",
      "Only one list is converted: a mapping with several top-level keys is treated as a single row rather than several tables.",
      "Dates are written the way the YAML parser returns them, as ISO strings, and YAML comments are lost.",
    ],
    examples: [
      {
        title: "A top-level YAML list with a missing key",
        note: "Only Grace has a team, so the team column is empty for Ada.",
        input: "- id: 1\n  name: Ada\n- id: 2\n  name: Grace\n  team: core",
        output: "id,name,team\n1,Ada,\n2,Grace,core",
      },
      {
        title: "Servers under a wrapper key, tab-separated",
        note: "The tool stepped into the servers list and flattened specs.cpu into its own column, separated by tabs.",
        input: "servers:\n  - host: web-1\n    specs:\n      cpu: 4\n  - host: web-2\n    specs:\n      cpu: 8",
        options: {
          delimiter: "tab",
        },
        output: "host\tspecs.cpu\nweb-1\t4\nweb-2\t8",
      },
    ],
    errors: [
      {
        message: "A CSV needs a list of mappings, such as - name: Ada, but the YAML is a single value.",
        cause: "The YAML is a plain string or number, which has no keys that could become columns.",
        fix: "Write the data as a list of mappings, one item per row, each starting with - on its own line.",
        verifyWith: "just a sentence",
      },
      {
        message: "The list is empty, so there are no rows to write.",
        cause: "The list under the key has no items, so the CSV would have no rows.",
        fix: "Add at least one item to the list, or point to the key that actually holds the data.",
        verifyWith: "items: []",
      },
      {
        message: "YAML error: A block sequence may not be used as an implicit map key at line 2, column 1",
        cause: "A list item starts deeper than the previous item's keys, so the parser reads it as part of a key.",
        fix: "Align every - of the same list at the same column.",
        verifyWith: "- a: 1\n  - b: 2",
      },
    ],
    faq: [
      {
        question: "What YAML structure can be converted to CSV?",
        answer: "A list of mappings, where each item is one record: - name: Ada followed by more keys. The list may sit under a wrapper key such as users:. A single mapping works too and becomes one row.",
      },
      {
        question: "How are nested YAML keys handled?",
        answer: "They are flattened with dots: address: then city: London becomes the column address.city. That keeps every value in its own cell and the original structure readable from the header.",
      },
      {
        question: "Can I open the result in Google Sheets?",
        answer: "Download the file and use File › Import in Google Sheets, or copy the output and paste it into a cell, then use Data › Split text to columns. Choose Tab as the delimiter for the cleanest paste.",
      },
      {
        question: "Does it keep numbers as numbers?",
        answer: "CSV itself is untyped text, but the values are written exactly as YAML parsed them: 3 stays 3 and true stays true, so your spreadsheet can recognise them. Quoted YAML strings like \"007\" keep their leading zeros.",
      },
    ],
    related: [
      "yaml-to-json",
      "json-to-csv",
      "csv-to-yaml",
      "csv-viewer",
    ],
  },
  "csv-to-xml": {
    title: "CSV to XML Converter – Turn CSV Rows into XML Elements",
    h1: "CSV to XML Converter",
    metaDescription: "Convert CSV to XML online: each row becomes a <row> element and each column a child element, with invalid header names fixed and special characters escaped.",
    intro: "Convert a CSV file with a header row into XML, one <row> element per line with one child element per column.",
    about: [
      "Importers for e-commerce platforms, ERPs and older web services often want XML while the data lives in a spreadsheet. This converter takes CSV or TSV with column names in the first row and writes a <rows> document with a <row> element for every data line and an element per column inside it.",
      "Header names that aren't valid XML names are repaired and listed in the note (product name becomes product_name, 2024 total becomes _2024_total). Values are kept exactly as text, so 007 keeps its zeros, and &, < and > are escaped so the result is always well-formed.",
    ],
    howTo: [
      "Paste CSV with a header row, upload a .csv or .tsv file, or press Load example.",
      "Press Convert to XML.",
      "Read the note: it reports the detected delimiter and any column names that had to be changed.",
      "Copy the XML or download it as an .xml file, then rename <rows> and <row> if your importer expects other names.",
    ],
    formats: [
      "Input: CSV or TSV separated by comma, semicolon, tab or pipe (detected from the header), with quoted fields and line breaks inside quotes.",
      "Output: XML 1.0 with a UTF-8 declaration, a <rows> root and one <row> per data line, indented with two spaces.",
      "Values: every cell becomes element text exactly as written; an empty cell gives an empty element.",
    ],
    limitations: [
      "The element names rows and row are fixed; rename them afterwards with find and replace if needed.",
      "Columns can't be turned into attributes, and dotted headers like address.city are not split into nested elements.",
      "A header-only file produces an empty <rows> element, and rows longer than the header are rejected.",
    ],
    examples: [
      {
        title: "Two people as row elements",
        note: "Each CSV line became a <row> holding one element per column.",
        input: "id,name\n1,Ada\n2,Grace",
        output: "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<rows>\n  <row>\n    <id>1</id>\n    <name>Ada</name>\n  </row>\n  <row>\n    <id>2</id>\n    <name>Grace</name>\n  </row>\n</rows>",
      },
      {
        title: "Header names repaired for XML",
        note: "The space in \"order id\" became an underscore and the digit-first \"2024 total\" got a leading underscore, as XML naming rules require.",
        input: "order id,2024 total\nA-1,10.00",
        output: "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<rows>\n  <row>\n    <order_id>A-1</order_id>\n    <_2024_total>10.00</_2024_total>\n  </row>\n</rows>",
      },
    ],
    errors: [
      {
        message: "Row 3 has 4 fields but the header has 3. Check for an unquoted pipe inside a value.",
        cause: "In this pipe-separated file one data row has more values than there are columns, because a value containing | was not quoted.",
        fix: "Wrap the value in double quotes, for example \"A|B testing\", and convert again.",
        verifyWith: "a|b|c\n1|2|3\n4|5|6|7",
      },
      {
        message: "Paste CSV with a header row to convert to XML first.",
        cause: "The input is empty, so there are no columns to name the elements after.",
        fix: "Paste the CSV text or upload the file first.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "What does the XML look like?",
        answer: "A <rows> root containing one <row> element per CSV line. Inside each row, every column becomes an element named after its header, such as <sku>TEA-01</sku>. The structure is the same for every row, which makes it easy to read with XPath or XSLT.",
      },
      {
        question: "Why was a column name changed?",
        answer: "XML element names can't contain spaces, can't start with a digit and allow only letters, digits, _, - and dots. Any header breaking those rules is adjusted, and the note lists each change so you can map it back.",
      },
      {
        question: "Are special characters like & and < safe?",
        answer: "They are escaped automatically: & becomes &amp;, < becomes &lt; and > becomes &gt;. Accented letters and emoji are kept as they are, since the output is declared as UTF-8.",
      },
      {
        question: "Can I convert an Excel file?",
        answer: "Save the sheet as CSV first (File › Save As › CSV UTF-8), then upload that file. Semicolon-separated exports from European Excel versions are detected automatically.",
      },
    ],
    related: [
      "csv-to-json",
      "xml-to-csv",
      "json-to-xml",
      "xml-formatter",
    ],
  },
  "csv-to-yaml": {
    title: "CSV to YAML Converter – Spreadsheet Rows to a YAML List",
    h1: "CSV to YAML Converter",
    metaDescription: "Convert CSV to YAML online: each row becomes a list item with the header as keys. Numbers and booleans are typed, codes like 007 stay strings, all in your browser.",
    intro: "Turn CSV with a header row into a YAML list of mappings, for fixtures, Ansible inventories, Hugo data files or config.",
    about: [
      "Data maintained in a spreadsheet often needs to end up in a YAML file: test fixtures, a static site's data folder, an Ansible vars file or a seed list. This converter makes one YAML list item per CSV row, using the header row as the keys.",
      "Numbers and true/false are typed by default, while values that would change meaning, such as 0080, stay quoted strings. Strings that older YAML 1.1 readers would misread (yes, no, on, off) are quoted too, so PyYAML and Ruby read exactly the text you had in the spreadsheet.",
    ],
    howTo: [
      "Paste CSV whose first row holds the column names, upload a .csv file, or press Load example.",
      "Press Convert to YAML to type numbers and booleans, or Convert (keep all values as text) to keep every cell a string.",
      "Check the note for the row count and detected delimiter.",
      "Copy the YAML, or download it as a .yaml file for your project.",
    ],
    formats: [
      "Input: CSV or TSV with a header row; comma, semicolon, tab or pipe is detected automatically.",
      "Output: a YAML list with one mapping per row, 2-space indentation and no line folding.",
      "Typing: integers in the safe range, decimals, true, false and null are converted; everything else, including empty cells, stays a string.",
    ],
    limitations: [
      "Every row produces a flat mapping; a header such as db.host stays one key rather than a nested mapping.",
      "Empty cells become empty strings (\"\"), not null.",
      "Rows with more fields than the header are an error, while shorter rows get empty values for the missing columns.",
    ],
    examples: [
      {
        title: "Services with typed numbers and booleans",
        note: "replicas became YAML integers and public became booleans, so the file is ready for a config loader.",
        input: "service,replicas,public\napi,3,true\nworker,1,false",
        output: "- service: api\n  replicas: 3\n  public: true\n- service: worker\n  replicas: 1\n  public: false",
      },
      {
        title: "Codes and yes/no answers kept as text",
        note: "With everything kept as text, 001 and the words yes and no are quoted so no YAML reader turns them into numbers or booleans.",
        action: "Convert (keep all values as text)",
        input: "code,label\n001,yes\n002,no",
        output: "- code: \"001\"\n  label: \"yes\"\n- code: \"002\"\n  label: \"no\"",
      },
    ],
    errors: [
      {
        message: "Row 2 has 4 fields but the header has 2. Check for an unquoted semicolon inside a value.",
        cause: "A data row in a semicolon-separated file has extra semicolons, so it splits into more fields than the header.",
        fix: "Quote the value that contains a semicolon, or remove the stray separators from that row.",
        verifyWith: "a;b\n1;2;3;4",
      },
      {
        message: "A quoted field that starts on line 5 is never closed with \".",
        cause: "A cell opens with a double quote but has no closing quote, so everything after it is read as one long value.",
        fix: "Close the quote on that line; a quote character inside a quoted cell is written as two quotes.",
        verifyWith: "k,v\nx,1\ny,2\nz,3\nw,\"open",
      },
      {
        message: "Paste CSV with a header row to convert to YAML first.",
        cause: "Convert was pressed while the CSV box was empty.",
        fix: "Paste or upload the CSV, making sure its first line holds the column names.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "Why are some values quoted in the YAML?",
        answer: "Quotes protect values that YAML would otherwise reinterpret: 0080 would lose its zeros, and yes or off would become booleans in YAML 1.1 readers such as PyYAML. Plain text and real numbers are left unquoted.",
      },
      {
        question: "Can I create an Ansible or Hugo data file?",
        answer: "The output is a plain list of mappings, which is what Hugo data files and Ansible vars lists expect. Paste it under the key your playbook or template reads, for example users:, and indent it by two spaces.",
      },
      {
        question: "How do I keep every value as a string?",
        answer: "Press Convert (keep all values as text). Every cell, including numbers and true/false, is then written as a string, quoted wherever YAML would read it differently.",
      },
      {
        question: "Does it support semicolon or tab separated files?",
        answer: "The separator is detected from the first line, choosing whichever of comma, semicolon, tab or pipe splits it into the most columns. The note under the output confirms the choice.",
      },
    ],
    related: [
      "csv-to-json",
      "yaml-to-csv",
      "json-to-yaml",
      "yaml-validator",
    ],
  },
  "csv-to-html": {
    title: "CSV to HTML Table Converter – Generate Table Markup",
    h1: "CSV to HTML Table Converter",
    metaDescription: "Convert CSV to an HTML table online. The header row becomes <thead>, rows go into <tbody>, and <, > and & are escaped so the markup is safe to paste into a page.",
    intro: "Generate clean <table> markup from CSV, with a <thead> from the header row and every cell safely escaped.",
    about: [
      "Putting a price list, comparison or schedule on a web page usually means typing table markup by hand. This converter writes it for you: the first CSV row becomes header cells (<th>) inside <thead>, the remaining rows become <td> cells inside <tbody>, and the result is indented so it stays readable in your editor or CMS.",
      "Every cell is HTML-escaped, so a value like <priority> or Tom & Jerry shows as text instead of breaking the page, and a line break inside a quoted cell becomes <br>. Rows with fewer cells than the widest row are padded so every row has the same number of columns.",
    ],
    howTo: [
      "Paste CSV, upload a .csv file, or press Load example.",
      "Press Convert to HTML table, or Convert (no header row) when the first line is data rather than column names.",
      "Copy the markup into your page, Markdown file or CMS HTML block, or download it as an .html file.",
      "Style the table with your own CSS; the output carries no classes or inline styles.",
    ],
    formats: [
      "Input: CSV or TSV with comma, semicolon, tab or pipe separators, quoted fields and line breaks inside quotes.",
      "Output: a <table> element with <thead> (unless turned off) and <tbody>, indented with two spaces.",
      "Escaping: &, <, > and \" become entities; line breaks inside a cell become <br>.",
    ],
    limitations: [
      "The markup has no CSS, captions, colspan or rowspan; add those by hand if the design needs them.",
      "Cells are always written as text, so HTML or Markdown inside a cell is shown literally rather than rendered.",
      "Blank lines in the CSV are skipped instead of producing empty rows.",
    ],
    examples: [
      {
        title: "A small table with escaped special characters",
        note: "The ampersand and angle brackets in Grace's role were escaped, so the browser shows them as text.",
        input: "name,role\nAda,admin\nGrace,\"ops & <dev>\"",
        output: "<table>\n  <thead>\n    <tr>\n      <th>name</th>\n      <th>role</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr>\n      <td>Ada</td>\n      <td>admin</td>\n    </tr>\n    <tr>\n      <td>Grace</td>\n      <td>ops &amp; &lt;dev&gt;</td>\n    </tr>\n  </tbody>\n</table>",
      },
      {
        title: "Opening hours without a header row",
        note: "Both lines went into <tbody>, because this CSV has no column names.",
        action: "Convert (no header row)",
        input: "Mon,9-5\nTue,closed",
        output: "<table>\n  <tbody>\n    <tr>\n      <td>Mon</td>\n      <td>9-5</td>\n    </tr>\n    <tr>\n      <td>Tue</td>\n      <td>closed</td>\n    </tr>\n  </tbody>\n</table>",
      },
    ],
    errors: [
      {
        message: "A quoted field that starts on line 4 is never closed with \".",
        cause: "A cell begins with a double quote that is never closed, so the remaining text is swallowed into that cell.",
        fix: "Add the closing quote, or remove the opening one if the quote was not meant to wrap the cell.",
        verifyWith: "a,b\nc,d\ne,f\ng,\"h",
      },
      {
        message: "Paste the CSV you want as an HTML table first.",
        cause: "The input is empty or contains only blank lines.",
        fix: "Paste the rows you want in the table, or upload the CSV file.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "How do I add the table to WordPress or another CMS?",
        answer: "Copy the output and paste it into a Custom HTML block (WordPress) or the HTML or source view of your editor. The markup uses only standard table elements, so the theme's table styles apply automatically.",
      },
      {
        question: "Is the generated HTML safe from script injection?",
        answer: "Cell contents are escaped before they are placed in the markup, so a cell holding <script> is displayed as text and never runs. Only the table tags themselves are real HTML.",
      },
      {
        question: "Can I make the first row a normal row instead of a header?",
        answer: "Press Convert (no header row). Every line then becomes a <td> row in <tbody>, and no <thead> is written.",
      },
      {
        question: "Can I use the table in a Markdown file?",
        answer: "Most Markdown renderers, including GitHub, accept raw HTML tables. If you'd rather have a pipe table, the CSV Viewer on this site produces Markdown table syntax from the same CSV.",
      },
    ],
    related: [
      "csv-viewer",
      "csv-to-json",
      "html-formatter",
      "html-escape",
    ],
  },
  "json-to-xml": {
    title: "JSON to XML Converter – Objects to Elements Online",
    h1: "JSON to XML Converter",
    metaDescription:
      "Convert JSON to XML online. Keys become elements, @keys become attributes, arrays repeat the element, and invalid names are fixed. Indented output, in your browser.",
    intro:
      "Turn JSON into an indented XML document with an XML declaration, attributes and repeated elements.",
    about: [
      "A JSON to XML converter writes each object key as an element and its value as the element's content. This tool adds an XML declaration, uses a single top-level key as the root element and otherwise wraps the result in <root>, and repeats an element once per array item.",
      "Keys that start with @ become attributes and a #text key becomes the element's text, the same convention the XML to JSON converter produces. Keys that are not legal XML names, such as \"first name\" or \"2fa\", are renamed and listed in a note.",
    ],
    howTo: [
      "Paste JSON, upload a .json file, or press Load example.",
      "Use @name keys for values that should be attributes and #text for an element's text, if you need them.",
      "Press Convert and check the note for any keys that had to be renamed.",
      "Copy the XML or download it as a file.",
    ],
    formats: [
      "Input: any valid JSON value: an object, an array or a single value.",
      "Output: XML 1.0 with the declaration <?xml version=\"1.0\" encoding=\"UTF-8\"?>, indented with 2 spaces. &, < and > in text are escaped, and attribute values also escape double quotes.",
      "A top-level array becomes <root> with one <item> element per entry; null becomes an empty self-closing element.",
    ],
    limitations: [
      "Numbers and booleans are written as text: 2 becomes <qty>2</qty>, and the JSON type is not recorded.",
      "Characters that are not allowed in XML names are replaced with an underscore, and a name starting with a digit gets an underscore in front.",
      "Names beginning with xml and colons are not checked against namespace rules.",
      "An empty array produces no element at all, so it disappears from the output.",
    ],
    examples: [
      {
        title: "An order with attributes and repeated items",
        note: "The @id key becomes an attribute on order, and the items array writes two item elements.",
        input: '{"order":{"@id":"A-1","item":[{"sku":"TEA","qty":2},{"sku":"MUG","qty":1}]}}',
        output:
          '<?xml version="1.0" encoding="UTF-8"?>\n<order id="A-1">\n  <item>\n    <sku>TEA</sku>\n    <qty>2</qty>\n  </item>\n  <item>\n    <sku>MUG</sku>\n    <qty>1</qty>\n  </item>\n</order>',
      },
      {
        title: "A top-level array and a key with a space",
        note: "The array is wrapped in root and item elements, and \"first name\" is renamed first_name because XML names can't contain spaces.",
        input: '[{"first name":"Ada"},{"first name":"Grace"}]',
        output:
          '<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <item>\n    <first_name>Ada</first_name>\n  </item>\n  <item>\n    <first_name>Grace</first_name>\n  </item>\n</root>',
      },
    ],
    errors: [
      {
        message: "Element names differ from the JSON keys",
        cause: "Keys with spaces, symbols or a leading digit are not legal XML names, so they were renamed (\"first name\" to first_name, \"2fa\" to _2fa). The note under the result lists them.",
        fix: "Rename those keys in the JSON before converting if the receiving system expects particular element names.",
      },
      {
        message: "A JSON syntax error with its position",
        cause: "The JSON can't be parsed, often because of a trailing comma, comments or single-quoted strings.",
        fix: "Check it in the JSON Validator, correct the reported spot and convert again.",
      },
    ],
    faq: [
      {
        question: "How do I create XML attributes from JSON?",
        answer:
          "Prefix the key with @. {\"book\": {\"@id\": \"7\", \"title\": \"Dune\"}} produces <book id=\"7\"> with a <title> child element.",
      },
      {
        question: "What is the root element when my JSON has several keys?",
        answer:
          "XML allows only one root, so JSON with several top-level keys, or a top-level array, is wrapped in a <root> element. A JSON object with exactly one key uses that key as the root instead.",
      },
      {
        question: "What happens to JSON arrays?",
        answer:
          "The element is repeated once for each array item, using the array's key as the tag name. Arrays nested directly inside arrays use <item> as the tag.",
      },
      {
        question: "Is the XML output valid against a schema?",
        answer:
          "The output is well-formed XML, but no XSD or DTD is involved. If a system expects a specific schema, shape the JSON keys to match its element names and order.",
      },
    ],
    related: ["xml-to-json", "xml-formatter", "json-formatter", "json-to-csv"],
  },

  /* ======================================================================
     XML
     ====================================================================== */

  "xml-formatter": {
    title: "XML Formatter – Pretty Print and Indent XML Online",
    h1: "XML Formatter and Beautifier",
    metaDescription:
      "Format and indent XML online with 2 spaces, 4 spaces or tabs. Checks well-formedness, keeps text, CDATA and mixed content exactly, and can minify too. Private.",
    intro:
      "Pretty-print XML with consistent indentation, or minify it, after checking that it is well-formed.",
    about: [
      "An XML formatter (or beautifier) puts each element on its own line and indents it by its depth, so the structure of a config file, API response, SOAP envelope or sitemap is easy to read. This tool checks the document first and reports a mismatched tag, a second root or an unescaped & with its line number.",
      "Text is never re-wrapped. An element that holds only text, mixed text and markup, or xml:space=\"preserve\" is written on one line exactly as it was, so formatting does not change what the document means.",
    ],
    howTo: [
      "Paste XML, upload a file (.xml, .svg, .rss or .atom), or press Load example.",
      "Choose the indentation: 2 spaces, 4 spaces or a tab.",
      "Press Format to pretty-print, or Minify to strip comments and indentation instead.",
      "Copy the result or download it.",
    ],
    formats: [
      "Input: one XML document with a single root element. Declarations, DOCTYPE, comments, CDATA and processing instructions are allowed.",
      "Output: one element per line, indented by depth. Attributes stay on the element's line, in their original order and with their original quote characters.",
      "Empty elements written as <a></a> stay in that form, and self-closing ones such as <br/> stay self-closing.",
    ],
    limitations: [
      "Long lines and long attribute lists are not wrapped.",
      "Whitespace between attributes is normalised to a single space.",
      "Formatting checks well-formedness only; the document is not validated against an XSD or DTD.",
      "Comments are kept by Format but removed by Minify.",
    ],
    examples: [
      {
        title: "A one-line document indented",
        note: "Each nested element moves to its own line, two spaces deeper than its parent, and the declaration stays at the top.",
        input: '<?xml version="1.0"?><store><book id="b1"><title>Dune</title><price>9.99</price></book></store>',
        output:
          '<?xml version="1.0"?>\n<store>\n  <book id="b1">\n    <title>Dune</title>\n    <price>9.99</price>\n  </book>\n</store>',
      },
      {
        title: "Mixed content stays on one line",
        note: "The first paragraph mixes text with a link, so it is kept exactly as written and the spaces around the link survive.",
        input: '<doc><p>Read the <a href="/docs">docs</a> first.</p><p>Then build.</p></doc>',
        output: '<doc>\n  <p>Read the <a href="/docs">docs</a> first.</p>\n  <p>Then build.</p>\n</doc>',
      },
    ],
    errors: [
      {
        message: "Closing tag </lo> does not match <li> opened on line 2 (line 2).",
        cause: "The element opened on line 2 is closed with a different name.",
        fix: "Correct the closing tag, or add the missing closing tag for the inner element.",
        verifyWith: "<list>\n  <li>One</lo>\n</list>",
      },
      {
        message: "A document can only have one root element; <body> is a second one (line 2).",
        cause: "The input contains two sibling elements at the top level.",
        fix: "Put them inside one wrapper element, or format each fragment separately.",
        verifyWith: "<head/>\n<body/>",
      },
      {
        message: "Enter some XML first.",
        cause: "Nothing was pasted or the upload was empty.",
        fix: "Paste the document or choose a file, then press Format.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "Will formatting change the meaning of my XML?",
        answer:
          "It only adds or removes whitespace between elements. Elements that contain text keep that text exactly, which is why mixed content and xml:space=\"preserve\" elements are left on one line.",
      },
      {
        question: "Can I use tabs instead of spaces?",
        answer:
          "Yes, pick Tab in the indentation option before pressing Format. Two spaces and four spaces are also available.",
      },
      {
        question: "Does the formatter work for SVG, RSS and sitemaps?",
        answer:
          "Yes, they are all XML, so they are indented the same way. Upload accepts .svg, .rss and .atom files as well as .xml.",
      },
      {
        question: "What is the difference between formatting and validating XML?",
        answer:
          "Formatting here includes a well-formedness check: tags must match, there must be one root, and & and < must be escaped. Validation against a schema (XSD) or DTD checks element names and types, which this tool does not do.",
      },
    ],
    related: ["xml-minify", "xml-to-json", "json-to-xml", "html-minify"],
  },

  /* ======================================================================
     ESCAPERS
     ====================================================================== */

  "html-escape": {
    title: "HTML Escape and Unescape – Encode HTML Entities",
    h1: "HTML Escape / Unescape",
    metaDescription:
      "Escape HTML special characters (& < > \" ') to entities, or decode entities like &eacute; and &#128075; back to text. Free, instant and private.",
    intro:
      "Escape text so it shows literally inside HTML, or unescape HTML entities back to readable characters.",
    about: [
      "HTML escaping replaces the five characters that HTML treats as markup with entities: & becomes &amp;, < becomes &lt;, > becomes &gt;, \" becomes &quot; and ' becomes &#39;. The browser then shows them as text instead of interpreting them, which is what you need to display code samples or put user text inside an attribute.",
      "Unescape does the reverse: it decodes numeric references such as &#233; and &#x1F44B; and about 70 common named entities such as &eacute;, &mdash; and &euro;. Entities it does not know are left untouched and listed in the note.",
    ],
    howTo: [
      "Paste text or HTML, upload an .html or .txt file, or press Load example.",
      "Press Escape to turn special characters into entities, or Unescape to decode entities.",
      "Check the note: it counts the characters escaped or the entities decoded.",
      "Copy the converted text, or download it as a file.",
    ],
    formats: [
      "Escape input: any text. Only & < > \" and ' are changed; letters with accents, emoji and other Unicode stay as they are.",
      "Unescape input: text containing named entities (&amp;, &nbsp;, &copy; and others), decimal references (&#169;) or hexadecimal references (&#xA9;).",
      "Output: plain text. Line breaks and spacing are kept.",
    ],
    limitations: [
      "Escaping is for HTML text and quoted attribute values. Text placed inside a <script> block, a URL or CSS needs a different kind of escaping.",
      "Running Escape twice escapes the ampersands again, so &amp; becomes &amp;amp;.",
      "Unescape knows about 70 named entities, not the full list of more than 2,000 in the HTML standard. Unknown names are left as written.",
      "Entities without the final semicolon, such as &copy written alone, are not decoded.",
    ],
    examples: [
      {
        title: "Escaping a link for a code sample",
        note: "Every <, >, & and double quote becomes an entity, so the browser shows the tag as text instead of creating a link.",
        input: '<a href="/search?q=tea&lang=en">Tea & "biscuits"</a>',
        output: "&lt;a href=&quot;/search?q=tea&amp;lang=en&quot;&gt;Tea &amp; &quot;biscuits&quot;&lt;/a&gt;",
      },
      {
        title: "Decoding named and numeric entities",
        note: "Named entities for é, the em dash and the euro sign, plus a decimal reference for an emoji, all become real characters.",
        action: "Unescape",
        input: "&lt;p&gt;Caf&eacute; &mdash; 5 &euro; &#128075;&lt;/p&gt;",
        output: "<p>Café — 5 € 👋</p>",
      },
    ],
    errors: [
      {
        message: "Enter some text or HTML to escape first.",
        cause: "Escape was pressed with an empty input.",
        fix: "Paste the text you want to show literally in a page.",
        verifyWith: "",
      },
      {
        message: "Text shows &amp; or &lt; on the page",
        cause: "The text was escaped twice, for example by this tool and again by a template engine that escapes automatically.",
        fix: "Escape only once. Most frameworks (React, Vue, Jinja, Blade) already escape text you output, so pass them the raw text.",
      },
    ],
    faq: [
      {
        question: "Which characters need to be escaped in HTML?",
        answer:
          "In text, & and < must be escaped, and > is escaped for safety. Inside an attribute value, the quote character that wraps the value must be escaped too, which is why this tool also converts \" and '.",
      },
      {
        question: "Does HTML escaping prevent XSS?",
        answer:
          "Escaping untrusted text before inserting it into HTML text or a quoted attribute is the main defence against cross-site scripting in those places. It is not enough inside script blocks, event handler attributes or URLs, which need context-specific encoding.",
      },
      {
        question: "Why is the apostrophe escaped as &#39; and not &apos;?",
        answer:
          "&apos; was not part of HTML 4, so some older parsers and email clients don't recognise it. The numeric form &#39; works everywhere.",
      },
      {
        question: "Are emoji and accented letters escaped?",
        answer:
          "No, because pages served as UTF-8 can contain them directly. Unescape does decode numeric references such as &#128075; back into the emoji.",
      },
    ],
    related: ["html-minify", "url-encoder", "base64-encoder", "xml-formatter"],
  },

  /* ======================================================================
     CODE FORMATTERS (Prettier)
     ====================================================================== */

  "javascript-formatter": {
    title: "JavaScript Formatter – Beautify JS Code Online",
    h1: "JavaScript Formatter and Beautifier",
    metaDescription:
      "Format and beautify JavaScript online with Prettier. Choose indent, quotes and semicolons; JSX and modern syntax supported; syntax errors show line and column.",
    intro:
      "Beautify minified or messy JavaScript into clean, consistently indented code, using the same Prettier rules many teams run in their editors.",
    about: [
      "A JavaScript formatter rewrites code layout without changing what the code does: it fixes indentation, spacing, line breaks, brackets and quotes. This one runs Prettier 3 in your browser, so the result matches what a project with default Prettier settings would commit.",
      "The code is parsed first, so the formatter doubles as a syntax checker. Modern syntax is understood, including ES modules, async functions, optional chaining, class fields and JSX, and a mistake is reported with its exact line and column.",
    ],
    howTo: [
      "Paste JavaScript or JSX, upload a .js, .mjs or .jsx file, or press Load example.",
      "Pick an indent (2 spaces, 4 spaces or tab), double or single quotes, and whether statements end with semicolons.",
      "Press Format; if the code has a syntax error, the message gives the line and column to fix.",
      "Copy the formatted code or download it as a .js file.",
    ],
    formats: [
      "Input: JavaScript up to ES2024 and beyond, including JSX, ES modules and CommonJS.",
      "Output: Prettier-style code with lines wrapped at 80 characters, trailing commas where valid, and your choice of indent, quotes and semicolons.",
      "Comments are moved with the code they belong to and are never deleted.",
    ],
    limitations: [
      "Formatting follows Prettier's fixed style; options beyond indent, quotes and semicolons (such as print width or bracket spacing) are not offered.",
      "The code is parsed, not run, so runtime errors such as calling an undefined function are not detected.",
      "Minified code becomes readable, but variable names shortened by a minifier (a, b, c) stay short; this is not a deobfuscator.",
      "Flow type annotations are not supported; use the TypeScript formatter for typed code.",
    ],
    examples: [
      {
        title: "A one-line function",
        note: "The function body moves onto its own lines, arrow parameters get parentheses and the statement ends with a semicolon.",
        input: "function total(items){return items.filter(i=>i.active).reduce((sum,i)=>sum+i.price,0)}",
        output: "function total(items) {\n  return items.filter((i) => i.active).reduce((sum, i) => sum + i.price, 0);\n}",
      },
      {
        title: "Spotting an unclosed array",
        note: "The array is never closed, so the parser reports the position where it expected a comma or a closing bracket.",
        input: "const items = [1, 2, 3",
        output: 'Unexpected token, expected "," (line 1, column 23).',
        error: true,
      },
    ],
    errors: [
      {
        message: "Unexpected token (line 2, column 10).",
        cause: "A block, call or object is opened but never closed, so the code ends where the parser still expects more.",
        fix: "Add the missing closing brace, bracket or parenthesis; the position points to where the parser gave up, which is usually just after the gap.",
        verifyWith: "if (ready) {\n  start()",
      },
      {
        message: "Enter some JavaScript first.",
        cause: "The input is empty or only whitespace.",
        fix: "Paste code or upload a file before pressing Format.",
        verifyWith: "",
      },
      {
        message: "TypeScript code fails with Unexpected token",
        cause: "Type annotations such as name: string are not JavaScript, so the JavaScript parser rejects them.",
        fix: "Use the TypeScript formatter for .ts and .tsx files.",
      },
    ],
    faq: [
      {
        question: "Does formatting change how my JavaScript behaves?",
        answer:
          "It doesn't. Prettier only changes whitespace, line breaks, quotes, parentheses and semicolons in ways that keep the program's meaning, and it refuses to format code it can't parse.",
      },
      {
        question: "Can it beautify minified JavaScript?",
        answer:
          "It can. A minified bundle is re-indented with one statement per line, which makes it much easier to read. Names the minifier shortened stay short, because their original names are not in the file.",
      },
      {
        question: "Should I turn semicolons off?",
        answer:
          "It is a style choice. With semicolons off, Prettier still adds one at the start of the rare lines that need it to stay unambiguous, so the code keeps working either way.",
      },
      {
        question: "Is my code uploaded to format it?",
        answer:
          "Your code stays on your device. The Prettier parser is downloaded to your browser the first time you press Format, and your code is processed there; it is never sent to a server.",
      },
    ],
    related: ["typescript-formatter", "css-formatter", "json-formatter", "html-minify"],
  },

  "typescript-formatter": {
    title: "TypeScript Formatter – Prettier for TS and TSX Online",
    h1: "TypeScript Formatter",
    metaDescription:
      "Format TypeScript and TSX online with Prettier: interfaces, generics, enums and decorators. Pick indent, quotes and semicolons. Code stays in your browser.",
    intro:
      "Format TypeScript and TSX with Prettier, including interfaces, generics and enums, and find syntax errors by line and column.",
    about: [
      "This TypeScript formatter uses Prettier's TypeScript parser, so it understands everything the TypeScript compiler's syntax allows: type aliases, interfaces, generics, enums, decorators, satisfies, and React components in TSX.",
      "It formats layout only and does not type-check. A type error such as assigning a string to a number is valid syntax, so it is formatted rather than reported; only syntax errors stop formatting.",
    ],
    howTo: [
      "Paste TypeScript or TSX, upload a .ts or .tsx file, or press Load example.",
      "Set the indent, quote style and semicolons to match your project.",
      "Press Format and fix any syntax error at the line and column given.",
      "Copy the result or download it as a .ts file.",
    ],
    formats: [
      "Input: TypeScript and TSX, including declaration files (.d.ts).",
      "Output: Prettier-formatted TypeScript with an 80-character line width, enum members and object types laid out one per line when they don't fit.",
      "Type annotations, generics and comments are kept exactly; only spacing and line breaks change.",
    ],
    limitations: [
      "No type checking: a wrong type passes as long as the syntax is valid. Run tsc for type errors.",
      "Options are limited to indent, quotes and semicolons; a project's .prettierrc is not read.",
      "Imports are not sorted or removed, even when unused.",
      "Very new TypeScript syntax may need a newer Prettier release than the one bundled here.",
    ],
    examples: [
      {
        title: "An enum and a generic function",
        note: "Enum members move to their own lines with a trailing comma, and the generic constraint gets standard spacing.",
        input:
          'enum Status{Active="active",Banned="banned"}\nfunction label<T extends {name:string}>(item:T):string{return item.name.toUpperCase()}',
        output:
          'enum Status {\n  Active = "active",\n  Banned = "banned",\n}\nfunction label<T extends { name: string }>(item: T): string {\n  return item.name.toUpperCase();\n}',
      },
      {
        title: "Generic types that look like comparisons",
        note: "Array<number> and Map<string, number[]> are read as types, not as less-than and greater-than signs; only semicolons are added.",
        input: "const ids: Array<number> = [1, 2]\nconst map = new Map<string, number[]>()",
        output: "const ids: Array<number> = [1, 2];\nconst map = new Map<string, number[]>();",
      },
    ],
    errors: [
      {
        message: "Expression expected (line 1, column 20).",
        cause: "An assignment or return has nothing after it, often because the line was cut off while copying.",
        fix: "Complete the expression after the = sign, or remove the unfinished line.",
        verifyWith: "let total: number = ",
      },
      {
        message: "Property or signature expected (line 1, column 28).",
        cause: "A return type annotation is opened with a colon and a brace but contains no type, so the brace is read as an object type.",
        fix: "Write the return type before the function body, as in function f(a: string): string { … }.",
        verifyWith: "function f(a: string,) : { return a }",
      },
    ],
    faq: [
      {
        question: "Does this check TypeScript types?",
        answer:
          "No, it checks syntax only. Type errors need the TypeScript compiler with your project's settings and dependencies, which a formatter doesn't have.",
      },
      {
        question: "Does it support TSX and React components?",
        answer:
          "TSX works. JSX inside TypeScript is recognised, so components with typed props are formatted like the rest of the file.",
      },
      {
        question: "Will the output match Prettier in my editor?",
        answer:
          "It matches Prettier 3 with default settings plus the indent, quote and semicolon options you choose. If your project sets other options, such as a 100-character print width, line breaks can differ.",
      },
      {
        question: "Can I format JavaScript here too?",
        answer:
          "Plain JavaScript is valid input for the TypeScript parser and formats the same way, but the JavaScript formatter is the better fit because its errors are phrased for JavaScript.",
      },
    ],
    related: ["javascript-formatter", "json-formatter", "graphql-formatter", "css-formatter"],
  },

  "css-formatter": {
    title: "CSS Formatter – Beautify CSS, SCSS and LESS Online",
    h1: "CSS Formatter and Beautifier",
    metaDescription:
      "Beautify CSS, SCSS and LESS online: one declaration per line, consistent indentation and spacing, media queries nested clearly. Syntax errors show the line.",
    intro:
      "Turn minified or cramped stylesheets into readable CSS, SCSS or LESS with one rule and one declaration per line.",
    about: [
      "A CSS beautifier lays out a stylesheet so each selector, declaration and at-rule is easy to scan. This formatter uses Prettier's PostCSS-based parser and supports three languages: plain CSS, SCSS (Sass with braces) and LESS.",
      "Besides indentation, it normalises small details: a space after each colon, lowercase hex colours left as written, leading zeros added to decimals such as .5rem, and one selector per line in selector lists. It is the reverse of the CSS Minifier.",
    ],
    howTo: [
      "Paste a stylesheet, upload a .css, .scss or .less file, or press Load example.",
      "Choose the language (CSS, SCSS or LESS) and the indent.",
      "Press Format; an unclosed block or a stray brace is reported with its line.",
      "Copy the formatted stylesheet or download it.",
    ],
    formats: [
      "Input: CSS including custom properties, nesting, @media, @supports, @layer and @container; SCSS with variables, mixins and nesting; LESS with variables and mixins.",
      "Output: one declaration per line, a blank line kept where you had one, and nested rules indented under their parent.",
      "Choose the language to match the file: SCSS and LESS syntax such as $vars or @vars is only understood in its own mode.",
    ],
    limitations: [
      "Properties are not sorted or deduplicated, and vendor prefixes are not added or removed.",
      "Values are not validated: a misspelled property such as colr: red is formatted, not reported.",
      "The indented Sass syntax (.sass files without braces) is not supported; only SCSS is.",
      "Prettier's spacing rules are applied as they are; options other than the indent are not available.",
    ],
    examples: [
      {
        title: "A minified button style",
        note: "Each rule gets its own block, declarations go one per line, and the two selectors in .btn:hover,.btn:focus are split onto separate lines.",
        input: ".btn{color:#fff;background:#15803d}.btn:hover,.btn:focus{background:#166534}",
        output: ".btn {\n  color: #fff;\n  background: #15803d;\n}\n.btn:hover,\n.btn:focus {\n  background: #166534;\n}",
      },
      {
        title: "An extra closing brace",
        note: "The rule is already closed when a second } appears, so the error points at that brace.",
        input: ".a{color:red}}",
        output: "Unexpected } (line 1, column 14).",
        error: true,
      },
    ],
    errors: [
      {
        message: "Unclosed block (line 1, column 1).",
        cause: "A rule opened with { is never closed, so the parser reaches the end of the file inside it.",
        fix: "Add the missing } for the rule at the reported line, which is where the unclosed block starts.",
        verifyWith: ".a{color:red",
      },
      {
        message: "Enter some CSS first.",
        cause: "Format was pressed with an empty input.",
        fix: "Paste the stylesheet or choose a file first.",
        verifyWith: "",
      },
      {
        message: "SCSS variables or nesting cause an error",
        cause: "The language is set to CSS, or LESS syntax is being parsed as SCSS (or the other way round).",
        fix: "Set the Language option to match the file before pressing Format.",
      },
    ],
    faq: [
      {
        question: "What is the difference between a CSS formatter and a CSS minifier?",
        answer:
          "They are opposites. The formatter adds whitespace and line breaks so people can read the stylesheet; the minifier removes them so browsers download fewer bytes. Keep the formatted version in your source and ship the minified one.",
      },
      {
        question: "Can I format SCSS nesting and mixins?",
        answer:
          "Yes, choose SCSS as the language. Nested rules, the & parent selector, variables, @mixin, @include and maps are all formatted with indentation that follows the nesting.",
      },
      {
        question: "Will formatting change how my page looks?",
        answer:
          "It won't. Only whitespace and a few equivalent spellings change, such as 0.5rem for .5rem, so every selector matches the same elements and every value is the same.",
      },
      {
        question: "Does it fix invalid CSS properties?",
        answer:
          "No, it doesn't validate property names or values. Browsers ignore declarations they don't understand, so check unexpected styling in your browser's developer tools.",
      },
    ],
    related: ["css-minify", "html-minify", "javascript-formatter", "markdown-formatter"],
  },

  "markdown-formatter": {
    title: "Markdown Formatter – Tidy Lists, Headings and Tables",
    h1: "Markdown Formatter",
    metaDescription:
      "Format Markdown online: consistent headings and list markers, aligned tables and spacing between blocks. Good for READMEs and docs, formatted locally in your browser.",
    intro:
      "Tidy a README or documentation page: consistent heading style, list markers and spacing, and tables with aligned columns.",
    about: [
      "A Markdown formatter makes the source of a document consistent without changing how it renders. This one uses Prettier's Markdown parser (CommonMark with GitHub-style tables), which is the same formatting many open-source projects apply to their docs.",
      "Underlined headings become # headings, * and + list markers become -, numbered lists use the 1. style, and table columns are padded so the pipes line up. Paragraph line breaks are kept as you wrote them.",
    ],
    howTo: [
      "Paste Markdown, upload a .md file, or press Load example.",
      "Press Format to normalise headings, lists, spacing and tables.",
      "Compare the result with your source; the rendered document stays the same.",
      "Copy it back into your README or download it as a .md file.",
    ],
    formats: [
      "Input: CommonMark Markdown with GitHub extras such as tables, task lists and strikethrough, plus front matter at the top.",
      "Output: ATX headings (#), - for bullet lists, a blank line between blocks, and tables padded to the widest cell in each column, keeping their alignment markers.",
      "Text inside paragraphs is not re-wrapped, so existing line breaks stay where they are.",
    ],
    limitations: [
      "Code inside fenced code blocks is left exactly as written; it is not formatted as JavaScript, JSON or any other language.",
      "Characters that Markdown would read as syntax may get a backslash, for example a line starting with *a without a space.",
      "Inline HTML is kept as written and not formatted.",
      "Links and images are not checked, so broken URLs are not reported.",
    ],
    examples: [
      {
        title: "Underlined heading and mixed list markers",
        note: "The dashed underline becomes a level-2 heading, 1) becomes 1., and + bullets become -, with blank lines between blocks.",
        input: "Setup\n-----\n1) Install\n2) Run\n\n+ fast\n+ free",
        output: "## Setup\n\n1. Install\n2. Run\n\n- fast\n- free",
      },
      {
        title: "Aligning a table",
        note: "Cells are padded so every column lines up, and the :- and -: markers keep the left and right alignment.",
        input: "|Name|Role|\n|:-|-:|\n|Ada|Engineer|\n|Grace|Admiral|",
        output: "| Name  |     Role |\n| :---- | -------: |\n| Ada   | Engineer |\n| Grace |  Admiral |",
      },
    ],
    errors: [
      {
        message: "Enter some Markdown first.",
        cause: "There is nothing in the input box.",
        fix: "Paste your Markdown or upload a .md file.",
        verifyWith: "",
      },
      {
        message: "A table is not aligned",
        cause: "The table has no separator row (|---|---|) directly under the header, so it is plain text to Markdown.",
        fix: "Add the separator row under the header row, then format again.",
      },
    ],
    faq: [
      {
        question: "Does formatting change how my Markdown renders?",
        answer:
          "The rendered result stays the same. Each change has an equivalent meaning in Markdown, such as - instead of * for a bullet, so GitHub, GitLab and documentation sites render the same output.",
      },
      {
        question: "Why are my long lines not wrapped?",
        answer:
          "Prose wrapping is turned off on purpose, so lines you broke deliberately stay broken and long lines stay long. That keeps diffs small in version control.",
      },
      {
        question: "Can it format code blocks inside Markdown?",
        answer:
          "No, fenced code blocks are kept exactly as written. Format the code with the JavaScript, CSS or JSON tool first, then paste it into the block.",
      },
      {
        question: "Does it support front matter?",
        answer:
          "Yes, a YAML front matter block between --- lines at the top of the file is recognised and kept with the document.",
      },
    ],
    related: ["css-formatter", "yaml-formatter", "word-counter", "html-escape"],
  },

  "graphql-formatter": {
    title: "GraphQL Formatter – Beautify Queries and Schemas",
    h1: "GraphQL Formatter",
    metaDescription:
      "Format GraphQL queries, mutations, fragments and schemas online. One field per line, nested selections indented, syntax errors with line and column.",
    intro:
      "Beautify a one-line GraphQL query or schema into indented, readable form and catch syntax errors before you send it.",
    about: [
      "GraphQL requests are often copied out of network logs or code as a single line. This formatter puts every field on its own line and indents nested selections, which makes the shape of the response easy to see.",
      "It handles both sides of GraphQL: operations (queries, mutations, subscriptions, fragments and variables) and schema definitions (types, inputs, enums, interfaces and directives). Parsing uses the reference graphql-js parser through Prettier.",
    ],
    howTo: [
      "Paste a query or schema, upload a .graphql or .gql file, or press Load example.",
      "Choose 2 spaces, 4 spaces or a tab for indentation.",
      "Press Format; a syntax error such as a missing brace shows its line and column.",
      "Copy the formatted GraphQL into your client, test or schema file.",
    ],
    formats: [
      "Input: any GraphQL document: operations, fragments, variables, directives and type system definitions (SDL).",
      "Output: one field per line, arguments as name: value, and a blank line kept between top-level definitions you separated.",
      "Comments starting with # and descriptions in quotes are kept.",
    ],
    limitations: [
      "The query is not validated against a schema, so unknown fields or wrong argument types are not reported.",
      "Fields and definitions keep their order; nothing is sorted.",
      "Variables are not filled in or executed; the tool never contacts a GraphQL server.",
    ],
    examples: [
      {
        title: "A one-line mutation",
        note: "The variable definition gets a space after its colon, and the selection set inside createPost goes one field per line.",
        input: "mutation AddPost($title:String!){createPost(title:$title){id title}}",
        output: "mutation AddPost($title: String!) {\n  createPost(title: $title) {\n    id\n    title\n  }\n}",
      },
      {
        title: "Schema definitions",
        note: "Two type definitions on one line are split, and every field with its type goes on its own line.",
        input: "type User{id:ID! name:String posts:[Post!]!}type Post{id:ID! title:String}",
        output: "type User {\n  id: ID!\n  name: String\n  posts: [Post!]!\n}\ntype Post {\n  id: ID!\n  title: String\n}",
      },
    ],
    errors: [
      {
        message: "Expected Name, found <EOF> (line 1, column 29).",
        cause: "The document ends before every { is closed; <EOF> means end of file.",
        fix: "Count the opening and closing braces and add the missing } at the end of the selection.",
        verifyWith: "query { user(id: 1) { name }",
      },
      {
        message: 'Unexpected ")" (line 1, column 18).',
        cause: "An argument has a name and colon but no value.",
        fix: "Give the argument a value or a variable, for example user(id: $id), or remove it.",
        verifyWith: "query { user(id: ) { name } }",
      },
    ],
    faq: [
      {
        question: "Does the formatter check my query against the API's schema?",
        answer:
          "It checks GraphQL syntax only. Validation against a schema, such as whether a field exists, happens in the server or in tools like GraphiQL that load the schema.",
      },
      {
        question: "Can I format a schema (SDL) file?",
        answer:
          "SDL files are supported. Type, input, enum, interface, union, scalar and directive definitions are all formatted, as well as schema extensions.",
      },
      {
        question: "Why are commas removed between fields?",
        answer:
          "Commas between fields are optional in GraphQL and act like whitespace. The formatter puts each field on its own line instead, which is the common style.",
      },
      {
        question: "Is the query sent to a GraphQL endpoint?",
        answer:
          "Nothing is sent anywhere. Formatting happens entirely in your browser, and the tool has no endpoint to send anything to.",
      },
    ],
    related: ["json-formatter", "typescript-formatter", "javascript-formatter", "jwt-decoder"],
  },

  /* ======================================================================
     YAML
     ====================================================================== */

  "yaml-formatter": {
    title: "YAML Formatter and Validator – Check YAML Syntax",
    h1: "YAML Formatter and Validator",
    metaDescription:
      "Format YAML with consistent 2-space indentation and validate its syntax online. Finds bad indentation, tabs and duplicate keys with line numbers. No upload.",
    intro:
      "Re-indent YAML consistently and check its syntax, with the line and column of any indentation, tab or duplicate-key error.",
    about: [
      "YAML depends on indentation, so a single misplaced space can change the structure of a Kubernetes manifest, Docker Compose file or CI pipeline, or make it invalid. This tool parses the YAML first, reports any syntax error with its position, and then rewrites it with 2-space indentation.",
      "Comments, anchors and aliases (&base and *base), merge keys and multiple documents separated by --- are kept. Duplicate keys in the same mapping are reported as errors, because most YAML loaders would silently keep only one of the values.",
    ],
    howTo: [
      "Paste YAML, upload a .yaml or .yml file, or press Load example.",
      "Press Format to validate the YAML and re-indent it.",
      "If there is an error, go to the line and column in the message and fix the indentation or syntax there.",
      "Copy the formatted YAML or download it as a file.",
    ],
    formats: [
      "Input: YAML 1.2 documents, including comments, anchors, aliases, block and flow collections, multi-line strings and several documents in one file.",
      "Output: 2-space indentation, list items indented under their key, single spaces after colons, and quoted strings using double quotes unless that would need escaping.",
      "Validation covers syntax: indentation, unclosed brackets and quotes, tabs used for indentation, and duplicate keys.",
    ],
    limitations: [
      "The indent is fixed at 2 spaces, the most common YAML style.",
      "Content is not checked against a schema, so a Kubernetes manifest with a misspelled field still passes.",
      "Single-quoted strings become double-quoted where possible ('3.8' becomes \"3.8\"); the value stays the same string.",
      "Key order is preserved and keys are not sorted.",
    ],
    examples: [
      {
        title: "Re-indenting a config file",
        note: "The 6-space indentation becomes 2 spaces, and the spacing inside the flow list and after debug: is normalised.",
        input: 'server:\n      port: 8080\n      hosts:   [ "a.example.com","b.example.com" ]\ndebug:   false',
        output: 'server:\n  port: 8080\n  hosts: ["a.example.com", "b.example.com"]\ndebug: false',
      },
      {
        title: "Catching a duplicate key",
        note: "The key appears twice in the same mapping, which many loaders accept silently, keeping only one value.",
        input: "key: value\nkey: other",
        output: 'Map keys must be unique; "key" is repeated (line 1, column 1).',
        error: true,
      },
    ],
    errors: [
      {
        message: "Nested mappings are not allowed in compact mappings (line 1, column 7).",
        cause: "A line is indented under a key that already has a value on the same line, as in name: app followed by an indented version: 2.",
        fix: "Either remove the value from the parent line (name: with nothing after it) or remove the extra indentation from the child line.",
        verifyWith: "name: app\n  version: 2",
      },
      {
        message: "Plain value cannot start with a tab character (line 2, column 1).",
        cause: "The line is indented with a tab. YAML allows only spaces for indentation.",
        fix: "Replace the tabs with spaces; most editors can convert indentation to spaces for the whole file.",
        verifyWith: "a:\n\t- x",
      },
      {
        message: "Implicit keys of flow sequence pairs need to be on a single line (line 1, column 12).",
        cause: "A [ list is opened but not closed before the next line starts.",
        fix: "Close the bracket on the same line, or write the list as - items on separate lines.",
        verifyWith: "items: [a, b\nother: 1",
      },
    ],
    faq: [
      {
        question: "How do I validate a YAML file?",
        answer:
          "Paste it here and press Format. If the YAML is valid, you get the formatted version; if not, the message gives the reason and the line and column of the first error.",
      },
      {
        question: "Why does YAML not allow tabs?",
        answer:
          "The YAML specification forbids tabs for indentation because their width differs between editors, which would make the nesting ambiguous. Use spaces, usually two per level.",
      },
      {
        question: "Are comments kept when formatting YAML?",
        answer:
          "Comments survive formatting. They stay next to the lines they describe, and anchors, aliases and document separators are kept as well.",
      },
      {
        question: "Can it validate Kubernetes or Docker Compose files?",
        answer:
          "It validates their YAML syntax, which catches the indentation mistakes that cause most failures. It does not check Kubernetes or Compose field names; use kubectl --dry-run or docker compose config for that.",
      },
    ],
    related: ["json-formatter", "markdown-formatter", "xml-formatter", "json-validator"],
  },

  /* ======================================================================
     ESCAPERS (the HTML escaper is defined earlier in this file)
     ====================================================================== */

  "json-escape": {
    title: "JSON Escape and Unescape – Stringify Text Online",
    h1: "JSON Escape / Unescape",
    metaDescription:
      "Escape text for a JSON string: quotes, backslashes, line breaks and tabs become \\\" \\\\ \\n \\t. Or unescape a JSON string back to plain text. In your browser.",
    intro:
      "Turn any text into a valid JSON string value, or decode an escaped JSON string such as a log message or stringified payload.",
    about: [
      "Inside a JSON string, a double quote, a backslash and control characters such as line breaks must be escaped, or the JSON becomes invalid. Escape does exactly what JSON.stringify does to a string and gives you the part between the quotes, ready to paste into a JSON document.",
      "Unescape reverses it: \\n becomes a real line break, \\\" a quote, and \\u00e9 or a surrogate pair like \\ud83d\\ude80 the character it encodes. That is the quickest way to read a JSON payload that was stringified twice and arrives full of backslashes.",
    ],
    howTo: [
      "Paste the text to escape, or the escaped string to decode, or press Load example.",
      "Press Escape to make the text safe inside JSON quotes, or Unescape to decode it.",
      "When unescaping, you can paste the string with or without its surrounding double quotes.",
      "Copy the escaped or decoded text, or save it as a file.",
    ],
    formats: [
      "Escape output: the string's content without the surrounding quotes, with \\\" \\\\ \\n \\r \\t \\b \\f and \\u00XX for other control characters. Non-ASCII text and emoji are kept as they are, which JSON allows.",
      "Unescape input: the content of a JSON string, or a complete \"quoted\" string. All JSON escapes are understood, including \\uXXXX and surrogate pairs.",
      "Unescape output: the plain text, with real line breaks and tabs.",
    ],
    limitations: [
      "Escape treats the whole input as one string; to build a JSON object, escape each value separately or use the JSON Formatter.",
      "Unescape follows JSON's rules strictly, so JavaScript-only escapes such as \\x41 or \\' are reported as errors; use the JavaScript String Escape tool for those.",
      "A raw line break inside the escaped text is an error, because JSON strings can't contain one.",
      "Forward slashes are not escaped, because JSON doesn't require it; \\/ is still decoded when unescaping.",
    ],
    examples: [
      {
        title: "Text with quotes, a line break and a Windows path",
        note: "The quotes become \\\", the line break becomes \\n and each backslash in the path is doubled.",
        input: 'Line one\nShe said "yes" in C:\\docs',
        output: 'Line one\\nShe said \\"yes\\" in C:\\\\docs',
      },
      {
        title: "Reading a stringified payload",
        note: "A JSON document stored inside another JSON string decodes back to readable JSON, including the é and the rocket emoji written as \\u escapes.",
        action: "Unescape",
        input: '{\\"id\\":7,\\"msg\\":\\"Caf\\u00e9 \\ud83d\\ude80\\"}',
        output: '{"id":7,"msg":"Café 🚀"}',
      },
    ],
    errors: [
      {
        message: "\"\\x\" is not a valid JSON escape; use \\\\ for a literal backslash (line 1, column 7).",
        cause: "A backslash is followed by a character JSON doesn't define an escape for, often from a Windows path such as C:\\new\\x that was never escaped.",
        fix: "If the backslash is meant literally, double it. If the text is a Windows path, press Escape on the original text instead of Unescape.",
      },
      {
        message: "A double quote inside a JSON string must be written as \\\" (line 1, column 5).",
        cause: "The text being unescaped contains a bare double quote, so it isn't the content of a JSON string.",
        fix: "Unescape only text that was escaped. If you have plain text, press Escape instead.",
      },
      {
        message: "Enter the text to put inside a JSON string first.",
        cause: "Escape was pressed with nothing in the input.",
        fix: "Paste or type the text you want to embed in JSON.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "Which characters must be escaped in a JSON string?",
        answer:
          "The double quote, the backslash and the control characters U+0000 to U+001F, which include line breaks and tabs. Everything else, including accented letters and emoji, may appear as is.",
      },
      {
        question: "Is this the same as JSON.stringify?",
        answer:
          "For a string, yes: the output equals JSON.stringify(text) without the outer quotes. Unescape is the same as JSON.parse on the quoted string, with clearer error messages.",
      },
      {
        question: "Why is my JSON full of backslashes?",
        answer:
          "It was serialised twice: an object was turned into a JSON string and then that string was put inside another JSON document. Unescape it once to get the inner JSON, then format it with the JSON Formatter.",
      },
      {
        question: "Do I need to escape forward slashes in JSON?",
        answer:
          "No, \\/ is allowed but never required. Some serialisers escape / to make it safe to embed JSON in an HTML script tag; both forms decode to the same text.",
      },
    ],
    related: ["javascript-escape", "json-formatter", "html-escape", "json-validator"],
  },

  "javascript-escape": {
    title: "JavaScript String Escape and Unescape Online",
    h1: "JavaScript String Escape / Unescape",
    metaDescription:
      "Escape text for JavaScript string and template literals: quotes, backticks, ${, backslashes and line breaks. Unescape \\n, \\x41, \\u00e9 and \\u{1F600} back to text.",
    intro:
      "Make text safe to paste between any JavaScript quotes, or decode a string full of \\n, \\x and \\u escapes.",
    about: [
      "JavaScript has three kinds of string literal: 'single', \"double\" and `template`. This tool escapes every character that could end or change any of them: both quote characters, the backtick, the ${ that starts a template placeholder, backslashes, line breaks and other control characters. The result works in whichever quotes you choose.",
      "Unescape understands everything a JavaScript engine does: \\n, \\t and friends, \\xHH, \\uHHHH, code point escapes like \\u{1F600}, escaped quotes and line continuations. Anything it can't decode is reported with its position instead of being guessed.",
    ],
    howTo: [
      "Paste the text, or the escaped string, or press Load example.",
      "Press Escape to prepare text for a JavaScript literal, or Unescape to decode one.",
      "Paste the escaped result between quotes or backticks in your code.",
      "Copy the output into your code, or download it.",
    ],
    formats: [
      "Escape output: \\' \\\" \\` \\${ \\\\ \\n \\r \\t \\b \\f \\v and \\0, \\xHH for other control characters, and \\u2028 and \\u2029 for the two Unicode line separators.",
      "Unescape input: the content of a JavaScript string literal, without the surrounding quotes.",
      "Letters with accents, other scripts and emoji are kept as they are in both directions, because JavaScript source is Unicode.",
    ],
    limitations: [
      "Legacy octal escapes such as \\101 are not decoded as octal; they are not allowed in modern (strict mode) JavaScript.",
      "The output is for string literals only. It does not make text safe for HTML, URLs or regular expressions, which need their own escaping.",
      "Escaping is not a defence against code injection; never build code from untrusted input with eval or new Function.",
    ],
    examples: [
      {
        title: "Text for any kind of quotes",
        note: "The apostrophe, the double quotes and the ${ placeholder are all escaped, so the line works inside '…', \"…\" or `…` without being cut short or interpolated.",
        input: "Don't say \"never\"\nTotal: ${price}",
        output: "Don\\'t say \\\"never\\\"\\nTotal: \\${price}",
      },
      {
        title: "Decoding Unicode and hex escapes",
        note: "\\u00e9 becomes é, the code point escape \\u{1F44B} becomes the waving hand emoji, \\t a tab and \\x21 an exclamation mark.",
        action: "Unescape",
        input: "Caf\\u00e9 \\u{1F44B}\\tTab\\x21",
        output: "Café 👋\tTab!",
      },
    ],
    errors: [
      {
        message: "\\x must be followed by 2 hex digits (line 1, column 5).",
        cause: "A \\x escape is cut short or contains a non-hex character, so it can't stand for a character.",
        fix: "Complete it, for example \\x41 for A, or write \\\\x if you meant a literal backslash followed by x.",
      },
      {
        message: "The text ends with a single backslash; write \\\\ for a literal backslash (line 1, column 10).",
        cause: "A trailing backslash escapes nothing, usually because the string was cut off while copying.",
        fix: "Copy the complete string, or double the final backslash if it belongs to the text.",
      },
      {
        message: "Enter the text to put inside a JavaScript string first.",
        cause: "The input is empty.",
        fix: "Type or paste the text, then press Escape.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "Why does the output escape both kinds of quotes?",
        answer:
          "So the result is safe in any literal: you can paste it between single quotes, double quotes or backticks. Escaping a quote that didn't need it is harmless, because \\' and \\\" both mean the quote itself.",
      },
      {
        question: "Why is ${ escaped?",
        answer:
          "Inside a template literal, ${ starts a placeholder that runs code. Writing \\${ makes it plain text, which matters when the text comes from a user or a file.",
      },
      {
        question: "What are \\u2028 and \\u2029?",
        answer:
          "They are the Unicode line and paragraph separators. Older JavaScript engines treated them as line breaks inside strings, which broke code, so they are written as escapes to be safe everywhere.",
      },
      {
        question: "How is this different from JSON escaping?",
        answer:
          "JSON allows only double-quoted strings and a smaller set of escapes. Text escaped here may contain \\' or \\x41, which JSON parsers reject; use the JSON Escape tool when the text goes into JSON.",
      },
    ],
    related: ["json-escape", "javascript-formatter", "html-escape", "url-encoder"],
  },

  "sql-escape": {
    title: "SQL String Escape – Escape Single Quotes Online",
    h1: "SQL String Escape / Unescape",
    metaDescription:
      "Escape single quotes for SQL string literals by doubling them (O'Brien → O''Brien), or unescape '' back to '. Standard SQL for PostgreSQL, SQL Server, SQLite, Oracle.",
    intro:
      "Prepare text for a SQL string literal by doubling its single quotes, or turn doubled quotes back into single ones.",
    about: [
      "In standard SQL, a string literal is wrapped in single quotes, and a single quote inside it is written twice: 'O''Brien' is the text O'Brien. Escape applies that rule to your text so you can paste it between quotes in a query, a migration or a seed file.",
      "This is the escaping every major database understands, including PostgreSQL, SQL Server, SQLite, Oracle and MySQL. For application code, use parameterised queries instead; they make escaping unnecessary and close the door on SQL injection.",
    ],
    howTo: [
      "Paste the text that will go inside a SQL string, or press Load example.",
      "Press Escape to double every single quote, or Unescape to undo it.",
      "Put the result between single quotes in your SQL, for example WHERE name = '…'.",
      "Copy the escaped value into your query or seed file.",
    ],
    formats: [
      "Escape: each ' becomes ''. Nothing else changes, including double quotes, backslashes, accents and emoji.",
      "Unescape input: the content of a SQL string literal, without its surrounding quotes. Each '' becomes '.",
      "Line breaks are kept; SQL string literals may span several lines.",
    ],
    limitations: [
      "MySQL in its default mode also treats backslash as an escape character; this tool follows the SQL standard and leaves backslashes alone.",
      "Identifiers (table and column names) use different quoting, such as \"name\" or [name], which this tool doesn't produce.",
      "Escaping by hand is no substitute for bound parameters when values come from users.",
    ],
    examples: [
      {
        title: "Names with apostrophes",
        note: "Both apostrophes are doubled, so 'It''s Bob''s turn' is a single valid string literal.",
        input: "It's Bob's turn",
        output: "It''s Bob''s turn",
      },
      {
        title: "Unescaping a whole query by mistake",
        note: "Unescape expects only the text between the quotes. Given a whole statement, it stops at the quote that would end the string.",
        action: "Unescape",
        input: "SELECT 'O''Neil'",
        output: "A single quote must be doubled ('') inside a SQL string; this one ends the string early (line 1, column 8).",
        error: true,
      },
    ],
    errors: [
      {
        message: "A single quote must be doubled ('') inside a SQL string; this one ends the string early (line 1, column 2).",
        cause: "The text has a lone ' that isn't part of a '' pair, so it isn't escaped SQL string content.",
        fix: "If the text is plain, press Escape instead. If it is a full statement, unescape only the part between the quotes.",
      },
      {
        message: "Enter the text to put inside a SQL string first.",
        cause: "Escape was pressed on an empty input.",
        fix: "Paste the value you want to use in the query.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "How do I escape a single quote in SQL?",
        answer:
          "Write it twice. SELECT 'It''s' returns the text It's. This works in PostgreSQL, SQL Server, Oracle, SQLite and MySQL.",
      },
      {
        question: "Does escaping prevent SQL injection?",
        answer:
          "Correct escaping blocks the simplest attacks, but it is easy to forget or get wrong. Parameterised queries (prepared statements) send values separately from the SQL, which is the reliable protection.",
      },
      {
        question: "Should I use a backslash to escape quotes?",
        answer:
          "Only MySQL and MariaDB in their default mode accept \\'. Doubling the quote is standard SQL and works everywhere, including MySQL.",
      },
      {
        question: "Are double quotes escaped too?",
        answer:
          "They don't need to be. In standard SQL, double quotes mark identifiers such as column names, not strings, so inside a single-quoted string they need no escaping.",
      },
    ],
    related: ["json-escape", "javascript-escape", "csv-to-json", "html-escape"],
  },

  /* ======================================================================
     JSON SORTER, HASHES, CASE
     ====================================================================== */

  "xml-escape": {
    title: "XML Escape & Unescape – Encode &, <, > and Quotes",
    h1: "XML Escape and Unescape",
    metaDescription: "Escape text for XML by turning & < > \" ' into &amp; &lt; &gt; &quot; &apos;, or decode XML entities and &#…; references back to characters. Runs locally.",
    intro: "Make any text safe for XML element content and attribute values, or turn XML entities back into readable characters.",
    about: [
      "XML reserves five characters. An ampersand starts an entity and a less-than sign starts a tag, so both must always be escaped in text; quotes must be escaped inside attribute values that use the same quote. This tool replaces all five with the predefined entities &amp;, &lt;, &gt;, &quot; and &apos;, so the result is safe in element text and in either kind of attribute.",
      "Unescaping does the reverse for the five predefined entities and for numeric character references such as &#233; or &#x1F37A;. Named HTML entities such as &nbsp; or &eacute; are reported as errors, because XML doesn't define them unless a DTD declares them, which is the same reason an XML parser rejects them.",
    ],
    howTo: [
      "Paste the text you want to put into an XML document, or press Load example.",
      "Press Escape to replace & < > \" and ' with entities.",
      "To decode, paste the escaped text and press Unescape.",
      "Copy the result or download it as a text file.",
    ],
    formats: [
      "Escape output: &amp; &lt; &gt; &quot; &apos;; every other character, including accents and emoji, is kept as it is, which is correct for UTF-8 XML documents.",
      "Unescape input: the five predefined entities plus decimal (&#169;) and hexadecimal (&#xA9;) character references.",
      "Characters XML 1.0 forbids completely (control characters other than tab, line feed and carriage return) are reported instead of being written out.",
    ],
    limitations: [
      "Named entities from HTML or a DTD, such as &nbsp; or &copy;, are not decoded; replace them with numeric references like &#160; first.",
      "A bare & that doesn't form an entity is left unchanged by Unescape rather than reported.",
      "CDATA sections are not created; if you prefer <![CDATA[…]]> over entities, wrap the original text yourself and make sure it contains no ]]>.",
    ],
    examples: [
      {
        title: "A link with a query string escaped for XML",
        note: "The ampersand in the URL, both quotes and the angle brackets became entities, so the fragment can be stored as text inside another XML element.",
        input: "<a href=\"/search?q=salt&pepper\">Salt & pepper</a>",
        output: "&lt;a href=&quot;/search?q=salt&amp;pepper&quot;&gt;Salt &amp; pepper&lt;/a&gt;",
      },
      {
        title: "Decoding entities and numeric references",
        note: "&#233; is é and &#x1F37A; is the beer emoji; the predefined entities turned back into &, < and >.",
        action: "Unescape",
        input: "Caf&#233; &amp; bar &lt;open&gt; &#x1F37A;",
        output: "Café & bar <open> 🍺",
      },
    ],
    errors: [
      {
        message: "&nbsp; is not defined in XML, which only has &amp; &lt; &gt; &quot; &apos; and numeric references such as &#160; (line 1, column 6).",
        cause: "The text uses an HTML entity. XML defines only five named entities, so &nbsp; means nothing without a DTD that declares it.",
        fix: "Replace it with the numeric reference &#160; (or the character itself) and unescape again.",
      },
      {
        message: "U+0007 is a control character that XML 1.0 does not allow, even escaped (line 1, column 5). Remove it or encode the value as Base64.",
        cause: "The text contains a control character such as BEL (U+0007), often copied from a terminal log or a binary file.",
        fix: "Delete the character, or Base64-encode the whole value if the bytes must be preserved.",
        verifyWith: "Bell\u0007 character",
      },
      {
        message: "Enter the text to escape for XML first.",
        cause: "Escape was pressed with nothing in the input box.",
        fix: "Paste the text that will go into the XML document first.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "Which characters must be escaped in XML?",
        answer: "& and < always, in any text. > only inside the sequence ]]>, though escaping it everywhere is common and harmless. Inside attribute values, the quote character used to delimit the value must be escaped too: &quot; for double quotes and &apos; for single quotes.",
      },
      {
        question: "What is the difference between XML and HTML escaping?",
        answer: "The core is the same, but HTML has hundreds of named entities (&nbsp;, &copy;, &eacute;) that XML lacks. XML also has &apos;, which old HTML 4 did not. Text escaped here works in both; for decoding HTML entities, use the HTML Escape tool instead.",
      },
      {
        question: "Do I need to escape accented letters or emoji?",
        answer: "No, not in a UTF-8 or UTF-16 XML document, which covers almost every modern file. Only when the document declares an encoding such as ISO-8859-1 must characters outside it be written as references like &#8364; for €.",
      },
      {
        question: "Should I use CDATA or entities?",
        answer: "Entities work everywhere, including attribute values. CDATA only works in element content and saves escaping a large block of code or markup, but it can't contain the sequence ]]>. For short values, entities are simpler and safer.",
      },
    ],
    related: [
      "html-escape",
      "xml-formatter",
      "xml-validator",
      "json-escape",
    ],
  },
  "csv-escape": {
    title: "CSV Escape & Unescape – Quote a Value for a CSV Field",
    h1: "CSV Escape and Unescape",
    metaDescription: "Escape a value for a CSV field: wrap it in double quotes and double any quote inside, as RFC 4180 requires. Or unquote a CSV field back to its plain value.",
    intro: "Turn a value with commas, quotes or line breaks into a correctly quoted CSV field, or decode a quoted field back to the original text.",
    about: [
      "A CSV field only needs special treatment when it contains the delimiter, a double quote, a line break, or spaces at either end. Then the whole field is wrapped in double quotes and every quote inside is written twice, so Acme, \"best\" becomes \"Acme, \"\"best\"\"\". This is the rule from RFC 4180 that Excel, Google Sheets, PostgreSQL COPY and Python's csv module all follow.",
      "Values that don't need quoting are returned unchanged, so the output is always the minimal valid field. Unescape strips the outer quotes and turns doubled quotes back into single ones, and it points to the exact column of a quote that would end the field early.",
    ],
    howTo: [
      "Paste a single value, which may span several lines, or press Load example.",
      "Choose the delimiter your file uses: comma, semicolon or tab.",
      "Press Escape to get the CSV field, or Unescape to decode a quoted field.",
      "Copy the result into your CSV file or the code that writes it.",
    ],
    formats: [
      "Input: one value; the whole box is treated as a single field, including any line breaks.",
      "Escape output: the value unchanged, or wrapped in \"…\" with inner quotes doubled.",
      "Unescape input: a quoted field (\"…\") or an unquoted one; spaces and tabs around the quotes are ignored.",
    ],
    limitations: [
      "This handles one field at a time. To convert whole tables, use the CSV to JSON or JSON to CSV converters.",
      "Spreadsheet formula injection (values starting with =, +, - or @) is not neutralised; prefix such values with a single quote yourself if the file will be opened in Excel.",
      "Backslash escaping (\\\") used by some MySQL exports is not part of RFC 4180 and is not decoded.",
    ],
    examples: [
      {
        title: "A company name with a comma and quotes",
        note: "The comma forces quoting, and each of the two inner quotes was doubled.",
        input: "Acme, Inc. says \"hello\"",
        output: "\"Acme, Inc. says \"\"hello\"\"\"",
      },
      {
        title: "Unquoting a field with an inch mark",
        note: "The outer quotes were removed and the doubled \"\" became one inch mark again.",
        action: "Unescape",
        input: "\"12\"\" vinyl, mint\"",
        output: "12\" vinyl, mint",
      },
    ],
    errors: [
      {
        message: "A quote inside a quoted CSV field must be doubled (\"\"); this one ends the field early (line 1, column 11).",
        cause: "A quote inside a quoted field was written once, so a CSV reader thinks the field ends there.",
        fix: "Write every quote inside the field twice, or press Escape on the original value to produce the correct field.",
      },
      {
        message: "The field starts with a double quote but has no closing quote at the end.",
        cause: "Only the opening quote is present, typically because the value was cut off when copied.",
        fix: "Add the closing quote at the end of the field, or paste the complete value.",
      },
      {
        message: "A quote inside an unquoted CSV field is not allowed; quote the whole field and double the quote (line 1, column 7).",
        cause: "RFC 4180 lets quotes appear only inside quoted fields; some exporters write them raw, which strict readers reject.",
        fix: "Wrap the field in quotes and double the inner quote, for example \"size 5\"\" screen\".",
      },
      {
        message: "Enter the value to escape for a CSV field first.",
        cause: "Escape ran on an empty input box.",
        fix: "Paste the value you want to put into a CSV cell first.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "When does a CSV value need quotes?",
        answer: "When it contains the delimiter, a double quote, a line break, or starts or ends with a space. Anything else can be written as it is; quoting it anyway is allowed, but makes files larger.",
      },
      {
        question: "How do I escape a double quote in CSV?",
        answer: "Double it and wrap the whole field in quotes: She said \"hi\" becomes \"She said \"\"hi\"\"\". Backslashes have no special meaning in standard CSV.",
      },
      {
        question: "Does it work for semicolon-separated files?",
        answer: "Pick Semicolon as the delimiter. Then a value such as Rue de l'Église; Paris is quoted because of the semicolon, while a value with only commas is left alone, since commas are ordinary characters in that file.",
      },
      {
        question: "How is a multi-line value escaped for CSV?",
        answer: "It can, as long as the field is quoted. The line break stays inside the quotes, and readers that follow RFC 4180 treat it as part of the value rather than the end of a row.",
      },
    ],
    related: [
      "csv-to-json",
      "json-to-csv",
      "csv-viewer",
      "sql-escape",
    ],
  },
  "java-escape": {
    title: "Java String Escape & Unescape – Escape Text for Java",
    h1: "Java String Escape and Unescape",
    metaDescription: "Escape text for a Java string literal (quotes, backslashes, \\n, \\t), optionally with non-ASCII as \\uXXXX, or unescape Java escape sequences back to text.",
    intro: "Turn any text into the content of a Java \"…\" string literal, or decode \\n, \\t, octal and \\u escapes back into plain text.",
    about: [
      "Pasting a Windows path, JSON snippet or multi-line message into Java source breaks compilation as soon as it contains a backslash, a double quote or a line break. Escaping writes those as \\\\, \\\" and \\n (plus \\r, \\t, \\b and \\f), and other control characters as \\uXXXX, so the text compiles and prints exactly as it was.",
      "The second escape mode also writes every non-ASCII character as \\uXXXX, using UTF-16 surrogate pairs for emoji, which keeps source files pure ASCII for build systems with a wrong encoding setting. Unescape understands every Java escape, including \\s from Java 15, octal escapes such as \\101, and the multiple-u form \\uuuu0041 the language allows.",
    ],
    howTo: [
      "Paste the text to embed in Java code, or press Load example.",
      "Press Escape, or Escape (non-ASCII as \\uXXXX) when the source file must be plain ASCII.",
      "Paste the result between the double quotes of your string literal.",
      "To read an escaped string from code or logs, paste its contents and press Unescape.",
    ],
    formats: [
      "Escape output: the inside of a Java string literal, without the surrounding quotes.",
      "Escapes written: \\\\ \\\" \\n \\r \\t \\b \\f, and \\uXXXX for other control characters (and for non-ASCII in the second mode).",
      "Unescape input: \\b \\t \\n \\f \\r \\s \\\" \\' \\\\, octal \\0 to \\377, \\uXXXX with one or more u's, and backslash-newline continuations from text blocks.",
    ],
    limitations: [
      "Single quotes are not escaped because they're legal in Java strings; escape them by hand for a char literal.",
      "The output is for regular string literals; text blocks (\"\"\"…\"\"\") need fewer escapes and keep real line breaks.",
      "Java processes \\uXXXX before parsing, so \\u000A or \\u0022 written in source code breaks it; this tool therefore never writes those and uses \\n and \\\" instead.",
    ],
    examples: [
      {
        title: "Accents, euro sign and emoji as \\u escapes",
        note: "ö, ß and € each became one \\u escape, while the emoji needs two, a UTF-16 surrogate pair.",
        action: "Escape (non-ASCII as \\uXXXX)",
        input: "Größe: 5 € 😀",
        output: "Gr\\u00F6\\u00DFe: 5 \\u20AC \\uD83D\\uDE00",
      },
      {
        title: "Decoding newline, tab, Unicode and octal escapes",
        note: "\\n and \\t became a real line break and tab, \\u00e9 became é, and the octal escape \\101 is the letter A.",
        action: "Unescape",
        input: "Line 1\\nTab\\there \\u00e9\\101",
        output: "Line 1\nTab\there éA",
      },
    ],
    errors: [
      {
        message: "\"\\d\" is not a Java escape sequence; javac rejects it with \"illegal escape character\" (line 1, column 3).",
        cause: "A Windows path was pasted with single backslashes; \\d is not one of Java's escapes, so the compiler stops.",
        fix: "Escape the original text first, so each backslash is written as \\\\, or use forward slashes in paths, which Java accepts on Windows.",
      },
      {
        message: "\\u in Java must be followed by exactly 4 hex digits, as in \\u00E9 (line 1, column 4).",
        cause: "A \\u escape has only three hex digits, so it doesn't name a complete character.",
        fix: "Pad the code with leading zeros to four digits, for example \\u00e9.",
      },
      {
        message: "Enter the text to put inside a Java string first.",
        cause: "The text box was empty when Escape was pressed.",
        fix: "Type or paste the text your Java string should contain.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "How do I write a backslash in a Java string?",
        answer: "Write two: \"C:\\\\Users\" contains a single backslash. Regular expressions need doubling twice, so the regex \\d is written \"\\\\d\" in Java source.",
      },
      {
        question: "Why would I escape non-ASCII characters as \\uXXXX?",
        answer: "When javac reads source with the wrong encoding, as happens with some Windows or CI setups without -encoding UTF-8, accented letters turn into garbage. \\u escapes are pure ASCII and compile identically everywhere. Older .properties files needed the same treatment before Java 9.",
      },
      {
        question: "Why does an emoji become two \\u escapes?",
        answer: "Java strings are UTF-16. Characters above U+FFFF, which includes most emoji, are stored as a surrogate pair of two char values, and each is escaped separately: 😀 becomes \\uD83D\\uDE00.",
      },
      {
        question: "Does it handle Java text blocks?",
        answer: "Unescape accepts text-block content, including \\s for a kept space and backslash at the end of a line, which joins two lines. Escape always produces regular string literal content, since that works in every Java version.",
      },
    ],
    related: [
      "javascript-escape",
      "json-escape",
      "csharp-escape",
      "json-to-java",
    ],
  },
  "csharp-escape": {
    title: "C# String Escape & Unescape – .NET String Literals",
    h1: "C# / .NET String Escape and Unescape",
    metaDescription: "Escape text for C# and .NET string literals, regular or verbatim @\"…\", or unescape \\n, \\t, \\x, \\u and \\U escape sequences back to plain text, offline in your browser.",
    intro: "Turn text into a valid C# string literal, regular or verbatim, or decode C# escape sequences back into the characters they stand for.",
    about: [
      "A regular C# string treats a backslash as the start of an escape, so file paths, regular expressions and JSON break as soon as they're pasted between quotes. Escape writes backslashes, quotes and control characters as \\\\, \\\", \\n, \\t, \\0, \\a and friends, producing content you can drop straight into \"…\".",
      "The verbatim mode produces content for @\"…\" strings instead: backslashes and line breaks stay literal and only double quotes are doubled, which is usually nicer for Windows paths. Unescape handles every C# escape, including the variable-length \\x form, \\u, \\U for emoji and \\e from C# 13.",
    ],
    howTo: [
      "Paste the text you want in C# code, or press Load example.",
      "Press Escape for a regular \"…\" literal, or Escape for verbatim @\"…\" to keep backslashes as they are.",
      "Paste the result between the quotes in your code, adding the @ for verbatim output.",
      "To decode a string copied from code or a debugger, paste it and press Unescape.",
    ],
    formats: [
      "Regular escape output: \\\\ \\\" \\0 \\a \\b \\f \\n \\r \\t \\v, and \\uXXXX for other control characters and line separators.",
      "Verbatim output: the text with every \" doubled; nothing else changes.",
      "Unescape input: simple escapes (including \\' and \\e), \\x with 1 to 4 hex digits, \\uXXXX and \\UXXXXXXXX.",
    ],
    limitations: [
      "Unescape reads regular string content; for verbatim content, replace \"\" with \" yourself.",
      "Interpolated strings ($\"…\") also need { and } doubled, which this tool does not do.",
      "Raw string literals (\"\"\"…\"\"\", C# 11) need no escaping at all and are not produced.",
    ],
    examples: [
      {
        title: "A line of code with a path, quotes and a tab",
        note: "Quotes became \\\", each backslash became \\\\, and the line break and tab became \\n and \\t; the check mark needs no escape.",
        input: "var path = \"C:\\Users\\Ana\";\nDone\t✓",
        output: "var path = \\\"C:\\\\Users\\\\Ana\\\";\\nDone\\t✓",
      },
      {
        title: "A Windows path for a verbatim string",
        note: "For @\"…\" only the quotes around Q3 were doubled; the backslashes in the path stay single.",
        action: "Escape for verbatim @\"…\"",
        input: "C:\\Reports\\\"Q3\" summary.xlsx",
        output: "C:\\Reports\\\"\"Q3\"\" summary.xlsx",
      },
    ],
    errors: [
      {
        message: "\"\\g\" is not a C# escape sequence; the compiler reports CS1009 \"Unrecognized escape sequence\" (line 1, column 3).",
        cause: "A path with single backslashes was pasted into a regular string, and \\g is not an escape C# knows.",
        fix: "Escape the original path, or put an @ in front of the literal so backslashes are taken literally.",
      },
      {
        message: "\\U in C# needs 8 hex digits for a code point up to 0010FFFF, as in \\U0001F600 (line 1, column 7).",
        cause: "\\U was given only five hex digits; unlike \\x, it always takes exactly eight.",
        fix: "Pad the code point with zeros, so U+1F600 is written \\U0001F600, or use the surrogate pair \\uD83D\\uDE00.",
      },
      {
        message: "Enter the text to put inside a C# string first.",
        cause: "No text was entered before pressing Escape.",
        fix: "Paste the value your C# string literal should hold.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "What is the difference between \"…\" and @\"…\" in C#?",
        answer: "In a regular string, a backslash starts an escape sequence. In a verbatim string (@\"…\"), backslashes are ordinary characters and line breaks can be typed directly; the only escape is \"\" for a quote. Verbatim strings are the usual choice for paths and regular expressions.",
      },
      {
        question: "Why is \\x risky in C# strings?",
        answer: "\\x takes one to four hex digits and stops only at a non-hex character, so \"\\x41BC\" is a single character, not \"A\" followed by BC. This tool never writes \\x when escaping; it uses fixed-length \\u escapes instead.",
      },
      {
        question: "Does this work for VB.NET or F#?",
        answer: "The regular escapes match F#, which uses the same backslash sequences. VB.NET strings have no backslash escapes at all: only the quote is doubled, so the verbatim output is what VB.NET needs.",
      },
      {
        question: "How do I put an emoji in a C# string?",
        answer: "Type it directly, since C# source files are UTF-8 by default, or write \\U0001F600 for U+1F600. Both produce the same two UTF-16 chars at run time, so the string's Length is 2.",
      },
    ],
    related: [
      "java-escape",
      "json-escape",
      "javascript-escape",
      "json-to-csharp",
    ],
  },
  "xml-viewer": {
    title: "XML Viewer Online – Collapsible XML Tree and Parser",
    h1: "XML Viewer",
    metaDescription: "View XML as a collapsible tree: expand elements, see attributes and repeated elements at a glance, copy any node's path, and pretty-print or show the XML as JSON.",
    intro: "Open an XML file as a collapsible tree to explore its elements and attributes, then format it or see it as JSON.",
    about: [
      "Large XML documents such as SOAP responses, sitemaps, RSS feeds, Maven POMs or exported configs are hard to read as text. This viewer parses the document as you type and shows it as a tree: each element is a node you can expand, attributes appear as @name entries, and elements that repeat under one parent are grouped into a numbered list with their count shown next to them.",
      "The tree stays responsive on large files because only expanded nodes are drawn. Clicking a node copies its path, Expand all opens every level that fits, and the Formatted XML tab pretty-prints the document with two-space indentation. Show as JSON gives the same structure as JSON text, which is handy when you need to write code against it.",
    ],
    howTo: [
      "Paste XML, upload an .xml, .rss, .svg or .config file, or press Load example; the tree appears immediately.",
      "Click the arrows, or use the arrow keys, to expand and collapse elements; Expand all opens the whole document.",
      "Click any node to copy its path, shown in the bar under the tree.",
      "Press Format XML for an indented copy of the document, or Show as JSON for the structure as JSON text.",
    ],
    formats: [
      "Input: a well-formed XML document, up to 5 MB, typed, pasted, uploaded or loaded from a URL.",
      "Tree: elements as nodes, attributes as @name, text next to attributes or children as #text, repeated elements as a list with an item count.",
      "Output tab: the XML re-indented with 2 spaces (Format XML) or the equivalent JSON (Show as JSON).",
    ],
    limitations: [
      "Paths are written in JSONPath style, such as $.orders.order[1][\"@id\"], not as XPath expressions.",
      "Comments, processing instructions and the DOCTYPE are not shown in the tree, and namespace prefixes are kept as part of element names.",
      "All values are shown as text, because XML has no data types without a schema.",
    ],
    examples: [
      {
        title: "A compact config file pretty-printed",
        note: "The one-line config was indented, and the empty <db> element stayed self-closing with both of its attributes.",
        input: "<config><db host=\"localhost\" port=\"5432\"/><cache enabled=\"true\">  <ttl>300</ttl></cache></config>",
        output: "<config>\n  <db host=\"localhost\" port=\"5432\"/>\n  <cache enabled=\"true\">\n    <ttl>300</ttl>\n  </cache>\n</config>",
      },
      {
        title: "An RSS feed's structure as JSON",
        note: "The two <item> elements became an array, and the version attribute appears as \"@version\", exactly as the tree shows them.",
        action: "Show as JSON",
        input: "<rss version=\"2.0\"><channel><title>Dev news</title><item><title>Release 3.1 🚀</title></item><item><title>Security fix</title></item></channel></rss>",
        output: "{\n  \"rss\": {\n    \"@version\": \"2.0\",\n    \"channel\": {\n      \"title\": \"Dev news\",\n      \"item\": [\n        {\n          \"title\": \"Release 3.1 🚀\"\n        },\n        {\n          \"title\": \"Security fix\"\n        }\n      ]\n    }\n  }\n}",
      },
    ],
    errors: [
      {
        message: "Closing tag </nite> does not match <note> opened on line 1 (line 3).",
        cause: "The closing tag is misspelled, so the parser can't match it with the element it should close. The tree shows the same message.",
        fix: "Fix the tag name on the line given; names must match exactly, including upper and lower case.",
        verifyWith: "<note>\n  <to>Ana</to>\n</nite>",
      },
      {
        message: "A document can only have one root element; <b> is a second one (line 1).",
        cause: "Two elements sit at the top level. XML allows exactly one root element that wraps everything else.",
        fix: "Wrap the elements in a single parent, such as <items>…</items>.",
        verifyWith: "<a/><b/>",
      },
    ],
    faq: [
      {
        question: "How do I open a large XML file?",
        answer: "Upload it with Upload file or drag it onto the input; files up to 5 MB are read by your browser. The tree only draws the rows that are visible, so even documents with tens of thousands of elements scroll smoothly. Start with Collapse and open the branches you need.",
      },
      {
        question: "What do @ and #text mean in the tree?",
        answer: "Entries starting with @ are attributes of the element above them, for example @id. #text holds an element's own text when the element also has attributes or child elements, as in <total currency=\"EUR\">42.50</total>.",
      },
      {
        question: "Is this an XML parser or just a formatter?",
        answer: "It's a real parser: the document is checked for well-formedness first, and any mismatched tag, unescaped & or second root element is reported with its line number instead of being displayed. Only a well-formed document is turned into a tree.",
      },
      {
        question: "Can I view an XML file from a URL?",
        answer: "Load URL fetches the file in your browser if the server allows cross-origin requests, then shows it like a pasted document. Many sites block that; in that case download the file and upload it instead.",
      },
    ],
    related: [
      "xml-formatter",
      "xml-validator",
      "xml-to-json",
      "yaml-viewer",
    ],
  },
  "yaml-viewer": {
    title: "YAML Viewer Online – Explore YAML as a Collapsible Tree",
    h1: "YAML Viewer",
    metaDescription: "View YAML as a collapsible tree with anchors and merge keys resolved. Explore Kubernetes manifests, Compose files and CI configs, copy paths, or format the file.",
    intro: "Explore a YAML file as a collapsible tree, with anchors, aliases and merge keys already resolved, then format it or view it as JSON.",
    about: [
      "Deeply indented YAML, like a Kubernetes manifest, a Helm values file or a GitHub Actions workflow, is easy to misread: one misplaced space moves a key to a different parent. This viewer parses the YAML the way a YAML 1.2 loader does and draws the result as a tree, so you see which mapping each key really belongs to, how many items each list has, and the type of every value.",
      "Anchors (&name), aliases (*name) and <<: merge keys are resolved before display, which shows what your application will actually receive. Click any node to copy its path, which you can adapt for tools like yq or jq. Format YAML re-indents the file consistently, and Show as JSON prints the resolved data as JSON.",
    ],
    howTo: [
      "Paste YAML, upload a .yaml or .yml file, or press Load example; the tree builds as you type.",
      "Expand mappings and lists with the arrows or the keyboard, or press Expand all.",
      "Click a node to copy its path, for example $.spec.containers[0].image.",
      "Press Format YAML to tidy the indentation, or Show as JSON to see the resolved data.",
    ],
    formats: [
      "Input: YAML 1.2, including comments, block and flow style, anchors, aliases, merge keys and several documents separated by ---.",
      "Tree: mappings with their key count, lists with their item count, and strings, numbers, booleans and null shown in different colours.",
      "Output tab: the YAML formatted with 2-space indentation, or the data as JSON with 2-space indentation.",
    ],
    limitations: [
      "Comments are not part of the tree, because a YAML loader discards them; Format YAML keeps them in the text.",
      "Several documents in one file are shown as a list with one entry per document.",
      "YAML values JSON can't hold, such as .inf, .nan or binary data, appear as null in the tree.",
    ],
    examples: [
      {
        title: "Uneven indentation tidied up",
        note: "The four-space indentation became two spaces, and the padding inside the flow list and after the colons was removed.",
        input: "server:\n    port:   8080\n    hosts: [ web-1 ,  web-2 ]\n    tls:\n        enabled:    true",
        output: "server:\n  port: 8080\n  hosts: [web-1, web-2]\n  tls:\n    enabled: true",
      },
      {
        title: "A merge key resolved before display",
        note: "<<: *defaults copied retries and timeout into production, which is exactly what the tree shows for that key.",
        action: "Show as JSON",
        input: "defaults: &defaults\n  retries: 3\n  timeout: 30\nproduction:\n  <<: *defaults\n  region: eu-west-1",
        output: "{\n  \"defaults\": {\n    \"retries\": 3,\n    \"timeout\": 30\n  },\n  \"production\": {\n    \"retries\": 3,\n    \"timeout\": 30,\n    \"region\": \"eu-west-1\"\n  }\n}",
      },
    ],
    errors: [
      {
        message: "All collection items must start at the same column (line 1, column 1).",
        cause: "A key is written at the indentation of the list items above it, so the parser can't tell whether it belongs to the list or the mapping.",
        fix: "Indent the key under a list item, or move it out of the list to the same column as items:.",
        verifyWith: "items:\n  - a\n  b: 1",
      },
      {
        message: "Expected flow sequence to end with ] (line 1, column 7).",
        cause: "A flow list opened with [ is never closed, so everything after it is read as part of the list.",
        fix: "Add the closing ] at the end of the list, or rewrite it as a block list with one - item per line.",
        verifyWith: "key: [unclosed",
      },
      {
        message: "Enter some YAML first.",
        cause: "Format YAML ran with nothing in the input.",
        fix: "Paste the YAML file or upload it; the tree fills in as soon as there is text.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "Why does the tree show values my file doesn't contain?",
        answer: "Those come from aliases or merge keys. The viewer resolves *alias references and <<: merges first, so a key copied from an anchor appears in full under each place that uses it. That is the data your program receives after loading the file.",
      },
      {
        question: "Can I view a Kubernetes manifest with several resources?",
        answer: "Paste the whole file. Each document separated by --- becomes one item of a list at the root, so a Deployment and a Service in one file appear as items [0] and [1], each expandable on its own.",
      },
      {
        question: "Why is the error in the tree worded differently from the one after Format YAML?",
        answer: "The tree uses the YAML loader your data would go through, while Format YAML uses the Prettier formatter, and each words its messages in its own way. Both point at the same line, so fixing the problem clears both.",
      },
      {
        question: "Does it change my YAML?",
        answer: "Viewing never changes the input. Format YAML writes a reformatted copy in the output tab, keeping comments, and you decide whether to copy it back.",
      },
    ],
    related: [
      "yaml-formatter",
      "yaml-validator",
      "yaml-to-json",
      "xml-viewer",
    ],
  },
  "json-sorter": {
    title: "JSON Sorter – Sort JSON Keys Alphabetically Online",
    h1: "JSON Sorter",
    metaDescription:
      "Sort JSON object keys alphabetically at every level, A to Z or Z to A, and pretty-print the result. Arrays keep their order. Ideal for diffs and config files.",
    intro:
      "Sort the keys of every object in a JSON document alphabetically, so two versions of the same data line up in a diff.",
    about: [
      "JSON objects have no defined key order, so two systems can produce the same data with keys in a different order, and a diff shows changes everywhere. Sorting the keys of every object, at every depth, gives a canonical layout where only real differences stand out.",
      "Keys are compared by Unicode code point, the same order jq --sort-keys uses, so the result is identical in every browser. Arrays are never reordered, because their order is part of the data.",
    ],
    howTo: [
      "Paste JSON, upload a .json file, or press Load sample.",
      "Choose the indent for the output.",
      "Press Sort keys A → Z, or Sort Z → A for reverse order.",
      "Copy the sorted JSON or download it.",
    ],
    formats: [
      "Input: any valid JSON document.",
      "Output: the same data with object keys in order at every level, indented with 2 spaces, 4 spaces or a tab.",
      "Order: by Unicode code point, so digits come before uppercase letters, and uppercase before lowercase (\"10\" < \"2\" < \"B\" < \"a\").",
    ],
    limitations: [
      "Comparison is not case-insensitive or natural: Zebra sorts before apple, and item10 before item2.",
      "Arrays keep their order; an array of objects is not sorted by any field.",
      "Numbers are read by JavaScript, so integers larger than 2^53 can lose precision, as in the JSON Formatter.",
      "Duplicate keys can't be preserved: only the last value of a repeated key is kept.",
    ],
    examples: [
      {
        title: "A record with a nested address",
        note: "The top-level keys and the keys inside address are both put in alphabetical order.",
        input: '{"zip":"10001","city":"New York","id":42,"address":{"street":"5th Ave","number":350}}',
        output: '{\n  "address": {\n    "number": 350,\n    "street": "5th Ave"\n  },\n  "city": "New York",\n  "id": 42,\n  "zip": "10001"\n}',
      },
      {
        title: "Numeric and mixed-case keys",
        note: "Code point order puts \"10\" before \"2\" (it compares characters, not numbers) and B before a, which JavaScript's own object order would not do.",
        input: '{"b":1,"B":2,"a":3,"10":4,"2":5}',
        output: '{\n  "10": 4,\n  "2": 5,\n  "B": 2,\n  "a": 3,\n  "b": 1\n}',
      },
    ],
    errors: [
      {
        message: "Invalid JSON with a line and column",
        cause: "The input isn't valid JSON, for example because of a trailing comma or a comment.",
        fix: "Fix the reported position, or find the problem with the JSON Validator first.",
      },
      {
        message: "Uppercase keys come before lowercase ones",
        cause: "Sorting uses code point order, where all capital letters come before all lowercase letters.",
        fix: "This is the expected and repeatable order (the same as jq -S). Rename keys to a consistent case if you need a different grouping.",
      },
    ],
    faq: [
      {
        question: "Why sort JSON keys?",
        answer:
          "Sorted keys make the same data look the same, so diffs, code reviews and snapshot tests show only real changes. It also makes large config files easier to scan.",
      },
      {
        question: "Does sorting change the meaning of my JSON?",
        answer:
          "Not for objects, whose key order carries no meaning in JSON. Arrays, where order does matter, are left exactly as they are.",
      },
      {
        question: "Are nested objects sorted too?",
        answer:
          "Every object at every depth is sorted, including objects inside arrays.",
      },
      {
        question: "Why does \"10\" come before \"2\"?",
        answer:
          "Keys are strings and are compared character by character, and the character 1 comes before 2. This matches jq and most other tools that sort JSON keys.",
      },
    ],
    related: ["json-formatter", "json-validator", "json-minify", "json-to-csv"],
  },

  "hash-generator": {
    title: "Hash Generator – MD5, SHA-1, SHA-256, SHA-512 Online",
    h1: "Hash Generator",
    metaDescription:
      "Generate MD5, SHA-1, SHA-256, SHA-384 and SHA-512 hashes of any text at once. UTF-8, emoji-safe, lowercase or uppercase hex. Computed in your browser.",
    intro:
      "Compute the MD5, SHA-1, SHA-256, SHA-384 and SHA-512 hash of a text in one step, to compare checksums or create test fixtures.",
    about: [
      "A hash function turns any input into a fixed-length fingerprint: the same text always gives the same hash, and changing a single character changes the whole result. This tool computes the five most common hashes of your text's UTF-8 bytes at once.",
      "The SHA family uses your browser's Web Crypto API, and MD5, which Web Crypto doesn't offer, is implemented in the page. The text never leaves your device, which matters if you are hashing something sensitive.",
    ],
    howTo: [
      "Type or paste the text, or press Load example.",
      "Turn on Uppercase hex if the system you compare with uses capital letters.",
      "Press Generate hashes to get all five at once.",
      "Copy the line you need.",
    ],
    formats: [
      "Input: text, hashed as UTF-8 bytes. Line breaks and trailing spaces count, so copy exactly what you mean to hash.",
      "Output: one line per algorithm with the hash in hexadecimal: MD5 (32 characters), SHA-1 (40), SHA-256 (64), SHA-384 (96) and SHA-512 (128).",
      "Empty text is valid input and has well-known hashes, such as d41d8cd98f00b204e9800998ecf8427e for MD5.",
    ],
    limitations: [
      "Files are hashed as text, so binary files such as images or archives won't match a checksum computed on their raw bytes.",
      "MD5 and SHA-1 are broken for security; use them only for checksums and compatibility, never for passwords or signatures.",
      "This is not a password hasher: storing passwords needs a slow, salted algorithm such as bcrypt, scrypt or Argon2.",
      "HMAC (hashing with a secret key) is not offered.",
    ],
    examples: [
      {
        title: "Hashing a word",
        note: "The five hashes of the word hello. Each algorithm gives a hash of a different, fixed length.",
        input: "hello",
        output:
          "MD5:     5d41402abc4b2a76b9719d911017c592\nSHA-1:   aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d\nSHA-256: 2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824\nSHA-384: 59e1748777448c69de6b800d7a33bbfb9ff1b463e44354c3553bcdb9c666fa90125a3c79f90397bdf5f6a13de828684f\nSHA-512: 9b71d224bd62f3785d96d46ad3ea3d73319bfbc2890caadae2dff72519673ca72323c3d99ba5c11d7c7acc6e14b8c5da0c4663475c2e5c3adef46f73bcdec043",
      },
      {
        title: "Uppercase hex for comparison",
        note: "With Uppercase hex turned on, the hashes of abc use capital letters. The value is the same; only the letter case differs.",
        input: "abc",
        options: { uppercase: true },
        output:
          "MD5:     900150983CD24FB0D6963F7D28E17F72\nSHA-1:   A9993E364706816ABA3E25717850C26C9CD0D89D\nSHA-256: BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD\nSHA-384: CB00753F45A35E8BB5A03D699AC65007272C32AB0EDED1631A8B605A43FF5BED8086072BA1E7CC2358BAECA134C825A7\nSHA-512: DDAF35A193617ABACC417349AE20413112E6FA4E89A97EA20A9EEEE64B55D39A2192992A274FC1A836BA3C23A3FEEBBD454D4423643CE80E2A9AC94FA54CA49F",
      },
    ],
    errors: [
      {
        message: "My hash doesn't match the one from the command line",
        cause: "The two inputs differ invisibly, most often by a trailing line break: echo adds one unless you use echo -n.",
        fix: "Compare with printf '%s' 'text' | sha256sum, and check for trailing spaces or a final newline in the text you pasted.",
      },
      {
        message: "A file's checksum doesn't match",
        cause: "The tool hashes text, and a file read as text may differ from its raw bytes, especially for binary files.",
        fix: "Use a command-line tool such as sha256sum or certutil -hashfile for files, and this tool for text.",
      },
    ],
    faq: [
      {
        question: "Which hash algorithm should I use?",
        answer:
          "SHA-256 for checksums and integrity checks in new systems. Use MD5 or SHA-1 only when an existing system requires them, and use bcrypt, scrypt or Argon2 for passwords.",
      },
      {
        question: "Can a hash be reversed to get the original text?",
        answer:
          "Not by calculation; hash functions are one-way. Short or common inputs can still be found by guessing, which is why lookup tables exist for unsalted MD5 hashes of common passwords.",
      },
      {
        question: "Why do accented letters or emoji give different hashes elsewhere?",
        answer:
          "The hash depends on the bytes. This tool uses UTF-8, the standard encoding; a system that encodes text as UTF-16 or Latin-1 produces different bytes and so a different hash.",
      },
      {
        question: "Is my text sent anywhere?",
        answer:
          "It isn't. The hashes are computed by your browser's built-in cryptography and a small MD5 routine in the page, with no network request.",
      },
    ],
    related: ["base64-encoder", "uuid-generator", "jwt-decoder", "url-encoder"],
  },

  "color-converter": {
    title: "Color Converter – HEX to RGB, HSL, HSV and CMYK",
    h1: "Color Converter",
    metaDescription:
      "Convert any CSS colour between HEX, RGB, HSL, HSV and CMYK, find its CSS name and check WCAG contrast against white and black, all on your device.",
    intro:
      "Paste one colour in any CSS notation and get it back as HEX, RGB, HSL, HSV and CMYK, with its WCAG contrast ratio against white and black text.",
    about: [
      "Design tools, CSS and print each describe colour in their own notation. This converter reads hex codes (3, 4, 6 or 8 digits), rgb() and rgba(), hsl() and hsla() in both the comma and the modern space syntax, and the 148 named CSS colours such as rebeccapurple.",
      "Next to the conversions it reports the WCAG 2 contrast ratio of the colour against pure white and pure black, rated AAA, AA, AA for large text only, or failing. That tells you at a glance whether the colour works for text or as a background behind text.",
    ],
    howTo: [
      "Enter a colour, for example #15803d, rgb(21 128 61) or seagreen.",
      "Press Convert colour.",
      "Read each notation on its own line and copy the one your stylesheet or design file needs.",
      "Check the two contrast lines before using the colour for text.",
    ],
    formats: [
      "Hex: #rgb, #rgba, #rrggbb or #rrggbbaa, with or without the leading #, in any letter case.",
      "Functions: rgb(21, 128, 61), rgb(21 128 61 / 50%), hsl(142 72% 29%) and hsla() forms; hue may be written in deg, turn, rad or grad.",
      "Names: all 148 CSS named colours, plus transparent.",
      "Output: HEX, RGB and HSL in CSS syntax, HSV and CMYK as percentages, the CSS name when the colour has one, and two contrast ratios.",
    ],
    limitations: [
      "Values are rounded to whole numbers, so converting HSL back to hex can differ by one step from the original.",
      "CMYK is the simple mathematical conversion; real printing uses colour profiles, so ask your printer for exact values.",
      "Modern wide-gamut notations such as oklch(), lab() and color(display-p3 …) are not read yet.",
      "Contrast ignores transparency and is measured for the fully opaque colour.",
    ],
    examples: [
      {
        title: "A brand green in every notation",
        note: "The hex code #15803d converted to the other notations. White text on it passes AA, while black text only reaches the large-text level.",
        input: "#15803d",
        output:
          "HEX:   #15803d\nRGB:   rgb(21 128 61)\nHSL:   hsl(142 72% 29%)\nHSV:   142°, 84%, 50%\nCMYK:  84%, 0%, 52%, 50%\nContrast with white: 5.02:1 (AA)\nContrast with black: 4.19:1 (AA large text only)",
      },
      {
        title: "A translucent colour with a CSS name",
        note: "Modern rgb() syntax with 50% alpha. The alpha becomes the last two hex digits (80), and the opaque colour turns out to be the named colour dodgerblue.",
        input: "rgb(30 144 255 / 50%)",
        output:
          "HEX:   #1e90ff80\nRGB:   rgb(30 144 255 / 0.5)\nHSL:   hsl(210 100% 56% / 0.5)\nHSV:   210°, 88%, 100%\nCMYK:  88%, 44%, 0%, 0%\nName:  dodgerblue\nContrast with white: 3.24:1 (AA large text only)\nContrast with black: 6.49:1 (AA)",
      },
    ],
    errors: [
      {
        message: '"#12345" is not a hex colour: use 3, 4, 6 or 8 hex digits, such as #0f0 or #00ff00.',
        cause: "A hex colour with 5 or 7 digits is usually a typo or a truncated copy.",
        fix: "Check the original value and add the missing digit; #0f0 is short for #00ff00.",
        verifyWith: "#12345",
      },
      {
        message: "rgb() needs 3 values and an optional alpha, such as rgb(21 128 61 / 50%).",
        cause: "A value is missing, or the commas and spaces are mixed in a way CSS doesn't allow.",
        fix: "Write either rgb(21, 128, 61) with commas or rgb(21 128 61) with spaces, and put the alpha after a slash.",
        verifyWith: "rgb(1, 2)",
      },
      {
        message: '"banana" isn\'t a colour this tool understands. Use hex (#1e90ff), rgb(), hsl() or a CSS colour name such as dodgerblue.',
        cause: "The word is not one of the CSS named colours, or the value uses a notation the tool doesn't read, such as oklch().",
        fix: "Use the hex or rgb() value from your design tool instead.",
        verifyWith: "banana",
      },
    ],
    faq: [
      {
        question: "How do I convert HEX to RGB?",
        answer:
          "Split the six digits into three pairs and read each pair as a base-16 number: #15803d is 15, 80 and 3d, which is 21, 128 and 61. Pasting the code here does the same thing and gives you the other notations too.",
      },
      {
        question: "What contrast ratio does text need?",
        answer:
          "WCAG 2 asks for at least 4.5:1 for normal text (level AA) and 3:1 for large text, which is about 24px, or 19px when bold. Level AAA raises the bar to 7:1.",
      },
      {
        question: "What is the difference between HSL and HSV?",
        answer:
          "Both use a hue angle, but HSL's lightness puts pure white at 100%, whereas HSV's value puts the fully saturated colour at 100%. CSS supports hsl(); HSV is what most colour pickers use.",
      },
      {
        question: "What does the 8-digit hex code mean?",
        answer:
          "The last two digits are the alpha channel: ff is opaque, 80 is about half transparent and 00 is invisible. Every current browser supports the #rrggbbaa form.",
      },
    ],
    related: ["number-base-converter", "css-minify", "css-formatter", "hash-generator"],
  },

  "number-base-converter": {
    title: "Number Base Converter – Decimal, Hex, Binary, Octal",
    h1: "Number Base Converter",
    metaDescription:
      "Convert whole numbers between decimal, hexadecimal, octal and binary. Reads 0x, 0o and 0b prefixes, handles negative and very large integers. Free, in-browser.",
    intro:
      "Turn an integer into decimal, hexadecimal, octal and binary at once, including numbers far bigger than 64 bits.",
    about: [
      "Programmers meet the same number in several bases: hex in colour codes and memory addresses, binary in bit flags, octal in Unix file permissions. Type one number and this converter shows all four, plus how many bits it takes.",
      "The input base is read from the prefix (0x for hex, 0o for octal, 0b for binary); without one the number is treated as decimal, or you can choose the base yourself. Arithmetic uses JavaScript BigInt, so there is no rounding even for numbers with hundreds of digits.",
    ],
    howTo: [
      "Type a number such as 255, 0xff, 0o377 or 0b11111111.",
      "For digits without a prefix, such as ff or 1010, choose the matching Input base.",
      "Press Convert number to see the four bases and the bit count.",
    ],
    formats: [
      "Input: one whole number, optionally signed, with an optional 0x, 0o or 0b prefix in either case.",
      "Underscores, commas and spaces between digits are ignored, so 1_000_000 and 0xFF_FF both work.",
      "Output: decimal with thousands separators, hexadecimal in capitals with 0x, octal with 0o, and binary with 0b in groups of four digits.",
    ],
    limitations: [
      "Fractions are not converted; 12.5 is rejected.",
      "Negative numbers are shown with a minus sign, not as two's complement, because the bit width would be a guess.",
      "One number per run; the tool does not convert a list.",
    ],
    examples: [
      {
        title: "A hexadecimal value with a separator",
        note: "The 0x prefix selects hexadecimal and the underscore is ignored. 0xFFFF is the largest unsigned 16-bit value.",
        input: "0xFF_FF",
        output: "Decimal:      65,535\nHexadecimal:  0xFFFF\nOctal:        0o177777\nBinary:       0b1111 1111 1111 1111\nBits needed:  16",
      },
      {
        title: "Binary digits without a prefix",
        note: "With Input base set to Binary (2), the digits 1010 are read as binary and become ten.",
        input: "1010",
        options: { base: "2" },
        output: "Decimal:      10\nHexadecimal:  0xA\nOctal:        0o12\nBinary:       0b1010\nBits needed:  4",
      },
    ],
    errors: [
      {
        message: '"f" is not a decimal digit. For hexadecimal, add 0x in front or set the input base to 16.',
        cause: "Without a prefix the input is read as decimal, and letters are not decimal digits.",
        fix: "Write 0xff, or set Input base to Hexadecimal (16).",
        verifyWith: "ff",
      },
      {
        message: "Only whole numbers are supported.",
        cause: "The input contains a decimal point.",
        fix: "Convert the integer part on its own; base conversion of fractions is not offered.",
        verifyWith: "12.5",
      },
      {
        message: "Enter one number at a time; the input has more than one line.",
        cause: "A list of numbers was pasted.",
        fix: "Convert the numbers one by one.",
        verifyWith: "1\n2",
      },
    ],
    faq: [
      {
        question: "How do I convert decimal to binary by hand?",
        answer:
          "Divide by 2 repeatedly and write down the remainders, then read them from last to first. For 10 the remainders are 0, 1, 0, 1, so 10 in binary is 1010.",
      },
      {
        question: "Why does hexadecimal use letters?",
        answer:
          "Base 16 needs sixteen digit symbols, and after 0–9 the letters a–f stand for ten to fifteen. Each hex digit is exactly four bits, which is why hex is a compact way to write binary.",
      },
      {
        question: "Is there a size limit?",
        answer:
          "There's no fixed limit: the tool uses BigInt, so a 256-bit hash value or a 30-digit decimal number converts exactly. Very long inputs only take longer to display.",
      },
      {
        question: "What is octal used for today?",
        answer:
          "Mostly Unix file permissions, where 755 means rwxr-xr-x: each octal digit holds the three read, write and execute bits for one class of user.",
      },
    ],
    related: ["color-converter", "timestamp-converter", "hash-generator", "base64-encoder"],
  },

  "url-parser": {
    title: "URL Parser – Split a URL into Host, Path and Query",
    h1: "URL Parser",
    metaDescription:
      "Break a URL into scheme, user, host, port, path, query and fragment, and list every decoded query parameter. Uses the browser's own URL rules.",
    intro:
      "See how a browser reads a URL: scheme, host, port, path, fragment and every query parameter, decoded and listed one per line.",
    about: [
      "Long tracking links and API calls hide their structure in a single line of percent-encoded text. This parser uses the WHATWG URL standard that browsers follow, so the parts it reports are the ones a browser or fetch() would actually use.",
      "Query parameters are decoded (%20 and + become spaces) and listed in order, repeats included, which makes it easy to spot a duplicated or misspelled parameter. A password in the URL is reported as present but never displayed.",
    ],
    howTo: [
      "Paste a complete URL that includes its scheme, such as https://.",
      "Press Parse URL.",
      "Read the parts in the table and the decoded parameter list underneath.",
      "Copy any value you need, or edit the URL and parse again.",
    ],
    formats: [
      "Input: one absolute URL, for example https://, http://, ftp:// or mailto:.",
      "Output: labelled lines for scheme, username, host, port, path, query, fragment and origin, followed by the query parameters as name = value.",
      "The port line shows the default port (443 for https, 80 for http) when the URL doesn't name one.",
    ],
    limitations: [
      "Relative URLs such as /path?q=1 can't be parsed without a base URL; add the scheme and host first.",
      "Parameters are shown as written; the parser doesn't interpret nested JSON or arrays inside them.",
      "Internationalised domain names are shown in punycode (xn--), the form used on the network.",
    ],
    examples: [
      {
        title: "A shop search URL",
        note: "The path is decoded (caf%C3%A9 becomes café) and the repeated tag parameter is listed twice, in order.",
        input: "https://user@shop.example.com:8443/search/caf%C3%A9?q=red+shoes&size=42&tag=sale&tag=new#results",
        output:
          "Scheme:   https\nUsername: user\nHost:     shop.example.com\nPort:     8443\nPath:     /search/café\nQuery:    ?q=red+shoes&size=42&tag=sale&tag=new\nFragment: results\nOrigin:   https://shop.example.com:8443\n\nQuery parameters (4):\n  q = red shoes\n  size = 42\n  tag = sale\n  tag = new",
      },
      {
        title: "A mailto link",
        note: "A mailto: URL has no host or port, so those lines are left out and the address appears as the path.",
        input: "mailto:team@example.com?subject=Hi%20there",
        output:
          "Scheme:   mailto\nPath:     team@example.com\nQuery:    ?subject=Hi%20there\nFragment: (none)\nOrigin:   (opaque)\n\nQuery parameters (1):\n  subject = Hi there",
      },
    ],
    errors: [
      {
        message: '"example.com/path" has no scheme. Add one, such as https://example.com/path, so it can be parsed as an absolute URL.',
        cause: "Without a scheme the text is a relative reference, and its parts can't be told apart.",
        fix: "Put https:// in front of the address.",
        verifyWith: "example.com/path",
      },
      {
        message: "Enter one URL; the input contains spaces.",
        cause: "Several URLs, or a URL with words around it, were pasted together.",
        fix: "Paste only the URL itself, starting with its scheme.",
        verifyWith: "see example",
      },
    ],
    faq: [
      {
        question: "What is the difference between the host and the origin?",
        answer:
          "The host is the domain name alone. The origin combines scheme, host and port, and it is what browsers compare for the same-origin policy and CORS.",
      },
      {
        question: "Why does the fragment never reach the server?",
        answer:
          "Browsers keep everything after # on the client. It points to a part of the page or carries state for a single-page app, so the server never sees it in the request.",
      },
      {
        question: "Why is + shown as a space in the parameters?",
        answer:
          "In query strings, form encoding writes spaces as +, and URLSearchParams decodes it that way. In the path, by contrast, a + is a literal plus sign.",
      },
      {
        question: "Does parsing a URL open it?",
        answer:
          "No request is made. The URL is split by the URL parser built into your browser, and nothing is fetched or logged.",
      },
    ],
    related: ["url-decoder", "url-encoder", "jwt-decoder", "base64-decoder"],
  },

  "lorem-ipsum-generator": {
    title: "Lorem Ipsum Generator – Paragraphs, Sentences or Words",
    h1: "Lorem Ipsum Generator",
    metaDescription:
      "Generate lorem ipsum dummy text by paragraphs, sentences or words, starting with the classic opening or not. Repeatable output, one click to copy.",
    intro:
      "Make placeholder text for mock-ups, layouts and test data: choose paragraphs, sentences or words and how many you need.",
    about: [
      "Lorem ipsum is scrambled Latin, derived from a passage of Cicero, that typesetters have used for centuries so that a layout can be judged without the words drawing attention. This generator builds sentences of 6 to 14 words and paragraphs of 4 to 7 sentences from the traditional vocabulary.",
      "The text is pseudo-random but repeatable: asking for the same amount always returns the same words. That keeps screenshots and visual regression tests stable when a page is rebuilt.",
    ],
    howTo: [
      "Type how many you need, or leave the box empty for three.",
      "Choose paragraphs, sentences or words under Generate.",
      "Turn off Start with “Lorem ipsum” if the text should not begin with the familiar opening.",
      "Press Generate and copy the text into your design.",
    ],
    formats: [
      "Input: a whole number; up to 50 paragraphs, 200 sentences or 2,000 words.",
      "Output: plain text with a blank line between paragraphs and no HTML tags.",
      "The status line reports the amount generated and, for paragraphs and sentences, the total word count.",
    ],
    limitations: [
      "The words are Latin-like filler only, so they can't test line breaking in languages with long compounds or right-to-left scripts.",
      "Paragraphs are not wrapped in <p> tags; add them yourself if you paste into HTML.",
      "The vocabulary is fixed, so very long outputs repeat words often.",
    ],
    examples: [
      {
        title: "Twelve words for a button or heading",
        note: "In words mode the output starts with the classic opening and is cut at exactly twelve words, with no closing full stop.",
        input: "12",
        options: { unit: "words" },
        output: "Lorem ipsum dolor sit amet consectetur adipiscing elit pariatur id elit aliquip",
      },
      {
        title: "Three sentences without the classic opening",
        note: "With the opening turned off, the first sentence is as random as the rest, which looks less obviously like filler.",
        input: "3",
        options: { unit: "sentences", lorem: false },
        output:
          "Officia bibendum etiam vulputate et nullam sollicitudin non aliqua culpa risus mauris. Mauris aute laborum incididunt excepteur a duis dolore cupidatat risus elit aliquip. Est ex adipiscing non labore tempor incididunt excepteur.",
      },
    ],
    errors: [
      {
        message: "Enter a whole number of paragraphs from 1 to 50.",
        cause: "The amount is above the limit, zero, or not a whole number.",
        fix: "Ask for 50 paragraphs or fewer, or switch to sentences or words for finer control.",
        verifyWith: "60",
      },
      {
        message: "The same text appears every time",
        cause: "Output is deliberately repeatable for a given amount and unit.",
        fix: "Change the number or the unit to get different text.",
      },
    ],
    faq: [
      {
        question: "What does lorem ipsum mean?",
        answer:
          "Nothing, as written. It comes from Cicero's De finibus bonorum et malorum of 45 BC, but words were cut and changed so that it reads like Latin without making sense.",
      },
      {
        question: "Why use lorem ipsum instead of real text?",
        answer:
          "Readable placeholder copy invites people to review the wording instead of the design. Filler that looks like text but can't be read keeps attention on layout and typography.",
      },
      {
        question: "Can I use the generated text commercially?",
        answer:
          "Yes; lorem ipsum is centuries old and in the public domain. Just remember to replace it before launch, because search engines treat leftover filler as thin content.",
      },
      {
        question: "How many words are in a paragraph?",
        answer:
          "Here, between about 25 and 100: four to seven sentences of six to fourteen words each. The status line shows the exact total after each run.",
      },
    ],
    related: ["word-counter", "text-case-converter", "text-sort", "uuid-generator"],
  },

  "yaml-to-json": {
    title: "YAML to JSON Converter – Anchors, Multi-Document",
    h1: "YAML to JSON Converter",
    metaDescription:
      "Convert YAML to formatted JSON in your browser. Resolves anchors and aliases, handles multi-document files and reports errors with line and column.",
    intro:
      "Turn a YAML config, manifest or CI file into JSON: anchors are expanded, comments are dropped and any syntax error is reported with its line.",
    about: [
      "YAML is pleasant to write by hand, but most APIs, schema validators and programming languages work with JSON. This converter parses YAML 1.2 with the same rules as modern tooling and writes the result as indented JSON, ready for jq, a request body or a test fixture.",
      "Anchors (&name) and aliases (*name) are expanded into full copies, so the JSON shows exactly what a program reading the YAML receives. A file with several documents separated by --- becomes a JSON array with one item per document.",
    ],
    howTo: [
      "Paste your YAML, drop in a .yml or .yaml file, or try the built-in example.",
      "Pick 2 spaces, 4 spaces or tabs for the JSON indentation.",
      "Press Convert to JSON.",
      "Check the message above the editors for notes on multiple documents or values JSON can't hold.",
    ],
    formats: [
      "Input: YAML 1.2 with block or flow style, comments, anchors, aliases, multi-line strings and several documents.",
      "Output: JSON with the indentation you chose; keys keep their order from the YAML.",
      "Merge keys such as <<: *defaults are applied, so the shared settings appear in each block that merges them.",
      "Plain scalars are typed by the YAML 1.2 core schema: true and false become booleans, numbers become numbers, null and ~ become null, and everything else stays a string.",
    ],
    limitations: [
      "Comments have no JSON equivalent and are dropped.",
      "Under YAML 1.2, yes, no, on and off are strings, not booleans; older YAML 1.1 tools read them differently.",
      "Unquoted numbers lose formatting: 01234 becomes 1234 and 1.10 becomes 1.1, so quote version numbers and codes in the YAML.",
      "Custom tags such as !Ref or !Sub from CloudFormation are kept as plain values without their tag.",
    ],
    examples: [
      {
        title: "Two documents in one file",
        note: "The --- separator starts a second document, so the output is an array of both. JSON has no infinity, so .inf becomes null and the message says so.",
        input: "- name: alpha\n  enabled: true\n---\n- name: beta\n  ratio: .inf",
        output:
          '[\n  [\n    {\n      "name": "alpha",\n      "enabled": true\n    }\n  ],\n  [\n    {\n      "name": "beta",\n      "ratio": null\n    }\n  ]\n]',
      },
      {
        title: "How unquoted values are typed",
        note: "Under YAML 1.2, 1.10 is a number and loses its trailing zero, 01234 loses its leading zero, while yes and the date stay strings.",
        input: "version: 1.10\nenabled: yes\nzip: 01234\nwhen: 2024-05-01",
        output: '{\n  "version": 1.1,\n  "enabled": "yes",\n  "zip": 1234,\n  "when": "2024-05-01"\n}',
      },
    ],
    errors: [
      {
        message: "YAML error: Map keys must be unique at line 3, column 3",
        cause: "The same key appears twice in one mapping. Some parsers silently keep the last one, which hides mistakes, so this one stops instead.",
        fix: "Delete or rename one of the two keys on the reported line.",
        verifyWith: "server:\n  port: 8080\n  port: 9090",
      },
      {
        message: "YAML error: Tabs are not allowed as indentation at line 2, column 1",
        cause: "YAML indentation must use spaces; a tab often sneaks in from an editor setting.",
        fix: "Replace the tabs at the start of the line with spaces, and set your editor to insert spaces in YAML files.",
        verifyWith: "a:\n\tb: 1",
      },
      {
        message: "YAML error: Flow sequence in block collection must be sufficiently indented and end with a ] at line 1, column 11",
        cause: "A list written in square brackets is missing its closing ].",
        fix: "Add the closing bracket, or write the list as indented lines starting with a dash.",
        verifyWith: "key: [1, 2",
      },
    ],
    faq: [
      {
        question: "Are YAML comments kept in the JSON?",
        answer:
          "They can't be, because JSON has no comment syntax. If you need the notes, keep the YAML as the source file and generate the JSON from it.",
      },
      {
        question: "What happens to anchors and aliases?",
        answer:
          "Each alias is replaced by a full copy of the anchored value. The JSON can therefore be longer than the YAML, but it contains exactly the data a program would load.",
      },
      {
        question: "Can it convert a Kubernetes file with several resources?",
        answer:
          "Multi-resource manifests work: a file with several resources separated by --- becomes a JSON array, one object per resource, in file order.",
      },
      {
        question: "Is a large YAML file safe to paste?",
        answer:
          "It's converted on your device without an upload. Alias expansion is capped, so a malicious file that multiplies aliases can't freeze the tab.",
      },
    ],
    related: ["json-to-yaml", "yaml-validator", "yaml-formatter", "json-formatter"],
  },

  "json-to-yaml": {
    title: "JSON to YAML Converter – Clean, Readable YAML Output",
    h1: "JSON to YAML Converter",
    metaDescription:
      "Convert JSON to readable YAML with 2- or 4-space indentation. Ambiguous strings like yes, on and 0123 are quoted so every YAML parser reads them right.",
    intro:
      "Paste JSON and get YAML you can drop into a config file, a Helm values file or a CI pipeline, with indentation you choose.",
    about: [
      "YAML is a superset of JSON, but block-style YAML without braces and quotes is far easier to read and review. This converter writes each object as indented key: value lines and each array as a dash list, and keeps the key order of the JSON.",
      "Quotes are added only where they matter: around strings that contain characters like : or #, and around strings that older YAML 1.1 readers such as PyYAML would turn into booleans, numbers or dates. Multi-line strings become literal blocks with |-, so line breaks stay visible.",
    ],
    howTo: [
      "Paste the JSON, open a .json file with Upload file, or start from the example.",
      "Choose 2 or 4 spaces of indentation.",
      "Press Convert to YAML.",
      "Copy the YAML or download it as a .yaml file.",
    ],
    formats: [
      "Input: one valid JSON value, usually an object or an array.",
      "Output: block-style YAML; empty objects and arrays are written as {} and [].",
      "Strings are left unquoted unless they would be misread: \"yes\", \"0123\", \"2024-01-01\", \"1:20\" and strings containing \": \" or \" #\" get double quotes.",
    ],
    limitations: [
      "The JSON must be valid; comments and trailing commas are rejected with the position of the problem.",
      "Repeated objects are written out in full rather than as YAML anchors.",
      "Integers beyond 2^53 lose precision when the JSON is read, as in every JavaScript tool.",
    ],
    examples: [
      {
        title: "A service config",
        note: "Objects become indented blocks and arrays become dash lists. The description is quoted because it contains a colon followed by a space.",
        input:
          '{"service":"checkout-api","replicas":3,"image":{"name":"shop/checkout","tag":"2.4.1"},"ports":[8080,8443],"debug":false,"owner":null,"description":"Handles carts & payments: EU only","greeting":"Grüße 👋"}',
        output:
          'service: checkout-api\nreplicas: 3\nimage:\n  name: shop/checkout\n  tag: 2.4.1\nports:\n  - 8080\n  - 8443\ndebug: false\nowner: null\ndescription: "Handles carts & payments: EU only"\ngreeting: Grüße 👋',
      },
      {
        title: "Strings that need protecting",
        note: "The line break turns into a |- block. The key and value yes, and the zip code with a leading zero, are quoted so no parser reads them as a boolean or a number.",
        input: '{"bio":"Line one\\nLine two","yes":"yes","num":"0123","empty":""}',
        output: 'bio: |-\n  Line one\n  Line two\n"yes": "yes"\nnum: "0123"\nempty: ""',
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Expected double-quoted property name in JSON at position 8 (line 1 column 9)",
        cause: "A trailing comma after the last property; JSON does not allow it.",
        fix: "Remove the comma before the closing brace, or run the input through the JSON validator to find every problem.",
        verifyWith: '{"a": 1,}',
      },
      {
        message: "Enter some JSON to convert to YAML first.",
        cause: "The input box is empty.",
        fix: "Paste JSON or load the example.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "Is every JSON file also valid YAML?",
        answer:
          "Nearly always: YAML 1.2 was designed as a superset of JSON. Converting is still worthwhile, because block-style YAML is much easier to read, diff and comment.",
      },
      {
        question: "Why are some of my strings quoted?",
        answer:
          "Without quotes they would change type. Under YAML 1.1, which PyYAML and some Kubernetes tools still use, an unquoted yes is true and 0123 is a number, so the converter quotes them.",
      },
      {
        question: "Should I use 2 or 4 spaces?",
        answer:
          "Two spaces is the convention for Kubernetes, Docker Compose, GitHub Actions and most other YAML. Pick four only if your team's style guide asks for it.",
      },
      {
        question: "Can I convert the YAML back to JSON?",
        answer:
          "Yes, with the YAML to JSON converter. The round trip gives back the same data, though JSON formatting such as spacing is not preserved.",
      },
    ],
    related: ["yaml-to-json", "yaml-formatter", "json-formatter", "json-to-xml"],
  },

  "yaml-validator": {
    title: "YAML Validator – Check YAML Syntax and List Every Error",
    h1: "YAML Validator",
    metaDescription:
      "Validate YAML online and see every syntax error with its line and column: bad indentation, tabs, duplicate keys, unclosed quotes and unknown aliases.",
    intro:
      "Check a YAML file before it breaks a deployment: every syntax error is listed with its line and column, not only the first one.",
    about: [
      "A YAML mistake usually surfaces late, as a failed pipeline or a pod that won't start. This validator parses the whole file with a strict YAML 1.2 parser and lists up to ten errors at once, so you can fix them in one pass.",
      "Besides indentation and quoting problems it catches mistakes that lenient parsers let through: duplicate keys, where one value silently replaces the other, and aliases that point to an anchor that doesn't exist. A valid file gets a short summary of what each document contains.",
    ],
    howTo: [
      "Paste YAML or upload a .yaml or .yml file.",
      "Press Validate YAML.",
      "Fix the errors from the top, since one early mistake can cause the ones after it, then validate again.",
    ],
    formats: [
      "Input: one or more YAML documents, separated by ---.",
      "Valid input: the number of documents and, for each, whether it is a mapping, a list or a single value, with its size.",
      "Invalid input: up to ten errors, each with its line and column.",
    ],
    limitations: [
      "This checks syntax, not meaning: a Kubernetes manifest with a misspelled field still passes. Use a schema-aware tool such as kubectl --dry-run for that.",
      "Rules are YAML 1.2; files written for YAML 1.1 parsers are accepted, but some of their values are typed differently.",
      "To fix indentation automatically, use the YAML formatter after the file validates.",
    ],
    examples: [
      {
        title: "A file with several documents",
        note: "Each document between --- separators is summarised on its own line.",
        input: "a: 1\n---\n- x\n- y\n---\njust text",
        output: "Valid YAML: 3 documents.\nDocument 1: a mapping with 1 top-level key\nDocument 2: a list of 2 items\nDocument 3: a single string value",
      },
      {
        title: "Several mistakes reported at once",
        note: "A duplicate name key and a list item indented one space too little. The misplaced dash causes three errors on line 5, which disappear together when it is fixed.",
        input: "name: app\nname: app2\nitems:\n  - a\n - b",
        output:
          "Invalid YAML (4 errors):\n- Map keys must be unique at line 2, column 1\n- A block sequence may not be used as an implicit map key at line 5, column 1\n- Implicit keys need to be on a single line at line 5, column 2\n- Implicit map keys need to be followed by map values at line 5, column 2",
        error: true,
      },
    ],
    errors: [
      {
        message: "Invalid YAML (1 error):\n- Unresolved alias (the anchor must be set before the alias): missing",
        cause: "An alias such as *missing refers to an anchor that is not defined, or is defined further down the file.",
        fix: "Define the anchor (&missing) before the first place it is used, or correct the spelling.",
        verifyWith: "a: &x [1]\nb: *x\nc: *missing",
      },
      {
        message: "Invalid YAML (1 error):\n- Missing closing \"quote at line 2, column 1",
        cause: "A double-quoted string has no closing quote, so the parser reads to the end of the file.",
        fix: "Add the closing quote on the line where the string starts.",
        verifyWith: 'title: "unclosed\n',
      },
    ],
    faq: [
      {
        question: "Why does an error point to the line after my mistake?",
        answer:
          "The parser only notices a problem when the next line can't continue what came before, such as an unclosed bracket. Look at the reported line and the one above it.",
      },
      {
        question: "Are duplicate keys really an error?",
        answer:
          "The YAML specification requires keys in a mapping to be unique. Many parsers quietly keep the last value instead, which is how a setting gets lost, so this validator reports them.",
      },
      {
        question: "Can tabs be used in YAML?",
        answer:
          "Not for indentation. Tabs are allowed inside values and comments, but every indent must be made of spaces.",
      },
      {
        question: "How is this different from the YAML formatter?",
        answer:
          "The formatter rewrites the file with consistent indentation and stops at the first error. The validator changes nothing and lists all the errors it finds.",
      },
    ],
    related: ["yaml-formatter", "yaml-to-json", "json-to-yaml", "json-validator"],
  },

  "json-to-tsv": {
    title: "JSON to TSV Converter – Tab-Separated Values Online",
    h1: "JSON to TSV Converter",
    metaDescription:
      "Convert a JSON array to TSV (tab-separated values) that pastes straight into Excel, Google Sheets or a database import. Nested objects become dotted columns.",
    intro:
      "Turn a JSON array of objects into tab-separated values: one header row, one line per object, ready to paste into a spreadsheet or load into a database.",
    about: [
      "TSV is the simplest table format there is: columns are separated by a tab and rows by a line break. Because real data rarely contains tabs, TSV needs no quoting, which is why pasting it into Excel or Google Sheets fills the cells directly and why tools like PostgreSQL COPY and BigQuery load it so readily.",
      "Every object becomes a row and every key becomes a column, in the order keys first appear. Nested objects are flattened into dotted column names such as stock.warehouse, and arrays are kept as JSON text in a single cell.",
    ],
    howTo: [
      "Paste a JSON array of objects, or a single object, or load the example.",
      "Press Convert to TSV.",
      "Click Copy and paste into the first cell of a spreadsheet, or download the result as a .tsv file for an import.",
    ],
    formats: [
      "Input: a JSON array of objects, or one object for a single row.",
      "Output: a header row with every key, then one row per object; missing keys and null values leave the cell empty.",
      "Escapes: a tab, line break or backslash inside a value is written as \\t, \\n, \\r or \\\\ so it can't split a row or a cell. No other characters are changed.",
    ],
    limitations: [
      "Arrays inside an object are not spread over several rows; they stay as JSON text in one cell.",
      "Readers that don't understand the backslash escapes will show \\n literally; Excel is one of them, so remove line breaks from values first if that matters.",
      "Every value becomes text, so a spreadsheet decides for itself whether 0123 is a number.",
    ],
    examples: [
      {
        title: "Products with nested stock levels",
        note: "The stock object becomes two dotted columns, and the tags array stays as JSON in its cell. The comma in the first name needs no quoting, unlike in CSV.",
        input:
          '[{"sku":"TEA-01","name":"Green tea, 50 bags","price":4.5,"stock":{"warehouse":120,"store":8}},{"sku":"MUG-07","name":"Mug “Morning”","price":12,"stock":{"warehouse":30,"store":0},"tags":["gift"]}]',
        output:
          'sku\tname\tprice\tstock.warehouse\tstock.store\ttags\nTEA-01\tGreen tea, 50 bags\t4.5\t120\t8\t\nMUG-07\tMug “Morning”\t12\t30\t0\t["gift"]',
      },
      {
        title: "Values with a line break, a backslash and a tab",
        note: "The three special characters are escaped, so the row stays on one line with four cells. The message reports how many characters were escaped.",
        input: '[{"id":1,"note":"Line one\\nLine two","path":"C:\\\\temp","cols":"a\\tb"}]',
        output: "id\tnote\tpath\tcols\n1\tLine one\\nLine two\tC:\\\\temp\ta\\tb",
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Expected property name or '}' in JSON at position 2 (line 1 column 3)",
        cause: "The input uses single quotes, as JavaScript allows; JSON requires double quotes around keys and strings.",
        fix: "Replace the single quotes with double quotes, or check the input in the JSON validator, which points to each mistake.",
        verifyWith: "[{'id': 1}]",
      },
      {
        message: "The output shows \\n instead of a line break",
        cause: "A value contained a line break, which TSV can't hold inside a cell, so it was escaped.",
        fix: "Leave it if the target reads TSV escapes, as databases do; for a spreadsheet, replace line breaks in the JSON with spaces before converting.",
      },
      {
        message: "Every row ends up in one spreadsheet column",
        cause: "The spreadsheet split the pasted text on commas rather than tabs, usually because of a saved import setting.",
        fix: "Paste into a fresh sheet, or use the spreadsheet's text-to-columns feature and choose Tab as the separator.",
      },
    ],
    faq: [
      {
        question: "What is the difference between TSV and CSV?",
        answer:
          "CSV separates cells with commas and wraps values that contain commas or quotes in double quotes. TSV uses tabs and avoids quoting altogether, which makes it easier to parse and paste, as long as values contain no tabs.",
      },
      {
        question: "How do I open a TSV file in Excel?",
        answer:
          "Paste the copied output into cell A1 and Excel splits it into columns on its own. For a downloaded .tsv file, use Data › From Text/CSV and select Tab as the delimiter.",
      },
      {
        question: "Why does a nested object become several columns?",
        answer:
          "A table cell holds one value, so each nested field gets a column of its own named after its path, such as stock.store. Objects with different keys simply leave unused cells empty.",
      },
      {
        question: "Can I turn the TSV back into JSON?",
        answer:
          "The CSV to JSON converter detects tabs automatically and rebuilds one object per row from the header. Dotted column names come back as flat keys, not nested objects.",
      },
    ],
    related: ["json-to-csv", "csv-to-json", "json-formatter", "json-to-yaml"],
  },

  "xml-validator": {
    title: "XML Validator – Check XML Is Well-Formed, Line by Line",
    h1: "XML Validator",
    metaDescription:
      "Check whether XML is well-formed: mismatched tags, unquoted attributes, undefined entities like &nbsp; and undeclared namespace prefixes, each with its line.",
    intro:
      "Find out why an XML file is rejected: tag nesting, attribute quoting, entities and namespaces are all checked, and each problem is reported with its line.",
    about: [
      "Every XML parser must refuse a document that is not well-formed, yet many editors and lenient libraries quietly accept small mistakes. This validator applies the rules of the XML 1.0 and Namespaces specifications strictly, so a file that passes here will load in any conforming parser.",
      "It first checks the structure: matching start and end tags, a single root element, no duplicate attributes and no stray < or &. When the structure is sound it checks the finer rules too, such as quoted attribute values, valid names and declared namespace prefixes, and lists up to ten problems at once. A valid file gets a summary with its root element, size, nesting depth and namespaces.",
    ],
    howTo: [
      "Paste XML or upload an .xml, .svg, .rss or .atom file.",
      "Press Validate XML.",
      "Go to the line given for each error, correct it and validate again until the summary appears.",
    ],
    formats: [
      "Input: any XML 1.0 document, including SVG, RSS, Atom, sitemaps, Android layouts and SOAP messages.",
      "Valid input: the root element, the number of elements and attributes, the deepest nesting level, the XML declaration and the declared namespaces.",
      "Invalid input: each problem on its own line with the line number where it occurs.",
    ],
    limitations: [
      "Well-formedness only: the document is not checked against a DTD or an XSD schema, so a misspelled element name still passes.",
      "When a DOCTYPE is present, entities it might declare are accepted without being read.",
      "After a structural error, such as a mismatched closing tag, checking stops, because everything after it would be misread.",
    ],
    examples: [
      {
        title: "A catalogue with two namespaces",
        note: "The p: prefix is declared on the root, so the p:price elements are valid. Namespace declarations count as attributes in the summary.",
        input:
          '<?xml version="1.0" encoding="UTF-8"?>\n<catalog xmlns="urn:example:shop" xmlns:p="urn:example:price">\n  <!-- Spring range -->\n  <product id="p1" lang="fr">\n    <name>Café crème</name>\n    <p:price currency="EUR">3.20</p:price>\n  </product>\n  <product id="p2">\n    <name>Fish &amp; Chips</name>\n    <p:price currency="GBP">9.50</p:price>\n  </product>\n</catalog>',
        output:
          "Valid XML: the document is well-formed.\nRoot element: <catalog>\nElements: 7, attributes: 7, deepest nesting: 3 levels\nXML declaration: version 1.0, encoding UTF-8\nNamespaces: default: urn:example:shop; p: urn:example:price",
      },
      {
        title: "Two HTML habits that XML rejects",
        note: "An unquoted attribute value and the &nbsp; entity are both fine in HTML but not in XML. Both problems are listed in one pass.",
        input: '<order id=A-1 status="open">\n  <note>Leave at door&nbsp;please</note>\n</order>',
        output:
          'Invalid XML (2 errors):\n- The value of attribute "id" in <order> must be in quotes (line 1)\n- &nbsp; is not defined in XML. Only &amp; &lt; &gt; &quot; and &apos; are built in; use a numeric reference such as &#160; instead (line 2)',
        error: true,
      },
    ],
    errors: [
      {
        message:
          "Invalid XML (1 error):\n- Closing tag </root> does not match <item> opened on line 2 (line 3).\nChecking stops at the first structural error; fix it and validate again.",
        cause: "The <item> element was never closed, so the parser meets </root> while <item> is still open.",
        fix: "Add </item> before </root>, or make the element self-closing as <item/>.",
        verifyWith: "<root>\n  <item>\n</root>",
      },
      {
        message:
          'Invalid XML (2 errors):\n- The namespace prefix "ns" in <ns:feed> is not declared with xmlns:ns (line 1)\n- The namespace prefix "ns" in <ns:entry> is not declared with xmlns:ns (line 1)',
        cause: "Elements use the ns: prefix, but no element declares what namespace it stands for.",
        fix: 'Add xmlns:ns="…" with the namespace URI to the root element.',
        verifyWith: "<ns:feed><ns:entry/></ns:feed>",
      },
      {
        message:
          "Invalid XML (1 error):\n- The XML declaration <?xml …?> must be the very first thing in the file, with nothing before it (line 2)",
        cause: "A blank line, a space or a byte-order problem comes before <?xml. Some generators and templates add it by accident.",
        fix: "Delete everything in front of <?xml, including blank lines.",
        verifyWith: '\n<?xml version="1.0"?>\n<a/>',
      },
    ],
    faq: [
      {
        question: "What is the difference between well-formed and valid XML?",
        answer:
          "Well-formed means the document follows XML's syntax rules, which is what this tool checks. Valid, in the strict sense, means it also matches a DTD or XSD schema that defines which elements and attributes are allowed.",
      },
      {
        question: "Why is &nbsp; an error in XML?",
        answer:
          "XML knows only five named entities: &amp;, &lt;, &gt;, &quot; and &apos;. HTML names such as &nbsp; or &copy; must be declared in a DTD, or written as numeric references like &#160; and &#169;.",
      },
      {
        question: "Can I validate an SVG or RSS file?",
        answer:
          "Both are XML, so paste or upload them as they are. SVG files that use xlink:href need the xmlns:xlink declaration, which this validator checks.",
      },
      {
        question: "Is my XML uploaded for checking?",
        answer:
          "The checks run in your browser's JavaScript. Neither the file nor its contents are transmitted, which matters for SOAP messages and configuration with credentials.",
      },
    ],
    related: ["xml-formatter", "xml-to-json", "xml-minify", "html-escape"],
  },

  "html-formatter": {
    title: "HTML Formatter – Beautify HTML, CSS and JS Online",
    h1: "HTML Formatter",
    metaDescription:
      "Beautify minified or messy HTML with Prettier: consistent indentation, one element per line, and the CSS and JavaScript inside style and script tags formatted too.",
    intro:
      "Make cramped or minified HTML readable: elements are indented by nesting, and embedded CSS and JavaScript are formatted along with the markup.",
    about: [
      "This formatter runs Prettier's HTML printer, the formatter used by most front-end teams, right in the page. Block elements go on their own lines and are indented by depth, attributes that don't fit are wrapped one per line, and void elements such as <img> and <br> are written with a closing slash.",
      "Contents of <style> blocks are formatted as CSS and <script> blocks as JavaScript. Prettier respects how whitespace affects rendering, so inline elements like <a>, <strong> and <em> stay inside their sentence and the formatted page looks the same as the original.",
    ],
    howTo: [
      "Paste HTML, upload an .html file, or open the sample page.",
      "Choose 2 spaces, 4 spaces or tabs.",
      "Press Format and review the indented markup.",
      "Copy it back into your editor, or download it as an .html file.",
    ],
    formats: [
      "Input: a full HTML document or a fragment, including Vue or Svelte-style templates that are valid HTML.",
      "Output: HTML indented by nesting, with lines wrapped at 80 characters.",
      "Implied end tags are written out: <li>One<li>Two becomes two closed <li> elements.",
    ],
    limitations: [
      "Templating syntax such as {{ }}, <% %> or {% %} is treated as text, and complex template logic may be laid out awkwardly.",
      "The formatter fixes layout, not mistakes: a closing tag that doesn't match any open element stops formatting with an error.",
      "Whitespace inside inline elements can be significant, so some lines stay longer than 80 characters rather than change the rendering.",
    ],
    examples: [
      {
        title: "A minified page with style and script",
        note: "Each element gets its own indented line, the CSS rules are expanded, and the script function is formatted as JavaScript.",
        input:
          '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Café – Menu</title><style>body{margin:0;font-family:system-ui}.menu a{color:#15803d}</style></head><body><nav class="menu"><ul><li><a href="/">Home</a></li><li><a href="/menu" class="active">Menu</a></li></ul></nav><main><h1>Today’s specials</h1><p>Fresh <strong>cakes</strong> and <em>coffee</em> every day.</p><button type="button" onclick="order()">Order</button></main><script>function order(){alert("Thanks!")}</script></body></html>',
        output:
          '<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Café – Menu</title>\n    <style>\n      body {\n        margin: 0;\n        font-family: system-ui;\n      }\n      .menu a {\n        color: #15803d;\n      }\n    </style>\n  </head>\n  <body>\n    <nav class="menu">\n      <ul>\n        <li><a href="/">Home</a></li>\n        <li><a href="/menu" class="active">Menu</a></li>\n      </ul>\n    </nav>\n    <main>\n      <h1>Today’s specials</h1>\n      <p>Fresh <strong>cakes</strong> and <em>coffee</em> every day.</p>\n      <button type="button" onclick="order()">Order</button>\n    </main>\n    <script>\n      function order() {\n        alert("Thanks!");\n      }\n    </script>\n  </body>\n</html>',
      },
      {
        title: "Implied end tags with 4-space indent",
        note: "HTML lets table cells close themselves; the formatter writes the missing </td> and </tr> tags so the structure is explicit.",
        input: "<table><tr><td>A<td>B</table>",
        options: { indent: "4" },
        output: "<table>\n    <tr>\n        <td>A</td>\n        <td>B</td>\n    </tr>\n</table>",
      },
    ],
    errors: [
      {
        message: 'Unexpected closing tag "div". It may happen when the tag has already been closed by another tag (line 1, column 20).',
        cause: "A closing tag doesn't match the element that is open at that point; here the <span> was never closed.",
        fix: "Close the inner element first (</span></div>), then format again.",
        verifyWith: "<div><span>Unclosed</div>",
      },
      {
        message: 'Unexpected closing tag "div". It may happen when the tag has already been closed by another tag (line 1, column 13).',
        cause: "There is a closing tag with no matching opening tag, often left over after deleting a block.",
        fix: "Remove the stray </div> or add the <div> it was meant to close.",
        verifyWith: "<p>Hello</p></div>",
      },
    ],
    faq: [
      {
        question: "Can reformatting HTML change how the page renders?",
        answer:
          "It shouldn't. Prettier only adds or removes whitespace where browsers ignore it, which is why some inline content keeps long lines.",
      },
      {
        question: "Why do <img> and <br> get a slash at the end?",
        answer:
          "Prettier writes void elements as <br />, which is valid in HTML5 and also works in JSX and XHTML. Browsers treat <br> and <br /> the same.",
      },
      {
        question: "Can it format a fragment rather than a whole page?",
        answer:
          "Fragments are formatted as they are; nothing like <html> or <body> is added around them, so you can paste a component or an email snippet.",
      },
      {
        question: "Does it check my HTML for errors?",
        answer:
          "Only for mismatched tags, which stop the parser. Problems such as a missing alt attribute or an invalid nesting rule are not reported; a validator like the W3C checker covers those.",
      },
    ],
    related: ["html-minify", "css-formatter", "javascript-formatter", "html-escape"],
  },

  "text-diff": {
    title: "Text Compare – Online Diff Checker for Two Texts",
    h1: "Text Compare (Diff Checker)",
    metaDescription:
      "Compare two texts and see every added, removed and changed line, with the changed words highlighted. Ignore whitespace or case, download a unified diff.",
    intro:
      "Paste two versions of a text side by side and see exactly which lines were added, removed or changed, with the changed characters highlighted.",
    about: [
      "A diff checker answers the question \"what changed?\" for anything written in lines: config files, code, contracts, copy for a web page, or two exports that should match. This one uses the Myers algorithm, the same approach as git diff, so it finds the smallest set of added and removed lines that turns the original into the changed version.",
      "Removed lines are shown in red with a minus sign, added lines in green with a plus sign, and when a line was edited the characters that differ are marked inside it. The result is a standard unified diff that you can copy or download as a .diff file and apply with patch or git apply.",
    ],
    howTo: [
      "Paste the original on the left and the changed version on the right, or upload a file into either side.",
      "Choose how much unchanged context to show, and whether whitespace or letter case should count.",
      "Press Compare, or Ctrl+Enter, and read the highlighted differences below the two boxes.",
      "Use Swap sides to see the change the other way round, or download the result as a .diff file.",
    ],
    formats: [
      "Input: any plain text, up to 5 MB per file; Windows (CRLF) and Unix (LF) line endings compare as equal.",
      "Output: a unified diff with --- and +++ headers, @@ markers giving the line numbers of each block, and lines prefixed with -, + or a space.",
      "Context: 3 unchanged lines around each change by default, or none, 10, or the whole text.",
    ],
    limitations: [
      "The comparison is line by line; a change inside a very long single line, such as minified code, shows as one removed and one added line.",
      "Lines that moved are reported as removed in one place and added in another, as in git.",
      "When two texts differ in thousands of places, the differing middle part is shown as replaced as a whole rather than matched line by line.",
    ],
    examples: [
      {
        title: "An edited checklist",
        note: "Two lines were edited and one was added at the end. The edited lines appear as a removed and an added pair, with three lines of unchanged context around them.",
        input: "# Release checklist\n1. Run the tests\n2. Update the changelog\n3. Tag the release\n4. Publish to npm\n5. Announce it",
        input2:
          "# Release checklist\n1. Run the tests and the linter\n2. Update the changelog\n3. Tag the release\n4. Publish to npm\n5. Announce it on the blog\n6. Close the milestone",
        output:
          "--- Original\n+++ Changed\n@@ -1,6 +1,7 @@\n # Release checklist\n-1. Run the tests\n+1. Run the tests and the linter\n 2. Update the changelog\n 3. Tag the release\n 4. Publish to npm\n-5. Announce it\n+5. Announce it on the blog\n+6. Close the milestone",
      },
      {
        title: "Ignoring whitespace in a config file",
        note: "With Ignore whitespace on and context set to changes only, the reformatted port line no longer counts, and only the real change to user remains.",
        input: "host = db1\nport=5432\nuser = app",
        input2: "host = db1\nport = 5432\nuser = admin",
        options: { whitespace: true, context: "0" },
        output: "--- Original\n+++ Changed\n@@ -3 +3 @@\n-user = app\n+user = admin",
      },
    ],
    errors: [
      {
        message: "Paste the changed text in the right box to compare it with the original.",
        cause: "Only the left box has text.",
        fix: "Paste the second version on the right, or upload it with the Upload button above that box.",
        verifyWith: "original only",
      },
      {
        message: "Every line shows as changed",
        cause: "The two texts differ in something invisible on every line, usually trailing spaces, tabs versus spaces, or text converted to another encoding.",
        fix: "Turn on Ignore whitespace. If that doesn't help, check that both files were saved with the same encoding.",
      },
    ],
    faq: [
      {
        question: "How do I read the @@ lines?",
        answer:
          "They mark where each block of changes sits. @@ -3,2 +3,4 @@ means the block covers 2 lines starting at line 3 of the original and 4 lines starting at line 3 of the changed text.",
      },
      {
        question: "Can I apply the result as a patch?",
        answer:
          "The download is a standard unified diff, so git apply or patch -p0 can apply it to the original file once the --- and +++ lines name the real file paths.",
      },
      {
        question: "Does Ignore whitespace remove spaces from my text?",
        answer:
          "Nothing is removed from the output. The setting only decides whether two lines count as equal, like git diff -w, and the lines are shown as you wrote them.",
      },
      {
        question: "Are the texts uploaded to compare them?",
        answer:
          "They stay in your browser. The diff is computed by the page's JavaScript, so confidential contracts or configuration never leave your device.",
      },
    ],
    related: ["json-compare", "text-sort", "word-counter", "text-case-converter"],
  },

  "json-schema-validator": {
    title: "JSON Schema Validator – Check JSON Against a Schema",
    h1: "JSON Schema Validator",
    metaDescription:
      "Validate JSON data against a JSON Schema in your browser. Supports draft-04, draft-07, 2019-09 and 2020-12, checks formats and lists each error with its path.",
    intro:
      "Paste a schema and the JSON data it describes to see whether they match, with every failing field listed by its path.",
    about: [
      "A JSON Schema states which fields a document must have, their types and their allowed values. This validator checks a payload against such a schema and reports each failure with two paths: where the problem is in your data, and which schema rule rejected it.",
      "Errors that only repeat a more specific failure, such as \"property does not match schema\" above a type error, are left out, so the list shows what to fix. Validation uses the open-source @cfworker/json-schema library, loaded only on this page, and nothing you paste leaves the browser.",
    ],
    howTo: [
      "Paste your schema into the JSON Schema box on the left.",
      "Paste the document to check into the JSON data box, or upload a .json file into either side.",
      "Press Validate.",
      "Fix the fields listed in the result, starting from the top, and validate again until it reports Valid.",
    ],
    formats: [
      "Schema: a JSON object (or true or false). The draft is taken from $schema: draft-04, draft-06, draft-07, 2019-09 or 2020-12. Without $schema, 2020-12 is used.",
      "Data: any JSON value, such as an object, an array, a string or a number.",
      "Output: Valid, or the number of errors followed by each error's data path (a JSON Pointer such as /items/2/price), its message and the schema keyword that failed.",
      "The format keyword is enforced for email, date, date-time, time, uri, uuid, ipv4, ipv6, hostname and other common formats.",
    ],
    limitations: [
      "Only references inside the schema itself, such as #/$defs/address, can be resolved. Schemas published at other URLs are never fetched; paste their definitions into $defs instead.",
      "Draft-03 and custom vocabularies or keywords aren't supported. Unknown keywords are ignored, as the specification requires.",
      "Error messages come from the validation library and are in English. At most 100 errors are listed.",
      "Checking that the JSON itself parses happens first; for detailed syntax help, use the JSON Validator.",
    ],
    examples: [
      {
        title: "A sign-up payload with five problems",
        note: "Each failing rule is listed once: a minimum, a format, an enum, uniqueItems and a field that additionalProperties forbids.",
        input: "{\n  \"$schema\": \"https://json-schema.org/draft/2020-12/schema\",\n  \"type\": \"object\",\n  \"properties\": {\n    \"id\": {\n      \"type\": \"integer\",\n      \"minimum\": 1\n    },\n    \"email\": {\n      \"type\": \"string\",\n      \"format\": \"email\"\n    },\n    \"plan\": {\n      \"enum\": [\n        \"free\",\n        \"pro\",\n        \"team\"\n      ]\n    },\n    \"tags\": {\n      \"type\": \"array\",\n      \"items\": {\n        \"type\": \"string\"\n      },\n      \"uniqueItems\": true\n    }\n  },\n  \"required\": [\n    \"id\",\n    \"email\"\n  ],\n  \"additionalProperties\": false\n}",
        input2: "{\n  \"id\": 0,\n  \"email\": \"ada.example.com\",\n  \"plan\": \"enterprise\",\n  \"tags\": [\n    \"beta\",\n    \"beta\"\n  ],\n  \"nickname\": \"Ada\"\n}",
        output:
          "Invalid: 5 errors.\n\n1. /id: 0 is less than 1.\n   Schema: /properties/id/minimum\n2. /email: String does not match format \"email\".\n   Schema: /properties/email/format\n3. /plan: Instance does not match any of [\"free\",\"pro\",\"team\"].\n   Schema: /properties/plan/enum\n4. /tags: Duplicate items at indexes 0 and 1.\n   Schema: /properties/tags/uniqueItems\n5. (root): Property \"nickname\" is not allowed (additionalProperties is false).\n   Schema: /additionalProperties\n\nChecked with JSON Schema 2020-12 (from $schema).",
      },
      {
        title: "A draft-07 config that passes",
        note: "The $schema URI selects draft-07. Valid data gives a single line, and the draft used is shown above the result.",
        input: "{\n  \"$schema\": \"http://json-schema.org/draft-07/schema#\",\n  \"type\": \"object\",\n  \"properties\": {\n    \"port\": {\n      \"type\": \"integer\",\n      \"minimum\": 1,\n      \"maximum\": 65535\n    },\n    \"host\": {\n      \"type\": \"string\"\n    }\n  },\n  \"required\": [\n    \"host\"\n  ]\n}",
        input2: "{ \"host\": \"localhost\", \"port\": 8080 }",
        output: "Valid: the JSON data matches the schema.",
      },
    ],
    errors: [
      {
        message:
          "The schema refers to \"#/definitions/user\", which it doesn't define. Only references inside the schema (such as #/$defs/name) can be resolved; remote URLs are never fetched.",
        cause: "A $ref points to a definition that is missing, misspelled or kept in another file.",
        fix: "Add the definition under $defs (or definitions in draft-07) and check the spelling of the $ref value.",
        verifyWith: '{"$ref": "#/definitions/user"}',
        verifyWith2: "{}",
      },
      {
        message: "A schema must be a JSON object (or true or false).",
        cause: "The left box holds data, such as an array, instead of a schema, or the two boxes were filled the wrong way round.",
        fix: "Put the schema on the left and the data on the right.",
        verifyWith: '["free", "pro"]',
        verifyWith2: '"free"',
      },
      {
        message: "JSON Schema draft-03 is not supported. Use draft-04 or later.",
        cause: "The schema declares the 2010 draft-03 meta-schema, whose required and type rules work differently.",
        fix: "Move required lists out of each property into an array on the object, then set $schema to draft-04 or later.",
        verifyWith: '{"$schema": "http://json-schema.org/draft-03/schema#"}',
        verifyWith2: "1",
      },
    ],
    faq: [
      {
        question: "Which JSON Schema draft should I write?",
        answer:
          "Use 2020-12 for new schemas; it is the current version and the one OpenAPI 3.1 is built on. Draft-07 is still widespread in older tools, and this validator handles both.",
      },
      {
        question: "Why does data with extra fields pass?",
        answer:
          "Objects accept fields that their schema doesn't list unless you set additionalProperties to false. With allOf or other combined schemas, use unevaluatedProperties: false instead.",
      },
      {
        question: "What do the two paths in each error mean?",
        answer:
          "The first is where the problem is in your data, as a JSON Pointer: /tags/2 is the third tag. The Schema path shows the rule that failed, such as /properties/tags/uniqueItems.",
      },
      {
        question: "Is my schema or data uploaded anywhere?",
        answer:
          "Neither leaves your device. Parsing and validation happen in this browser tab, and even remote $ref URLs are never requested.",
      },
    ],
    related: ["json-validator", "json-formatter", "json-compare", "yaml-to-json"],
  },
  "html-to-markdown": {
    title: "HTML to Markdown Converter – Clean GitHub Markdown",
    h1: "HTML to Markdown Converter",
    metaDescription:
      "Convert HTML to Markdown in your browser: headings, lists, links, images, code blocks with languages, tables and task lists, with scripts and styles left out.",
    intro:
      "Turn a web page, CMS export or email into tidy Markdown that is ready for a README, wiki or static site.",
    about: [
      "Paste anything from a single paragraph to a full HTML document. Headings become #, emphasis becomes ** and *, links and images keep their titles, nested lists keep their levels, and <pre> blocks become fenced code with the language taken from a language-xxx class.",
      "The output follows CommonMark plus the GitHub additions most sites support: tables, ~~strikethrough~~ and task-list checkboxes. Text that would accidentally turn into Markdown, such as a line starting with 1. or a word in *stars*, is escaped so it reads the same after conversion.",
    ],
    howTo: [
      "Paste HTML, or upload an .html file.",
      "Press Convert to Markdown.",
      "Check the result; the note lists any elements that were left out, such as scripts or embedded videos.",
      "Copy the Markdown or download it as a .md file.",
    ],
    formats: [
      "Input: an HTML fragment or a complete document. Unclosed <p>, <li> and table cells are closed the way browsers close them, and comments are ignored.",
      "Converted: h1–h6, p, br, strong, b, em, i, del, s, code, kbd, pre, a, img, ul, ol (including start), li, task-list checkboxes, blockquote, hr, table with column alignment, and dl as bold terms.",
      "Output: Markdown with - bullets, numbered lists, fenced code blocks and two trailing spaces for line breaks.",
      "Elements without a Markdown equivalent (script, style, iframe, video, audio, svg, canvas, form controls) are left out, and their text is not kept.",
    ],
    limitations: [
      "Inline styles, classes and colours are dropped; Markdown has no way to express them.",
      "Tables become simple GitHub tables. colspan and rowspan are ignored, and block content inside a cell is flattened onto one line.",
      "Underline, superscript and subscript are written as plain text, because standard Markdown has no syntax for them.",
      "Relative links and image paths are kept as written, so they only work if the Markdown is published next to the same files.",
    ],
    examples: [
      {
        title: "Release notes from a CMS",
        note: "The heading, bold text, link, list, inline code and the bash code block each map to their Markdown form.",
        input: "<h2>Release 2.4</h2>\n<p>This release adds <strong>dark mode</strong> and fixes <a href=\"https://example.com/issues/42\">a crash on start-up</a>.</p>\n<ul>\n  <li>Faster search</li>\n  <li>New <code>--quiet</code> flag</li>\n</ul>\n<pre><code class=\"language-bash\">npm install app@2.4\n</code></pre>",
        output: "## Release 2.4\n\nThis release adds **dark mode** and fixes [a crash on start-up](https://example.com/issues/42).\n\n- Faster search\n- New `--quiet` flag\n\n```bash\nnpm install app@2.4\n```",
      },
      {
        title: "A pricing table and a checklist",
        note: "The align attribute becomes ---: for a right-aligned column, and checked boxes become [x] task items.",
        input: "<table>\n  <tr><th>Plan</th><th align=\"right\">Price</th></tr>\n  <tr><td>Free</td><td>$0</td></tr>\n  <tr><td>Pro <em>(popular)</em></td><td>$12</td></tr>\n</table>\n<ul>\n  <li><input type=\"checkbox\" checked> Write docs</li>\n  <li><input type=\"checkbox\"> Ship it</li>\n</ul>",
        output: "| Plan | Price |\n| --- | ---: |\n| Free | $0 |\n| Pro *(popular)* | $12 |\n\n- [x] Write docs\n- [ ] Ship it",
      },
    ],
    errors: [
      {
        message: "Nothing to convert: the HTML only contains script and style content, which has no Markdown equivalent.",
        cause: "The pasted code is a script or stylesheet block, or the page builds its content with JavaScript, so the HTML holds no text yet.",
        fix: "Copy the rendered page instead: in the browser's developer tools, copy the outer HTML of the element that holds the content.",
        verifyWith: "<script>render()</script><style>body { margin: 0 }</style>",
      },
      {
        message: "Nothing to convert: the HTML has no text, images or links.",
        cause: "The input holds only empty elements, such as an empty <div> or a spacer <br>.",
        fix: "Check that you copied the element with the content, not just its empty wrapper.",
        verifyWith: "<div><p> </p><br></div>",
      },
    ],
    faq: [
      {
        question: "Which Markdown flavour does the output use?",
        answer:
          "CommonMark with the GitHub Flavored Markdown extensions for tables, strikethrough and task lists. GitHub, GitLab, most static site generators and documentation tools render it as intended.",
      },
      {
        question: "Why are some characters preceded by a backslash?",
        answer:
          "Characters such as *, _, [ and a leading # or 1. would otherwise be read as Markdown formatting. The backslash keeps them as literal text, exactly as they appeared in the HTML.",
      },
      {
        question: "Can I convert a whole web page?",
        answer:
          "Yes, paste the full source. The head, scripts, styles and embedded media are skipped, and navigation menus or footers come through as ordinary lists and text that you may want to delete.",
      },
      {
        question: "Does the converter load images or links from my HTML?",
        answer:
          "It never does. The HTML is read as text by a built-in parser, so image and script URLs are copied into the Markdown but never requested.",
      },
    ],
    related: ["markdown-formatter", "html-formatter", "html-escape", "html-minify"],
  },
  "csv-viewer": {
    title: "CSV Viewer – Open CSV Files as a Sortable Table Online",
    h1: "CSV Viewer",
    metaDescription:
      "View a CSV file as a table in your browser: sort any column, filter rows, detect comma, semicolon, tab or pipe delimiters, and copy the view as a Markdown table.",
    intro:
      "Paste or upload a CSV and read it as a clean table: click a heading to sort, type to filter, copy the result as Markdown.",
    about: [
      "A CSV export is hard to read as raw text and slow to open in a spreadsheet just to check a few rows. This viewer parses the file as you type, shows it as a table with row numbers, and keeps quoted fields, commas inside quotes and line breaks inside cells intact.",
      "Columns that only hold numbers are aligned right and sort numerically, so 9 comes before 10 and 1,000; text columns sort naturally, so item2 comes before item10. The rows you filter and sort can be copied as a GitHub Markdown table or downloaded as a new CSV.",
    ],
    howTo: [
      "Paste CSV into the box, or upload a .csv, .tsv or .txt file.",
      "Check the summary: the number of rows and columns and the delimiter that was detected. Change the delimiter or the header option if it guessed wrong.",
      "Click a column heading to sort ascending, again for descending, and a third time to restore the file order.",
      "Type in Filter rows to keep only rows containing that text, then copy the view as Markdown or download it as .md or .csv.",
    ],
    formats: [
      "Input: RFC 4180 CSV with comma, semicolon, tab or pipe delimiters. Quoted fields may contain the delimiter, doubled quotes and line breaks, and a leading byte order mark is ignored.",
      "The first row is used as column names unless you switch that off; empty names become Column 1, Column 2 and so on.",
      "Number detection accepts integers, decimals, thousands separators (1,234.5), exponents and percentages.",
      "Markdown output escapes | and turns line breaks inside cells into <br>. CSV output uses commas and quotes only the fields that need it.",
    ],
    limitations: [
      "Files up to 5 MB can be uploaded. The table shows the first 1,000 matching rows, while copy and download include all of them.",
      "Decimal commas, as in 3,50, are treated as text, so such columns sort alphabetically rather than numerically.",
      "Dates are sorted as text. ISO dates (2026-12-01) sort correctly; formats such as 01/12/2026 don't.",
      "The viewer is read-only: to change values, edit the CSV text above the table.",
    ],
    examples: [
      {
        title: "Semicolon-separated sales figures",
        note: "The semicolon is detected automatically, Q1 and Q2 are recognised as numeric and right-aligned, and the empty Q1 cell stays empty. The output shown is the Markdown table that Copy produces.",
        input: "Region;Q1;Q2\nNorth;1200;1350\nSouth;980;1105\nWest;;870",
        output: "| Region | Q1 | Q2 |\n| --- | ---: | ---: |\n| North | 1200 | 1350 |\n| South | 980 | 1105 |\n| West |  | 870 |",
      },
      {
        title: "A quoted name and an extra field",
        note: "The comma inside quotes stays part of the name. The second data row has a third field, so the viewer adds a Column 3 heading and reports the uneven row.",
        input: "name,role\n\"Lovelace, Ada\",Engineer\nTuring,Mathematician,extra",
        output: "| name | role | Column 3 |\n| --- | --- | --- |\n| Lovelace, Ada | Engineer |  |\n| Turing | Mathematician | extra |",
      },
    ],
    errors: [
      {
        message: 'A quoted field that starts on line 3 is never closed with ".',
        cause: "A field opens with a double quote that is never closed, often because a quote inside the text wasn't doubled.",
        fix: 'Close the quote, and write a quote inside a quoted field as two quotes: "a ""quoted"" word".',
        verifyWith: 'sku,name\nA1,Mug\nA2,"Mug, blue',
      },
      {
        message: "Paste CSV data or upload a .csv file first.",
        cause: "The input is empty or only holds blank lines.",
        fix: "Paste the file's text, or use Upload file to read it from your computer.",
        verifyWith: "\n\n",
      },
      {
        message: "All the data shows up in a single column",
        cause: "The delimiter wasn't detected, usually because the first line has no delimiter or uses a different one from the rest of the file.",
        fix: "Choose the delimiter yourself in the Delimiter option.",
      },
    ],
    faq: [
      {
        question: "Is my CSV file uploaded to a server?",
        answer:
          "The file is read by your browser with the File API and parsed in this tab. It never leaves your device, which makes the viewer safe for customer lists and other private exports.",
      },
      {
        question: "Why are the numbers in a column sorted like text?",
        answer:
          "A column only sorts numerically when every non-empty cell is a number. A single value such as n/a or a currency symbol makes it a text column; remove those values or filter them out first.",
      },
      {
        question: "How do I open a semicolon-separated CSV from Excel?",
        answer:
          "Paste or upload it as it is. Excel uses semicolons in countries where the comma is the decimal separator, and the viewer detects that from the first line.",
      },
      {
        question: "Can I turn the CSV into a Markdown table?",
        answer:
          "Yes: Copy Markdown copies the current view as a GitHub table, with numeric columns right-aligned, ready for a README, issue or wiki page.",
      },
    ],
    related: ["csv-to-json", "json-to-csv", "json-to-tsv", "html-to-markdown"],
  },
  "json-to-typescript": {
    title: "JSON to TypeScript \u2013 Generate Interfaces from JSON Online",
    h1: "JSON to TypeScript Converter",
    metaDescription:
      "Paste JSON and get TypeScript interfaces: nested objects become named interfaces, missing fields become optional and null values become unions. Free, in your browser.",
    intro:
      "Turn an API response or config sample into ready-to-paste TypeScript interfaces, with nested and optional types worked out for you.",
    about: [
      "Writing interfaces by hand for a large API response is slow and easy to get wrong. Paste one real response and the converter walks every value: strings, numbers and booleans map to their TypeScript types, nested objects get their own exported interface named after the key, and arrays of objects get a singular item interface, so orders becomes Order[].",
      "When an array holds several objects, their fields are merged. A field that some items lack is marked optional with ?, a field that is sometimes null becomes T | null, and a field that is only ever null or holds mixed types is typed unknown, which forces a check before use instead of hiding the gap behind any.",
    ],
    howTo: [
      "Paste a JSON object or an array of objects, ideally a real response with every field filled in.",
      "Press Generate TypeScript interfaces.",
      "Review fields typed unknown or marked optional; they show where the sample was incomplete.",
      "Copy the interfaces into a .ts file, or download them, and rename Root to something meaningful.",
    ],
    formats: [
      "Input: JSON text (an object, or an array of objects) up to 5 MB; upload .json files or paste directly.",
      "Output: one export interface per object shape, with the root first. Keys that aren't valid identifiers, such as e-mail, are quoted.",
      "Numbers become number, true and false become boolean, arrays become T[], and an empty object becomes Record<string, unknown>.",
    ],
    limitations: [
      "Types come from one sample. A field that is sometimes a string and sometimes a number in real data will only be typed correctly if the sample shows both.",
      "Date strings stay string; there is no JSON date type to detect reliably.",
      "Union types of string literals (for example \"active\" | \"invited\") aren't generated, because a sample can't prove that the list of values is complete.",
    ],
    examples: [
      {
        title: "An order response as interfaces",
        note: "customer and each element of items become their own interfaces. engraving appears in only one item, so it is optional, and shippedAt is null in the sample, so it is unknown.",
        input: "{\n  \"id\": 1042,\n  \"customer\": {\n    \"name\": \"Ada Lovelace\",\n    \"email\": \"ada@example.com\",\n    \"vip\": true\n  },\n  \"items\": [\n    {\n      \"sku\": \"BK-101\",\n      \"title\": \"Notebook\",\n      \"price\": 12.5,\n      \"quantity\": 2\n    },\n    {\n      \"sku\": \"PN-220\",\n      \"title\": \"Fountain pen\",\n      \"price\": 48,\n      \"quantity\": 1,\n      \"engraving\": \"A.L.\"\n    }\n  ],\n  \"shippedAt\": null\n}",
        output: "export interface Root {\n  id: number;\n  customer: Customer;\n  items: Item[];\n  shippedAt: unknown;\n}\n\nexport interface Customer {\n  name: string;\n  email: string;\n  vip: boolean;\n}\n\nexport interface Item {\n  sku: string;\n  title: string;\n  price: number;\n  quantity: number;\n  engraving?: string;\n}",
      },
      {
        title: "An array of users with a nullable field",
        note: "The root is an array, so Root describes one element. lastLogin is a string in one item and null in the other, which gives string | null.",
        input: "[\n  { \"id\": 1, \"status\": \"active\", \"lastLogin\": \"2026-12-01T09:30:00Z\" },\n  { \"id\": 2, \"status\": \"invited\", \"lastLogin\": null }\n]",
        output: "export interface Root {\n  id: number;\n  status: string;\n  lastLogin: string | null;\n}",
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Expected double-quoted property name in JSON at position 9 (line 1 column 10)",
        cause: "A trailing comma after the last property. JavaScript object literals allow it, JSON does not.",
        fix: "Delete the comma before the closing brace, or format the sample with the JSON Formatter to find every such comma.",
        verifyWith: "{\"id\": 1,}",
      },
      {
        message: "The array holds no objects, so there are no fields to describe. Paste an object, or an array of objects.",
        cause: "The sample is an array of plain values, such as [1, 2], which TypeScript already describes as number[].",
        fix: "Paste the object that contains the array, so the converter can name the field that holds it.",
        verifyWith: "[1, 2]",
      },
      {
        message: "TS2339: Property 'name' does not exist on type 'Root'",
        cause: "The code reads a field that wasn't present in the sample you pasted, so it is missing from the generated interface.",
        fix: "Regenerate from a fuller sample, or add the field to the interface by hand as optional.",
      },
    ],
    faq: [
      {
        question: "Should I use interface or type for JSON data?",
        answer:
          "Either works for plain data shapes. The converter writes interfaces because they read clearly, can be extended with extends, and give clearer error messages in most editors.",
      },
      {
        question: "Why are some fields typed unknown instead of any?",
        answer:
          "unknown is the safe choice when the sample can't tell what a value holds: a field that is always null, or that mixes types. TypeScript then makes you narrow it before use, while any would silently allow mistakes.",
      },
      {
        question: "Does it validate the API response at runtime?",
        answer:
          "Interfaces exist only at compile time and vanish from the JavaScript output. To check real responses, use a runtime validator such as a JSON Schema, which you can test with our JSON Schema Validator.",
      },
      {
        question: "How are arrays with different objects handled?",
        answer:
          "All objects in the array are merged into one interface. Fields present in every element are required, fields present in only some are optional, and conflicting types fall back to unknown.",
      },
    ],
    related: ["json-to-go", "json-schema-validator", "json-formatter", "typescript-formatter"],
  },
  "json-to-go": {
    title: "JSON to Go Struct \u2013 Convert JSON to Golang Structs Online",
    h1: "JSON to Go Struct Converter",
    metaDescription:
      "Convert JSON to Go structs with json tags, omitempty for optional fields, pointers for nullable values and Go-style names like ID and URL, all generated locally.",
    intro:
      "Paste JSON and get Go struct definitions with json tags, ready for encoding/json, with idiomatic field names.",
    about: [
      "Go needs a struct for every object you unmarshal, and each exported field needs a json tag that maps it back to the original key. The converter writes those structs from a sample: field names are exported and use Go initialisms (userId becomes UserID, apiUrl becomes APIURL), and every field carries the exact key in its tag so encoding/json reads and writes it unchanged.",
      "Fields missing from some array elements get omitempty, values that are sometimes null become pointers such as *string so a missing value can be told apart from an empty one, whole numbers become int (or int64 when they exceed 32 bits), and columns are aligned the way gofmt would align them.",
    ],
    howTo: [
      "Paste a JSON object, or an array of objects, from the API or file you need to decode.",
      "Press Generate Go structs.",
      "Check pointer fields and any fields typed any; they mark nulls or mixed values in the sample.",
      "Paste the structs into your package and decode with json.Unmarshal or json.NewDecoder.",
    ],
    formats: [
      "Input: JSON text, pasted or uploaded as a .json file of up to 5 MB.",
      "Output: one type \u2026 struct per object shape, root first, with `json:\"key\"` tags and ,omitempty on optional fields.",
      "Types: string, bool, int, int64, float64, slices ([]T), pointers for nullable values, any for null-only or mixed fields, and map[string]any for empty objects.",
    ],
    limitations: [
      "The output has no package clause or imports; paste it into an existing file.",
      "Numbers with a fraction anywhere in the sample make the field float64. Fields typed any decode numbers as float64, which loses precision above 2^53; call UseNumber on the decoder if that matters.",
      "time.Time isn't used for date strings, because their format varies; change the field type and add parsing if you need it.",
    ],
    examples: [
      {
        title: "An order payload as Go structs",
        note: "sku becomes SKU and id becomes ID, following Go naming. engraving is missing from the first item, so its tag gets omitempty, and the null shippedAt becomes any.",
        input: "{\n  \"id\": 1042,\n  \"customer\": {\n    \"name\": \"Ada Lovelace\",\n    \"email\": \"ada@example.com\",\n    \"vip\": true\n  },\n  \"items\": [\n    {\n      \"sku\": \"BK-101\",\n      \"title\": \"Notebook\",\n      \"price\": 12.5,\n      \"quantity\": 2\n    },\n    {\n      \"sku\": \"PN-220\",\n      \"title\": \"Fountain pen\",\n      \"price\": 48,\n      \"quantity\": 1,\n      \"engraving\": \"A.L.\"\n    }\n  ],\n  \"shippedAt\": null\n}",
        output: "type Root struct {\n\tID        int      `json:\"id\"`\n\tCustomer  Customer `json:\"customer\"`\n\tItems     []Item   `json:\"items\"`\n\tShippedAt any      `json:\"shippedAt\"`\n}\n\ntype Customer struct {\n\tName  string `json:\"name\"`\n\tEmail string `json:\"email\"`\n\tVip   bool   `json:\"vip\"`\n}\n\ntype Item struct {\n\tSKU       string  `json:\"sku\"`\n\tTitle     string  `json:\"title\"`\n\tPrice     float64 `json:\"price\"`\n\tQuantity  int     `json:\"quantity\"`\n\tEngraving string  `json:\"engraving,omitempty\"`\n}",
      },
      {
        title: "A user array with a nullable timestamp",
        note: "Because lastLogin is null in one element, it becomes *string: nil when the value is null, a pointer to the text otherwise.",
        input: "[\n  { \"id\": 1, \"status\": \"active\", \"lastLogin\": \"2026-12-01T09:30:00Z\" },\n  { \"id\": 2, \"status\": \"invited\", \"lastLogin\": null }\n]",
        output: "type Root struct {\n\tID        int     `json:\"id\"`\n\tStatus    string  `json:\"status\"`\n\tLastLogin *string `json:\"lastLogin\"`\n}",
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Expected ',' or '}' after property value in JSON at position 17 (line 1 column 18)",
        cause: "Two properties without a comma between them, common when a sample is assembled by hand.",
        fix: "Add the missing comma at the reported column and generate again.",
        verifyWith: "{\"sku\": \"BK-101\" \"qty\": 2}",
      },
      {
        message: "Paste a JSON object or an array of objects; a single string, number, boolean or null has no fields to describe.",
        cause: "The input is a single value such as a quoted string, so there is no struct to build.",
        fix: "Paste the full response body that contains the value.",
        verifyWith: "\"BK-101\"",
      },
      {
        message: "json: cannot unmarshal number into Go struct field Item.price of type int",
        cause: "The sample only had whole numbers for a field that holds decimals in real data, so the struct uses int.",
        fix: "Change the field to float64, or regenerate from a sample that includes a decimal value.",
      },
    ],
    faq: [
      {
        question: "Why are field names like ID and URL in capitals?",
        answer:
          "Go style keeps initialisms in a single case, so a field is UserID rather than UserId. The json tag still holds the original key, so decoding is unaffected.",
      },
      {
        question: "When does the converter use a pointer?",
        answer:
          "When a value is null in at least one place in the sample. A pointer is nil for null, while a plain string would turn null into an empty string and lose the difference.",
      },
      {
        question: "What does omitempty do?",
        answer:
          "When marshalling, it leaves the field out of the JSON if it holds its zero value. The converter adds it to fields that were missing from some objects, so the output matches the input more closely.",
      },
      {
        question: "Can I generate one struct with nested anonymous structs?",
        answer:
          "This converter writes a named struct for each object instead, which is easier to reuse, test and document. You can inline any of them by hand if you prefer.",
      },
    ],
    related: ["json-to-typescript", "json-to-java", "json-formatter", "json-validator"],
  },
  "json-to-java": {
    title: "JSON to Java \u2013 Generate Java Records (POJO) from JSON",
    h1: "JSON to Java Converter",
    metaDescription:
      "Generate Java records from JSON with Jackson @JsonProperty names, List types, boxed optional fields and nested records. A fast JSON to POJO alternative.",
    intro:
      "Paste a JSON sample to get Java records with Jackson annotations, nested types and lists, ready for ObjectMapper.",
    about: [
      "Mapping JSON to Java usually means writing a class per object with fields, constructors and accessors. Records, available since Java 16, do all of that in one line per field, and Jackson 2.12 and later reads them directly. The converter writes one record for the root and nests the others inside it, so the whole model compiles from a single file.",
      "Field names become camelCase, and when a name has to change (e-mail, a key such as class that is a Java keyword, or a snake_case key) a @JsonProperty annotation keeps the original key. Whole numbers become int or long depending on their size, decimals become double, and fields that are optional or null in the sample use boxed types such as Integer so they can hold null.",
    ],
    howTo: [
      "Paste the JSON object, or array of objects, that your Java code will read.",
      "Press Generate Java records.",
      "Check boxed types and fields typed Object; they come from nulls, missing values or mixed types in the sample.",
      "Save the code as Root.java (or rename Root), then read data with objectMapper.readValue(json, Root.class).",
    ],
    formats: [
      "Input: JSON text up to 5 MB, typed, pasted or uploaded.",
      "Output: public records with one component per field, imports for List, Map and JsonProperty only when they are used, and nested records inside the root record.",
      "Types: String, int, long, double, boolean and their boxed forms, List<T>, Map<String, Object> for empty objects, and Object for unknown values.",
    ],
    limitations: [
      "Records need Java 16 or later. For older versions or frameworks that require setters, convert the records to classes.",
      "Annotations target Jackson. Gson users should replace @JsonProperty with @SerializedName.",
      "Dates stay String; switch them to Instant or LocalDate and register the JavaTimeModule if you need date types.",
    ],
    examples: [
      {
        title: "An order as nested Java records",
        note: "Customer and Item are nested inside Root. engraving is missing from one item, which leaves it as String, already nullable, while shippedAt is null and becomes Object.",
        input: "{\n  \"id\": 1042,\n  \"customer\": {\n    \"name\": \"Ada Lovelace\",\n    \"email\": \"ada@example.com\",\n    \"vip\": true\n  },\n  \"items\": [\n    {\n      \"sku\": \"BK-101\",\n      \"title\": \"Notebook\",\n      \"price\": 12.5,\n      \"quantity\": 2\n    },\n    {\n      \"sku\": \"PN-220\",\n      \"title\": \"Fountain pen\",\n      \"price\": 48,\n      \"quantity\": 1,\n      \"engraving\": \"A.L.\"\n    }\n  ],\n  \"shippedAt\": null\n}",
        output: "import java.util.List;\n\npublic record Root(\n    int id,\n    Customer customer,\n    List<Item> items,\n    Object shippedAt\n) {\n    public record Customer(\n        String name,\n        String email,\n        boolean vip\n    ) {}\n\n    public record Item(\n        String sku,\n        String title,\n        double price,\n        int quantity,\n        String engraving\n    ) {}\n}",
      },
      {
        title: "A list of users read with Jackson",
        note: "Each array element maps to Root. lastLogin is a String that may be null; to read the whole array, use a TypeReference such as new TypeReference<List<Root>>() {}.",
        input: "[\n  { \"id\": 1, \"status\": \"active\", \"lastLogin\": \"2026-12-01T09:30:00Z\" },\n  { \"id\": 2, \"status\": \"invited\", \"lastLogin\": null }\n]",
        output: "public record Root(\n    int id,\n    String status,\n    String lastLogin\n) {}",
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Expected ',' or '}' after property value in JSON at position 9 (line 1 column 10)",
        cause: "A // comment in the sample. Java and JavaScript allow comments, but JSON doesn't.",
        fix: "Remove comments before generating; the YAML to JSON converter can also help when the source is a commented config file.",
        verifyWith: "{\"id\": 1 // order id\n}",
      },
      {
        message: "The object is empty, so there are no fields to describe.",
        cause: "The sample is {}, so there are no properties to turn into record components.",
        fix: "Paste an example that includes every field your code reads.",
        verifyWith: "{}",
      },
      {
        message: "UnrecognizedPropertyException: Unrecognized field \"discount\" (class Root)",
        cause: "The real JSON has a field that was absent from the sample, and Jackson fails on unknown properties by default.",
        fix: "Add the field to the record, or annotate the record with @JsonIgnoreProperties(ignoreUnknown = true).",
      },
    ],
    faq: [
      {
        question: "Records or classes: which should I use for JSON?",
        answer:
          "Records are immutable and need almost no code, which suits data you read from an API. Use classes when a framework needs a no-argument constructor and setters, as older JPA or form-binding code often does.",
      },
      {
        question: "Why is a field Integer instead of int?",
        answer:
          "A primitive int can't be null, so missing or null values would silently become 0. Boxed types keep null, which lets your code tell an absent value apart from a real zero.",
      },
      {
        question: "Does it work with Spring Boot?",
        answer:
          "It does: Spring Boot uses Jackson, so the records can be used directly as @RequestBody parameters and return values in controllers.",
      },
      {
        question: "How do I read a JSON array into a list of records?",
        answer:
          "Use a TypeReference: objectMapper.readValue(json, new TypeReference<List<Root>>() {}). Jackson can't infer the element type from List.class alone.",
      },
    ],
    related: ["json-to-csharp", "json-to-go", "json-formatter", "json-schema-validator"],
  },
  "json-to-csharp": {
    title: "JSON to C# \u2013 Generate C# Classes from JSON Online",
    h1: "JSON to C# Class Generator",
    metaDescription:
      "Convert JSON to C# classes with System.Text.Json [JsonPropertyName] attributes, nullable reference types, List<T> collections and PascalCase properties.",
    intro:
      "Paste JSON and get C# classes with PascalCase properties and JsonPropertyName attributes, ready for JsonSerializer.",
    about: [
      "System.Text.Json, built into .NET, maps JSON to classes by property name. JSON keys are usually camelCase while C# properties are PascalCase, so the generator puts a [JsonPropertyName(\"key\")] attribute on every property; deserializing then works without any serializer options, even for keys like e-mail.",
      "The classes are written for projects with nullable reference types enabled. Properties that are missing or null in the sample get ?, such as string? or int?, while required strings and collections start with an initialiser, = \"\" or = new(), so the compiler raises no warnings. Whole numbers become int or long, decimals double, and empty objects Dictionary<string, object>.",
    ],
    howTo: [
      "Paste a JSON object, or an array of objects, from the API you call.",
      "Press Generate C# classes.",
      "Look at nullable properties and object-typed ones; they show where the sample was incomplete.",
      "Add the classes to your project and call JsonSerializer.Deserialize<Root>(json).",
    ],
    formats: [
      "Input: JSON text up to 5 MB, pasted or uploaded as a file.",
      "Output: using directives, then one public class per object shape with { get; set; } properties.",
      "Types: string, int, long, double, bool, List<T>, Dictionary<string, object>, object? for unknown values, and nested classes named after their keys.",
    ],
    limitations: [
      "Attributes target System.Text.Json. With Newtonsoft.Json, replace them with [JsonProperty(\"key\")] from Newtonsoft.Json.",
      "Money values become double. Change them to decimal for prices and totals to avoid rounding errors.",
      "Dates stay string; change them to DateTime or DateTimeOffset when the format is ISO 8601, which System.Text.Json parses natively.",
    ],
    examples: [
      {
        title: "An order model for System.Text.Json",
        note: "Every property keeps its JSON key in an attribute. engraving is missing from one item, so it is string?, and shippedAt, null in the sample, is object?.",
        input: "{\n  \"id\": 1042,\n  \"customer\": {\n    \"name\": \"Ada Lovelace\",\n    \"email\": \"ada@example.com\",\n    \"vip\": true\n  },\n  \"items\": [\n    {\n      \"sku\": \"BK-101\",\n      \"title\": \"Notebook\",\n      \"price\": 12.5,\n      \"quantity\": 2\n    },\n    {\n      \"sku\": \"PN-220\",\n      \"title\": \"Fountain pen\",\n      \"price\": 48,\n      \"quantity\": 1,\n      \"engraving\": \"A.L.\"\n    }\n  ],\n  \"shippedAt\": null\n}",
        output: "using System.Collections.Generic;\nusing System.Text.Json.Serialization;\n\npublic class Root\n{\n    [JsonPropertyName(\"id\")]\n    public int Id { get; set; }\n\n    [JsonPropertyName(\"customer\")]\n    public Customer Customer { get; set; } = new();\n\n    [JsonPropertyName(\"items\")]\n    public List<Item> Items { get; set; } = new();\n\n    [JsonPropertyName(\"shippedAt\")]\n    public object? ShippedAt { get; set; }\n}\n\npublic class Customer\n{\n    [JsonPropertyName(\"name\")]\n    public string Name { get; set; } = \"\";\n\n    [JsonPropertyName(\"email\")]\n    public string Email { get; set; } = \"\";\n\n    [JsonPropertyName(\"vip\")]\n    public bool Vip { get; set; }\n}\n\npublic class Item\n{\n    [JsonPropertyName(\"sku\")]\n    public string Sku { get; set; } = \"\";\n\n    [JsonPropertyName(\"title\")]\n    public string Title { get; set; } = \"\";\n\n    [JsonPropertyName(\"price\")]\n    public double Price { get; set; }\n\n    [JsonPropertyName(\"quantity\")]\n    public int Quantity { get; set; }\n\n    [JsonPropertyName(\"engraving\")]\n    public string? Engraving { get; set; }\n}",
      },
      {
        title: "Users with an optional last login",
        note: "The generator describes one element; deserialize the array with JsonSerializer.Deserialize<List<Root>>(json). lastLogin is null in one item, so it becomes string?.",
        input: "[\n  { \"id\": 1, \"status\": \"active\", \"lastLogin\": \"2026-12-01T09:30:00Z\" },\n  { \"id\": 2, \"status\": \"invited\", \"lastLogin\": null }\n]",
        output: "using System.Text.Json.Serialization;\n\npublic class Root\n{\n    [JsonPropertyName(\"id\")]\n    public int Id { get; set; }\n\n    [JsonPropertyName(\"status\")]\n    public string Status { get; set; } = \"\";\n\n    [JsonPropertyName(\"lastLogin\")]\n    public string? LastLogin { get; set; }\n}",
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Unexpected token ']' (line 1 column 20)",
        cause: "A trailing comma after the last array element, as in [\"a\", \"b\",].",
        fix: "Remove the comma before the closing bracket.",
        verifyWith: "{\"tags\": [\"a\", \"b\",]}",
      },
      {
        message: "JsonException: The JSON value could not be converted to System.Int32",
        cause: "The class uses int for a field that sometimes holds a decimal or a numeric string in real responses.",
        fix: "Change the property to double or decimal, or regenerate from a sample that shows the decimal value.",
      },
    ],
    faq: [
      {
        question: "Do I need the JsonPropertyName attributes?",
        answer:
          "Not if you set PropertyNameCaseInsensitive or a camelCase naming policy in JsonSerializerOptions. The attributes make each class work with default options and keep keys such as e-mail mapped exactly.",
      },
      {
        question: "Why do some properties end with a question mark?",
        answer:
          "With nullable reference types enabled, string? or int? says the value may be null. The generator adds it where the sample had null or the field was missing from some objects.",
      },
      {
        question: "Can I generate records instead of classes?",
        answer:
          "This generator writes classes with setters, which work with every serializer setting. Records with positional parameters also deserialize in .NET 5 and later, so you can convert them if you prefer immutable models.",
      },
      {
        question: "Will this work with ASP.NET Core?",
        answer:
          "It will. ASP.NET Core uses System.Text.Json by default, so the classes can be used as action parameters and return types without extra configuration.",
      },
    ],
    related: ["json-to-java", "json-to-typescript", "json-formatter", "json-validator"],
  },
  "json-to-python": {
    title: "JSON to Python \u2013 Generate Dataclasses from JSON Online",
    h1: "JSON to Python Dataclass Generator",
    metaDescription:
      "Generate Python dataclasses with type hints from JSON: snake_case fields, Optional for missing values, list[] and nested classes. Free and private.",
    intro:
      "Turn a JSON sample into typed Python dataclasses, with snake_case field names and Optional fields worked out for you.",
    about: [
      "json.loads gives you nested dictionaries, which offer no autocompletion and no type checking. Dataclasses with type hints fix both: editors complete field names, and mypy or Pyright catch typos and wrong types. The generator writes one @dataclass per object shape, named after its key, and uses list[...] and nested classes for arrays and objects.",
      "Field names are converted to snake_case and Python keywords get a trailing underscore, with a comment showing the original JSON key whenever the name changed. Fields missing from some objects become Optional[...] = None and move to the end of the class, because dataclasses require fields with defaults to come last.",
    ],
    howTo: [
      "Paste a JSON object or a list of objects, such as an API response.",
      "Press Generate Python dataclasses.",
      "Check fields typed Any or Optional; they mark nulls and missing values in the sample.",
      "Save the code in a module and build objects from parsed JSON, mapping renamed keys as shown in the comments.",
    ],
    formats: [
      "Input: JSON text up to 5 MB, pasted or uploaded.",
      "Output: imports (from __future__ import annotations, dataclass, and only the typing names used), then one dataclass per object shape.",
      "Types: str, int, float, bool, list[T], dict[str, Any] for empty objects, Optional[T] for nullable or missing values, and Any for unknown ones.",
    ],
    limitations: [
      "Dataclasses don't convert nested dictionaries for you: Root(**data) leaves customer as a dict. Build nested objects yourself, or use a library such as dacite or Pydantic.",
      "Renamed fields need their JSON key mapped when you construct the class; the comment on each renamed field shows which key to use.",
      "The syntax needs Python 3.7 or later, because of the __future__ import that allows list[...] in annotations.",
    ],
    examples: [
      {
        title: "An order as Python dataclasses",
        note: "items becomes list[Item]. engraving is missing from one item, so it is Optional[str] = None and moves to the end of Item, and shippedAt is null and becomes Any.",
        input: "{\n  \"id\": 1042,\n  \"customer\": {\n    \"name\": \"Ada Lovelace\",\n    \"email\": \"ada@example.com\",\n    \"vip\": true\n  },\n  \"items\": [\n    {\n      \"sku\": \"BK-101\",\n      \"title\": \"Notebook\",\n      \"price\": 12.5,\n      \"quantity\": 2\n    },\n    {\n      \"sku\": \"PN-220\",\n      \"title\": \"Fountain pen\",\n      \"price\": 48,\n      \"quantity\": 1,\n      \"engraving\": \"A.L.\"\n    }\n  ],\n  \"shippedAt\": null\n}",
        output: "from __future__ import annotations\n\nfrom dataclasses import dataclass\nfrom typing import Any, Optional\n\n\n@dataclass\nclass Root:\n    id: int\n    customer: Customer\n    items: list[Item]\n    shipped_at: Any  # JSON key: \"shippedAt\"\n\n\n@dataclass\nclass Customer:\n    name: str\n    email: str\n    vip: bool\n\n\n@dataclass\nclass Item:\n    sku: str\n    title: str\n    price: float\n    quantity: int\n    engraving: Optional[str] = None",
      },
      {
        title: "A user list with a missing login",
        note: "The list's elements are merged into Root. lastLogin can be null, so it is Optional[str] without a default, and its comment keeps the camelCase key.",
        input: "[\n  { \"id\": 1, \"status\": \"active\", \"lastLogin\": \"2026-12-01T09:30:00Z\" },\n  { \"id\": 2, \"status\": \"invited\", \"lastLogin\": null }\n]",
        output: "from __future__ import annotations\n\nfrom dataclasses import dataclass\nfrom typing import Optional\n\n\n@dataclass\nclass Root:\n    id: int\n    status: str\n    last_login: Optional[str]  # JSON key: \"lastLogin\"",
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Unexpected token 'N' (line 1 column 16)",
        cause: "The sample contains NaN, which Python's json.dumps writes by default but strict JSON doesn't allow.",
        fix: "Replace NaN with null, or dump with allow_nan=False to find such values at the source.",
        verifyWith: "{\"unit_price\": NaN}",
      },
      {
        message: "TypeError: Root.__init__() got an unexpected keyword argument 'shippedAt'",
        cause: "Root(**data) passes the original camelCase keys, while the dataclass fields are snake_case.",
        fix: "Rename the keys before constructing, for example with a small mapping, or keep JSON key names by editing the field names.",
      },
    ],
    faq: [
      {
        question: "Dataclass, TypedDict or Pydantic: which should I use?",
        answer:
          "Dataclasses come with Python and suit typed in-memory objects. TypedDict keeps plain dictionaries with type hints. Pydantic validates and converts data at runtime, which helps with untrusted input; the generated classes are a good starting point for any of them.",
      },
      {
        question: "Why are field names in snake_case?",
        answer:
          "PEP 8, Python's style guide, uses snake_case for attributes. Each renamed field has a comment with its JSON key, so you can map the data in either direction.",
      },
      {
        question: "How do I load JSON into the generated classes?",
        answer:
          "Parse with json.loads, rename keys to the snake_case field names, and construct nested classes first: Item(**item) for each item, then Root with the list. Libraries such as dacite do this in one call.",
      },
      {
        question: "Why is there a from __future__ import at the top?",
        answer:
          "It makes annotations lazy, so classes can refer to classes defined further down and list[str] works on Python versions before 3.9.",
      },
    ],
    related: ["json-to-typescript", "json-to-go", "json-formatter", "json-schema-validator"],
  },
  "base64-to-image": {
    title: "Base64 to Image Converter – Preview and Download Online",
    h1: "Base64 to Image Converter",
    metaDescription: "Decode Base64 or a data:image URI to a PNG, JPEG, GIF, WebP, SVG or ICO image: live preview, real format and pixel size, and download. Upload an image to get its Base64.",
    intro: "Paste Base64 or a data URI to see the image and download it, or upload an image to turn it into a data URI.",
    about: [
      "Images end up as Base64 in many places: data URIs in CSS and HTML, JSON API responses, email sources, database fields and log files. This converter decodes the text in your browser and shows the image immediately, together with its real format, pixel dimensions and file size, so you can check what a long string actually contains and save it as a normal image file.",
      "The format is detected from the decoded bytes themselves, the way image viewers do it, rather than from the data:image/… prefix, so a PNG labelled as JPEG is still recognised and the mismatch is pointed out. It works the other way round too: upload a PNG, JPEG, GIF, WebP, AVIF, ICO or SVG file and the box fills with its data URI, ready to copy whole or as plain Base64.",
    ],
    howTo: [
      "Paste the Base64 text or the complete data:image/…;base64,… URI; quotes and a CSS url(…) around it are removed automatically.",
      "Check the preview and the details below it: format, dimensions, file size and how much larger the Base64 is.",
      "Press Download to save the image with the right extension, such as .png or .webp.",
      "To go the other way, press Upload image and copy the Data URI or just the Base64.",
    ],
    formats: [
      "Input: raw Base64 (standard or URL-safe, with or without line breaks and padding), a Base64 data URI, or a URL-encoded SVG data URI.",
      "Recognised images: PNG, JPEG, GIF, WebP, BMP, ICO, AVIF and SVG, each identified by its file signature.",
      "Output: a live preview, a summary of the image, and the decoded file for download; uploads produce a data URI with the detected MIME type.",
    ],
    limitations: [
      "Files up to 5 MB can be uploaded; very long pasted strings may make the editor slow before the preview appears.",
      "TIFF and HEIC files are recognised but can't be previewed, because browsers don't display them.",
      "The image is shown as stored: no resizing, cropping, compression or format conversion is done.",
    ],
    examples: [
      {
        title: "The classic 1×1 transparent GIF",
        note: "This 56-character string is the tracking-pixel GIF found in many emails and analytics snippets; the header says it is one pixel square.",
        input: "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
        output: "Format: GIF (image/gif)\nDimensions: 1 × 1 px\nFile size: 42 bytes\nBase64 length: 56 characters, 33% larger than the file",
      },
      {
        title: "A PNG behind a wrong data URI prefix",
        note: "The prefix claims image/jpeg, but the bytes start with the PNG signature, so the tool reports PNG and suggests correcting the prefix.",
        input: "data:image/jpeg;base64,iVBORw0KGgoAAAANSUhEUgAAABQAAAAKCAYAAAC0VX7mAAAAMUlEQVR4AezQoQ0AAAgDQYJlDiZjLxZEo2EFkiLb5G3FqUfNpU6bSyrP4yEOSkPccAEAAP//J0f9LQAAAAZJREFUAwAOBDKr/cCakAAAAABJRU5ErkJggg==",
        output: "Format: PNG (image/png)\nDimensions: 20 × 10 px\nFile size: 124 bytes\nBase64 length: 166 characters, 34% larger than the file\nNote: the data URI says image/jpeg, but the bytes are PNG; most browsers display it anyway, but correct the prefix to data:image/png.",
      },
    ],
    errors: [
      {
        message: "The Base64 decodes to a PDF document, not an image.",
        cause: "The Base64 holds a file, but its signature is %PDF-, so it is a document rather than an image.",
        fix: "Open the decoded file with the Base64 Decoder, or save it as a .pdf instead.",
        verifyWith: "JVBERi0xLjQKJcOiw6PDj8OT",
      },
      {
        message: "This is not valid Base64: it contains characters other than A–Z, a–z, 0–9, + / (or - _) and = padding. Paste only the Base64 text or a complete data URI.",
        cause: "Extra characters such as a stray quote, a semicolon or HTML around the string were copied along with the Base64.",
        fix: "Copy only the text between the quotes, starting at data: or at the first Base64 character.",
        verifyWith: "data:image/png;base64,iVBORw0KGgo=\"",
      },
      {
        message: "The data URI has no comma; the Base64 data must follow \"base64,\".",
        cause: "The data URI has no comma between the data:image/png;base64 prefix and the data, so there is no way to tell where the Base64 starts.",
        fix: "Add the comma right after base64, so the URI reads data:image/png;base64, followed directly by the encoded data.",
        verifyWith: "data:image/png;iVBORw0KGgo",
      },
      {
        message: "The Base64 is valid, but the 14 decoded bytes aren't a PNG, JPEG, GIF, WebP, BMP, ICO, AVIF or SVG image.",
        cause: "The text is valid Base64, but it decodes to plain text or some other data, not image bytes.",
        fix: "Check that you copied the right field; image Base64 usually starts with iVBOR (PNG), /9j/ (JPEG), R0lG (GIF) or UklG (WebP).",
        verifyWith: "anVzdCBzb21lIHRleHQ=",
      },
    ],
    faq: [
      {
        question: "How do I tell which image format a Base64 string is?",
        answer: "Look at its first characters, which encode the file signature: iVBORw0KGgo is PNG, /9j/ is JPEG, R0lGOD is GIF, UklGR is WebP (or another RIFF file) and PHN2Zy or PD94bW often mean SVG text. The tool reads the signature for you and shows the format above the preview.",
      },
      {
        question: "How do I convert an image to Base64?",
        answer: "Press Upload image and choose the file. The input box then holds a complete data URI such as data:image/png;base64,…, ready for an <img> src or a CSS url(). Press Base64 to copy only the encoded data without the prefix, as many APIs expect.",
      },
      {
        question: "Why is the Base64 version larger than the image?",
        answer: "Base64 writes every 3 bytes as 4 characters, so the text is about 33% larger than the file, plus a little for line breaks. Inline data URIs therefore pay off only for small images such as icons; larger images load faster as separate files that browsers can cache.",
      },
      {
        question: "Is it safe to decode Base64 images here?",
        answer: "Decoding happens in this page with JavaScript, and the image is shown from memory, so the data never leaves your device. SVG previews are displayed as images, which means any scripts inside an SVG do not run.",
      },
    ],
    related: [
      "base64-decoder",
      "base64-encoder",
      "url-encoder",
      "html-escape",
    ],
  },
  "json-to-kotlin": {
    title: "JSON to Kotlin – Generate Kotlin Data Classes from JSON",
    h1: "JSON to Kotlin Data Class Converter",
    metaDescription: "Convert JSON to Kotlin data classes with kotlinx.serialization: @Serializable, @SerialName for renamed keys, nullable types with null defaults and nested classes.",
    intro: "Paste JSON and get Kotlin data classes annotated for kotlinx.serialization, ready for Android, Ktor or any Kotlin project.",
    about: [
      "Kotlin apps that talk to an API usually decode its JSON into data classes, and kotlinx.serialization needs every class marked @Serializable with property names that match the keys. This generator writes those classes from a real response: one data class per object shape, properties in camelCase, and an @SerialName annotation wherever the JSON key is spelled differently, such as user_id or a key with a hyphen.",
      "Properties that are null somewhere in the sample, or missing from some array items, become nullable types with a default of null, so decoding succeeds when the value is absent. Decimals become Double, whole numbers Int (Long above 32 bits), lists become List<T>, and values the sample can't pin down become JsonElement, which keeps the raw JSON instead of guessing.",
    ],
    howTo: [
      "Paste a JSON response, or an array of objects, from your API.",
      "Press Generate Kotlin data classes.",
      "Look for JsonElement properties: they stand for nulls or mixed values that a better sample would settle.",
      "Copy the classes into your module and decode with Json.decodeFromString<Root>(text).",
    ],
    formats: [
      "Input: JSON text, typed, pasted, or loaded from a .json file of up to 5 MB.",
      "Output: @Serializable data classes, root first, with the kotlinx.serialization imports the code needs.",
      "Types: String, Int, Long, Double, Boolean, List<T>, nullable T? with = null, JsonElement for unknown values and Map<String, JsonElement> for empty objects.",
    ],
    limitations: [
      "The classes target kotlinx.serialization; for Gson or Moshi, swap @SerialName for @SerializedName or @Json(name = …) and drop @Serializable.",
      "There is no package declaration, so add one that matches the folder the file goes into.",
      "Date and time strings stay String; switch to kotlinx-datetime's Instant with a serializer if you want parsed dates.",
    ],
    examples: [
      {
        title: "An order with nested customer and line items",
        note: "Item collects the fields of both line items; engraving appears only in the second, so it is String? = null. The null shippedAt can't reveal a type and becomes JsonElement?.",
        input: "{\n  \"id\": 1042,\n  \"customer\": {\n    \"name\": \"Ada Lovelace\",\n    \"email\": \"ada@example.com\",\n    \"vip\": true\n  },\n  \"items\": [\n    {\n      \"sku\": \"BK-101\",\n      \"title\": \"Notebook\",\n      \"price\": 12.5,\n      \"quantity\": 2\n    },\n    {\n      \"sku\": \"PN-220\",\n      \"title\": \"Fountain pen\",\n      \"price\": 48,\n      \"quantity\": 1,\n      \"engraving\": \"A.L.\"\n    }\n  ],\n  \"shippedAt\": null\n}",
        output: "import kotlinx.serialization.Serializable\nimport kotlinx.serialization.json.JsonElement\n\n@Serializable\ndata class Root(\n    val id: Int,\n    val customer: Customer,\n    val items: List<Item>,\n    val shippedAt: JsonElement? = null\n)\n\n@Serializable\ndata class Customer(\n    val name: String,\n    val email: String,\n    val vip: Boolean\n)\n\n@Serializable\ndata class Item(\n    val sku: String,\n    val title: String,\n    val price: Double,\n    val quantity: Int,\n    val engraving: String? = null\n)",
      },
      {
        title: "Snake_case keys from a REST API",
        note: "user_id and display_name become camelCase properties with @SerialName holding the original keys, and avatar_url is nullable because one user has no avatar.",
        input: "[\n  { \"user_id\": 7, \"display_name\": \"Zoë\", \"avatar_url\": null },\n  { \"user_id\": 8, \"display_name\": \"Kai\", \"avatar_url\": \"https://cdn.example.com/kai.png\" }\n]",
        output: "import kotlinx.serialization.SerialName\nimport kotlinx.serialization.Serializable\n\n@Serializable\ndata class Root(\n    @SerialName(\"user_id\") val userId: Int,\n    @SerialName(\"display_name\") val displayName: String,\n    @SerialName(\"avatar_url\") val avatarUrl: String? = null\n)",
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Expected double-quoted property name in JSON at position 37 (line 1 column 38)",
        verifyWith: "{\"user_id\": 7, \"display_name\": \"Zoë\",}",
        cause: "A trailing comma after the last property: Kotlin and JavaScript object literals tolerate it, JSON does not.",
        fix: "Delete the comma before the closing brace and generate again.",
      },
      {
        message: "Encountered an unknown key 'discount'",
        cause: "The live response has a field that wasn't in your sample, and kotlinx.serialization rejects unknown keys by default.",
        fix: "Regenerate from a fuller sample, or build the parser with Json { ignoreUnknownKeys = true }.",
      },
      {
        message: "Field 'engraving' is required for type with serial name 'Item', but it was missing",
        cause: "The property was declared without a default, but some objects leave the key out.",
        fix: "Make it nullable with = null, as the generator does when the sample shows the key missing.",
      },
    ],
    faq: [
      {
        question: "Does the output work with Gson or Moshi instead of kotlinx.serialization?",
        answer: "The data classes themselves do; only the annotations differ. Replace @SerialName(\"key\") with Gson's @SerializedName(\"key\") or Moshi's @Json(name = \"key\"), and remove @Serializable and its import.",
      },
      {
        question: "Why do nullable properties have = null?",
        answer: "kotlinx.serialization treats a property without a default as required, even when its type is nullable. The default lets a response leave the key out entirely, which matches what the sample showed.",
      },
      {
        question: "What happens to keys that are Kotlin keywords?",
        answer: "Hard keywords such as class, in or object are wrapped in backticks, so the property keeps the key's name and needs no @SerialName. Soft keywords like value or data are valid names and stay as they are.",
      },
      {
        question: "Can I use these classes in an Android app?",
        answer: "They do. Add the kotlinx.serialization Gradle plugin and runtime library, then decode responses directly, or plug the converter into Retrofit or Ktor Client so each call returns the Root type.",
      },
    ],
    related: [
      "json-to-java",
      "json-to-swift",
      "json-formatter",
      "json-validator",
    ],
  },
  "json-to-swift": {
    title: "JSON to Swift – Generate Codable Structs from JSON",
    h1: "JSON to Swift Codable Converter",
    metaDescription: "Convert JSON to Swift Codable structs with CodingKeys for snake_case keys, optionals for missing or null values and nested types, ready for JSONDecoder.",
    intro: "Paste JSON and get Swift structs that conform to Codable, ready to decode with JSONDecoder in iOS, macOS or server-side Swift.",
    about: [
      "Decoding JSON in Swift means declaring a Codable type whose properties line up with the keys. This generator turns a sample response into those structs: one struct per object shape, camelCase properties, and a CodingKeys enum whenever a key needs mapping, for example product_id to productId, so the struct follows Swift naming while the JSON stays untouched.",
      "A key missing from some array items, or null anywhere in the sample, becomes an optional such as String?, which JSONDecoder fills with nil instead of throwing. Numbers with decimals become Double, others Int, arrays become [T], and when the sample doesn't reveal a value's type the code includes a small JSONValue enum that decodes any JSON safely.",
    ],
    howTo: [
      "Paste the JSON your app receives, either one object or an array of objects.",
      "Press Generate Swift structs.",
      "Review the optionals and any JSONValue properties, which show where the sample was incomplete.",
      "Add the structs to your project and call JSONDecoder().decode(Root.self, from: data).",
    ],
    formats: [
      "Input: any JSON object or array of objects, pasted or opened from a .json file up to 5 MB.",
      "Output: import Foundation followed by Codable structs, root first, with CodingKeys where key names differ.",
      "Types: String, Int, Double, Bool, [T] arrays, optionals for null or missing values, [String: JSONValue] for empty objects, and a JSONValue enum for unknown values.",
    ],
    limitations: [
      "Properties are let constants; change them to var if your code edits decoded values.",
      "Dates stay String. Use Date with a dateDecodingStrategy such as .iso8601 if you want them parsed.",
      "CodingKeys are written per struct; if every key is snake_case you can delete them and set keyDecodingStrategy = .convertFromSnakeCase instead.",
    ],
    examples: [
      {
        title: "Codable structs for an order response",
        note: "engraving exists on only one line item, so it is String? and decodes as nil elsewhere. shippedAt is always null in the sample, so it becomes JSONValue? and the enum is appended.",
        input: "{\n  \"id\": 1042,\n  \"customer\": {\n    \"name\": \"Ada Lovelace\",\n    \"email\": \"ada@example.com\",\n    \"vip\": true\n  },\n  \"items\": [\n    {\n      \"sku\": \"BK-101\",\n      \"title\": \"Notebook\",\n      \"price\": 12.5,\n      \"quantity\": 2\n    },\n    {\n      \"sku\": \"PN-220\",\n      \"title\": \"Fountain pen\",\n      \"price\": 48,\n      \"quantity\": 1,\n      \"engraving\": \"A.L.\"\n    }\n  ],\n  \"shippedAt\": null\n}",
        output: "import Foundation\n\nstruct Root: Codable {\n    let id: Int\n    let customer: Customer\n    let items: [Item]\n    let shippedAt: JSONValue?\n}\n\nstruct Customer: Codable {\n    let name: String\n    let email: String\n    let vip: Bool\n}\n\nstruct Item: Codable {\n    let sku: String\n    let title: String\n    let price: Double\n    let quantity: Int\n    let engraving: String?\n}\n\n/// Any JSON value, for fields whose type the sample doesn't show.\nenum JSONValue: Codable {\n    case string(String), number(Double), bool(Bool), object([String: JSONValue]), array([JSONValue]), null\n\n    init(from decoder: Decoder) throws {\n        let c = try decoder.singleValueContainer()\n        if c.decodeNil() { self = .null }\n        else if let v = try? c.decode(Bool.self) { self = .bool(v) }\n        else if let v = try? c.decode(Double.self) { self = .number(v) }\n        else if let v = try? c.decode(String.self) { self = .string(v) }\n        else if let v = try? c.decode([JSONValue].self) { self = .array(v) }\n        else { self = .object(try c.decode([String: JSONValue].self)) }\n    }\n\n    func encode(to encoder: Encoder) throws {\n        var c = encoder.singleValueContainer()\n        switch self {\n        case .string(let v): try c.encode(v)\n        case .number(let v): try c.encode(v)\n        case .bool(let v): try c.encode(v)\n        case .object(let v): try c.encode(v)\n        case .array(let v): try c.encode(v)\n        case .null: try c.encodeNil()\n        }\n    }\n}",
      },
      {
        title: "Mapping snake_case keys with CodingKeys",
        note: "Every multi-word key becomes camelCase, and the CodingKeys enum maps it back. height_cm has a fraction, so it is Double, while width_cm stays Int.",
        input: "{\n  \"product_id\": 501,\n  \"name\": \"Desk lamp\",\n  \"in_stock\": true,\n  \"dimensions\": { \"width_cm\": 18, \"height_cm\": 42.5 }\n}",
        output: "import Foundation\n\nstruct Root: Codable {\n    let productId: Int\n    let name: String\n    let inStock: Bool\n    let dimensions: Dimensions\n\n    enum CodingKeys: String, CodingKey {\n        case productId = \"product_id\"\n        case name\n        case inStock = \"in_stock\"\n        case dimensions\n    }\n}\n\nstruct Dimensions: Codable {\n    let widthCm: Int\n    let heightCm: Double\n\n    enum CodingKeys: String, CodingKey {\n        case widthCm = \"width_cm\"\n        case heightCm = \"height_cm\"\n    }\n}",
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Unexpected token 'T' (line 1 column 14)",
        verifyWith: "{\"in_stock\": True}",
        cause: "True is capitalised the way Python writes it; JSON and Swift both spell booleans in lowercase.",
        fix: "Write true or false in lowercase.",
      },
      {
        message: "Expected to decode Int but found a string instead.",
        cause: "A typeMismatch: the sample had a number where some responses send the value as text, such as \"501\".",
        fix: "Change the property to String, or decode it with a custom init(from:) that accepts both forms.",
      },
      {
        message: "No value associated with key CodingKeys(stringValue: \"engraving\", intValue: nil)",
        cause: "A keyNotFound error: the property isn't optional, but a response omitted the key.",
        fix: "Make the property optional (String?) or regenerate from a sample in which some objects lack the key.",
      },
    ],
    faq: [
      {
        question: "Should I use CodingKeys or convertFromSnakeCase?",
        answer: "Both work. CodingKeys make each mapping explicit and handle keys that aren't snake_case, such as \"$price\". The decoder strategy is shorter but applies to every key, so mixed naming styles in one response can trip it up.",
      },
      {
        question: "What is the JSONValue enum for?",
        answer: "Swift has no built-in type for arbitrary JSON. When a field is always null or holds different types across the sample, the generator types it as JSONValue, an enum with string, number, bool, object, array and null cases that round-trips through Codable.",
      },
      {
        question: "Why are the types structs and not classes?",
        answer: "Structs are the usual choice for decoded data in Swift: they are value types, thread-safe to pass around and get memberwise initialisers for free. Rename struct to final class if you need reference semantics.",
      },
      {
        question: "Does this work with SwiftUI and SwiftData?",
        answer: "The structs plug straight into SwiftUI views; add Identifiable when you list them with ForEach. SwiftData models are classes marked @Model, so treat the output as the decoding layer and map it into your models.",
      },
    ],
    related: [
      "json-to-kotlin",
      "json-to-typescript",
      "json-formatter",
      "json-validator",
    ],
  },
  "json-to-rust": {
    title: "JSON to Rust – Generate Serde Structs from JSON",
    h1: "JSON to Rust Struct Converter",
    metaDescription: "Convert JSON to Rust structs that derive Serialize and Deserialize: snake_case fields with serde rename, Option for nullable values and raw identifiers for keywords.",
    intro: "Paste JSON and get Rust structs with serde derives, ready to parse with serde_json::from_str.",
    about: [
      "Serde is the standard way to read JSON in Rust, and it needs a struct whose field names and types match the data. The generator builds those structs from a sample: fields in snake_case with #[serde(rename = …)] wherever the key differs, Vec<T> for arrays, and a separate pub struct for every nested object, each deriving Debug, Clone, Serialize and Deserialize.",
      "Values that are null in the sample become Option<T>, and keys absent from some array items become Option<T> with skip_serializing_if so serialising writes them back only when present. Whole numbers are i64 and decimals f64, keys that collide with Rust keywords use raw identifiers such as r#type, and values of unknown shape stay serde_json::Value.",
    ],
    howTo: [
      "Paste one JSON object or an array of objects.",
      "Press Generate Rust structs.",
      "Check the Option fields and any serde_json::Value fields, then narrow types such as i64 to u32 where you know the range.",
      "Add serde (with the derive feature) and serde_json to Cargo.toml, then parse with serde_json::from_str::<Root>(&text).",
    ],
    formats: [
      "Input: a JSON document, pasted or dropped in as a .json file of at most 5 MB.",
      "Output: a use serde line and one pub struct per object shape, root first, with derive and serde attributes.",
      "Types: String, i64, f64, bool, Vec<T>, Option<T>, serde_json::Value for unknown values and serde_json::Map for empty objects.",
    ],
    limitations: [
      "Numbers are always i64 or f64; pick narrower or unsigned types yourself when the domain is known.",
      "Timestamps stay String. Use chrono or time with their serde features to parse them into date types.",
      "Strings are owned String values; switch to &'a str or Cow<'a, str> by hand if you need zero-copy parsing.",
    ],
    examples: [
      {
        title: "Serde structs for an order",
        note: "shippedAt is renamed to shipped_at with a serde attribute and typed Option<serde_json::Value>, because the sample only shows null. engraving is Option<String> and is skipped on output when it is None.",
        input: "{\n  \"id\": 1042,\n  \"customer\": {\n    \"name\": \"Ada Lovelace\",\n    \"email\": \"ada@example.com\",\n    \"vip\": true\n  },\n  \"items\": [\n    {\n      \"sku\": \"BK-101\",\n      \"title\": \"Notebook\",\n      \"price\": 12.5,\n      \"quantity\": 2\n    },\n    {\n      \"sku\": \"PN-220\",\n      \"title\": \"Fountain pen\",\n      \"price\": 48,\n      \"quantity\": 1,\n      \"engraving\": \"A.L.\"\n    }\n  ],\n  \"shippedAt\": null\n}",
        output: "use serde::{Deserialize, Serialize};\n\n#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct Root {\n    pub id: i64,\n    pub customer: Customer,\n    pub items: Vec<Item>,\n    #[serde(rename = \"shippedAt\")]\n    pub shipped_at: Option<serde_json::Value>,\n}\n\n#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct Customer {\n    pub name: String,\n    pub email: String,\n    pub vip: bool,\n}\n\n#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct Item {\n    pub sku: String,\n    pub title: String,\n    pub price: f64,\n    pub quantity: i64,\n    #[serde(skip_serializing_if = \"Option::is_none\")]\n    pub engraving: Option<String>,\n}",
      },
      {
        title: "A keyword key and camelCase fields",
        note: "type is a reserved word, so the field is r#type, which serde still reads from \"type\". startedAt and durationMs become snake_case with renames.",
        input: "{\n  \"type\": \"deploy\",\n  \"startedAt\": \"2026-11-30T08:00:00Z\",\n  \"durationMs\": 5321,\n  \"tags\": [\"prod\", \"eu-west\"]\n}",
        output: "use serde::{Deserialize, Serialize};\n\n#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct Root {\n    pub r#type: String,\n    #[serde(rename = \"startedAt\")]\n    pub started_at: String,\n    #[serde(rename = \"durationMs\")]\n    pub duration_ms: i64,\n    pub tags: Vec<String>,\n}",
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Expected ',' or ']' after array element in JSON at position 37 (line 1 column 38)",
        verifyWith: "{\"durationMs\": 5321, \"tags\": [\"prod\" \"eu\"]}",
        cause: "Two array elements without a comma between them.",
        fix: "Put a comma between \"prod\" and the next string.",
      },
      {
        message: "invalid type: floating point `12.5`, expected i64",
        cause: "The sample contained only whole numbers for a field that holds decimals in other responses.",
        fix: "Change the field to f64, or regenerate from a sample that includes a decimal value.",
      },
      {
        message: "missing field `engraving`",
        cause: "A field without Option was absent from the JSON being parsed.",
        fix: "Wrap the type in Option<…>, or add #[serde(default)] if an empty value is acceptable.",
      },
    ],
    faq: [
      {
        question: "Which crates do I need for the generated code?",
        answer: "serde with the derive feature, and serde_json for parsing: serde = { version = \"1\", features = [\"derive\"] } and serde_json = \"1\" in Cargo.toml. Nothing else is required.",
      },
      {
        question: "Why not use #[serde(rename_all = \"camelCase\")]?",
        answer: "A struct-wide rule only works when every key follows the same style. Per-field renames handle mixed keys such as user_id next to createdAt, or keys with symbols; replace them with rename_all if your API is consistent.",
      },
      {
        question: "What does r#type mean?",
        answer: "It is a raw identifier, Rust's way of using a keyword as a name. Serde strips the r# prefix, so the field reads and writes the JSON key \"type\" without any rename attribute.",
      },
      {
        question: "How are optional and null fields different?",
        answer: "Both become Option<T>, and serde fills in None when a key is missing or null. Fields that were missing in the sample also get skip_serializing_if = \"Option::is_none\", so serialising leaves them out instead of writing null.",
      },
    ],
    related: [
      "json-to-go",
      "json-to-typescript",
      "json-formatter",
      "json-validator",
    ],
  },
  "json-to-dart": {
    title: "JSON to Dart – Generate Dart Model Classes for Flutter",
    h1: "JSON to Dart Converter",
    metaDescription: "Convert JSON to Dart model classes for Flutter with final fields, a const constructor, fromJson factory and toJson method, null safety and nested classes.",
    intro: "Paste JSON and get null-safe Dart classes with fromJson and toJson, ready for a Flutter or Dart project without code generation.",
    about: [
      "Flutter apps decode JSON with jsonDecode, which returns maps and lists of dynamic values; a model class turns those into typed objects. This generator writes the models for you: final fields, a const constructor with named parameters, a fromJson factory that casts every value, and a toJson method that rebuilds the map, for each object in the sample.",
      "It is null-safe: fields that are null or missing somewhere become nullable (String?) and optional in the constructor, while the rest are required. Decimals are read as (value as num).toDouble(), so a price sent as 48 instead of 48.0 doesn't crash, and nested objects and lists of objects call the matching class's fromJson and toJson.",
    ],
    howTo: [
      "Paste a JSON object, or a list of objects, returned by your backend.",
      "Press Generate Dart classes.",
      "Check fields typed dynamic, which mean the sample never showed a real value.",
      "Save the classes in a file such as models.dart and call Root.fromJson(jsonDecode(body)).",
    ],
    formats: [
      "Input: JSON text, pasted or uploaded from a .json file no larger than 5 MB.",
      "Output: plain Dart classes, root first, each with final fields, a const constructor, fromJson and toJson.",
      "Types: String, int, double, bool, List<T>, nullable T?, Map<String, dynamic> for empty objects and dynamic for unknown values.",
    ],
    limitations: [
      "The classes are hand-written style; they don't use json_serializable or freezed, so there is no build_runner step but also no copyWith or equality.",
      "Dart identifiers must be ASCII, so accents are dropped from names (né becomes ne) while the original key stays in the map lookups.",
      "Dates stay String; parse them with DateTime.parse where you need DateTime values.",
    ],
    examples: [
      {
        title: "Order models with nested lists",
        note: "items is decoded with map and Item.fromJson, and serialised back with toJson. price uses num.toDouble because one item's price is the whole number 48.",
        input: "{\n  \"id\": 1042,\n  \"customer\": {\n    \"name\": \"Ada Lovelace\",\n    \"email\": \"ada@example.com\",\n    \"vip\": true\n  },\n  \"items\": [\n    {\n      \"sku\": \"BK-101\",\n      \"title\": \"Notebook\",\n      \"price\": 12.5,\n      \"quantity\": 2\n    },\n    {\n      \"sku\": \"PN-220\",\n      \"title\": \"Fountain pen\",\n      \"price\": 48,\n      \"quantity\": 1,\n      \"engraving\": \"A.L.\"\n    }\n  ],\n  \"shippedAt\": null\n}",
        output: "class Root {\n  final int id;\n  final Customer customer;\n  final List<Item> items;\n  final dynamic shippedAt;\n\n  const Root({required this.id, required this.customer, required this.items, this.shippedAt});\n\n  factory Root.fromJson(Map<String, dynamic> json) => Root(\n        id: json['id'] as int,\n        customer: Customer.fromJson(json['customer'] as Map<String, dynamic>),\n        items: (json['items'] as List<dynamic>).map((e) => Item.fromJson(e as Map<String, dynamic>)).toList(),\n        shippedAt: json['shippedAt'],\n      );\n\n  Map<String, dynamic> toJson() => {\n        'id': id,\n        'customer': customer.toJson(),\n        'items': items.map((e) => e.toJson()).toList(),\n        'shippedAt': shippedAt,\n      };\n}\n\nclass Customer {\n  final String name;\n  final String email;\n  final bool vip;\n\n  const Customer({required this.name, required this.email, required this.vip});\n\n  factory Customer.fromJson(Map<String, dynamic> json) => Customer(\n        name: json['name'] as String,\n        email: json['email'] as String,\n        vip: json['vip'] as bool,\n      );\n\n  Map<String, dynamic> toJson() => {\n        'name': name,\n        'email': email,\n        'vip': vip,\n      };\n}\n\nclass Item {\n  final String sku;\n  final String title;\n  final double price;\n  final int quantity;\n  final String? engraving;\n\n  const Item({required this.sku, required this.title, required this.price, required this.quantity, this.engraving});\n\n  factory Item.fromJson(Map<String, dynamic> json) => Item(\n        sku: json['sku'] as String,\n        title: json['title'] as String,\n        price: (json['price'] as num).toDouble(),\n        quantity: json['quantity'] as int,\n        engraving: json['engraving'] as String?,\n      );\n\n  Map<String, dynamic> toJson() => {\n        'sku': sku,\n        'title': title,\n        'price': price,\n        'quantity': quantity,\n        'engraving': engraving,\n      };\n}",
      },
      {
        title: "A nullable nested object",
        note: "Ben has no team, so team is Team? and fromJson checks for null before decoding. score mixes 9.5 and 8, so it becomes double.",
        input: "[\n  { \"name\": \"Ana\", \"score\": 9.5, \"team\": { \"id\": 1, \"label\": \"Blue 🔵\" } },\n  { \"name\": \"Ben\", \"score\": 8, \"team\": null }\n]",
        output: "class Root {\n  final String name;\n  final double score;\n  final Team? team;\n\n  const Root({required this.name, required this.score, this.team});\n\n  factory Root.fromJson(Map<String, dynamic> json) => Root(\n        name: json['name'] as String,\n        score: (json['score'] as num).toDouble(),\n        team: json['team'] == null ? null : Team.fromJson(json['team'] as Map<String, dynamic>),\n      );\n\n  Map<String, dynamic> toJson() => {\n        'name': name,\n        'score': score,\n        'team': team?.toJson(),\n      };\n}\n\nclass Team {\n  final int id;\n  final String label;\n\n  const Team({required this.id, required this.label});\n\n  factory Team.fromJson(Map<String, dynamic> json) => Team(\n        id: json['id'] as int,\n        label: json['label'] as String,\n      );\n\n  Map<String, dynamic> toJson() => {\n        'id': id,\n        'label': label,\n      };\n}",
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Expected ',' or '}' after property value in JSON at position 28 (line 1 column 29)",
        verifyWith: "{\"name\": \"Ana\", \"score\": 9.5",
        cause: "The JSON stops before the closing brace, often because a log line or copied response was cut off.",
        fix: "Copy the complete response, ending with } or ].",
      },
      {
        message: "type 'Null' is not a subtype of type 'String' in type cast",
        cause: "A response sent null, or left out a key, for a field the model declares as non-nullable.",
        fix: "Make the field nullable (String?) and remove required from its constructor parameter.",
      },
      {
        message: "type 'double' is not a subtype of type 'int' in type cast",
        cause: "The sample had only whole numbers for a field that sometimes carries decimals.",
        fix: "Type the field as double and read it with (json['key'] as num).toDouble().",
      },
    ],
    faq: [
      {
        question: "Why not use json_serializable?",
        answer: "json_serializable generates the same fromJson and toJson code with build_runner. The output here needs no extra packages or build step; switch to annotations later if you prefer generated code in your project.",
      },
      {
        question: "How do I parse an API response with these classes?",
        answer: "Decode the body with jsonDecode from dart:convert and pass the map to the factory: Root.fromJson(jsonDecode(response.body) as Map<String, dynamic>). For a top-level list, map each element through fromJson.",
      },
      {
        question: "Are the classes null-safe?",
        answer: "They are: non-nullable fields are required named parameters and nullable ones are optional, so the analyzer flags missing values at compile time, and fromJson casts each value to the declared type.",
      },
      {
        question: "What happens to keys that are Dart keywords?",
        answer: "Reserved words such as class, default or in get a trailing underscore (class_), and fromJson and toJson still use the original key string, so the JSON is unchanged.",
      },
    ],
    related: [
      "json-to-kotlin",
      "json-to-typescript",
      "json-formatter",
      "json-validator",
    ],
  },
  "json-to-json-schema": {
    title: "JSON to JSON Schema Generator – Infer a Schema from JSON",
    h1: "JSON to JSON Schema Generator",
    metaDescription: "Generate a JSON Schema (draft 2020-12) from sample JSON: types, nested properties, required keys, nullable fields and formats such as email, date and uuid.",
    intro: "Paste sample JSON and get a draft 2020-12 JSON Schema that describes its structure, as a starting point for validation and API documentation.",
    about: [
      "Writing a JSON Schema by hand for a large payload is slow and easy to get wrong. This generator infers one from an example: each value gets its type (string, integer, number, boolean, array, object or null), objects list their properties, and every key that appears in all the objects of the sample is marked required.",
      "Arrays are merged into a single items schema, so a property that appears in only some elements is left out of required, and a value that is null in some places gets a type list such as [\"string\", \"null\"]. Strings that consistently look like an email address, a date, a date-time, a URI or a UUID also get a format keyword.",
    ],
    howTo: [
      "Paste a representative JSON document; an array with several objects gives better required lists.",
      "Press Generate JSON Schema.",
      "Tighten the result by hand: add descriptions, enums, minimum and maximum values or patterns where you know them.",
      "Test it in the JSON Schema Validator against more samples before using it in CI or an OpenAPI file.",
    ],
    formats: [
      "Input: any JSON value, including a top-level array or a single string, pasted or opened from a .json file up to 5 MB.",
      "Output: a JSON Schema with $schema set to draft 2020-12, indented with 2 spaces, with nested objects written inline.",
      "Keywords used: type, properties, required, items and format (date-time, date, email, uri, uuid).",
    ],
    limitations: [
      "The schema allows extra properties; add \"additionalProperties\": false to an object if unknown keys should fail validation.",
      "Elements of different types in one array, or a key with both a string and a number, produce {}, which accepts anything.",
      "A property that is null in every sample value gets \"type\": \"null\"; widen it once you know the real type.",
    ],
    examples: [
      {
        title: "A schema for an order document",
        note: "engraving is missing from the first line item, so it isn't required inside items; email is detected as a format, and the always-null shippedAt is typed null.",
        input: "{\n  \"id\": 1042,\n  \"customer\": {\n    \"name\": \"Ada Lovelace\",\n    \"email\": \"ada@example.com\",\n    \"vip\": true\n  },\n  \"items\": [\n    {\n      \"sku\": \"BK-101\",\n      \"title\": \"Notebook\",\n      \"price\": 12.5,\n      \"quantity\": 2\n    },\n    {\n      \"sku\": \"PN-220\",\n      \"title\": \"Fountain pen\",\n      \"price\": 48,\n      \"quantity\": 1,\n      \"engraving\": \"A.L.\"\n    }\n  ],\n  \"shippedAt\": null\n}",
        output: "{\n  \"$schema\": \"https://json-schema.org/draft/2020-12/schema\",\n  \"type\": \"object\",\n  \"properties\": {\n    \"id\": {\n      \"type\": \"integer\"\n    },\n    \"customer\": {\n      \"type\": \"object\",\n      \"properties\": {\n        \"name\": {\n          \"type\": \"string\"\n        },\n        \"email\": {\n          \"type\": \"string\",\n          \"format\": \"email\"\n        },\n        \"vip\": {\n          \"type\": \"boolean\"\n        }\n      },\n      \"required\": [\n        \"name\",\n        \"email\",\n        \"vip\"\n      ]\n    },\n    \"items\": {\n      \"type\": \"array\",\n      \"items\": {\n        \"type\": \"object\",\n        \"properties\": {\n          \"sku\": {\n            \"type\": \"string\"\n          },\n          \"title\": {\n            \"type\": \"string\"\n          },\n          \"price\": {\n            \"type\": \"number\"\n          },\n          \"quantity\": {\n            \"type\": \"integer\"\n          },\n          \"engraving\": {\n            \"type\": \"string\"\n          }\n        },\n        \"required\": [\n          \"sku\",\n          \"title\",\n          \"price\",\n          \"quantity\"\n        ]\n      }\n    },\n    \"shippedAt\": {\n      \"type\": \"null\"\n    }\n  },\n  \"required\": [\n    \"id\",\n    \"customer\",\n    \"items\",\n    \"shippedAt\"\n  ]\n}",
      },
      {
        title: "Users with formats and an optional field",
        note: "id matches the UUID pattern and joined is a calendar date in both users, so both get a format. Only Zoë has a nickname, which therefore isn't required.",
        input: "[\n  { \"id\": \"3f2b8c1e-9d4a-4f6b-8a1e-2c7d5e9f0a13\", \"email\": \"zoe@example.com\", \"joined\": \"2026-03-14\", \"nickname\": \"Zo\" },\n  { \"id\": \"a1c4e7b2-5f8d-4b3a-9c6e-1d2f3a4b5c6d\", \"email\": \"kai@example.org\", \"joined\": \"2026-04-02\" }\n]",
        output: "{\n  \"$schema\": \"https://json-schema.org/draft/2020-12/schema\",\n  \"type\": \"array\",\n  \"items\": {\n    \"type\": \"object\",\n    \"properties\": {\n      \"id\": {\n        \"type\": \"string\",\n        \"format\": \"uuid\"\n      },\n      \"email\": {\n        \"type\": \"string\",\n        \"format\": \"email\"\n      },\n      \"joined\": {\n        \"type\": \"string\",\n        \"format\": \"date\"\n      },\n      \"nickname\": {\n        \"type\": \"string\"\n      }\n    },\n    \"required\": [\n      \"id\",\n      \"email\",\n      \"joined\"\n    ]\n  }\n}",
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Expected ',' or ']' after array element in JSON at position 27 (line 1 column 28)",
        verifyWith: "{\"id\": 1, \"tags\": [\"a\", \"b\"}",
        cause: "An array was opened with [ but closed with }, so the brackets don't pair up.",
        fix: "Close the array with ] before closing the object.",
      },
      {
        message: "/items/0/quantity: Instance type \"number\" is invalid. Expected \"integer\".",
        cause: "Your sample had whole numbers for a field that can also hold decimals, so the schema says integer.",
        fix: "Change that property's type to number, or generate from a sample with a decimal value.",
      },
      {
        message: "/customer: Instance does not have required property \"email\".",
        cause: "Every object in the sample happened to include an optional key, so the generator marked it required.",
        fix: "Remove the key from the required array, or include an object without it in the sample.",
      },
    ],
    faq: [
      {
        question: "Which JSON Schema version does the output use?",
        answer: "Draft 2020-12, the current version, also used by OpenAPI 3.1. The generated keywords are the same in draft-07, so you can change $schema to http://json-schema.org/draft-07/schema# for older validators.",
      },
      {
        question: "Is the format keyword enforced?",
        answer: "In draft 2020-12, format is an annotation by default; validators such as Ajv check it only when format validation is switched on. Keep it as documentation, or turn on format assertion if invalid emails should fail.",
      },
      {
        question: "How does it decide which properties are required?",
        answer: "A property is required when it appears in every object at that position of the sample. Properties found in only some array elements are listed under properties but not under required.",
      },
      {
        question: "Can I use the schema in an OpenAPI document?",
        answer: "It fits directly: OpenAPI 3.1 uses JSON Schema 2020-12, so the generated object can go under components/schemas; leave out the $schema line there. For OpenAPI 3.0, replace type lists with nullable: true.",
      },
    ],
    related: [
      "json-schema-validator",
      "json-to-typescript",
      "json-formatter",
      "json-validator",
    ],
  },
  "json5-formatter": {
    title: "JSON5 Formatter & Validator – Format JSON5 and Convert to JSON",
    h1: "JSON5 Formatter and Validator",
    metaDescription: "Format JSON5 without losing comments, validate it with exact line and column errors, and convert JSON5 to strict JSON. Works offline in your browser.",
    intro: "Paste JSON5 to tidy it up with its comments intact, check it against the JSON5 spec, or turn it into plain JSON that any parser accepts.",
    about: [
      "JSON5 is JSON with the conveniences of JavaScript object literals: comments, trailing commas, unquoted keys, single-quoted strings, hexadecimal numbers and Infinity. Tools such as Babel, Chromium and many build systems use it for configuration files that people edit by hand, where strict JSON gets in the way.",
      "The validator follows the JSON5 1.0 specification and stops at the first problem with a precise reason and position, for example a hyphen in an unquoted key or a Python-style True. Formatting goes through Prettier's JSON5 printer, so comments stay where they were, and Convert to JSON produces a strict JSON copy for code that only understands JSON.",
    ],
    howTo: [
      "Paste JSON5 or open a .json5 file; ordinary JSON works too.",
      "Press Format JSON5 to indent it, choosing 2 spaces, 4 spaces or tabs and double or single quotes.",
      "Press Validate to check it against the spec; an error shows its line and column and can be jumped to in the editor.",
      "Press Convert to JSON when a tool or API needs strict JSON instead.",
    ],
    formats: [
      "Input: JSON5 or JSON text, typed, pasted or uploaded as a .json5 or .json file up to 5 MB.",
      "Format output: JSON5 with comments kept, the chosen indent and quote style, and a trailing comma after the last entry of expanded objects and arrays.",
      "Convert to JSON output: double-quoted keys and strings, hexadecimal numbers written in decimal, and no comments.",
    ],
    limitations: [
      "Like Prettier, the formatter keeps a short object on one line unless the original has a line break right after its opening brace.",
      "Convert to JSON drops every comment, because JSON has no comment syntax.",
      "Infinity and NaN can't be written in JSON, so Convert to JSON stops and names the path that holds them instead of silently writing null.",
    ],
    examples: [
      {
        title: "Formatting a hand-edited config file",
        note: "The comments survive and single quotes become double quotes. The hex number and +3 keep their JSON5 forms, .75 gains its leading zero, and the inline array loses its trailing comma.",
        input: "// Build settings for the docs site\n{\n  name: 'devutilities-lab', siteUrl: \"https://devutilitieslab.com\",\n  features: ['json', 'yaml', 'regex',],\n  limits: {maxUploadBytes: 0x500000, ratio: .75, retries: +3},\n  /* shown on the home page */\n  greeting: 'Grüße 👋',\n}",
        output: "// Build settings for the docs site\n{\n  name: \"devutilities-lab\",\n  siteUrl: \"https://devutilitieslab.com\",\n  features: [\"json\", \"yaml\", \"regex\"],\n  limits: { maxUploadBytes: 0x500000, ratio: 0.75, retries: +3 },\n  /* shown on the home page */\n  greeting: \"Grüße 👋\",\n}",
      },
      {
        title: "Turning JSON5 into strict JSON",
        note: "The comment and trailing comma disappear, the quoted 'user-agent' key gets double quotes, and 1.5e4 is written as 15000.",
        action: "Convert to JSON",
        input: "{\n  // Retry settings\n  retries: 3,\n  backoff: [100, 250, 1000,],\n  'user-agent': 'DevUtilities Lab/1.0',\n  timeoutMs: 1.5e4,\n}",
        output: "{\n  \"retries\": 3,\n  \"backoff\": [\n    100,\n    250,\n    1000\n  ],\n  \"user-agent\": \"DevUtilities Lab/1.0\",\n  \"timeoutMs\": 15000\n}",
      },
    ],
    errors: [
      {
        message: "Invalid JSON5: Expected ':' after the property name \"max\"; unquoted names can't contain '-', so put the whole name in quotes (line 1 column 5)",
        verifyWith: "{max-size: 1}",
        cause: "An unquoted property name may contain letters, digits, $ and _ only; a hyphen ends it.",
        fix: "Quote the name: \"max-size\": 1.",
      },
      {
        message: "Invalid JSON5: True is not a JSON5 value; write true in lowercase (line 1 column 11)",
        verifyWith: "{enabled: True}",
        cause: "Booleans copied from Python or YAML are capitalised, but JSON5 keywords are lowercase.",
        fix: "Write true, false and null in lowercase.",
      },
      {
        message: "JSON has no Infinity or NaN, and $.limit is Infinity. Replace it with a number, a string or null first.",
        cause: "Infinity is allowed in JSON5 but has no JSON equivalent.",
        fix: "Replace it with a large number, a string such as \"Infinity\", or null, then convert again.",
      },
    ],
    faq: [
      {
        question: "What is the difference between JSON and JSON5?",
        answer: "JSON5 is a superset of JSON: every JSON file is valid JSON5. On top of that it allows // and /* */ comments, trailing commas, unquoted keys, single quotes, multi-line strings, hex numbers, a leading or trailing decimal point, a plus sign, and Infinity and NaN.",
      },
      {
        question: "Does formatting remove my comments?",
        answer: "The Format button keeps line and block comments in place. Only Convert to JSON removes them, since strict JSON has nowhere to put them.",
      },
      {
        question: "Can JSON.parse read JSON5?",
        answer: "No, JSON.parse rejects comments, trailing commas and unquoted keys. Convert the file to JSON first, or use a JSON5 library in your code to read it directly.",
      },
      {
        question: "Is JSON5 the same as JSONC?",
        answer: "Not quite. JSONC, used by VS Code settings and tsconfig.json, is JSON plus comments and, in some readers, trailing commas. JSON5 allows those too and adds unquoted keys, single quotes and more number forms, so JSONC files are valid JSON5 but not the other way round.",
      },
    ],
    related: [
      "json-formatter",
      "json-validator",
      "json-minify",
      "yaml-validator",
    ],
  },
  "rss-to-json": {
    title: "RSS to JSON Converter – Convert RSS and Atom Feeds to JSON Feed",
    h1: "RSS to JSON Converter",
    metaDescription: "Convert RSS 2.0, RSS 1.0 and Atom feed XML to JSON Feed 1.1: titles, links, HTML content, authors, tags, podcast enclosures and dates in UTC.",
    intro: "Paste the XML of an RSS or Atom feed and get it as JSON in the JSON Feed 1.1 format, ready for a script, an app or a static site.",
    about: [
      "Feeds are XML, but most code today would rather read JSON. This converter maps a feed onto JSON Feed 1.1, an open standard with one predictable structure: a title and links at the top, then an items array in which each entry has an id, url, title, content, dates, authors, tags and attachments. The same output comes out whether the source was RSS 2.0, the older RDF-based RSS 1.0 or Atom.",
      "Common extensions are understood too: content:encoded for full HTML posts, dc:creator and dc:date from Dublin Core, enclosures for podcast audio, and atom:link for the feed's own address. Dates written in the RSS style, such as Mon, 30 Nov 2026 08:00:00 +0100, are converted to RFC 3339 timestamps in UTC so they sort and parse reliably.",
    ],
    howTo: [
      "Open the feed URL in your browser, view the page source and copy the XML, or save it and upload the .xml file.",
      "Paste it into the input box.",
      "Click Convert to JSON to build the JSON Feed.",
      "Copy or download the JSON Feed; the message below it says how many items were found and whether any dates couldn't be read.",
    ],
    formats: [
      "Input: RSS 2.0 (and 0.9x), RSS 1.0 / RDF, or Atom 1.0 XML, pasted or uploaded as an .xml, .rss or .atom file up to 5 MB.",
      "Output: JSON Feed 1.1 with version, title, home_page_url, feed_url, description, language and an items array, indented with your chosen setting.",
      "Item fields: id, url, title, content_html or content_text, summary, image, date_published, date_modified, authors, tags and attachments.",
    ],
    limitations: [
      "The tool doesn't download feeds, because most sites block that from other origins; paste or upload the XML yourself.",
      "Dates are converted to UTC, so the original time zone offset isn't kept; dates that can't be read stay as written.",
      "iTunes podcast tags, media:group and other rarely used extensions are not mapped.",
    ],
    examples: [
      {
        title: "A blog feed with a podcast episode",
        note: "The first item's full HTML comes from content:encoded, so its description becomes the summary. The second has no link, only a guid marked isPermaLink=\"false\", so it gets an id but no url, and its MP3 enclosure becomes an attachment.",
        input: "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<rss version=\"2.0\" xmlns:content=\"http://purl.org/rss/1.0/modules/content/\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\">\n  <channel>\n    <title>Example Dev Blog</title>\n    <link>https://blog.example.com/</link>\n    <description>Notes on web development</description>\n    <language>en</language>\n    <item>\n      <title>Parsing JSON safely</title>\n      <link>https://blog.example.com/parsing-json</link>\n      <guid>https://blog.example.com/parsing-json</guid>\n      <pubDate>Mon, 30 Nov 2026 08:00:00 +0100</pubDate>\n      <dc:creator>Zoë O'Brien</dc:creator>\n      <category>JSON</category>\n      <description>Why JSON.parse needs a try/catch.</description>\n      <content:encoded><![CDATA[<p>Always wrap <code>JSON.parse</code> in try/catch.</p>]]></content:encoded>\n    </item>\n    <item>\n      <title>Episode 12: Regular expressions</title>\n      <guid isPermaLink=\"false\">episode-12</guid>\n      <pubDate>Fri, 27 Nov 2026 16:30:00 GMT</pubDate>\n      <description>Lookaheads and named groups, explained.</description>\n      <enclosure url=\"https://cdn.example.com/ep12.mp3\" length=\"24986239\" type=\"audio/mpeg\"/>\n    </item>\n  </channel>\n</rss>",
        output: "{\n  \"version\": \"https://jsonfeed.org/version/1.1\",\n  \"title\": \"Example Dev Blog\",\n  \"home_page_url\": \"https://blog.example.com/\",\n  \"description\": \"Notes on web development\",\n  \"language\": \"en\",\n  \"items\": [\n    {\n      \"id\": \"https://blog.example.com/parsing-json\",\n      \"url\": \"https://blog.example.com/parsing-json\",\n      \"title\": \"Parsing JSON safely\",\n      \"content_html\": \"<p>Always wrap <code>JSON.parse</code> in try/catch.</p>\",\n      \"summary\": \"Why JSON.parse needs a try/catch.\",\n      \"date_published\": \"2026-11-30T07:00:00Z\",\n      \"authors\": [\n        {\n          \"name\": \"Zoë O'Brien\"\n        }\n      ],\n      \"tags\": [\n        \"JSON\"\n      ]\n    },\n    {\n      \"id\": \"episode-12\",\n      \"title\": \"Episode 12: Regular expressions\",\n      \"content_text\": \"Lookaheads and named groups, explained.\",\n      \"date_published\": \"2026-11-27T16:30:00Z\",\n      \"attachments\": [\n        {\n          \"url\": \"https://cdn.example.com/ep12.mp3\",\n          \"mime_type\": \"audio/mpeg\",\n          \"size_in_bytes\": 24986239\n        }\n      ]\n    }\n  ]\n}",
      },
      {
        title: "An Atom feed entry",
        note: "Atom's escaped HTML content becomes content_html, the link without a rel attribute is the entry's url, and the +05:30 time is converted to 08:30 UTC.",
        input: "<feed xmlns=\"http://www.w3.org/2005/Atom\">\n  <title>Release notes</title>\n  <link href=\"https://app.example.com/\"/>\n  <entry>\n    <title>Version 3.0</title>\n    <id>urn:uuid:1225c695-cfb8-4ebb-aaaa-80da344efa6a</id>\n    <link href=\"https://app.example.com/releases/3.0\"/>\n    <updated>2026-12-03T14:00:00+05:30</updated>\n    <author><name>Kai Tanaka</name></author>\n    <content type=\"html\">&lt;p&gt;Dark mode 🌙 and faster search.&lt;/p&gt;</content>\n  </entry>\n</feed>",
        output: "{\n  \"version\": \"https://jsonfeed.org/version/1.1\",\n  \"title\": \"Release notes\",\n  \"home_page_url\": \"https://app.example.com/\",\n  \"items\": [\n    {\n      \"id\": \"urn:uuid:1225c695-cfb8-4ebb-aaaa-80da344efa6a\",\n      \"url\": \"https://app.example.com/releases/3.0\",\n      \"title\": \"Version 3.0\",\n      \"content_html\": \"<p>Dark mode 🌙 and faster search.</p>\",\n      \"date_published\": \"2026-12-03T08:30:00Z\",\n      \"authors\": [\n        {\n          \"name\": \"Kai Tanaka\"\n        }\n      ]\n    }\n  ]\n}",
      },
    ],
    errors: [
      {
        message: "This is an HTML page, not a feed. Find the page's RSS or Atom link (often /feed, /rss.xml or /atom.xml), open it and paste that XML instead.",
        verifyWith: "<!DOCTYPE html>\n<html><head><title>Blog</title></head></html>",
        cause: "The page itself was copied instead of its feed.",
        fix: "Look for a feed icon or a <link rel=\"alternate\" type=\"application/rss+xml\"> tag in the page source and open that address.",
      },
      {
        message: "This XML isn't a feed: the root element is <urlset>. RSS feeds start with <rss>, Atom feeds with <feed> and RSS 1.0 feeds with <rdf:RDF>.",
        verifyWith: "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"><url><loc>https://example.com/</loc></url></urlset>",
        cause: "The XML is valid but is another kind of document, here a sitemap.",
        fix: "Paste a feed, which usually lives at an address such as /feed, /rss.xml or /atom.xml.",
      },
      {
        message: "The <rss> element has no <channel>, so there is no feed to convert.",
        verifyWith: "<rss version=\"2.0\"><item><title>Lost</title></item></rss>",
        cause: "Items were placed directly inside <rss>, but RSS requires them inside a <channel> element.",
        fix: "Wrap the items, with the feed's title, link and description, in <channel>.",
      },
    ],
    faq: [
      {
        question: "What is JSON Feed?",
        answer: "JSON Feed is a syndication format like RSS and Atom, written in JSON instead of XML. Version 1.1 defines fixed field names such as content_html and date_published, so code that reads one JSON Feed can read them all. Feed readers including NetNewsWire and Feedbin support it.",
      },
      {
        question: "Can I convert a feed from a URL?",
        answer: "Not directly. Browsers block reading other sites' feeds from this page unless those sites allow it, and nothing is fetched on your behalf. Open the feed address in a new tab, copy the XML and paste it here.",
      },
      {
        question: "How are RSS and Atom fields mapped?",
        answer: "RSS link and Atom's alternate link become url; guid or Atom id becomes id; description or content becomes the content field; pubDate or published becomes date_published; and category or Atom's category term becomes tags. Enclosures, from RSS or as Atom links with rel=\"enclosure\", become attachments.",
      },
      {
        question: "Why is the content sometimes content_text?",
        answer: "JSON Feed separates HTML from plain text. When the content contains tags or HTML entities, the converter writes content_html; when it is plain text, such as a one-line podcast description, it writes content_text.",
      },
    ],
    related: [
      "xml-to-json",
      "xml-formatter",
      "json-formatter",
      "json-filter",
    ],
  },
  "number-to-words": {
    title: "Number to Words Converter – Numbers to Letters, Ordinals and Cheques",
    h1: "Number to Words Converter",
    metaDescription: "Convert numbers to words in English: 1,250 to one thousand two hundred fifty, ordinals, cheque amounts and British \"and\". Also numbers to letters (1 = A).",
    intro: "Type numbers, one per line, and get them spelled out in English words, as ordinals or as cheque amounts, or convert numbers to letters with 1 = A.",
    about: [
      "Spelling a number out is needed more often than it seems: on cheques and invoices, in contracts where the amount appears in words and figures, in accessible text and in test data. This converter writes US or British English for whole numbers and decimals up to 36 digits, hyphenating twenty-one to ninety-nine and reading decimals digit by digit, as in three point one four.",
      "The Ordinal style gives first, second, twenty-third and one hundredth, and the Cheque style rounds to cents and writes amounts the way banks expect, such as One Thousand Two Hundred Fifty and 75/100. Two more buttons cover the other meaning of numbers to letters: the A1Z26 code, where 1 is A and 26 is Z, in both directions.",
    ],
    howTo: [
      "Enter one or more numbers, one per line; commas between thousands, a minus sign and decimals are fine.",
      "Pick a style (Words, Ordinal or Cheque amount), a letter case and, for British English, the “and” option.",
      "Press Convert to words.",
      "For the letter code, enter numbers such as 8 5 12 12 15 and press Numbers to letters (1 = A), or type text and press Letters to numbers (A = 1).",
    ],
    formats: [
      "Input for words: integers or decimals such as 42, -3.5, .25 or 1,000,000, one per line; blank lines are kept in the output.",
      "Input for letters: numbers 1 to 26 separated by spaces or commas, with a slash between words, or hyphenated groups such as 8-9 separated by spaces.",
      "Output: one line per input line, in lower, Sentence, Title or UPPER case for words, and capital letters for the A1Z26 code.",
    ],
    limitations: [
      "English only, using the short scale (a billion is 1,000,000,000) up to the decillions.",
      "Scientific notation such as 1e6 and European formats such as 1.234,56 aren't read; write the plain digits with a dot for decimals.",
      "Cheque amounts are written without a currency word, as the amount line of a cheque usually is; add dollars, pounds or rupees yourself if needed.",
    ],
    examples: [
      {
        title: "Amounts for cheques and invoices",
        note: "Each amount is rounded to cents and written in Title Case, with the cents as a fraction of 100 and \"and\" left in lower case.",
        options: {
          style: "cheque",
          case: "title",
        },
        input: "1250.75\n89.5\n2026",
        output: "One Thousand Two Hundred Fifty and 75/100\nEighty-Nine and 50/100\nTwo Thousand Twenty-Six and 00/100",
      },
      {
        title: "Decoding the A1Z26 letter code",
        note: "Each number from 1 to 26 stands for a letter of the alphabet, and the slash marks where a new word begins.",
        action: "Numbers to letters (1 = A)",
        input: "4 5 22 / 20 15 15 12 19",
        output: "DEV TOOLS",
      },
    ],
    errors: [
      {
        message: "\"2.5e9\" is in scientific notation; write the number out in digits.",
        verifyWith: "2.5e9",
        cause: "The number was copied from a spreadsheet or program that displays large values in exponent form.",
        fix: "Format the cell as a plain number, or type 2500000000.",
      },
      {
        message: "\"12.500.000\" uses dots between thousands; use commas for thousands and a dot for decimals.",
        verifyWith: "12.500.000",
        cause: "In German, Spanish and other locales, dots group the thousands, but this tool reads a dot as the decimal point.",
        fix: "Write 12,500,000 or simply 12500000.",
      },
      {
        message: "27 is outside 1 to 26; each number stands for one letter (1 = A, 26 = Z).",
        cause: "The alphabet has 26 letters, so 27 and higher have no letter in this code.",
        fix: "Check the numbers; a value above 26 often means two numbers were typed without a space.",
      },
    ],
    faq: [
      {
        question: "How do I write a cheque amount in words?",
        answer: "Choose the Cheque amount style and enter the figure, for example 1250.75. The result, One Thousand Two Hundred Fifty and 75/100, goes on the amount line, usually followed by a line drawn to the end so nothing can be added.",
      },
      {
        question: "Should there be an \"and\" in one hundred and one?",
        answer: "British English says one hundred and one; American English usually says one hundred one and keeps \"and\" for the decimal point or cents. Switch on the British “and” option to get the British form.",
      },
      {
        question: "What does numbers to letters mean?",
        answer: "It can mean spelling a number out in words, which is what Convert to words does, or replacing each number with the letter at that position in the alphabet, the A1Z26 code used in puzzles and escape rooms. This page does both.",
      },
      {
        question: "How large a number can it convert?",
        answer: "Up to 36 digits before the decimal point, which reaches nine hundred ninety-nine decillion. The digits are handled as exact integers, so even the longest numbers are spelled out without rounding.",
      },
    ],
    related: [
      "text-case-converter",
      "number-base-converter",
      "word-counter",
      "lorem-ipsum-generator",
    ],
  },
  "vue-formatter": {
    title: "Vue Formatter – Format Vue Single-File Components Online",
    h1: "Vue Formatter",
    metaDescription: "Format Vue single-file components with Prettier: template, <script setup> with TypeScript and scoped styles in one pass, with directives and interpolations tidied.",
    intro: "Paste a .vue file and get the template, script and style blocks formatted together, the way Prettier formats them in a Vue project.",
    about: [
      "A Vue single-file component mixes three languages, and each block needs its own rules. This formatter runs Prettier's Vue parser, which indents the template, adds spaces inside {{ }} interpolations and around operators in v-bind, v-if and @event expressions, formats <script> or <script setup> as JavaScript or TypeScript, and formats <style> as CSS.",
      "The result matches what the Prettier extension in VS Code or a prettier --write run would produce with default settings, so pasting it back into a project won't create a noisy diff. Indent, quote style and semicolons can be changed to match your .prettierrc.",
    ],
    howTo: [
      "Paste the full contents of a .vue file, or upload it.",
      "Choose the indent, quote style and semicolon setting your project uses.",
      "Press Format to tidy the template, script and style blocks in one go.",
      "Copy the result or download it as a .vue file.",
    ],
    formats: [
      "Input: a Vue 2 or Vue 3 single-file component with <template>, <script> or <script setup>, and <style> blocks, up to 5 MB.",
      "Scripts in plain JavaScript or with lang=\"ts\" are formatted; style blocks are formatted as CSS.",
      "Output: the formatted component, ready to save as .vue.",
    ],
    limitations: [
      "Style blocks with lang=\"scss\" or lang=\"less\" and templates with lang=\"pug\" are left exactly as written.",
      "A script block that doesn't parse is left unformatted rather than reported, so check the script if it comes back unchanged.",
      "Long attribute lists are wrapped at 80 characters, Prettier's default print width; there is no setting to change it.",
    ],
    examples: [
      {
        title: "A component with <script setup lang=\"ts\">",
        note: "The TypeScript props type is split over several lines because it passes 80 characters, interpolations get spaces inside the braces, and .5rem becomes 0.5rem.",
        input: "<template><div class=\"cart\"><h2 v-if=\"title\">{{title}}</h2><ul><li v-for=\"item in items\" :key=\"item.id\">{{item.name}} – {{item.price.toFixed(2)}} €</li></ul><button @click=\"count++\" :disabled=\"count>=max\">Add 👍 ({{count}})</button></div></template>\n<script setup lang=\"ts\">import {ref} from 'vue'\nconst props=defineProps<{title?:string,max:number,items:{id:number,name:string,price:number}[]}>()\nconst count=ref<number>(0)</script>\n<style scoped>.cart{padding:1rem;border:1px solid #e5e7eb}.cart button{margin-top:.5rem}</style>",
        output: "<template>\n  <div class=\"cart\">\n    <h2 v-if=\"title\">{{ title }}</h2>\n    <ul>\n      <li v-for=\"item in items\" :key=\"item.id\">\n        {{ item.name }} – {{ item.price.toFixed(2) }} €\n      </li>\n    </ul>\n    <button @click=\"count++\" :disabled=\"count >= max\">\n      Add 👍 ({{ count }})\n    </button>\n  </div>\n</template>\n<script setup lang=\"ts\">\nimport { ref } from \"vue\";\nconst props = defineProps<{\n  title?: string;\n  max: number;\n  items: { id: number; name: string; price: number }[];\n}>();\nconst count = ref<number>(0);\n</script>\n<style scoped>\n.cart {\n  padding: 1rem;\n  border: 1px solid #e5e7eb;\n}\n.cart button {\n  margin-top: 0.5rem;\n}\n</style>",
      },
      {
        title: "An Options API form with single quotes",
        note: "With Quotes set to Single, string literals in the script use single quotes, while the template's attributes keep the double quotes HTML expects.",
        options: {
          quotes: "single",
        },
        input: "<template><form @submit.prevent=\"save\"><input v-model.trim=\"form.email\" type=\"email\" placeholder=\"you@example.com\"><button :class=\"{busy:saving}\">Save</button></form></template>\n<script>export default{data(){return{form:{email:''},saving:false}},methods:{async save(){this.saving=true}}}</script>",
        output: "<template>\n  <form @submit.prevent=\"save\">\n    <input\n      v-model.trim=\"form.email\"\n      type=\"email\"\n      placeholder=\"you@example.com\"\n    /><button :class=\"{ busy: saving }\">Save</button>\n  </form>\n</template>\n<script>\nexport default {\n  data() {\n    return { form: { email: '' }, saving: false };\n  },\n  methods: {\n    async save() {\n      this.saving = true;\n    },\n  },\n};\n</script>",
      },
    ],
    errors: [
      {
        message: "Unexpected closing tag \"section\". It may happen when the tag has already been closed by another tag (line 1, column 28).",
        verifyWith: "<template><section><span>Hi</section></template>",
        cause: "A <span> was opened inside the <section> but never closed, so the parser meets </section> too early.",
        fix: "Close every element in the template; Vue templates need explicit closing tags or self-closing />.",
      },
      {
        message: "Opening tag \"input\" not terminated (line 1, column 11).",
        verifyWith: "<template><input :value=\"email\"</template>",
        cause: "The <input> tag has no closing >, so the parser runs into </template> while still reading its attributes.",
        fix: "Finish the tag: <input :value=\"email\" /> or <input :value=\"email\">.",
      },
    ],
    faq: [
      {
        question: "Does it support <script setup> and TypeScript?",
        answer: "Both are supported: <script setup>, defineProps with generic types and lang=\"ts\" blocks are formatted with Prettier's TypeScript printer, exactly as in a Vite or Nuxt project.",
      },
      {
        question: "Will the output match ESLint with eslint-plugin-vue?",
        answer: "It matches Prettier, which most Vue projects use for formatting while eslint-plugin-vue checks correctness. If your ESLint config also enforces layout rules, such as attribute order, run eslint --fix afterwards.",
      },
      {
        question: "Why are some attributes on separate lines?",
        answer: "When an element with its attributes doesn't fit in 80 characters, Prettier puts each attribute on its own line and the closing > on the next line. Shorter elements stay on one line.",
      },
      {
        question: "Can I format Vue 2 components?",
        answer: "Vue 2 works too, because the single-file component syntax is the same, so Options API components, filters-free templates and Vue 2 directives all format the same way as in Vue 3.",
      },
    ],
    related: [
      "html-formatter",
      "typescript-formatter",
      "javascript-formatter",
      "css-formatter",
    ],
  },
  "angular-formatter": {
    title: "Angular Formatter – Format Angular Templates Online",
    h1: "Angular Template Formatter",
    metaDescription: "Format Angular component templates with Prettier: *ngFor, @if and @for blocks, bindings, events and pipes tidied and indented, with HTML whitespace kept safe.",
    intro: "Paste an Angular template and get it indented, with spacing fixed inside bindings, event handlers, pipes and the new @if and @for control flow blocks.",
    about: [
      "Angular templates are HTML with a small expression language inside attributes and interpolations. A plain HTML formatter treats [class.active]=\"a===b\" as an opaque string; this one uses Prettier's Angular parser, so expressions are parsed and printed properly: operators get spaces, pipes are written as value | pipe: arg, and microsyntax such as let item of items; trackBy: trackById is normalised.",
      "Built-in control flow from Angular 17 onwards, such as @if, @else, @for and @switch, is indented like any other block. By default whitespace between inline elements is kept exactly, so the rendered page doesn't change; the Ignore setting gives a cleaner layout when that spacing doesn't matter.",
    ],
    howTo: [
      "Paste the contents of a component's .component.html file, or an inline template string without its backticks.",
      "Pick the indent, and Keep inline spacing or Ignore for whitespace.",
      "Press Format to rewrite the template.",
      "Copy it back into your component, or download it.",
    ],
    formats: [
      "Input: Angular template HTML with bindings, events, two-way [(ngModel)], structural directives, pipes and @-blocks, up to 5 MB.",
      "Expressions in bindings, event handlers, interpolations and directive microsyntax are reformatted.",
      "Output: the formatted template as HTML.",
    ],
    limitations: [
      "Only the template is formatted; format the component's TypeScript class with the TypeScript formatter.",
      "An expression that can't be parsed, such as a half-written pipe, is kept as written instead of producing an error.",
      "Inline template strings must be pasted without the surrounding backticks and template: property.",
    ],
    examples: [
      {
        title: "A list with *ngFor, pipes and @if / @else",
        note: "Operators get spaces (item.id === selectedId), pipe arguments are written as currency: \"EUR\", and the @else block is indented like the @if block.",
        input: "<h2>{{title|uppercase}}</h2><ul class=\"list\"><li *ngFor=\"let item of items;trackBy:trackById\" [class.active]=\"item.id===selectedId\" (click)=\"select(item)\">{{item.name|titlecase}} – {{item.price|currency:'EUR'}}</li></ul>\n@if (items.length===0){<p>No items yet 👋</p>} @else {<button type=\"button\" (click)=\"clear()\" [disabled]=\"busy\">Clear all</button>}",
        output: "<h2>{{ title | uppercase }}</h2>\n<ul class=\"list\">\n  <li\n    *ngFor=\"let item of items; trackBy: trackById\"\n    [class.active]=\"item.id === selectedId\"\n    (click)=\"select(item)\"\n  >\n    {{ item.name | titlecase }} – {{ item.price | currency: \"EUR\" }}\n  </li>\n</ul>\n@if (items.length === 0) {\n  <p>No items yet 👋</p>\n} @else {\n  <button type=\"button\" (click)=\"clear()\" [disabled]=\"busy\">Clear all</button>\n}",
      },
      {
        title: "A reactive form with whitespace set to Ignore",
        note: "With Ignore, every element gets its own line. The line break between the hint and the button renders as the space that was already there, but the label and input, which touched before, now have a space between them; that is the trade-off of Ignore.",
        options: {
          whitespace: "ignore",
        },
        input: "<form [formGroup]=\"profileForm\" (ngSubmit)=\"onSubmit()\"><label for=\"name\">Name</label><input id=\"name\" formControlName=\"name\"><span class=\"hint\">Required</span> <button type=\"submit\" [disabled]=\"!profileForm.valid\">Save</button></form>",
        output: "<form [formGroup]=\"profileForm\" (ngSubmit)=\"onSubmit()\">\n  <label for=\"name\">Name</label>\n  <input id=\"name\" formControlName=\"name\" />\n  <span class=\"hint\">Required</span>\n  <button type=\"submit\" [disabled]=\"!profileForm.valid\">Save</button>\n</form>",
      },
    ],
    errors: [
      {
        message: "Unclosed block \"if\" (line 1, column 1).",
        verifyWith: "@if (user) {<p>Welcome back</p>",
        cause: "An @if block was opened but its closing brace } is missing.",
        fix: "Add } after the block's content, and check @else or @for blocks for the same mistake.",
      },
      {
        message: "Unexpected closing tag \"li\". It may happen when the tag has already been closed by another tag (line 1, column 40).",
        verifyWith: "<ul><li *ngFor=\"let x of xs\">{{x}}</ul></li>",
        cause: "The closing tags are in the wrong order, so </ul> arrives while <li> is still open.",
        fix: "Close the inner element first: </li></ul>.",
      },
    ],
    faq: [
      {
        question: "Does it format the new @if and @for syntax?",
        answer: "It does. Angular's built-in control flow blocks, including @if, @else if, @else, @for with track, @empty and @switch, are parsed and indented, along with @defer blocks.",
      },
      {
        question: "What does the Whitespace setting change?",
        answer: "Keep inline spacing treats text and inline elements such as <span> or <a> as whitespace-sensitive, so no visible space is added or removed. Ignore lets the formatter break lines anywhere, which reads better but can join or separate inline words.",
      },
      {
        question: "Is this the same as running Prettier in an Angular CLI project?",
        answer: "Yes, with default settings. Prettier picks the Angular parser automatically for .component.html files, and this page uses that same parser and printer.",
      },
      {
        question: "Can it format the TypeScript part of a component?",
        answer: "Not on this page, which handles templates. Paste the component class into the TypeScript Formatter, which formats decorators, signals and RxJS code.",
      },
    ],
    related: [
      "html-formatter",
      "typescript-formatter",
      "vue-formatter",
      "css-formatter",
    ],
  },
  "lwc-formatter": {
    title: "LWC Formatter – Format Lightning Web Component Templates",
    h1: "Lightning Web Components (LWC) Formatter",
    metaDescription: "Format Salesforce Lightning Web Component HTML templates with Prettier's LWC parser: unquoted {property} bindings kept, lwc:if and for:each blocks indented.",
    intro: "Paste a Lightning Web Component template and get it cleanly indented, with LWC's unquoted {property} bindings preserved exactly.",
    about: [
      "Lightning Web Components use HTML templates in which attribute values like title={cardTitle} are written without quotes. A standard HTML formatter adds quotes and breaks the binding; Prettier's LWC parser, used here, knows the syntax and leaves those bindings unquoted while it indents nested <template> blocks, lwc:if and lwc:else directives, for:each loops and base components such as lightning-card.",
      "Because LWC templates are mostly custom elements, which HTML treats as inline, the default whitespace setting here is Ignore: every element gets its own line, as in Salesforce's own sample code. Switch to Keep inline spacing when the template mixes text and inline tags where spacing is visible.",
    ],
    howTo: [
      "Paste the component's .html template from your force-app folder.",
      "Leave Whitespace on Ignore for a clean layout, or choose Keep inline spacing.",
      "Press Format to indent the template.",
      "Copy it back into VS Code with the Salesforce extensions, or download the file.",
    ],
    formats: [
      "Input: an LWC HTML template starting with <template>, with {property} bindings, lwc:if, lwc:elseif, lwc:else, if:true, for:each and iterator directives.",
      "Base components (lightning-*), custom child components (c-*) and slots are indented like other elements.",
      "Output: the formatted template, saved as .html.",
    ],
    limitations: [
      "Only the HTML template is formatted; the component's JavaScript and CSS files need the JavaScript and CSS formatters.",
      "Aura component markup (.cmp files) uses a different syntax and isn't supported.",
      "Ignore mode can remove the visible space between inline text and a tag; switch to Keep inline spacing for those templates.",
    ],
    examples: [
      {
        title: "A contact list in a lightning-card",
        note: "The {contact.Name} bindings and onclick={handleRefresh} stay unquoted, each nested <template> gets its own level, and the long lightning-button tag is split by attribute.",
        input: "<template><lightning-card title={cardTitle} icon-name=\"standard:contact\"><template lwc:if={contacts}><template for:each={contacts} for:item=\"contact\"><p key={contact.Id} class=\"slds-p-horizontal_small\">{contact.Name} – {contact.Email}</p></template></template><template lwc:else><p class=\"slds-text-color_weak\">No contacts found 🔍</p></template><lightning-button label=\"Refresh\" onclick={handleRefresh}></lightning-button></lightning-card></template>",
        output: "<template>\n  <lightning-card title={cardTitle} icon-name=\"standard:contact\">\n    <template lwc:if={contacts}>\n      <template for:each={contacts} for:item=\"contact\">\n        <p key={contact.Id} class=\"slds-p-horizontal_small\">\n          {contact.Name} – {contact.Email}\n        </p>\n      </template>\n    </template>\n    <template lwc:else>\n      <p class=\"slds-text-color_weak\">No contacts found 🔍</p>\n    </template>\n    <lightning-button\n      label=\"Refresh\"\n      onclick={handleRefresh}\n    ></lightning-button>\n  </lightning-card>\n</template>",
      },
      {
        title: "Inline text with Keep inline spacing",
        note: "Keep inline spacing preserves the spaces around <b>{total}</b>, so the text still renders as \"Total: 3 items\"; the cost is the >< line breaks Prettier uses to avoid adding whitespace, which is why Ignore is the default here.",
        options: {
          whitespace: "css",
        },
        input: "<template><div class=\"slds-box\">Total: <b>{total}</b> items</div></template>",
        output: "<template\n  ><div class=\"slds-box\">Total: <b>{total}</b> items</div></template\n>",
      },
    ],
    errors: [
      {
        message: "Unexpected closing tag \"template\". It may happen when the tag has already been closed by another tag (line 1, column 50).",
        verifyWith: "<template><lightning-card title={title}><p>Hi</p></template>",
        cause: "The lightning-card element was never closed; custom elements always need an explicit closing tag.",
        fix: "Add </lightning-card> before </template>.",
      },
      {
        message: "Unexpected closing tag \"template\". It may happen when the tag has already been closed by another tag (line 1, column 39).",
        verifyWith: "<template><p>{greeting}</p></template></template>",
        cause: "There is one more </template> than opening tags, usually left over after deleting a nested block.",
        fix: "Remove the extra closing tag.",
      },
    ],
    faq: [
      {
        question: "Why not use a normal HTML formatter for LWC templates?",
        answer: "An HTML formatter quotes attribute values, turning title={cardTitle} into title=\"{cardTitle}\", which LWC rejects. The LWC parser keeps the bindings unquoted.",
      },
      {
        question: "Does it support lwc:if, lwc:elseif and lwc:else?",
        answer: "Yes, along with the older if:true and if:false directives, for:each with for:item and key, and iterator:it loops. They are kept as written and indented with their content.",
      },
      {
        question: "Is the output what Salesforce's Prettier setup produces?",
        answer: "Salesforce DX projects include Prettier with the LWC parser for .html files in lwc folders. With default settings, this page gives the same result, apart from the whitespace setting, which you can match.",
      },
      {
        question: "Can I format the component's JavaScript too?",
        answer: "Use the JavaScript Formatter for the .js file, including decorators such as @api and @wire, and the CSS Formatter for the stylesheet.",
      },
    ],
    related: [
      "html-formatter",
      "javascript-formatter",
      "css-formatter",
      "angular-formatter",
    ],
  },
  "mdx-formatter": {
    title: "MDX Formatter – Format MDX (Markdown + JSX) Online",
    h1: "MDX Formatter",
    metaDescription: "Format MDX files with Prettier: imports and exports, JSX components and props, Markdown headings, lists, tables and code blocks tidied in one pass.",
    intro: "Paste an .mdx document and get its Markdown, JSX components and import or export lines formatted consistently.",
    about: [
      "MDX lets documentation sites built with Next.js, Docusaurus, Astro or Storybook put React components inside Markdown. Formatting it takes two formatters in one: Markdown rules for headings, lists and tables, and JavaScript rules for the import and export statements and the props of JSX elements such as <Chart data={[1,2]} />.",
      "This page runs Prettier's MDX parser, which handles both. Setext headings become # headings, list markers become hyphens, imports get spaces inside braces and semicolons, and JSX props are printed like JavaScript. Front matter at the top of the file is kept, and code blocks are left alone.",
    ],
    howTo: [
      "Paste the MDX file, including any front matter between --- lines.",
      "Press Format.",
      "Check that each JSX block still sits on its own lines, separated from Markdown by blank lines.",
      "Copy the result or download it as .mdx.",
    ],
    formats: [
      "Input: MDX documents with Markdown, import and export statements, JSX elements and expressions, and optional YAML front matter.",
      "Markdown is normalised as by the Markdown formatter; JavaScript statements and JSX props are formatted like code.",
      "Output: the formatted MDX, downloadable as an .mdx file.",
    ],
    limitations: [
      "The parser follows MDX 1 rules, so some MDX 2 and 3 constructs, such as JSX nested inside a paragraph, may be left as written.",
      "Paragraphs are never re-wrapped; line breaks inside prose stay where they are.",
      "Broken JSX inside the document isn't always reported; a component that comes back unchanged usually has a syntax problem.",
    ],
    examples: [
      {
        title: "A report with imports, a meta export and components",
        note: "The === heading becomes #, list items use hyphens, the imports and the meta object are printed as JavaScript, and the Chart props get spaces after commas.",
        input: "import {Chart} from '../components/Chart'\nimport Callout from '../components/Callout'\nexport const meta={title:'Q4 report',author:'Zoë'}\n\nQ4 report\n===\n* Revenue up **12%**\n* New users: 4,210 🚀\n\n<Chart data={[12,19,7]} color=\"green\" height={240}/>\n\n<Callout type=\"warning\">Figures are *unaudited*.</Callout>",
        output: "import { Chart } from \"../components/Chart\";\nimport Callout from \"../components/Callout\";\nexport const meta = { title: \"Q4 report\", author: \"Zoë\" };\n\n# Q4 report\n\n- Revenue up **12%**\n- New users: 4,210 🚀\n\n<Chart data={[12, 19, 7]} color=\"green\" height={240} />\n\n<Callout type=\"warning\">Figures are *unaudited*.</Callout>",
      },
      {
        title: "Docs page with front matter and tabs",
        note: "Front matter is kept, a blank line is added after the heading, and the numbered list with closing brackets is rewritten with dots.",
        input: "---\ntitle: Getting started\n---\n\nimport {Tabs,Tab} from '@/components/Tabs'\n\n## Install\n<Tabs><Tab label=\"npm\">\n\n```bash\nnpm i devlab\n```\n\n</Tab></Tabs>\n\n1) Create a config\n2) Run `devlab init`",
        output: "---\ntitle: Getting started\n---\n\nimport { Tabs, Tab } from \"@/components/Tabs\";\n\n## Install\n\n<Tabs><Tab label=\"npm\">\n\n```bash\nnpm i devlab\n```\n\n</Tab></Tabs>\n\n1. Create a config\n2. Run `devlab init`",
      },
    ],
    errors: [
      {
        message: "Expected a closing tag for `<Callout>`",
        cause: "Your MDX 2 or later build (Next.js, Docusaurus, Astro) found a component that is opened but never closed. This formatter leaves such JSX as written rather than reporting it.",
        fix: "Close the component with </Callout>, or make it self-closing with <Callout />.",
      },
      {
        message: "Could not parse expression with acorn",
        cause: "A build tool using MDX 2 or later rejects a JSX expression or an unescaped { in the text.",
        fix: "Escape literal braces as \\{ or put the text in backticks, and check the JSX props for typos.",
      },
    ],
    faq: [
      {
        question: "What is MDX?",
        answer: "MDX is Markdown that can also contain JSX and JavaScript import and export statements. Frameworks compile it to React components, which is why it's popular for docs sites, blogs and design systems.",
      },
      {
        question: "Will formatting change how my MDX renders?",
        answer: "It changes layout, not meaning: heading styles, list markers, spacing and JavaScript formatting. Content, component names and props stay the same, and code blocks are not touched.",
      },
      {
        question: "How is this different from the Markdown formatter?",
        answer: "The Markdown formatter treats JSX and import lines as plain text or HTML. The MDX parser recognises them as code, so props and statements are formatted instead of being left as they are or escaped.",
      },
      {
        question: "Does it keep front matter?",
        answer: "YAML front matter between --- lines at the start of the file is kept in place, and the rest of the document is formatted below it.",
      },
    ],
    related: [
      "markdown-formatter",
      "javascript-formatter",
      "html-to-markdown",
      "typescript-formatter",
    ],
  },
  "flow-formatter": {
    title: "Flow Formatter – Format Flow-Typed JavaScript Online",
    h1: "Flow Formatter",
    metaDescription: "Format JavaScript with Flow type annotations using Prettier's Flow parser: exact objects, opaque types, maybe types and declare statements handled correctly.",
    intro: "Paste JavaScript with Flow types and get it formatted with Prettier's Flow parser, which understands syntax that TypeScript tools reject.",
    about: [
      "Flow, Meta's static type checker for JavaScript, uses annotations that look like TypeScript but differ in important ways: exact object types {| |}, maybe types ?string, variance markers +id, opaque type, $ReadOnlyArray and declare export. A TypeScript formatter fails on several of them, and a plain JavaScript formatter doesn't accept type annotations at all.",
      "This page uses Prettier's dedicated Flow parser, the one React Native and other Flow codebases rely on, so every construct is parsed and printed correctly. Indent, quotes and semicolons follow the options above the editor.",
    ],
    howTo: [
      "Paste a file that uses Flow annotations; the // @flow comment is optional.",
      "Choose the indent, quote style and semicolon setting.",
      "Press Format to print the code with Prettier's Flow printer.",
      "Copy the result or download it as a .js file.",
    ],
    formats: [
      "Input: JavaScript or JSX with Flow annotations, type and interface declarations, import type, declare statements and generics, up to 5 MB.",
      "Flow-specific syntax such as exact objects, maybe types, variance, opaque types, utility types and type casts (value: Type) is supported.",
      "Output: formatted JavaScript with all Flow annotations kept.",
    ],
    limitations: [
      "The code is formatted, not type-checked; run flow check to find type errors.",
      "Newer Flow features added after the bundled parser, such as some component syntax, may fail to parse.",
      "Comments are kept, but very long single-line comments aren't wrapped.",
    ],
    examples: [
      {
        title: "Exact object types, a union and a default parameter",
        note: "The exact object type {| |} and the maybe type ?string are kept, the union of string literals switches to double quotes, and the if statement gets braces on separate lines.",
        input: "// @flow\nimport type {Node} from 'react'\ntype User={|id:number,name:string,email?:?string|}\nexport type Status='active'|'invited'|'blocked'\nfunction greet(user:User,status:Status='active'):string{if(status==='blocked'){return 'Access denied'}return `Hi ${user.name} 👋`}\nexport default greet",
        output: "// @flow\nimport type { Node } from \"react\";\ntype User = {| id: number, name: string, email?: ?string |};\nexport type Status = \"active\" | \"invited\" | \"blocked\";\nfunction greet(user: User, status: Status = \"active\"): string {\n  if (status === \"blocked\") {\n    return \"Access denied\";\n  }\n  return `Hi ${user.name} 👋`;\n}\nexport default greet;",
      },
      {
        title: "Opaque types, variance and a declare export",
        note: "Covariant properties marked with + and $ReadOnlyArray survive unchanged, and the long declare export function is wrapped once it passes 80 characters.",
        input: "// @flow strict\nexport opaque type UserId=string\ndeclare export function fetchUser(id:UserId):Promise<{+id:UserId,+tags:$ReadOnlyArray<string>}>\nconst cache:Map<UserId,mixed>=new Map()",
        output: "// @flow strict\nexport opaque type UserId = string;\ndeclare export function fetchUser(\n  id: UserId,\n): Promise<{ +id: UserId, +tags: $ReadOnlyArray<string> }>;\nconst cache: Map<UserId, mixed> = new Map();",
      },
    ],
    errors: [
      {
        message: "Unexpected token `:`, expected the token `,` (line 1, column 29).",
        verifyWith: "function total(price: number: string) { return price }",
        cause: "A parameter has two type annotations, often from editing a signature by hand.",
        fix: "Keep a single annotation per parameter, for example price: number.",
      },
      {
        message: "Unexpected end of input, expected the token `,` (line 1, column 29).",
        verifyWith: "type Props = {| name: string",
        cause: "An exact object type was opened with {| but never closed.",
        fix: "Close it with |} and check nested objects for the same problem.",
      },
    ],
    faq: [
      {
        question: "Why not use the TypeScript formatter for Flow code?",
        answer: "TypeScript's parser rejects Flow-only syntax such as {| exact |} objects, ?maybe types and opaque type, and it reads some generics differently. The Flow parser understands all of it.",
      },
      {
        question: "Does it need the // @flow comment?",
        answer: "It isn't required. The comment tells the Flow checker which files to analyse, but the formatter parses annotations either way and keeps the comment if it is there.",
      },
      {
        question: "Is the output the same as Prettier in a React Native project?",
        answer: "Yes, with matching options. Prettier uses its Flow parser for files that contain Flow annotations, which is what this page runs.",
      },
      {
        question: "Can it strip Flow types?",
        answer: "No; formatting keeps every annotation. Removing types is a compile step done by tools such as Babel's Flow preset or flow-remove-types.",
      },
    ],
    related: [
      "javascript-formatter",
      "typescript-formatter",
      "json-formatter",
      "vue-formatter",
    ],
  },
  "handlebars-formatter": {
    title: "Handlebars Formatter – Format .hbs Templates Online",
    h1: "Handlebars Formatter",
    metaDescription: "Format Handlebars and Ember (Glimmer) templates with Prettier: #if, #each and #unless blocks indented, mustache spacing tidied and the HTML around them aligned.",
    intro: "Paste a Handlebars or Ember template and get its blocks and HTML indented consistently, using Prettier's Glimmer printer.",
    about: [
      "Handlebars templates mix HTML with mustache expressions such as {{name}} and block helpers like {{#if}}, {{#each}} and {{#unless}}. Without formatting, nested blocks quickly become hard to follow. This page indents block helpers and the elements inside them, normalises spacing inside mustaches and lines up {{else}} with its block.",
      "It runs Prettier's Glimmer parser, which is what Ember projects use, and which also reads plain Handlebars templates as used by Express, Ghost themes and email builders. Whitespace that would show up on the page is kept, so formatting never changes the rendered text.",
    ],
    howTo: [
      "Paste the template or upload an .hbs or .handlebars file.",
      "Choose the indent and the quote style for HTML attributes.",
      "Press Format to indent the blocks and markup.",
      "Copy the result or download it as .hbs.",
    ],
    formats: [
      "Input: Handlebars or Glimmer templates with mustaches, block helpers, partials, comments and HTML, up to 5 MB.",
      "Block params (as |item index|), hash arguments and subexpressions are formatted.",
      "Output: the formatted template, saved with the .hbs extension.",
    ],
    limitations: [
      "Inline whitespace is always preserved, so a template written on one line may still wrap mid-tag; put block helpers on their own lines first for the cleanest result.",
      "Triple-stash {{{ }}} output and raw blocks are kept, but templates using custom delimiters can't be parsed.",
      "Partials ({{> name}} and {{#> layout}}) and decorators are Handlebars-only syntax that the Glimmer parser rejects with an error.",
    ],
    examples: [
      {
        title: "An #if / #each template",
        note: "Each block's content is indented one level, {{else}} lines up with {{#if}}, and the three spaces between the two name mustaches collapse to one.",
        input: "<div class=\"entry\">\n{{#if author}}\n<h1>{{author.firstName}}   {{author.lastName}}</h1>\n{{else}}\n<h1>Unknown author</h1>\n{{/if}}\n<ul>\n{{#each comments as |comment index|}}\n<li class=\"{{if comment.pinned 'pinned'}}\">{{comment.body}} 💬</li>\n{{/each}}\n</ul>\n</div>",
        output: "<div class=\"entry\">\n  {{#if author}}\n    <h1>{{author.firstName}} {{author.lastName}}</h1>\n  {{else}}\n    <h1>Unknown author</h1>\n  {{/if}}\n  <ul>\n    {{#each comments as |comment index|}}\n      <li class=\"{{if comment.pinned 'pinned'}}\">{{comment.body}} 💬</li>\n    {{/each}}\n  </ul>\n</div>",
      },
      {
        title: "An #unless block with triple-stash output",
        note: "{{else}} lines up with {{#unless}}, the {{{msg.htmlBody}}} triple-stash stays unescaped, and the single-quoted class attributes are rewritten with double quotes, the default.",
        input: "{{#unless messages}}\n<p class='empty'>No messages</p>\n{{else}}\n{{#each messages as |msg|}}\n<article class='msg'><h3>{{msg.subject}}</h3>{{{msg.htmlBody}}}</article>\n{{/each}}\n{{/unless}}",
        output: "{{#unless messages}}\n  <p class=\"empty\">No messages</p>\n{{else}}\n  {{#each messages as |msg|}}\n    <article class=\"msg\"><h3>{{msg.subject}}</h3>{{{msg.htmlBody}}}</article>\n  {{/each}}\n{{/unless}}",
      },
    ],
    errors: [
      {
        message: "each doesn't match if - 1:3.",
        verifyWith: "{{#each items}}<li>{{this}}</li>{{/if}}",
        cause: "A block opened with {{#each}} was closed with {{/if}}.",
        fix: "Close each block with the same helper name: {{/each}}.",
      },
      {
        message: "Expecting 'OPEN_INVERSE_CHAIN', 'INVERSE', 'OPEN_ENDBLOCK', got 'EOF' (line 1, column 36).",
        verifyWith: "{{#if user}}<p>Hi {{user.name}}</p>",
        cause: "The {{#if}} block has no closing {{/if}}.",
        fix: "Add {{/if}} after the block's content.",
      },
      {
        message: "Handlebars partials are not supported (line 1, column 6).",
        verifyWith: "<main>{{> header title=\"Home\"}}</main>",
        cause: "The template uses a partial, which plain Handlebars supports but the Glimmer parser behind this formatter does not.",
        fix: "Format the template without the partial lines and add them back afterwards, or format each partial file on its own.",
      },
    ],
    faq: [
      {
        question: "Does it work for plain Handlebars as well as Ember?",
        answer: "Mostly. Templates for Express, Ghost or email tools format fine as long as they avoid partials and decorators, which are Handlebars-only features the Glimmer parser rejects.",
      },
      {
        question: "Why does a long line wrap in the middle of a tag?",
        answer: "Glimmer preserves whitespace exactly, because adding a line break between inline elements could change the page. It therefore breaks inside tags, before the closing >, where whitespace doesn't matter.",
      },
      {
        question: "Can I use single quotes?",
        answer: "Set Quotes to Single to print HTML attribute values with single quotes; string arguments inside mustaches then use double quotes so the two don't clash.",
      },
      {
        question: "Does it change {{{triple-stash}}} expressions?",
        answer: "Unescaped output stays triple-stashed; only the spacing inside the braces is normalised, so the HTML escaping behaviour is unchanged.",
      },
    ],
    related: [
      "html-formatter",
      "vue-formatter",
      "angular-formatter",
      "html-escape",
    ],
  },
  "schema-validator": {
    title: "Schema Markup Validator – Check JSON-LD Structured Data",
    h1: "Schema Markup Validator",
    metaDescription:
      "Validate Schema.org JSON-LD for Product, FAQPage, Article, Event, Recipe, JobPosting and more: syntax errors, missing @context and required properties.",
    intro:
      "Paste JSON-LD, or a whole page's HTML source, to find syntax errors, a missing @context or @type, and the required properties Google expects for each type.",
    about: [
      "Structured data fails quietly. A trailing comma, a Question without an acceptedAnswer or an Offer without priceCurrency doesn't break the page; the markup is simply ignored, and the rich result you expected never appears. This validator parses every JSON-LD block and walks through each entity, including nested ones such as offers, mainEntity and itemListElement, and reports exactly which property is missing and where.",
      "Required properties are reported as errors and recommended ones as suggestions, based on Google's structured data documentation for 21 types: Product, Offer, FAQPage, Question, Answer, Article, NewsArticle, BlogPosting, BreadcrumbList, ListItem, Organization, LocalBusiness, Event, Recipe, JobPosting, VideoObject, SoftwareApplication, WebApplication, WebSite, WebPage and Person. Other types are still checked for valid JSON, @context and @type.",
      "Paste a page's HTML source (Ctrl+U or ⌘⌥U in most browsers, then select all) and every <script type=\"application/ld+json\"> block on the page is found and checked. A JSON syntax error points to its line in what you pasted.",
    ],
    howTo: [
      "Paste JSON-LD, or the HTML source of a page, or press Load example.",
      "Press Validate schema.",
      "Fix each error first: it names the entity path, such as FAQPage.mainEntity[1], and the missing property.",
      "Add the suggested properties where you have the data, then confirm the live page with Google's Rich Results Test.",
    ],
    formats: [
      "Input: JSON-LD as one object, an array, or an @graph container; or HTML with any number of application/ld+json script blocks. HTML is detected when the input starts with <.",
      "Errors: invalid JSON, a missing @context or @type, a required property that is missing or empty, and Product markup with none of offers, review or aggregateRating.",
      "Valid input: the number of items, where they came from and their types, followed by any recommended properties that are missing.",
    ],
    limitations: [
      "Only JSON-LD is read. Microdata (itemprop) and RDFa attributes in HTML are not checked.",
      "Property values are not checked against Schema.org: a price written as \"€24\" or a date in the wrong format passes.",
      "Passing here doesn't guarantee a rich result. Google also applies content policies and decides per page; its Rich Results Test is the final word.",
      "Pages are not fetched by URL, because that would need a server. Copy the page source from your browser instead.",
    ],
    examples: [
      {
        title: "An FAQ with an empty answer",
        note: "The first question has an Answer without text, and the second has no acceptedAnswer at all. Google drops an FAQ rich result when any question is incomplete.",
        input:
          '{\n  "@context": "https://schema.org",\n  "@type": "FAQPage",\n  "mainEntity": [\n    {\n      "@type": "Question",\n      "name": "Do you ship to Germany?",\n      "acceptedAnswer": { "@type": "Answer" }\n    },\n    {\n      "@type": "Question",\n      "name": "Can I return an opened item?"\n    }\n  ]\n}',
        output:
          'Invalid structured data (2 errors):\n- FAQPage.mainEntity[0].acceptedAnswer: required property "text" is missing (Answer)\n- FAQPage.mainEntity[1]: required property "acceptedAnswer" is missing (Question)',
        error: true,
      },
      {
        title: "Breadcrumbs found in page HTML",
        note: "The JSON-LD block was picked out of the <head>. The last crumb has no item URL, which Google allows for the current page, so that suggestion can be ignored here.",
        input:
          '<head>\n  <title>Fish & chips – Bistro Zoë</title>\n  <script type="application/ld+json">\n  {\n    "@context": "https://schema.org",\n    "@type": "BreadcrumbList",\n    "itemListElement": [\n      { "@type": "ListItem", "position": 1, "name": "Menu", "item": "https://example.com/menu" },\n      { "@type": "ListItem", "position": 2, "name": "Fish & chips" }\n    ]\n  }\n  </script>\n</head>',
        output:
          'Valid structured data: no errors in 1 item.\nSource: 1 JSON-LD block in the HTML\nItems: BreadcrumbList\nSuggestions (1):\n- BreadcrumbList.itemListElement[1]: add recommended property "item" (ListItem)',
      },
    ],
    errors: [
      {
        message: "Invalid JSON: Expected double-quoted property name in JSON (line 6 column 1)",
        cause: "A comma after the last property. JavaScript allows it, but JSON-LD must be strict JSON, and search engines skip a block they can't parse.",
        fix: "Delete the comma before the closing }; the line in the message is the one with the brace, so the comma sits at the end of the line above it.",
        verifyWith:
          '{\n  "@context": "https://schema.org",\n  "@type": "Event",\n  "name": "Berlin JS meetup",\n  "startDate": "2027-01-21T19:00+01:00",\n}',
      },
      {
        message: 'Invalid structured data (1 error):\n- Person: missing @context (use "https://schema.org")',
        cause: "Without @context, \"Person\" and \"name\" are just JSON keys; nothing says they are Schema.org terms.",
        fix: 'Add "@context": "https://schema.org" as the first property of the top-level object.',
        verifyWith: '{\n  "@type": "Person",\n  "name": "Zoë Martin"\n}',
      },
      {
        message: 'No <script type="application/ld+json"> blocks were found in this HTML. Microdata and RDFa markup are not checked.',
        cause: "The pasted HTML has no JSON-LD. Either the page has no structured data, it uses Microdata, or a script adds the JSON-LD after the page loads.",
        fix: "For markup added by JavaScript, copy the rendered HTML from the Elements panel of your browser's developer tools instead of View Source.",
        verifyWith: "<p>Our menu</p>",
      },
      {
        message: "Paste JSON-LD, or the HTML source of a page that contains it.",
        cause: "Validate schema was pressed with nothing in the input box.",
        fix: "Paste the markup, or upload a .json, .jsonld or .html file.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "What is the difference between required and recommended properties?",
        answer:
          "Google won't show a rich result when a required property is missing, so those are errors here. Recommended properties, such as a product's brand or an event's endDate, make the result richer and more likely to be chosen, so they are listed as suggestions.",
      },
      {
        question: "Can it check the structured data of a live URL?",
        answer:
          "Not directly: fetching another site's page needs a server, and this tool runs only in your browser. Open the page, view its source, and paste it here; for JSON-LD that a script inserts, copy the rendered HTML from the developer tools.",
      },
      {
        question: "Should I use JSON-LD, Microdata or RDFa?",
        answer:
          "Google recommends JSON-LD, because it sits in one script block separate from the visible HTML and is easy to generate and maintain. Microdata and RDFa still work but are spread across the markup, which is why this validator focuses on JSON-LD.",
      },
      {
        question: "Is the markup I paste sent to Google or anyone else?",
        answer:
          "Nothing is sent: parsing and checking happen in JavaScript on this page. Unpublished product data or a staging page's source never leaves your machine.",
      },
    ],
    related: ["json-validator", "json-formatter", "html-validator", "json-schema-validator"],
  },
  "php-formatter": {
    title: "PHP Formatter – Beautify PHP 8 Code Online",
    h1: "PHP Formatter",
    metaDescription: "Format PHP online with Prettier's PHP plugin: PHP 8 attributes, match, enums and readonly properties, arrays, and templates that mix PHP with HTML.",
    intro: "Paste a class, a function or a whole template and get consistently indented PHP, with syntax errors reported by line.",
    about: [
      "Code from different editors, an old project or a quick fix on a server rarely shares one style: braces on different lines, arrays that run off the screen, inconsistent spacing around operators. This formatter runs Prettier with the official @prettier/plugin-php, which parses the code into a syntax tree and prints it again, so the result is identical no matter how the input was laid out.",
      "It understands current PHP, including attributes, named arguments, match expressions, enums, readonly properties, constructor promotion, arrow functions and the nullsafe operator. Long arrays and argument lists are broken one item per line with a trailing comma, and use statements, classes and methods get their braces in the PSR-12 positions.",
      "If the code starts without a <?php tag, as a snippet copied from a larger file usually does, the tag is added for parsing and removed again, so the snippet is formatted rather than treated as HTML.",
    ],
    howTo: [
      "Paste PHP code, upload a .php file, or press Load example.",
      "Pick the indent (4 spaces is the PSR-12 standard) and whether strings use double or single quotes.",
      "Press Format to reprint the whole file.",
      "Copy the result or download it as a .php file.",
    ],
    formats: [
      "Input: PHP 5.x to 8.x code, with or without the opening <?php tag, including files that mix PHP blocks and HTML.",
      "Output: PHP formatted in Prettier's PHP style, which follows PSR-12 for braces and spacing.",
      "Quotes: double by default; strings that contain variables or escape sequences keep the quotes they need either way.",
    ],
    limitations: [
      "Templates that interleave HTML and PHP are formatted but not reflowed as HTML, so markup between PHP tags can come out on long lines.",
      "Blade, Twig and Smarty template syntax is not PHP and can't be parsed.",
      "Formatting checks syntax only: undefined variables, missing classes and type errors are not detected.",
      "Prettier's style is fixed: it doesn't follow a project's .php-cs-fixer or PHP_CodeSniffer rules.",
    ],
    examples: [
      {
        title: "A PHP 8 attribute and match expression",
        note: "The attribute arguments get spaces after the named argument colon, the function brace moves to its own line (PSR-12), and each match arm sits on its own line with a trailing comma.",
        input: "<?php\n#[Route('/api/orders/{id}',methods:['GET'])]\nfunction statusLabel(int $code):string{return match(true){$code>=500=>'Server error',$code>=400=>'Client error',default=>'OK'};}",
        output: "<?php\n#[Route(\"/api/orders/{id}\", methods: [\"GET\"])]\nfunction statusLabel(int $code): string\n{\n    return match (true) {\n        $code >= 500 => \"Server error\",\n        $code >= 400 => \"Client error\",\n        default => \"OK\",\n    };\n}",
      },
      {
        title: "A snippet without a <?php tag, using single quotes",
        note: "The plain strings switched to single quotes, the interpolated one kept its double quotes, and the trailing comma in the short array was dropped.",
        options: {"quotes": "single", "indent": "4"},
        input: "$greeting=\"Hello\";$name='Zoë';\necho \"$greeting, {$name}!\";\n$tags=['php','laravel',];",
        output: "$greeting = 'Hello';\n$name = 'Zoë';\necho \"$greeting, {$name}!\";\n$tags = ['php', 'laravel'];",
      },
    ],
    errors: [
      {
        message: "Syntax error, unexpected '}', expecting ';' (line 4, column 1).",
        cause: "A statement is missing its semicolon, so the parser reaches the closing brace on the next line while still expecting one.",
        fix: "Add ; at the end of the line above the one reported.",
        verifyWith: "<?php\nfunction total($items) {\n  return array_sum($items)\n}",
      },
      {
        message: "Syntax error, expecting '}' (line 4, column 1).",
        cause: "A block opened with { is never closed. The line reported is the end of the input, not where the brace is missing.",
        fix: "Add the missing } at the end of the if, function or class body; formatting the code that does parse can help you see where.",
        verifyWith: "<?php\nif ($user) {\n  echo $user->name;\n",
      },
      {
        message: "Syntax error, unexpected ';' (line 1, column 19).",
        cause: "An operator has nothing on its right-hand side. For a snippet without <?php, line numbers are counted in your input, not including the added tag.",
        fix: "Complete the expression, here the value to multiply by.",
        verifyWith: "$total = $price * ;",
      },
      {
        message: "Enter some PHP first.",
        cause: "Format was pressed with an empty input box.",
        fix: "Paste some PHP, or upload a .php file.",
        verifyWith: "",
      },
    ],
    faq: [
      { question: "Does it follow PSR-12?", answer: "Mostly: Prettier's PHP plugin places braces, spaces and use statements the PSR-12 way, but it also wraps long lines at 80 characters and adds trailing commas in its own style. Run PHP CS Fixer afterwards if your project enforces the full rule set." },
      { question: "Can it format a WordPress or Laravel file?", answer: "Plain PHP from WordPress themes, plugins and Laravel controllers, models and routes is formatted as is. Blade view files are a different template language and are not supported." },
      { question: "Why did my single-quoted strings become double-quoted?", answer: "Double quotes are Prettier's default. Choose Single under Quotes to keep 'text' style; strings that contain variables such as \"Hi $name\" keep double quotes in both modes, because changing them would change what the code prints." },
      { question: "Is my PHP code sent to a server?", answer: "The PHP parser and printer are JavaScript that runs inside this page, so your source, including any credentials in configuration files, stays on your device." },
    ],
    related: ["javascript-formatter", "html-formatter", "sql-formatter", "java-formatter"],
  },
  "java-formatter": {
    title: "Java Formatter – Beautify Java Code Online",
    h1: "Java Formatter",
    metaDescription: "Format Java online with Prettier Java: records, sealed interfaces, switch expressions with patterns, text blocks, lambdas and annotations, with clear syntax errors.",
    intro: "Paste a Java class and get it consistently formatted the way Prettier Java does it, with syntax errors explained by line and column.",
    about: [
      "Java pasted into a chat, a code review or a bug report often loses its indentation, and an IDE isn't always at hand to fix it. This formatter uses prettier-plugin-java, the Prettier plugin maintained by the JHipster team, which parses the whole file and prints it again with consistent indentation, spacing and line breaks.",
      "Modern Java is supported: records, sealed interfaces with permits, switch expressions with arrow cases and type patterns, var, text blocks, generics and annotations. Long method chains such as streams are broken one call per line, and a blank line is kept after each class header for readability, as Prettier Java does.",
    ],
    howTo: [
      "Paste a complete Java file or class, upload a .java file, or press Load example.",
      "Choose the indent: 4 spaces is the usual Java convention, 2 spaces matches the Google style.",
      "Press Format; a syntax error is shown with its line and column instead.",
      "Copy the formatted code or download it as a .java file.",
    ],
    formats: [
      "Input: a Java compilation unit, meaning one or more classes, interfaces, records or enums with optional package and import lines.",
      "Output: the same code in Prettier Java's style, with an 80-character line width.",
      "Indent: 4 spaces by default, or 2 spaces or tabs.",
    ],
    limitations: [
      "A statement or method on its own can't be parsed: put it inside a class first, for example class A { void f() { … } }.",
      "The style is Prettier Java's, which differs from google-java-format and Eclipse formatter profiles in where lines break.",
      "Formatting is purely syntactic: missing imports, type errors and unreachable code are not reported.",
      "Syntax added after Java 21, such as unnamed classes and instance main methods, may not parse.",
    ],
    examples: [
      {
        title: "Sealed types and a pattern-matching switch",
        note: "Each record gets its own line, and the switch expression puts one arrow case per line inside the method.",
        input: "sealed interface Shape permits Circle,Square{}\nrecord Circle(double radius) implements Shape{}\nrecord Square(double side) implements Shape{}\nclass Geometry{static double area(Shape shape){return switch(shape){case Circle c->Math.PI*c.radius()*c.radius();case Square s->s.side()*s.side();};}}",
        output: "sealed interface Shape permits Circle, Square {}\n\nrecord Circle(double radius) implements Shape {}\n\nrecord Square(double side) implements Shape {}\n\nclass Geometry {\n\n    static double area(Shape shape) {\n        return switch (shape) {\n            case Circle c -> Math.PI * c.radius() * c.radius();\n            case Square s -> s.side() * s.side();\n        };\n    }\n}",
      },
      {
        title: "A Spring controller with 2-space indent",
        note: "Annotations move onto their own lines, and the Optional chain is broken one call per line because it doesn't fit in 80 characters.",
        options: {"indent": "2"},
        input: "@RestController @RequestMapping(\"/api/orders\") public class OrderController{private final OrderService service;public OrderController(OrderService service){this.service=service;}\n@GetMapping(\"/{id}\") public ResponseEntity<Order> get(@PathVariable long id){return service.find(id).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());}}",
        output: "@RestController\n@RequestMapping(\"/api/orders\")\npublic class OrderController {\n\n  private final OrderService service;\n\n  public OrderController(OrderService service) {\n    this.service = service;\n  }\n\n  @GetMapping(\"/{id}\")\n  public ResponseEntity<Order> get(@PathVariable long id) {\n    return service\n      .find(id)\n      .map(ResponseEntity::ok)\n      .orElse(ResponseEntity.notFound().build());\n  }\n}",
      },
    ],
    errors: [
      {
        message: "Expected ';' but found '}' (line 4, column 3).",
        cause: "The println call on line 3 has no semicolon, so the parser only notices when it reaches the closing brace on line 4.",
        fix: "Add ; at the end of the statement on the line before the one reported.",
        verifyWith: "class Invoice {\n  void print() {\n    System.out.println(\"Total\")\n  }\n}",
      },
      {
        message: "Expected '}' but the code ended; a closing brace is missing.",
        cause: "The input ends while a class or method body is still open.",
        fix: "Add the missing } at the end. Counting { and } per block shows which one is unclosed.",
        verifyWith: "class Invoice {\n  void print() {\n  }\n",
      },
      {
        message: "Unexpected code here; the Java parser expected something else (line 1, column 1).",
        cause: "A bare statement isn't a valid Java file: code has to be inside a class, and statements inside a method.",
        fix: "Wrap the code, for example class Snippet { void run() { System.out.println(\"Hello\"); } }.",
        verifyWith: "System.out.println(\"Hello\");",
      },
      {
        message: "Enter some Java first.",
        cause: "Format ran with no code in the input box.",
        fix: "Paste a Java class, or upload a .java file.",
        verifyWith: "",
      },
    ],
    faq: [
      { question: "Is this the same as google-java-format?", answer: "They are different tools. Google's formatter has its own rules and uses 2-space indentation; this tool uses Prettier Java, which is common in projects that already use Prettier for their front end, such as JHipster applications. Both produce readable, consistent code, but the line breaks differ." },
      { question: "Which Java versions are supported?", answer: "Syntax up to Java 21 is understood, including records, sealed classes, switch patterns and text blocks. Older code from Java 8 or 11 formats without changes to its meaning." },
      { question: "Can I format just one method?", answer: "Wrap it in a class, such as class A { … }, format it, and copy the method back out. The parser needs a complete file, because a method on its own is not valid Java." },
      { question: "Does my code stay private?", answer: "The Java parser runs in your browser as JavaScript, and the page sends nothing anywhere. Proprietary source code can be formatted safely." },
    ],
    related: ["json-to-java", "java-escape", "php-formatter", "typescript-formatter"],
  },
  "sql-formatter": {
    title: "SQL Formatter – Beautify SQL Queries Online",
    h1: "SQL Formatter",
    metaDescription: "Format SQL online for MySQL, PostgreSQL, SQL Server, Oracle, SQLite, BigQuery, Snowflake and more: one clause per line, joins indented, keywords in upper or lower case.",
    intro: "Turn a one-line query from a log or an ORM into readable SQL, with each clause, column and condition on its own line, for 15 database dialects.",
    about: [
      "SQL copied from an application log, an ORM debug message or a BI tool usually arrives as one long line, which makes it hard to see what is joined to what and which conditions apply. This formatter puts SELECT, FROM, WHERE, GROUP BY and the other clauses on their own lines, lists columns one per line, indents joins and subqueries, and can change the case of keywords.",
      "Databases differ in their syntax: MySQL quotes names with backticks, PostgreSQL uses $1 parameters and :: casts, SQL Server uses [brackets] and @variables. Choose your database as the dialect so these are recognised; Standard SQL handles the common subset. Formatting is done by the open-source sql-formatter library, which runs in the page.",
    ],
    howTo: [
      "Paste one or more SQL statements, upload a .sql file, or press Load example.",
      "Choose your database under Dialect, so its quoting and parameter syntax are understood.",
      "Choose UPPERCASE, lowercase or Keep as typed for keywords, and the indent.",
      "Press Format, then copy the result or download it as a .sql file.",
    ],
    formats: [
      "Input: SELECT, INSERT, UPDATE, DELETE, CREATE and other statements, several per file separated by semicolons, with -- and /* */ comments.",
      "Dialects: Standard SQL, MySQL, MariaDB, PostgreSQL, SQLite, SQL Server (T-SQL), Oracle PL/SQL, BigQuery, Snowflake, Amazon Redshift, Spark SQL, Trino, DuckDB, ClickHouse and IBM Db2.",
      "Output: one clause per line, columns and conditions indented below it, and a blank line between statements.",
    ],
    limitations: [
      "Keyword case applies to reserved words; function names such as count or NOW, and a few words such as INTERVAL and LIKE, keep the case you typed.",
      "The query is not run or checked against a schema, so unknown tables and columns are not reported.",
      "Stored procedure bodies with procedural code (PL/pgSQL, T-SQL control flow) are formatted line by line and may not be indented the way your database tool would.",
      "Template placeholders such as {{ table }} from dbt or Jinja are not understood; format the compiled SQL instead.",
    ],
    examples: [
      {
        title: "A MySQL query with backticks and JSON functions",
        note: "With the MySQL dialect the backtick-quoted names and the JSON path string are recognised. Keywords were uppercased; function names kept their case.",
        options: {"dialect": "mysql"},
        input: "select `o`.`id`,json_unquote(json_extract(`o`.`meta`,'$.channel')) as channel,`c`.`email` from `orders` `o` join `customers` `c` on `c`.`id`=`o`.`customer_id` where `o`.`created_at`>=now()-interval 7 day order by `o`.`id` desc",
        output: "SELECT\n  `o`.`id`,\n  json_unquote(json_extract(`o`.`meta`, '$.channel')) AS channel,\n  `c`.`email`\nFROM\n  `orders` `o`\n  JOIN `customers` `c` ON `c`.`id` = `o`.`customer_id`\nWHERE\n  `o`.`created_at` >= now() - interval 7 day\nORDER BY\n  `o`.`id` DESC",
      },
      {
        title: "A PostgreSQL CTE in lowercase",
        note: "The WITH query is indented as a block, and $1 is accepted as a PostgreSQL parameter. MAX, NOW and INTERVAL stayed as typed, because function names and that keyword keep their case.",
        options: {"dialect": "postgresql", "case": "lower"},
        input: "WITH recent AS (SELECT user_id, MAX(created_at) AS last_seen FROM events WHERE created_at > NOW() - INTERVAL '30 days' GROUP BY user_id) SELECT u.id, u.email, r.last_seen FROM users u JOIN recent r ON r.user_id = u.id WHERE u.plan = $1 ORDER BY r.last_seen DESC",
        output: "with\n  recent as (\n    select\n      user_id,\n      MAX(created_at) as last_seen\n    from\n      events\n    where\n      created_at > NOW() - INTERVAL '30 days'\n    group by\n      user_id\n  )\nselect\n  u.id,\n  u.email,\n  r.last_seen\nfrom\n  users u\n  join recent r on r.user_id = u.id\nwhere\n  u.plan = $1\norder by\n  r.last_seen desc",
      },
    ],
    errors: [
      {
        message: "Unexpected \"'garden\" (line 1, column 44). A string is not closed with a matching quote.",
        cause: "A string literal opened with ' is never closed, so the rest of the query becomes part of it.",
        fix: "Add the closing quote, and write any quote inside a string twice, as in 'O''Brien'.",
        verifyWith: "SELECT name FROM products WHERE category = 'garden",
      },
      {
        message: "Unexpected \"$1\" (line 1, column 36). This is often syntax that belongs to one database, such as $1 parameters or backtick quotes; choose that database as the dialect.",
        cause: "The $1 placeholder is PostgreSQL syntax, which Standard SQL doesn't have.",
        fix: "Choose PostgreSQL as the dialect. For ? placeholders choose MySQL or SQLite, and for @name choose SQL Server.",
        verifyWith: "SELECT id FROM users WHERE email = $1",
      },
      {
        message: "Enter a SQL query first.",
        cause: "The input box was empty when Format was pressed.",
        fix: "Paste a query, or upload a .sql file.",
        verifyWith: "",
      },
    ],
    faq: [
      { question: "Which dialect should I choose?", answer: "The database the query runs on. Standard SQL works for simple queries, but backticks, $1 or :name parameters, [bracketed] names and vendor functions are only recognised in their own dialect." },
      { question: "Does formatting change what the query does?", answer: "The meaning stays the same: only whitespace, line breaks and the case of keywords change. String literals, quoted identifiers and comments are kept exactly, and keyword case has no effect on how a database runs a query." },
      { question: "Can it format several statements at once?", answer: "Separate them with semicolons and they are formatted one after another, with a blank line between them, which suits migration scripts and seed files." },
      { question: "Are my queries sent anywhere?", answer: "The formatter is loaded into this page and runs on your machine, so table names, customer data in WHERE clauses and production queries are never uploaded." },
    ],
    related: ["sql-escape", "json-formatter", "php-formatter", "javascript-formatter"],
  },
  "scss-to-css": {
    title: "SCSS to CSS Compiler – Compile Sass Online",
    h1: "SCSS to CSS Compiler",
    metaDescription:
      "Compile SCSS or indented Sass to CSS online with Dart Sass, the official compiler: variables, nesting, mixins, @each loops and sass:math. Expanded or compressed output.",
    intro:
      "Paste SCSS or indented Sass and get the plain CSS a browser understands, compiled by Dart Sass in this page.",
    about: [
      "Sass adds variables, nested rules, mixins, functions and loops to CSS, but browsers only read plain CSS, so every Sass file has to be compiled first. This tool runs Dart Sass, the reference implementation maintained by the Sass team (version 1.108), so the output is what your build would produce with the same compiler version.",
      "It is handy for checking what a mixin or @each loop really generates, for converting a snippet from a tutorial or a component library into CSS you can paste anywhere, and for reading the exact error Sass gives, with its line and column. Built-in modules such as sass:math, sass:color, sass:list, sass:map and sass:string are available.",
    ],
    howTo: [
      "Paste SCSS, upload a .scss or .sass file, or press Load example.",
      "Under Syntax, choose SCSS (braces) or Sass (indented) for .sass files; under Output, Expanded or Compressed.",
      "Press Compile.",
      "Copy the CSS or download it as a .css file; deprecation warnings, if any, are listed under the output.",
    ],
    formats: [
      "Input: SCSS (.scss) or the indented syntax (.sass), as a single file.",
      "Supported: variables, nesting with &, @mixin and @include, @function, @if, @each, @for, @while, placeholder selectors with @extend, maps and the built-in sass: modules.",
      "Output: standard CSS, either expanded (one declaration per line) or compressed (everything on one line, with comments and spaces removed).",
    ],
    limitations: [
      "Only one file is compiled: @use or @import of another file, a partial such as _variables.scss or a package from node_modules fails, so paste the imported code into the same input.",
      "Colours computed by color.adjust or color.mix are written in the form current Dart Sass chooses, which can be rgb() with percentage channels rather than a hex code.",
      "No vendor prefixes are added and no source map is produced; run Autoprefixer in your build for prefixes.",
      "Very large stylesheets compile on the page's main thread, so the page may pause for a moment while they do.",
    ],
    examples: [
      {
        title: "A mixin with a default argument",
        note: "The pill mixin is included twice, once with its default radius and once with 4px; &:hover and &--square are expanded into full selectors.",
        input: "$brand: #0a66c2;\n\n@mixin pill($radius: 999px) {\n  border-radius: $radius;\n  padding: 4px 12px;\n}\n\n.btn {\n  background: $brand;\n  @include pill;\n  &:hover { opacity: 0.9; }\n  &--square { @include pill(4px); }\n}",
        output: ".btn {\n  background: #0a66c2;\n  border-radius: 999px;\n  padding: 4px 12px;\n}\n.btn:hover {\n  opacity: 0.9;\n}\n.btn--square {\n  border-radius: 4px;\n  padding: 4px 12px;\n}",
      },
      {
        title: "An @each loop over a map, compressed",
        note: "With Compressed output, the three generated classes are on one line and leading zeros are dropped. math.div replaces the / operator, which Sass no longer uses for division.",
        options: { style: "compressed" },
        input: "@use \"sass:math\";\n$sizes: (sm: 0.875, md: 1, lg: 1.25);\n@each $name, $scale in $sizes {\n  .text-#{$name} { font-size: math.div($scale * 16px, 16px) * 1rem; }\n}",
        output: ".text-sm{font-size:.875rem}.text-md{font-size:1rem}.text-lg{font-size:1.25rem}",
      },
    ],
    errors: [
      {
        message: "Undefined variable (line 2, column 10).",
        cause: "A $variable is used before it is defined, is misspelled, or is defined in another file that isn't part of the input.",
        fix: "Define the variable above the line that uses it, or paste the file that defines it at the top of the input.",
        verifyWith: ".a {\n  color: $missing;\n}",
      },
      {
        message: "expected \";\" (line 3, column 9).",
        cause: "The declaration on the line above has no semicolon, so Sass reads the next property as part of its value and stops at the colon.",
        fix: "Add the missing semicolon at the end of the previous line. The reported position is where Sass noticed, usually one line after the real mistake.",
        verifyWith: ".a {\n  color: red\n  margin: 0;\n}",
      },
      {
        message: "Can't find stylesheet to import (line 1, column 1). Only one file is compiled here, so paste the imported file's contents in place of @use or @import.",
        cause: "The input loads another file with @use, @forward or @import, and there is no file system here to load it from.",
        fix: "Replace the @use line with the contents of that file. Built-in modules such as @use \"sass:math\" keep working.",
        verifyWith: "@use \"variables\";\n.a { color: variables.$x; }",
      },
      {
        message: "Expected digit (line 2, column 2).",
        cause: "Indented Sass (no braces or semicolons) was compiled with the SCSS syntax selected.",
        fix: "Choose Sass (indented) under Syntax for .sass files, or SCSS (braces) for files with curly braces.",
        verifyWith: "$w: 10px\n.a\n  width: $w",
      },
    ],
    faq: [
      { question: "What is the difference between SCSS and Sass?", answer: "They are two syntaxes of the same language. SCSS looks like CSS with braces and semicolons, and any valid CSS file is valid SCSS; the older indented syntax uses indentation and line breaks instead. Both compile to the same CSS." },
      { question: "Why does the output contain rules I didn't write?", answer: "Mixins, loops and @extend generate CSS: each @include copies the mixin's declarations, each loop iteration writes a rule, and @extend adds selectors to existing rules. Comparing input and output here shows how much CSS each feature produces." },
      { question: "Is this the same compiler my build uses?", answer: "It is Dart Sass, which the sass npm package, Vite, webpack's sass-loader and Angular use. LibSass and node-sass are deprecated and handle some newer features, such as @use and math.div, differently or not at all." },
      { question: "Is my SCSS uploaded to a server?", answer: "The Sass compiler is downloaded to your browser once and runs there; your stylesheet is compiled locally and is not sent anywhere." },
    ],
    related: ["less-to-css", "css-formatter", "css-minify", "html-formatter"],
  },
  "less-to-css": {
    title: "LESS to CSS Compiler – Compile LESS Online",
    h1: "LESS to CSS Compiler",
    metaDescription:
      "Compile LESS to CSS online with Less.js 4: variables, mixins, guards, nesting, operations and colour functions such as darken(). Optional minified output, nothing uploaded.",
    intro:
      "Turn LESS into plain CSS with the official Less.js compiler, running in your browser, and minify the result if you want.",
    about: [
      "LESS is the CSS preprocessor behind Bootstrap 3, Ant Design and many older themes and admin templates. It adds @variables, nesting, mixins with arguments and guards, operations and colour functions such as darken() and fade(), which a compiler turns into ordinary CSS.",
      "This page runs the Less.js 4.9 compiler core. Every compile starts from a fresh compiler, so nothing from an earlier run carries over, and errors are reported with the line and column that Less gives.",
    ],
    howTo: [
      "Paste LESS, upload a .less file, or press Load example.",
      "Turn on Minify output if you want compact CSS for production.",
      "Press Compile to run Less.js on the input.",
      "Copy the CSS or download it as a .css file.",
    ],
    formats: [
      "Input: one LESS file with variables, nested rules, & selectors, mixins (with arguments, defaults and when guards), maps, each(), operations and the built-in functions.",
      "Output: CSS with two-space indentation, or one line when Minify output is on.",
      "Division follows Less 4's default: write it in parentheses, as (@gap / 2), or it is left as a slash in the output.",
    ],
    limitations: [
      "@import of another .less or .css file fails, because only the pasted file is available; paste the imported code in its place.",
      "Inline JavaScript in backticks and @plugin are refused, because they would run code from the stylesheet.",
      "Bootstrap 3 or another framework can't be compiled from its package, since that needs its imports; compile your own overrides, with the variables you use defined at the top.",
      "No source map and no vendor prefixes are produced.",
    ],
    examples: [
      {
        title: "A parametric mixin and darken()",
        note: "The .rounded mixin is called with 6px, and darken() computes the hover colour as a hex value 10% darker than @brand.",
        input: "@brand: #0a66c2;\n.rounded(@r: 4px) { border-radius: @r; }\n.btn {\n  color: @brand;\n  .rounded(6px);\n  &:hover { color: darken(@brand, 10%); }\n}",
        output: ".btn {\n  color: #0a66c2;\n  border-radius: 6px;\n}\n.btn:hover {\n  color: #084c91;\n}",
      },
      {
        title: "Generating classes from a map with each()",
        note: "each() loops over the detached ruleset, with @key as the name and @value as the size, and writes one class per entry.",
        input: "@sizes: { sm: 12px; md: 14px; lg: 18px; }\neach(@sizes, {\n  .text-@{key} { font-size: @value; }\n});",
        output: ".text-sm {\n  font-size: 12px;\n}\n.text-md {\n  font-size: 14px;\n}\n.text-lg {\n  font-size: 18px;\n}",
      },
    ],
    errors: [
      {
        message: "Variable @missing is undefined (line 2, column 10).",
        cause: "The variable isn't defined in the input: it is misspelled, defined inside another rule's scope, or comes from an imported file.",
        fix: "Define it at the top of the input, or move its definition out of the block it is hidden in.",
        verifyWith: ".a {\n  color: @missing;\n}",
      },
      {
        message: "Can't import variables.less: only one file is compiled here, so paste the imported file's contents in its place (line 1, column 1).",
        cause: "The file starts with @import of another LESS file, which this page has no way to read.",
        fix: "Remove the @import line and paste the contents of variables.less (or just the variables you use) above the rest.",
        verifyWith: "@import \"variables.less\";\n.a { color: @x; }",
      },
      {
        message: "Inline JavaScript in backticks is not run here, for safety; replace it with a Less function or a fixed value (line 1, column 5).",
        cause: "Older LESS code sometimes computes values with JavaScript in backticks. Less 3 and later disable this by default, and this tool keeps it off.",
        fix: "Replace the expression with a built-in function such as percentage(), round() or e(), or with the value it produced.",
        verifyWith: "@x: `1 + 1`;\n.a { width: @x; }",
      },
      {
        message: "Unrecognised input. Possibly missing something (line 3, column 1).",
        cause: "A block is not closed: Less reached the end of the file while still inside a rule.",
        fix: "Add the missing } at the end of the rule. Running the CSS formatter on the LESS first can make unbalanced braces easier to see.",
        verifyWith: ".a {\n  color: red;\n",
      },
    ],
    faq: [
      { question: "Why is my division not calculated?", answer: "Since Less 4, a slash outside parentheses is kept as it is, because CSS itself uses / in properties such as grid-area and font. Wrap the expression in parentheses, as in (@width / 3), or use ./ to divide." },
      { question: "Should I use LESS or Sass for a new project?", answer: "Most new projects pick Sass or plain CSS with custom properties and nesting, which browsers now support natively. LESS is still a sound choice when you maintain a codebase or theme that already uses it." },
      { question: "Can I compile Bootstrap 3's LESS files here?", answer: "Not the whole framework, because it is split across dozens of imported files. You can compile your own theme rules by pasting the Bootstrap variables they use, such as @brand-primary, above them." },
      { question: "Does my stylesheet leave the browser?", answer: "The Less.js compiler is loaded into this page and runs on your device; your LESS is never uploaded, and no imported files or plugins are fetched." },
    ],
    related: ["scss-to-css", "css-formatter", "css-minify", "javascript-formatter"],
  },
  "excel-to-json": {
    title: "Excel to JSON Converter – XLSX to JSON Online",
    h1: "Excel to JSON Converter",
    metaDescription:
      "Convert an Excel .xlsx file to JSON in your browser, without uploading it. Pick a sheet and use the first row as keys; numbers, booleans and dates keep their types.",
    intro:
      "Open an .xlsx workbook, choose a sheet and get its rows as a JSON array of objects keyed by the header row, without the file leaving your computer.",
    about: [
      "Spreadsheets are where a lot of data starts: product lists, translations, test cases, price tables. Code wants that data as JSON. This converter opens the .xlsx file in your browser, lists its sheets, and turns the one you pick into JSON, with each row an object whose keys come from the first row.",
      "Cell types are kept: numbers stay numbers, TRUE and FALSE become true and false, and cells formatted as dates become ISO dates such as \"2026-03-14\", or a full timestamp when the cell has a time. Empty rows are skipped and empty columns at the right edge are dropped.",
    ],
    howTo: [
      "Press Upload .xlsx or drop the file on the box; press Load example to try a small order sheet.",
      "If the workbook has several sheets, choose one on the left.",
      "Leave First row is the header on for objects, or turn it off for an array of rows, and choose the indent.",
      "Copy the JSON, or download it as a .json file named after the workbook.",
    ],
    formats: [
      "Input: an Excel workbook in .xlsx format (Excel 2007 and later, Google Sheets and LibreOffice exports), up to 10 MB.",
      "Output with a header: an array of objects; a blank header becomes column1, column2 and so on, and a repeated header gets _2, _3 added.",
      "Output without a header: an array of arrays, one per row, including the first.",
      "Empty cells become null, so every object has the same keys.",
    ],
    limitations: [
      "Only .xlsx is read. Save old .xls files, .ods and Numbers files as .xlsx first.",
      "Formula cells give the result Excel saved with the file, not the formula; a file written by a tool that doesn't store results gives empty values for them.",
      "Formatting is not kept: 25% is read as 0.25, a currency cell as a plain number, and a merged cell's value appears only in its first cell.",
      "Password-protected workbooks can't be opened.",
    ],
    examples: [
      {
        title: "A product sheet with a header row",
        note: "The input shows the sheet's cells row by row, as read from the file. The first row became the keys; the price and stock columns kept their number and boolean types, and the emoji came through unchanged.",
        input: "[[\"SKU\",\"Product\",\"Price\",\"In stock\",\"Updated\"],[\"A-100\",\"Café table 🪑\",149,true,\"2026-04-02\"],[\"A-101\",\"Chair, oak\",59.9,false,\"2026-04-05\"]]",
        output: "[\n  {\n    \"SKU\": \"A-100\",\n    \"Product\": \"Café table 🪑\",\n    \"Price\": 149,\n    \"In stock\": true,\n    \"Updated\": \"2026-04-02\"\n  },\n  {\n    \"SKU\": \"A-101\",\n    \"Product\": \"Chair, oak\",\n    \"Price\": 59.9,\n    \"In stock\": false,\n    \"Updated\": \"2026-04-05\"\n  }\n]",
      },
      {
        title: "Blank and repeated column headers",
        note: "The second column had no header, so its key is column2, and the second Name column became Name_2; the status line lists both renames so nothing is lost silently.",
        input: "[[\"Name\",\"\",\"Name\"],[\"Ada\",1,\"Lovelace\"],[\"Linus\",2,\"Torvalds\"]]",
        output: "[\n  {\n    \"Name\": \"Ada\",\n    \"column2\": 1,\n    \"Name_2\": \"Lovelace\"\n  },\n  {\n    \"Name\": \"Linus\",\n    \"column2\": 2,\n    \"Name_2\": \"Torvalds\"\n  }\n]",
      },
    ],
    errors: [
      {
        message: "The sheet is empty: no cell has a value.",
        cause: "The selected sheet has no values, only formatting or blank cells; this is common for a template or a hidden helper sheet.",
        fix: "Choose another sheet on the left.",
        verifyWith: "[]",
      },
      {
        message: "“… couldn't be read as an Excel workbook. Only .xlsx files are supported …”",
        cause: "The file is not a valid .xlsx: it may be an .xls file renamed to .xlsx, a damaged download, or a password-protected workbook.",
        fix: "Open it in Excel or LibreOffice and use Save As → Excel Workbook (.xlsx), without a password.",
      },
      {
        message: "“… is a text file, not a workbook. Use the CSV to JSON converter for CSV files.”",
        cause: "A .csv, .tsv or .txt file was chosen. These are plain text, not Excel workbooks.",
        fix: "Paste or upload it in the CSV to JSON converter, which reads delimiters and quoted fields.",
      },
    ],
    faq: [
      { question: "Are dates converted correctly?", answer: "Excel stores dates as serial numbers with a date format. Cells formatted as dates are converted to ISO 8601 strings, which JavaScript's Date and most languages parse directly. A date stored as text in the sheet stays exactly as typed." },
      { question: "How do I convert every sheet in a workbook?", answer: "Choose each sheet in turn and download it; every download is named after the workbook and the sheet, such as prices-Europe.json." },
      { question: "Why are some numbers long decimals, like 0.30000000000000004?", answer: "That is the number stored in the file. Excel rounds what it displays, but saves the full binary value; round it in your code, or with ROUND() in a spreadsheet column, if you need fixed decimals." },
      { question: "Is my spreadsheet uploaded?", answer: "The workbook is unzipped and read by JavaScript in this tab. The file never goes to a server, which matters for customer lists, salaries and other confidential sheets." },
    ],
    related: ["excel-to-csv", "json-to-excel", "csv-to-json", "json-formatter"],
  },
  "excel-to-csv": {
    title: "Excel to CSV Converter – XLSX to CSV Online",
    h1: "Excel to CSV Converter",
    metaDescription:
      "Convert any sheet of an .xlsx workbook to CSV in your browser, with comma, semicolon or tab delimiters and correct quoting. UTF-8 output, no upload, no sign-up.",
    intro:
      "Turn one sheet of an Excel workbook into a clean CSV file, in UTF-8, with the delimiter your importer expects.",
    about: [
      "Many importers, databases and scripts only accept CSV, while the data arrives as an Excel workbook. Excel's own Save As CSV saves only the active sheet, may use your system's legacy encoding, and on many European systems switches to semicolons. This tool converts the sheet you choose, writes UTF-8, and lets you pick the delimiter.",
      "Values are quoted only where needed, as RFC 4180 describes: a value containing the delimiter, a double quote or a line break is wrapped in quotes, and quotes inside it are doubled.",
    ],
    howTo: [
      "Upload an .xlsx file, drop it on the box, or press Load example.",
      "Choose the sheet if there is more than one.",
      "Pick Comma, Semicolon or Tab as the delimiter.",
      "Copy the CSV, or press Download .csv.",
    ],
    formats: [
      "Input: one .xlsx workbook up to 10 MB; any of its sheets.",
      "Output: UTF-8 text, one line per row including the header, rows separated by line feeds.",
      "Numbers are written without thousands separators and with a dot as the decimal point; booleans as true and false; dates as YYYY-MM-DD.",
    ],
    limitations: [
      ".xls, .ods and .numbers files are not read; export them as .xlsx first.",
      "Cell formatting such as currency symbols, percentages and fixed decimals is not applied, so 12.50 € in a cell is written as 12.5.",
      "The download has no byte order mark. Recent Excel versions open UTF-8 CSV correctly; for older ones, use Data → From Text/CSV and choose UTF-8.",
      "Formulas are written as the value saved in the file.",
    ],
    examples: [
      {
        title: "A product sheet as comma-separated values",
        note: "The input is the sheet's cells as read from the workbook. Only \"Chair, oak\" needed quotes, because it contains a comma.",
        input: "[[\"SKU\",\"Product\",\"Price\",\"In stock\",\"Updated\"],[\"A-100\",\"Café table 🪑\",149,true,\"2026-04-02\"],[\"A-101\",\"Chair, oak\",59.9,false,\"2026-04-05\"]]",
        output: "SKU,Product,Price,In stock,Updated\nA-100,Café table 🪑,149,true,2026-04-02\nA-101,\"Chair, oak\",59.9,false,2026-04-05",
      },
      {
        title: "Semicolons for a European importer",
        note: "With the Semicolon delimiter, the value containing a semicolon is quoted and the commas need no quoting; decimals keep a dot.",
        options: { delimiter: "semicolon" },
        input: "[[\"Ort\",\"Betrag\"],[\"Köln\",12.5],[\"Zürich; CH\",8]]",
        output: "Ort;Betrag\nKöln;12.5\n\"Zürich; CH\";8",
      },
    ],
    errors: [
      {
        message: "Upload an .xlsx file, or press Load example, to convert a sheet.",
        cause: "No workbook is loaded yet, or Clear was pressed.",
        fix: "Upload or drop an .xlsx file.",
        verifyWith: "",
      },
      {
        message: "“… is in an older or different spreadsheet format. Save it as .xlsx (Excel Workbook) first …”",
        cause: "The file has an .xls, .ods or .numbers extension, formats this converter does not read.",
        fix: "In Excel use File → Save As → Excel Workbook; in LibreOffice choose the .xlsx format; in Numbers use File → Export To → Excel.",
      },
      {
        message: "Accented letters look wrong after opening the CSV in Excel",
        cause: "Older Excel versions open CSV files in the system's legacy encoding instead of UTF-8.",
        fix: "Import with Data → From Text/CSV and set File origin to UTF-8, or open the file in Google Sheets or LibreOffice, which detect UTF-8.",
      },
    ],
    faq: [
      { question: "Which delimiter should I choose?", answer: "Comma is the standard and suits most software. Pick Semicolon for Excel in locales that use a comma as the decimal separator (much of Europe and South America), and Tab when values contain many commas or the target is a database's tab-separated import." },
      { question: "Can I convert all sheets at once?", answer: "Each sheet becomes its own CSV, since a CSV file holds one table. Choose the sheets one after another; downloads include the sheet name when the workbook has more than one." },
      { question: "Will leading zeros in codes such as 007 be kept?", answer: "If the cell was text in Excel, yes: it is written as 007. If Excel stored it as the number 7 with a custom format, the file holds 7, and that is what appears in the CSV." },
      { question: "Where is the conversion done?", answer: "In this browser tab. The workbook is read with JavaScript on your device and the CSV is built there, so the data is not uploaded." },
    ],
    related: ["excel-to-json", "csv-viewer", "csv-to-json", "json-to-excel"],
  },
  "json-to-excel": {
    title: "JSON to Excel Converter – Download JSON as XLSX",
    h1: "JSON to Excel Converter",
    metaDescription:
      "Convert JSON to an Excel .xlsx file in your browser: a bold, frozen header row, nested objects as columns, numbers kept as numbers. Preview the sheet, then download.",
    intro:
      "Paste a JSON array of objects, check the table preview, and download a real .xlsx file that opens in Excel, Google Sheets and LibreOffice.",
    about: [
      "API responses, database exports and logs are JSON, but the people who read reports often want a spreadsheet. This converter builds an Excel workbook from JSON: each object becomes a row, each key a column, and the column names go into a bold header row that stays visible when you scroll.",
      "Nested objects are flattened into dotted columns, so {\"address\": {\"city\": \"Lyon\"}} gives an address.city column, the same rule the JSON to CSV converter uses. The .xlsx file is created in your browser; numbers and booleans keep their types and text stays text.",
    ],
    howTo: [
      "Paste a JSON array, upload a .json file, or press Load example.",
      "Check the preview table on the right; it updates as you type.",
      "Fix any error shown below the panels.",
      "Press Download .xlsx to save the workbook.",
    ],
    formats: [
      "Input: an array of objects (or a single object), or an array of arrays, where each inner array is one row with no header.",
      "Output: an .xlsx workbook with one sheet, a bold header row frozen at the top and column widths fitted to the content (up to 60 characters).",
      "Arrays and objects that don't flatten into columns are written as JSON text in the cell.",
    ],
    limitations: [
      "One sheet per file; to get several sheets, convert each array separately.",
      "Date strings such as \"2026-03-14\" are written as text, not as Excel dates, so they keep their exact form; convert the column in Excel with DATEVALUE if you need date arithmetic.",
      "Values beginning with = are written as text, never as formulas, so data can't inject a formula into the sheet.",
      "Excel's limits apply: 1,048,576 rows, 16,384 columns and 32,767 characters per cell. The preview shows the first 50 rows.",
    ],
    examples: [
      {
        title: "Objects with a nested address",
        note: "address.city became its own column, and the tags array was written as JSON text. The preview is shown here as a Markdown table; the download is a real .xlsx file.",
        input: "[\n  {\n    \"id\": 1,\n    \"name\": \"Zoë\",\n    \"address\": {\n      \"city\": \"Lyon\"\n    },\n    \"tags\": [\n      \"vip\"\n    ]\n  },\n  {\n    \"id\": 2,\n    \"name\": \"Ravi 🚀\",\n    \"address\": {\n      \"city\": \"Pune\"\n    },\n    \"tags\": []\n  }\n]",
        output: "| id | name | address.city | tags |\n| --- | --- | --- | --- |\n| 1 | Zoë | Lyon | [\"vip\"] |\n| 2 | Ravi 🚀 | Pune | [] |",
      },
      {
        title: "An array of rows without keys",
        note: "Each inner array became one row, in order. With no object keys there is no generated header, so the first row is whatever your first array holds.",
        input: "[[\"Month\", \"Visits\"], [\"Jan\", 1200], [\"Feb\", 1350]]",
        output: "| Month | Visits |\n| Jan | 1200 |\n| Feb | 1350 |",
      },
    ],
    errors: [
      {
        message: "Item 1 of the array is a number. Use an array of objects, such as [{\"name\": \"Ada\"}], or an array of rows, such as [[\"Ada\", 36]].",
        cause: "The array holds plain values instead of objects or rows, so there are no columns to make.",
        fix: "Wrap each value in an object, such as [{\"value\": 1}, {\"value\": 2}], or in an array to make it a one-column row.",
        verifyWith: "[1, 2, 3]",
      },
      {
        message: "Paste a JSON array of objects, such as [{\"name\": \"Ada\"}], to convert it to Excel.",
        cause: "Nothing has been pasted or uploaded yet.",
        fix: "Paste a JSON array, or press Load example to see the expected shape.",
        verifyWith: "",
      },
      {
        message: "Invalid JSON: Expected double-quoted property name in JSON at position 16 (line 1 column 17)",
        cause: "There is a trailing comma after the last property, which JSON does not allow.",
        fix: "Delete the comma before the closing brace. The JSON Validator lists every syntax error if there are several.",
        verifyWith: "[{\"name\": \"Ada\",}]",
      },
    ],
    faq: [
      { question: "Will Excel show a warning when I open the file?", answer: "It shouldn't: this is a standard .xlsx workbook, not a CSV or HTML file renamed to .xlsx, so Excel opens it without the format-mismatch warning." },
      { question: "What happens to keys that only some objects have?", answer: "Every key found in any object becomes a column, in the order first seen; rows that lack a key get an empty cell there." },
      { question: "Are large numbers and IDs safe?", answer: "Numbers are stored as numbers, and Excel keeps 15 significant digits, so a 19-digit ID would be rounded. Put long IDs in the JSON as strings and they are written as text, digit for digit." },
      { question: "Is the JSON sent to a server to build the file?", answer: "The workbook is assembled by JavaScript in your browser and saved straight from the page; the data never leaves your device." },
    ],
    related: ["excel-to-json", "json-to-csv", "csv-viewer", "json-formatter"],
  },
  "html-validator": {
    title: "HTML Validator – Find Unclosed Tags and Nesting Errors",
    h1: "HTML Validator",
    metaDescription:
      "Validate HTML in your browser: unclosed and stray tags, a <div> inside a <p>, duplicate ids, missing alt text, obsolete elements and a missing doctype, by line.",
    intro:
      "Paste a page or a snippet to find the markup mistakes browsers silently repair: unclosed elements, stray end tags, invalid nesting, duplicate ids and missing alt text.",
    about: [
      "Browsers never refuse broken HTML. They guess what you meant, close elements for you and move content around, so a missing </div> or a list inside a paragraph often shows up only as a layout bug, an accessibility audit failure or a script that can't find its element. This validator reads the markup with the same parsing rules a browser uses and reports every place where it had to guess.",
      "Because it follows those rules, it knows which end tags HTML lets you leave out: <li>, <p>, <td>, <tr> and <option> without a closing tag are valid and are not reported. It does report the less obvious cases, such as a </p> left over after a <ul> or <div> ended the paragraph automatically, a <div/> that HTML treats as an open tag, and a button inside a link.",
      "A full document (one with a doctype, <html>, <head> or <body>) is also checked for the doctype and a single non-empty <title>, with warnings for a missing lang attribute or <meta charset>. A snippet is checked as a fragment, so it isn't asked for a doctype.",
    ],
    howTo: [
      "Paste HTML, upload an .html file, or press Load example to see a valid page.",
      "Press Validate HTML.",
      "Work through the list from the top: each line names the problem and the line it is on.",
      "Validate again after each fix, because one unclosed tag can cause several of the errors below it.",
    ],
    formats: [
      "Input: a complete HTML5 document or any fragment, including inline <svg> and <math>, custom elements such as <my-widget>, and legacy HTML 4 or XHTML pages.",
      "Errors: up to 20 per run, sorted by line, each with the line number.",
      "Valid input: whether it was checked as a document or a fragment, the page title, element counts (headings, links, images, forms) and the number of unique ids.",
    ],
    limitations: [
      "This is a syntax and structure check, not the full W3C Nu checker: attribute values (such as a misspelled type=\"emial\"), ARIA roles and most per-element content rules are not checked.",
      "Inline CSS and JavaScript are skipped; use the CSS and JavaScript formatters to find syntax errors in them.",
      "Template syntax such as {{ }}, {% %} or <?php ?> is not understood; validate the rendered HTML instead.",
      "Named character references such as &nbsp; are not checked against the list of valid names.",
    ],
    examples: [
      {
        title: "A list inside a paragraph",
        note: "A <ul> can't be inside a <p>, so the browser ends the paragraph before the list. The </p> at the end then has nothing to close.",
        input: "<p>Our opening hours:\n<ul>\n  <li>Mon–Fri: 8–18</li>\n</ul>\n</p>",
        output:
          "Invalid HTML (1 error):\n- </p> has no open <p> to close: the <ul> on line 2 ended the paragraph automatically, because a <p> can't contain it (line 5)",
        error: true,
      },
      {
        title: "A card with two accessibility problems",
        note: "The image has no text alternative for screen readers, and a button nested in a link is announced and focused twice. Use a link styled as a button instead.",
        input: '<div class="card">\n  <img src="team.jpg">\n  <a href="/about"><button>Read more</button></a>\n</div>',
        output:
          'Invalid HTML (2 errors):\n- <img> needs an alt attribute that describes the image, or alt="" if it is decorative (line 2)\n- <button> can\'t be inside <a>: links and buttons can\'t contain other links or buttons (line 3)',
        error: true,
      },
    ],
    errors: [
      {
        message: "Invalid HTML (1 error):\n- <div> is never closed (line 1)",
        cause: "An element that needs an end tag reached the end of the input still open. The line points to where it starts.",
        fix: "Add the missing </div> where the element should end. Formatting the HTML first makes the missing tag easier to see.",
        verifyWith: '<div class="hero">\n  <h1>Welcome</h1>\n',
      },
      {
        message: "Invalid HTML (1 error):\n- <a> is not allowed directly inside <ul>; only <li> elements can be its children (line 2)",
        cause: "A link, <div> or text was placed straight inside a list instead of inside a list item.",
        fix: "Wrap it in <li>…</li>, or move it outside the list.",
        verifyWith: '<ul>\n  <a href="/">Home</a>\n</ul>',
      },
      {
        message:
          'Invalid HTML (2 errors):\n- <textarea> can\'t be self-closing: HTML ignores the "/>", so the element stays open. Write <textarea></textarea> (line 2)\n- <textarea> is never closed, so the rest of the file is treated as its content (line 2)',
        cause: "The XML-style /> works only on void elements such as <input> and <br>. On a <textarea>, <div> or <script>, HTML ignores it and keeps the element open.",
        fix: "Write an explicit end tag, as in <textarea></textarea>.",
        verifyWith: '<input type="text" name="q"/>\n<textarea/>',
      },
      {
        message:
          "Invalid HTML (2 errors):\n- The document has no <!DOCTYPE html>, so browsers render it in quirks mode; add it as the first line (line 1)\n- The document has no <title>; every page needs one inside <head> (line 1)\nWarnings (2):\n- Add a lang attribute to <html>, such as lang=\"en\", for screen readers and translation tools (line 1)\n- Add <meta charset=\"utf-8\"> at the start of <head>, so the text encoding never has to be guessed (line 1)",
        cause: "The input has <html> and <body>, so it is checked as a whole page, but it lacks the parts every page needs.",
        fix: "Start the file with <!DOCTYPE html>, and add <html lang=\"en\">, <meta charset=\"utf-8\"> and a <title> inside <head>.",
        verifyWith: "<html><body><p>Hi</p></body></html>",
      },
      {
        message: "Paste the HTML you want to validate first.",
        cause: "The input box was empty when Validate HTML was pressed.",
        fix: "Paste markup, or upload an .html file.",
        verifyWith: "",
      },
    ],
    faq: [
      {
        question: "Is a missing </li> or </p> an error?",
        answer:
          "Not in HTML5. The standard lets you omit the end tag of <li>, <p>, <td>, <th>, <tr>, <dt>, <dd> and <option>, because the next item or the parent's end tag closes them, so this validator accepts it. It reports an omitted end tag only for elements that need one, such as <div>, <span> or <section>.",
      },
      {
        question: "How is this different from the W3C Markup Validation Service?",
        answer:
          "The W3C Nu checker validates every attribute value and content rule in the specification and needs your HTML sent to its server. This tool covers the structural errors that cause most real bugs, runs locally, and leaves attribute values and ARIA to the W3C checker or an accessibility audit.",
      },
      {
        question: "Why can't a <div> go inside a <p>?",
        answer:
          "A paragraph may only contain inline (phrasing) content. When the parser meets a <div>, <ul>, <table> or heading inside a <p>, it closes the paragraph first, so the block ends up after it, and the later </p> creates an extra empty paragraph.",
      },
      {
        question: "Does my HTML leave my computer?",
        answer:
          "It stays in this browser tab: the validator is JavaScript running on the page, and it sends nothing anywhere. That makes it safe for unpublished pages, intranet templates and emails with customer data.",
      },
    ],
    related: ["html-formatter", "html-viewer", "xml-validator", "html-minify"],
  },
  "html-viewer": {
    title: "HTML Viewer – Preview HTML Code Online, Safely",
    h1: "HTML Viewer",
    metaDescription: "Paste HTML and see it rendered instantly in a sandboxed preview: no scripts run and nothing loads from the network unless you allow remote images. Phone and tablet widths.",
    intro: "Paste or upload HTML and see it rendered live next to the code, in a sandbox where scripts don't run and nothing is fetched unless you allow remote images.",
    about: [
      "Sometimes you just need to see what a piece of HTML looks like: an email template, a snippet from an API response, a saved web page or a component's output. The viewer renders the code beside the editor and updates as you type, at full width or at tablet and phone widths, so you can check layout and styling without creating a file.",
      "Untrusted HTML can be harmful, so the preview runs in a fully sandboxed frame: scripts and event handlers are not executed, forms can't be submitted, links can't open, and the frame has no access to this page. A content security policy also blocks remote stylesheets, fonts, frames and, until you allow them, remote images, so previewing an email doesn't trigger its tracking pixels.",
    ],
    howTo: [
      "Paste HTML into the editor or upload an .html file; the preview appears straight away.",
      "Pick Full width, Tablet or Phone to check how the layout responds.",
      "Tick Load remote images if the page's images come from the web and you are happy for them to be requested.",
      "Read the summary below the preview: title, element counts and anything the sandbox didn't run or load.",
    ],
    formats: [
      "Input: a full HTML document or a fragment, typed, pasted or uploaded as .html, .htm, .xhtml or .svg up to 5 MB.",
      "Rendered: HTML, inline <style> blocks, style attributes, and images embedded as data: URIs (or remote ones when allowed).",
      "Not run or loaded: scripts, event handlers, linked stylesheets, web fonts from other sites, iframes, form submissions and link navigation.",
    ],
    limitations: [
      "Pages that build their content with JavaScript, such as single-page apps, show only their static HTML.",
      "Relative links to images or stylesheets have no site to resolve against, so they don't load; use absolute URLs or data URIs.",
      "The preview always has a white background, as a browser tab would, regardless of the site's dark theme.",
    ],
    examples: [
      {
        title: "An order confirmation page",
        note: "The style block is applied, so the card, table and button render as designed, while the script element is listed as not run.",
        input: "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Order confirmation</title>\n  <style>\n    body { font-family: system-ui, sans-serif; margin: 2rem; color: #1f2937; }\n    .card { max-width: 32rem; padding: 1.5rem; border: 1px solid #e5e7eb; border-radius: .75rem; }\n    h1 { color: #15803d; margin-top: 0; }\n    table { width: 100%; border-collapse: collapse; }\n    td { padding: .4rem 0; border-bottom: 1px solid #f3f4f6; }\n    td:last-child { text-align: right; }\n    .button { display: inline-block; margin-top: 1rem; padding: .6rem 1rem; background: #15803d; color: #fff; border-radius: .5rem; text-decoration: none; }\n  </style>\n</head>\n<body>\n  <div class=\"card\">\n    <h1>Thanks for your order, Zoë! 🎉</h1>\n    <p>Order <strong>#A-1042</strong> is on its way.</p>\n    <table>\n      <tr><td>Notebook × 2</td><td>€25.00</td></tr>\n      <tr><td>Fountain pen</td><td>€48.00</td></tr>\n      <tr><td><strong>Total</strong></td><td><strong>€73.00</strong></td></tr>\n    </table>\n    <a class=\"button\" href=\"https://example.com/orders/A-1042\">Track your parcel</a>\n  </div>\n  <script>console.log(\"tracking pixel\")</script>\n</body>\n</html>",
        output: "Title: Order confirmation\nElements: 24 (1 heading, 1 link, 0 images, 1 table)\nStyles: 1 <style> block, 0 linked stylesheets\nScripts: 1 <script> element, 0 event handlers (not run in the preview)",
      },
      {
        title: "An email fragment with remote content",
        note: "The banner image is hosted elsewhere, so it appears only after Load remote images is ticked. The linked stylesheet and the onclick handler stay off, and the form can't be submitted.",
        input: "<h2>Weekly digest</h2>\n<img src=\"https://images.example.com/banner.png\" alt=\"Banner\" width=\"600\">\n<p>Three new tools this week. <a href=\"https://example.com/tools\">See them</a>.</p>\n<form action=\"/subscribe\"><input type=\"email\"><button onclick=\"track()\">Subscribe</button></form>\n<link rel=\"stylesheet\" href=\"https://example.com/email.css\">",
        output: "Title: (none)\nElements: 8 (1 heading, 1 link, 1 image, 0 tables)\nStyles: 0 <style> blocks, 1 linked stylesheet (not loaded)\nRemote images: 1 (shown only when remote images are allowed)\nScripts: 0 <script> elements, 1 event handler (not run in the preview)\nForms: 1 (displayed, but can't be submitted)",
      },
    ],
    errors: [
      {
        message: "This looks like JSON, not HTML. Use the JSON Formatter to view it, or paste HTML markup here.",
        verifyWith: "{\"html\": \"<p>Hi</p>\", \"status\": 200}",
        cause: "A JSON API response was pasted, with the HTML inside a string.",
        fix: "Copy just the HTML value, without the quotes and escaped characters, or use the JSON Formatter to read the response.",
      },
      {
        message: "The input contains no HTML tags, so it would show as plain text. Paste HTML markup, such as <p>Hello</p>.",
        verifyWith: "Dear customer, your order has shipped.",
        cause: "The text has no markup, for example because it was copied from the rendered page instead of its source.",
        fix: "Use View Source in your browser (Ctrl+U) and copy the HTML from there.",
      },
    ],
    faq: [
      {
        question: "Is it safe to preview HTML from an unknown source?",
        answer: "The preview frame has an empty sandbox, so scripts, plugins, forms, popups and navigation are all disabled, and it can't read this page or your cookies. Network requests are blocked as well unless you allow remote images.",
      },
      {
        question: "Why don't my scripts or buttons work?",
        answer: "Script execution is switched off on purpose, which makes the viewer safe for any HTML. To test interactive code, save it as a file and open it in your browser, or use a code playground.",
      },
      {
        question: "Why are my images or styles missing?",
        answer: "Images hosted on other sites load only after you tick Load remote images, and linked stylesheets never load. Relative paths such as images/logo.png can't resolve here. Inline <style> blocks and data: URIs always work.",
      },
      {
        question: "Can I preview an HTML email?",
        answer: "Yes; paste the email's HTML source. Inline styles and tables render as they would in a browser-based mail client, and tracking pixels are blocked unless you allow remote images.",
      },
    ],
    related: [
      "html-formatter",
      "html-minify",
      "html-escape",
      "view-source",
    ],
  },
  "json-filter": {
    title: "JSON Filter – Query JSON with JSONPath Online",
    h1: "JSON Filter (JSONPath Tester)",
    metaDescription: "Filter JSON with JSONPath expressions: select keys, array items, slices and filters like [?@.price < 10]. RFC 9535 syntax, paths and values shown, nothing uploaded.",
    intro: "Run a JSONPath query against your JSON and see every match, its path, or both, to pull exactly the values you need from a large document.",
    about: [
      "A JSON filter answers questions such as \"which orders are shipped and over 40?\" or \"what are all the email addresses in this response?\" without writing code. You write a JSONPath expression: $ is the document root, .name or ['name'] steps into a key, [0] picks an array item, [*] takes every item, .. searches at any depth, and [?…] keeps only items that pass a test.",
      "The query engine follows RFC 9535, the JSONPath standard published in 2024, including slices like [1:3] and [::-1], unions like [0,2], comparisons with == != < <= > >=, && || and !, existence tests such as [?@.isbn], and the functions length(), count(), value(), match() and search(). The older Goessner style with parentheses, [?(@.price < 10)], works too. Syntax errors name the character where the query goes wrong.",
    ],
    howTo: [
      "Paste or upload your JSON in the JSON data box, or press Load example for a sample bookstore.",
      "Type a JSONPath query starting with $, for example $.store.book[*].title.",
      "Choose whether to show the matching values, their paths, or both.",
      "Press Run query, then copy or download the matches as a JSON array.",
    ],
    formats: [
      "Input: any JSON document up to 5 MB; the query is a single JSONPath expression.",
      "Output: a JSON array of matches in document order. Paths are written in RFC 9535 normalized form, such as $['orders'][2]['id'].",
      "Filters: @ is the current item and $ the root; strings use single or double quotes; numbers, true, false and null are literals.",
    ],
    limitations: [
      "Arithmetic such as @.price * 2 isn't part of JSONPath and is rejected; for calculations use jq or code.",
      "Regular expressions in match() and search() use JavaScript syntax, which is close to but not identical with the I-Regexp dialect the standard specifies.",
      "Only one query runs at a time, and the result can't be written back into the document.",
    ],
    examples: [
      {
        title: "Shipped orders over 40",
        note: "The filter combines two tests with &&, so only A-1 and A-3 match, and .id then takes each order's ID.",
        input: "{\n  \"orders\": [\n    {\n      \"id\": \"A-1\",\n      \"total\": 42.5,\n      \"status\": \"shipped\"\n    },\n    {\n      \"id\": \"A-2\",\n      \"total\": 7,\n      \"status\": \"pending\"\n    },\n    {\n      \"id\": \"A-3\",\n      \"total\": 120,\n      \"status\": \"shipped\"\n    }\n  ]\n}",
        input2: "$.orders[?@.status == 'shipped' && @.total > 40].id",
        output: "[\n  \"A-1\",\n  \"A-3\"\n]",
      },
      {
        title: "Every first email address, with its path",
        note: "With Show set to Paths and values, .. found the emails list at two depths and [0] picked the first entry of each.",
        input: "{\n  \"user\": {\n    \"name\": \"Zoë\",\n    \"emails\": [\n      \"zoe@example.com\",\n      \"z@work.example\"\n    ]\n  },\n  \"team\": {\n    \"lead\": {\n      \"emails\": [\n        \"lead@example.com\"\n      ]\n    }\n  }\n}",
        input2: "$..emails[0]",
        options: {
          output: "both",
        },
        output: "[\n  {\n    \"path\": \"$['user']['emails'][0]\",\n    \"value\": \"zoe@example.com\"\n  },\n  {\n    \"path\": \"$['team']['lead']['emails'][0]\",\n    \"value\": \"lead@example.com\"\n  }\n]",
      },
    ],
    errors: [
      {
        message: "Invalid JSONPath at character 14: Key names in brackets must be quoted: ['title'].",
        cause: "A key inside square brackets was written without quotes, which JSONPath reads as an incomplete selector.",
        fix: "Quote the key, as in ['title'], or use dot notation: .title.",
        verifyWith: "{\"store\":{\"book\":[{\"title\":\"Emma\",\"price\":8}]}}",
        verifyWith2: "$.store.book[title]",
      },
      {
        message: "Invalid JSONPath at character 23: Use \"==\" to compare, not \"=\".",
        cause: "A single equals sign was used inside the filter; in JSONPath, = is not an operator.",
        fix: "Write == for equality, and != for inequality.",
        verifyWith: "{\"store\":{\"book\":[{\"title\":\"Emma\",\"price\":8}]}}",
        verifyWith2: "$.store.book[?@.price = 8]",
      },
      {
        message: "A JSONPath query starts with $ (the root), for example $.store.book[0].title.",
        cause: "The query doesn't begin with $, the symbol for the document root that every JSONPath expression needs.",
        fix: "Put $. in front of the first key.",
        verifyWith: "{\"store\":{\"book\":[{\"title\":\"Emma\",\"price\":8}]}}",
        verifyWith2: "store.book[0].title",
      },
      {
        message: "Invalid JSONPath at character 10: Only a single-value path such as @.price can be compared; wildcards, slices, filters and .. can return several.",
        cause: "A comparison uses a path that can match several values, here because of the .. in @..price.",
        fix: "Compare a path that points to one value, such as @.price, or test existence without a comparison.",
        verifyWith: "{\"store\":{\"book\":[{\"title\":\"Emma\",\"price\":8}]}}",
        verifyWith2: "$..book[?@..price < 10]",
      },
    ],
    faq: [
      {
        question: "What is JSONPath?",
        answer: "JSONPath is a query language for JSON, similar to XPath for XML. Stefan Goessner described it in 2007, many libraries implemented it with small differences, and the IETF standardised it as RFC 9535 in 2024. This tool follows the standard and also accepts the older parenthesised filter syntax.",
      },
      {
        question: "How do I filter an array by a value?",
        answer: "Use a filter selector with @ for the current item: $.users[?@.role == 'admin'] keeps only admins, and $.items[?@.price < 10 && @.stock > 0] combines two conditions. Add .name or another key after the filter to return just that field.",
      },
      {
        question: "How do I select a key with a dash, space or dot in its name?",
        answer: "Use bracket notation with quotes: $['first-name'] or $.headers['Content-Type']. Dot notation only works for keys made of letters, digits and underscores that don't start with a digit.",
      },
      {
        question: "How is JSONPath different from jq?",
        answer: "JSONPath only selects values; jq is a full language that can also transform, compute and build new JSON. JSONPath is built into many tools, including Kubernetes kubectl, AWS Step Functions, Postman tests and Spring, so its syntax is worth knowing even if you use jq on the command line. kubectl's dialect writes queries inside braces, such as {.items[*].metadata.name}.",
      },
    ],
    related: [
      "json-formatter",
      "json-compare",
      "json-schema-validator",
      "json-sorter",
    ],
  },
  "json-compare": {
    title: "JSON Compare – Diff Two JSON Documents by Path",
    h1: "JSON Compare",
    metaDescription:
      "Compare two JSON documents and list every changed, added and removed value by path, such as $.owner.email. Key order and formatting are ignored.",
    intro:
      "Find out how two JSON documents really differ: each changed, added or removed value is listed with its path, while key order and formatting are ignored.",
    about: [
      "A line-by-line diff of JSON is noisy: reordered keys, different indentation or a reformatted file make everything look changed. This tool parses both documents and compares the data itself, so the result lists only real differences, each with a path like $.owner.email or $.tags[2].",
      "Changed values show the old and new value, and a type change, such as the number 2 becoming the string \"3\", is called out because it often breaks clients. Arrays are compared position by position, or, with Ignore array order, as unordered lists where only added and removed items count.",
    ],
    howTo: [
      "Paste the original JSON on the left and the changed JSON on the right, or upload two .json files.",
      "Turn on Ignore array order if the order of list items doesn't matter, such as for tags or roles.",
      "Press Compare JSON and read the list of differences.",
      "Copy or download the list to put in a ticket or code review.",
    ],
    formats: [
      "Input: two valid JSON documents of any shape, including arrays at the top level.",
      "Output: one line per difference: ~ for a changed value, - for a value only in the original, + for a value only in the changed document.",
      "Paths start at $ for the root; object keys follow a dot, or sit in brackets and quotes when they contain spaces or symbols, and array items use [index].",
    ],
    limitations: [
      "With array order respected, inserting one item at the start of an array reports every following item as changed.",
      "Ignore array order works on whole items, so an object in a list that changed one field shows as one removed and one added item.",
      "Numbers beyond 2^53 are compared after JavaScript has rounded them, so tiny differences in very large integers can go unnoticed.",
    ],
    examples: [
      {
        title: "A service config after a release",
        note: "Key order differs but doesn't count. The replicas value changed type from number to string, one field was removed and two values were added.",
        input: '{\n  "name": "checkout-api",\n  "version": 1,\n  "replicas": 2,\n  "owner": { "team": "payments", "email": "pay@example.com" },\n  "tags": ["eu", "beta"]\n}',
        input2: '{\n  "version": 2,\n  "name": "checkout-api",\n  "replicas": "3",\n  "owner": { "team": "payments" },\n  "tags": ["eu", "beta", "pci"],\n  "region": "eu-west-1"\n}',
        output:
          '~ $.version: 1 → 2\n~ $.replicas: 2 → "3" (number → string)\n- $.owner.email: "pay@example.com"\n+ $.tags[2]: "pci"\n+ $.region: "eu-west-1"',
      },
      {
        title: "Roles compared as an unordered list",
        note: "With Ignore array order on, the reordered roles don't matter; only dev, which disappeared, and qa, which is new, are reported. [*] marks a list item without a fixed position.",
        input: '{"roles":["admin","dev","ops"],"active":true}',
        input2: '{"active":true,"roles":["ops","admin","qa"]}',
        options: { arrayOrder: true },
        output: '- $.roles[*]: "dev"\n+ $.roles[*]: "qa"',
      },
    ],
    errors: [
      {
        message: "Original (left): Invalid JSON: Expected double-quoted property name in JSON at position 7 (line 1 column 8)",
        cause: "The left document has a syntax error, here a comma after the last property; the prefix tells you which side to fix.",
        fix: "Remove the trailing comma, or format the document with the JSON formatter to locate the problem.",
        verifyWith: '{"a":1,}',
        verifyWith2: '{"a":2}',
      },
      {
        message: "Paste the changed JSON in the right box to compare it with the original.",
        cause: "The right box is empty.",
        fix: "Paste the second document, or use Upload above the right box.",
        verifyWith: '{"a":1}',
      },
    ],
    faq: [
      {
        question: "Why doesn't a different key order count as a change?",
        answer:
          "JSON objects are unordered by definition, and parsers don't promise to keep key order. Two objects with the same keys and values are the same data, so only real value changes are listed.",
      },
      {
        question: "What does the $ at the start of each path mean?",
        answer:
          "It stands for the root of the document, as in JSONPath. $.owner.email is the email field inside the owner object, and $.tags[2] is the third item of the tags array.",
      },
      {
        question: "When should I ignore array order?",
        answer:
          "Turn it on for lists that behave like sets, such as tags, roles or permissions. Leave it off for lists where position matters, like steps, rows or a sorted ranking.",
      },
      {
        question: "Can I compare two API responses?",
        answer:
          "Paste one response on each side. Volatile fields such as timestamps or request IDs will show up as changed, which tells you exactly which fields to ignore in a test.",
      },
    ],
    related: ["text-diff", "json-formatter", "json-sorter", "json-validator"],
  },

  "regex-tester": {
    title: "Regex Tester – Test JavaScript Regular Expressions Live",
    h1: "Regex Tester",
    metaDescription:
      "Test JavaScript regular expressions live: matches highlighted as you type, capture groups and named groups listed, and a replace preview with $1 and $<name>.",
    intro:
      "Type a regular expression and some text: every match is highlighted as you type, with its position and capture groups, and you can preview a replacement.",
    about: [
      "Regular expressions are compact but hard to read, and the quickest way to get one right is to try it on real text. This tester uses your browser's own JavaScript engine, so a pattern behaves exactly as it will in JavaScript or TypeScript code, Node.js included.",
      "Each match is marked in the text and listed with its start and end position and the value of every capture group, by name when the group has one. Fill in Replace with to see the text after String.replace, using $1, $<name> or $& for the whole match. The pattern runs in a background worker and is stopped after 2 seconds, so a pattern with runaway backtracking can't freeze the page.",
    ],
    howTo: [
      "Type the pattern without slashes, or paste a full literal such as /\\d+/gi to take its flags too.",
      "Switch flags on or off: g for every match, i to ignore case, m for line-by-line ^ and $, s for a dot that also matches line breaks, u for Unicode.",
      "Paste or upload the text to search; matches update as you type.",
      "Optionally enter a replacement to preview and copy the rewritten text.",
    ],
    formats: [
      "Pattern: JavaScript (ECMAScript) syntax, including lookbehind, named groups (?<name>…) and Unicode property escapes such as \\p{L} with the u flag.",
      "Details: one block per match with its text, its start–end position counted in UTF-16 code units, and each capture group; unmatched groups show (no match).",
      "Replacement: the special patterns of String.replace: $1 to $99, $<name>, $& (whole match), $` (text before) and $' (text after).",
    ],
    limitations: [
      "This is JavaScript's regex flavour; PCRE-only features such as possessive quantifiers, atomic groups or recursion are syntax errors here.",
      "Error messages come from the browser, so their wording differs slightly between Chrome, Firefox and Safari.",
      "The details list the first 500 matches and the highlighted view shows the first 200,000 characters of the text.",
    ],
    examples: [
      {
        title: "Dates with named groups",
        note: "Each ISO date is found with the g flag, and the named groups year, month and day are listed for every match. Positions count characters from 0.",
        input: "(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})",
        input2: "Release 2.4 shipped on 2024-05-01.\nThe hotfix followed on 2024-05-14, and 2.5 is planned for 2024-06-30.",
        output:
          '1. "2024-05-01" at 23–33\n   year: "2024"\n   month: "05"\n   day: "01"\n2. "2024-05-14" at 58–68\n   year: "2024"\n   month: "05"\n   day: "14"\n3. "2024-06-30" at 93–103\n   year: "2024"\n   month: "06"\n   day: "30"',
      },
      {
        title: "Swapping parts with a replacement",
        note: "With the replacement $2: $1, each email address is rewritten as its domain followed by its user name; numbered groups are counted by their opening bracket.",
        input: "(\\w+)@(\\w+)\\.com",
        input2: "ada@example.com, bob@test.com",
        action: "Replace",
        options: { replacement: "$2: $1" },
        output: "example: ada, test: bob",
      },
    ],
    errors: [
      {
        message: "Invalid regular expression: /(unclosed/g: Unterminated group",
        cause: "An opening bracket has no closing bracket. This is the Chrome and Edge wording; Firefox says unterminated parenthetical.",
        fix: "Add the missing ), or escape the bracket as \\( if you meant a literal one.",
        verifyWith: "(unclosed",
        verifyWith2: "text",
      },
      {
        message: "Invalid regular expression: /[z-a]/g: Range out of order in character class",
        cause: "A range inside square brackets runs backwards; ranges must go from the lower to the higher character.",
        fix: "Swap the ends, as in [a-z], or put the hyphen first or last, as in [-za], to mean a literal hyphen.",
        verifyWith: "[z-a]",
        verifyWith2: "text",
      },
      {
        message: "The pattern ran for more than 2 seconds and was stopped",
        cause: "Catastrophic backtracking: a nested or overlapping quantifier, such as (a+)+$ or (.*,)*, tries an exponential number of ways to match text that almost fits.",
        fix: "Make the repeated part unambiguous, for example [^,]* instead of .*, and avoid quantifiers inside quantified groups.",
      },
    ],
    faq: [
      {
        question: "Why does my pattern find only one match?",
        answer:
          "Without the g (global) flag, JavaScript stops at the first match, as RegExp.exec and String.match do. Switch on Global (g) to find them all.",
      },
      {
        question: "Do I need to escape backslashes?",
        answer:
          "Not here: type the pattern as you would between slashes in a regex literal. In a JavaScript string passed to new RegExp(), each backslash must be doubled, so \\d becomes \"\\\\d\".",
      },
      {
        question: "Will a pattern tested here work in Python or PHP?",
        answer:
          "Simple patterns usually do, but the flavours differ in details such as lookbehind rules, named group syntax and Unicode classes. Check advanced features against your language's documentation.",
      },
      {
        question: "Is the text I test sent anywhere?",
        answer:
          "Matching happens in a worker inside your browser tab. Log files, customer data and tokens you test against are never transmitted.",
      },
    ],
    related: ["text-diff", "url-parser", "javascript-escape", "text-case-converter"],
  },
  "cron-expression-parser": {
    title: "Cron Expression Parser – Explain Cron and Next Run Times",
    h1: "Cron Expression Parser",
    metaDescription:
      "Paste a cron schedule to read it in plain English, see what each of the five fields matches and list the next 10 run times in your time zone or UTC.",
    intro:
      "Find out when a crontab line really runs: a plain-English summary, every field expanded, and the next 10 run times.",
    about: [
      "Cron syntax is compact enough that a misplaced field turns a nightly backup into one that runs every minute, or never. This parser follows standard Vixie cron and cronie, the cron found on most Linux servers: five fields, names such as MON or JAN, steps, ranges, lists and macros such as @daily.",
      "It also applies the rule that surprises most people: when both the day-of-month and day-of-week fields are restricted, a job runs on days matching either field, not only days matching both. The run list makes that visible before the schedule reaches production.",
    ],
    howTo: [
      "Paste a cron expression, or a whole crontab line including its command.",
      "Press Explain.",
      "Check the summary and the value list for each field.",
      "Compare the next 10 runs with what you expected; switch on Show times in UTC if the server runs on UTC.",
    ],
    formats: [
      "Input: five fields (minute, hour, day of month, month, day of week) separated by spaces, or a macro: @yearly, @annually, @monthly, @weekly, @daily, @midnight, @hourly or @reboot.",
      "Each field accepts *, single values, lists (1,15), ranges (9-17), steps (*/15, 10-50/20, 5/20) and, for months and weekdays, three-letter names. Both 0 and 7 mean Sunday.",
      "Anything after the fifth field is shown as the command, so a line copied from a crontab file works as it is. Lines starting with # are ignored.",
      "Output: a summary, the values each field matches, and the next 10 run times as weekday, date and 24-hour time.",
    ],
    limitations: [
      "Only standard 5-field cron is supported. Quartz, Spring and AWS EventBridge expressions, with a seconds or year field and the ?, L, W and # characters, are rejected with an explanation.",
      "Run times are computed in your browser's time zone or in UTC. A server's cron uses its own time zone (or CRON_TZ), so pick the one that matches it.",
      "Around daylight-saving changes, a time that doesn't exist locally is skipped, and a repeated hour is listed once. Real cron daemons handle those hours in different ways.",
      "Environment variable lines and per-user crontab fields (as in /etc/crontab) aren't parsed.",
    ],
    examples: [
      {
        title: "A weekday backup line from a crontab",
        note: "The command after the five fields is kept and shown separately. The tool also lists the next 10 run times from today, which are left out here.",
        input: "30 2 * * 1-5 /usr/local/bin/backup.sh",
        output:
          "Runs: At 02:30 on Monday through Friday.\n\nMinute:       30\nHour:         2\nDay of month: * (every day)\nMonth:        * (every month)\nDay of week:  1-5 → Monday, Tuesday, Wednesday, Thursday, Friday\nCommand:      /usr/local/bin/backup.sh",
        variable: "next-runs",
      },
      {
        title: "Both day fields set",
        note: "Day 1 and Monday are both restricted, so the job runs on the 1st of every month and on every Monday, which the summary and a note point out.",
        input: "0 9 1 * MON",
        output:
          "Runs: At 09:00 on day 1 of the month, or on Monday.\n\nMinute:       0\nHour:         9\nDay of month: 1\nMonth:        * (every month)\nDay of week:  MON → Monday",
        variable: "next-runs",
      },
    ],
    errors: [
      {
        message:
          "This looks like a 6- or 7-field expression with seconds or years (Quartz, Spring or AWS style). Standard cron has 5 fields: minute, hour, day of month, month and day of week.",
        cause: "The expression comes from a Java scheduler or a cloud service that adds a seconds field at the start, a year field at the end, or both.",
        fix: "Drop the seconds field (and the year field) to get the 5-field form, and replace any ? with *.",
        verifyWith: "0 0 9 * * MON-FRI",
      },
      {
        message: '"?" uses ?, L, W or #, which are Quartz extensions. Standard cron doesn\'t support them; use * for "any" instead of ?.',
        cause: "A Quartz-style character was used in a 5-field expression. Linux cron has no ?, last-day (L), weekday (W) or nth-weekday (#) syntax.",
        fix: "Use * where you had ?. For the last day of the month, schedule days 28-31 and check the date in the command.",
        verifyWith: "0 9 * * ?",
      },
      {
        message: "Hour value 24 is out of range; use 0–23.",
        cause: "Cron uses a 24-hour clock that starts at 0, so midnight is 0, not 24.",
        fix: "Write 0 for midnight, and check minute values, which also stop at 59.",
        verifyWith: "0 24 * * *",
      },
    ],
    faq: [
      {
        question: "What does */15 mean in cron?",
        answer:
          "It is a step: starting from the lowest value of the field, every 15th value. In the minute field */15 matches minutes 0, 15, 30 and 45, so the job runs four times an hour.",
      },
      {
        question: "Why does my job run on more days than I expected?",
        answer:
          "When both day of month and day of week are restricted, as in 0 9 1 * MON, cron runs on days that match either field. To get days matching both, restrict one field and test the other inside the command.",
      },
      {
        question: "Which time zone does cron use?",
        answer:
          "The time zone of the server or container running the cron daemon, often UTC on cloud machines. Some versions accept a CRON_TZ line in the crontab; Kubernetes CronJobs have a timeZone field.",
      },
      {
        question: "How do I run a job every 90 minutes?",
        answer:
          "A single expression can't, because steps restart at the start of every hour and every day. Use two lines, 0 0-21/3 * * * and 30 1-22/3 * * *, which together run every 90 minutes.",
      },
    ],
    related: ["timestamp-converter", "regex-tester", "url-parser"],
  },

  "text-case-converter": {
    title: "Case Converter – camelCase, snake_case, Title Case",
    h1: "Text Case Converter",
    metaDescription:
      "Convert text to UPPER, lower, Title or Sentence case, or to camelCase, PascalCase, snake_case, kebab-case and CONSTANT_CASE. Each line separately. Free.",
    intro:
      "Change the case of text for writing or code: Title Case for headings, camelCase or snake_case for identifiers, one line at a time.",
    about: [
      "Choose one of nine cases. The four writing cases (UPPER, lower, Title and Sentence) keep your spacing and punctuation. The five programming cases split each line into words and join them the way identifiers are written: camelCase, PascalCase, snake_case, kebab-case and CONSTANT_CASE.",
      "Words are found at spaces, punctuation and existing case changes, so firstName, first-name and FIRST_NAME all become first_name in snake_case. Acronyms are recognised too: HTTPResponse splits into HTTP and Response.",
    ],
    howTo: [
      "Paste one or more lines of text, or press Load example.",
      "Choose the target case in Convert to.",
      "Press Convert; every line is converted on its own, so a list of names converts in one go.",
      "Copy the converted lines or download them as a .txt file.",
    ],
    formats: [
      "Writing cases: UPPER CASE, lower case, Title Case (every word capitalised) and Sentence case (first letter of each sentence capitalised).",
      "Programming cases: camelCase, PascalCase, snake_case, kebab-case and CONSTANT_CASE, built from the words of each line.",
      "Unicode letters are handled, so é, ß and letters in other scripts change case correctly.",
    ],
    limitations: [
      "Title Case capitalises every word, including short ones such as a, of and the; it doesn't follow a style guide like AP or Chicago.",
      "Sentence case lowercases everything else, so names and acronyms (Paris, NASA) need fixing by hand.",
      "In the writing cases, mixed-case words are not kept: iPhone becomes Iphone in Title Case.",
      "The programming cases drop punctuation, including apostrophes, so what's becomes whats.",
    ],
    examples: [
      {
        title: "Headings in Title Case",
        note: "The default target is Title Case. Each line is converted separately; the acronym HTMLParser is treated as one word here.",
        input: "user first name\nHTMLParser config\nwhat's new in v2? release notes",
        output: "User First Name\nHtmlparser Config\nWhat's New In V2? Release Notes",
      },
      {
        title: "Column names to snake_case",
        note: "With Convert to set to snake_case, spaces become underscores and the acronym in HTTPResponse is split into its own word.",
        input: "user id\nfirst name\nHTTPResponse code",
        options: { case: "snake" },
        output: "user_id\nfirst_name\nhttp_response_code",
      },
    ],
    errors: [
      {
        message: "Enter some text to convert first.",
        cause: "The input is empty or contains only spaces.",
        fix: "Paste the text or list you want to convert.",
        verifyWith: "   ",
      },
      {
        message: "Names lose their capital letters",
        cause: "Sentence case and lower case lowercase every word they don't start a sentence with.",
        fix: "Use Title Case for names and headings, or fix proper nouns after converting.",
      },
    ],
    faq: [
      {
        question: "What is the difference between camelCase and PascalCase?",
        answer:
          "Both join words without spaces and capitalise each word. camelCase starts with a lowercase letter (userName) and is common for variables; PascalCase starts with a capital (UserName) and is used for classes and types.",
      },
      {
        question: "When should I use snake_case or kebab-case?",
        answer:
          "snake_case is the convention for Python variables and many database columns. kebab-case is used in URLs, CSS class names and file names. CONSTANT_CASE is for constants and environment variables.",
      },
      {
        question: "Can I convert many lines at once?",
        answer:
          "Each line is converted separately, so a pasted list of 500 field names comes back as 500 converted names in the same order.",
      },
      {
        question: "How are acronyms handled?",
        answer:
          "In the programming cases, a run of capitals followed by a capitalised word is split before that word, so XMLHttpRequest becomes xml_http_request in snake_case.",
      },
    ],
    related: ["word-counter", "text-sort", "json-sorter", "url-encoder"],
  },
}

export function getToolPage(slug: string): ToolPageContent | undefined {
  return toolPages[slug]
}

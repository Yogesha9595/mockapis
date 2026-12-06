/**
 * Content for /tools/category/<id>. Every category with a live tool needs an
 * entry (tests/unit/categoryPages.test.ts). Describe only what the tools in
 * that category really do; each page's text must be its own.
 */

export type CategoryPage = {
  /** <title> (the site name is appended by the root layout) */
  title: string
  h1: string
  metaDescription: string
  /** Answer-first paragraphs under the H1 */
  intro: string[]
  /** "Which tool do I need?": one line per tool slug in the category */
  picks: { slug: string; when: string }[]
  /** 3 questions, mirrored as FAQPage structured data */
  faq: { question: string; answer: string }[]
  /** Slugs of guides in content/learn */
  guides: string[]
}

export const categoryPages: Record<string, CategoryPage> = {
  json: {
    title: "JSON Tools – Format, Validate, Compare and Minify JSON",
    h1: "JSON Tools",
    metaDescription:
      "Free JSON tools that run in your browser: pretty-print JSON, find syntax errors by line, compare two documents, minify and sort keys. No upload.",
    intro: [
      "JSON is the format most APIs, config files and log pipelines use, and most problems with it fall into five jobs: reading it, finding what makes it invalid, making it smaller, putting it in a stable order, and seeing what changed between two versions. These tools cover those jobs, JSON Filter adds JSONPath queries, and the formatter and validator add a collapsible tree view for exploring large documents.",
      "Everything is parsed by JavaScript in your browser tab. API responses, tokens and customer records you paste are not sent to a server, which matters when the JSON comes from production.",
    ],
    picks: [
      { slug: "json-formatter", when: "You have a one-line API response or log entry and want to read it with indentation." },
      { slug: "json-validator", when: "A parser rejects your JSON and you need the exact line, column and reason, such as a trailing comma or single quotes." },
      { slug: "json-minify", when: "You want the smallest valid JSON for a request body, an environment variable or a fixture file." },
      { slug: "json-sorter", when: "Two JSON files hold the same data with keys in a different order, and you want a diff that shows only real changes." },
      { slug: "json-schema-validator", when: "An API or config file has a JSON Schema, and you want to know which fields of a payload break it before you send or deploy it." },
      { slug: "json-filter", when: "A large response holds the few values you need, and you want them with a JSONPath query instead of scrolling or writing code." },
      { slug: "json-compare", when: "You have two API responses or config versions and need a list of exactly which values changed, by path." },
      { slug: "json5-formatter", when: "A hand-edited config file uses comments, trailing commas or unquoted keys, and you need it tidied, checked or turned into strict JSON." },
    ],
    faq: [
      {
        question: "What is the difference between formatting and validating JSON?",
        answer:
          "Both parse the input, so both catch syntax errors. The formatter's goal is readable output; the validator's goal is a precise diagnosis of what is wrong and where, with nothing changed.",
      },
      {
        question: "Do these JSON tools accept comments or trailing commas?",
        answer:
          "No. They follow the JSON standard (RFC 8259), which allows neither, so they report those as errors instead of silently accepting input that other parsers would reject.",
      },
      {
        question: "How large a JSON file can I open?",
        answer:
          "Files up to 5 MB can be uploaded, and the tree view stays usable at that size. Very large documents are limited mainly by your browser's memory.",
      },
    ],
    guides: ["what-is-json", "json-schema-basics", "common-json-errors", "fix-api-integration-errors"],
  },

  escape: {
    title: "Escape and Unescape Tools – HTML, XML, JSON, Java, C#, SQL",
    h1: "String Escapers",
    metaDescription:
      "Escape and unescape strings for HTML, XML, JSON, CSV, JavaScript, Java, C# and SQL. Fix broken quotes and decode \\n and \\u escapes, all in your browser.",
    intro: [
      "Every language that wraps text in quotes needs a way to include the quote character itself, and that is what escaping does. The rules differ: HTML uses entities like &amp;, JSON and JavaScript use backslashes, and SQL doubles the single quote. Using the wrong rules is a common source of broken pages, invalid JSON and failed queries.",
      "Each escaper here works in both directions and reports the exact position of anything it can't decode, such as a lone quote or an incomplete \\u escape. All of them keep accented letters and emoji intact, and none sends your text anywhere.",
    ],
    picks: [
      { slug: "html-escape", when: "You want to show code or user text literally in a page, or turn &amp; and &eacute; back into characters." },
      { slug: "json-escape", when: "You need to put text with quotes or line breaks inside a JSON string, or read a payload full of backslashes." },
      { slug: "javascript-escape", when: "Text has to go inside a JavaScript string or template literal, or you need to decode \\x and \\u escapes." },
      { slug: "sql-escape", when: "A value with apostrophes, such as O'Brien, has to go inside a SQL string literal." },
      { slug: "xml-escape", when: "Text with & or < has to go into an XML element or attribute, or you need to decode &amp; and &#233; references." },
      { slug: "csv-escape", when: "A single value with commas, quotes or line breaks must become a valid CSV field, or you want to unquote one." },
      { slug: "java-escape", when: "A path, JSON snippet or message has to go inside a Java string literal, or you need to read \\u escapes from Java code." },
      { slug: "csharp-escape", when: "Text must go into a C# or .NET string, regular or verbatim @\"…\", or you want to decode escapes copied from a debugger." },
    ],
    faq: [
      {
        question: "What does escaping a string mean?",
        answer:
          "It means rewriting characters that have a special meaning in a format, such as quotes, so that they are read as plain text. Unescaping turns the escape sequences back into the original characters.",
      },
      {
        question: "Which escaper do I need?",
        answer:
          "The one for the place the text ends up: HTML escaping for web pages, JSON escaping for JSON documents, JavaScript escaping for source code, and SQL escaping for string literals in queries. Text that crosses two layers, such as JSON inside an HTML attribute, needs both, applied from the inside out.",
      },
      {
        question: "Is escaping enough to stop injection attacks?",
        answer:
          "It is part of the defence, but frameworks and APIs do it more reliably: templating engines that escape output automatically, and parameterised SQL queries. Use these tools for one-off data, debugging and learning.",
      },
    ],
    guides: ["common-json-errors", "url-encoding-explained", "error-handling-in-apis"],
  },

  converter: {
    title: "Data Converters – JSON, CSV, Excel, XML and YAML Online",
    h1: "JSON, CSV, XML and YAML Converters",
    metaDescription:
      "Convert JSON to and from CSV, Excel (.xlsx), TSV, XML and YAML in your browser. Nested objects, quoted fields, XML attributes and YAML anchors handled.",
    intro: [
      "Data rarely arrives in the format the next system wants: an API returns JSON but the report needs a spreadsheet, or a partner sends XML and your code speaks JSON. These converters move data between JSON, CSV, Excel, XML and YAML while keeping it intact; .xlsx files are opened and written in the browser, never uploaded.",
      "Each converter states its mapping rules on its page: nested JSON becomes dotted CSV columns, XML attributes become @keys, repeated XML elements become arrays, YAML aliases are expanded. Because the rules are explicit, you can predict the output before you paste anything.",
    ],
    picks: [
      { slug: "json-to-csv", when: "You need an API response or export in Excel or Google Sheets, one row per object." },
      { slug: "csv-viewer", when: "You received a CSV export and want to read, sort or search it as a table without opening a spreadsheet program." },
      { slug: "csv-to-json", when: "You have a spreadsheet export and need an array of objects for code, fixtures or an import script." },
      { slug: "excel-to-json", when: "Someone sent you an .xlsx file and your code, seed script or API needs its rows as JSON objects." },
      { slug: "excel-to-csv", when: "An importer, database or script accepts only CSV and the data arrived as an Excel workbook." },
      { slug: "json-to-excel", when: "A colleague wants an API response or export as a real Excel file they can open, filter and share." },
      { slug: "rss-to-json", when: "A blog, podcast or changelog publishes an RSS or Atom feed and your code wants its items as JSON." },
      { slug: "json-to-xml", when: "A legacy system, SOAP service or feed format requires XML and your data is in JSON." },
      { slug: "xml-to-json", when: "You received XML (a feed, a config or a SOAP response) and want to read or process it as JSON." },
      { slug: "yaml-to-json", when: "A Kubernetes manifest, Compose file or CI config has to be fed to a JSON tool, API or schema validator." },
      { slug: "html-to-markdown", when: "Content from a web page, CMS or email needs to move into a README, wiki, docs site or static blog that is written in Markdown." },
      { slug: "json-to-yaml", when: "You have JSON settings or an API response and want a readable config file or Helm values file." },
      { slug: "json-to-tsv", when: "You want to paste JSON rows straight into a spreadsheet, or load them with a database's tab-separated import." },
      { slug: "xml-to-csv", when: "An XML export or RSS feed holds a list of records that you want to open as rows in a spreadsheet." },
      { slug: "xml-to-yaml", when: "You are moving an XML configuration file to a YAML-based tool and want the structure converted for you." },
      { slug: "yaml-to-xml", when: "A SOAP service, feed or legacy importer only accepts XML but your data or config is written in YAML." },
      { slug: "yaml-to-csv", when: "A YAML file is really a table (users, servers, test cases) and you want it in Excel or Google Sheets." },
      { slug: "csv-to-xml", when: "A product feed, ERP or web service import expects XML and your data lives in a spreadsheet." },
      { slug: "csv-to-yaml", when: "Spreadsheet rows need to become a YAML data file, fixture list or Ansible vars file." },
      { slug: "csv-to-html", when: "You want a price list, schedule or comparison from a spreadsheet as table markup for a web page." },
    ],
    faq: [
      {
        question: "Can I convert JSON to CSV and back without losing data?",
        answer:
          "Flat objects make the round trip unchanged. Nested objects come back as dotted keys such as address.city rather than nested objects, and arrays stay as JSON text inside one cell.",
      },
      {
        question: "Why are all values strings after converting XML to JSON?",
        answer:
          "XML has no data types without a schema, so 2 and \"2\" look the same. The converter keeps every value as a string instead of guessing, which protects IDs and codes with leading zeros.",
      },
      {
        question: "Are my files uploaded when I convert them?",
        answer:
          "No. Files are read by your browser and converted by the page's own JavaScript, so the data stays on your device.",
      },
    ],
    guides: ["yaml-vs-json", "what-is-json", "common-json-errors"],
  },

  encoding: {
    title: "Encoding Tools – Base64 and URL Encoding Online",
    h1: "Encoding and Decoding Tools",
    metaDescription:
      "Encode and decode Base64, percent-encode or decode URLs and split a URL into its parts, in your browser. UTF-8 and emoji safe, with clear errors.",
    intro: [
      "Encoding changes how text is represented so it can travel safely through a channel that would otherwise break it: Base64 for binary data in text formats, and percent-encoding for URLs. Neither is encryption, and both are reversible. The URL parser shows how a browser splits a link into host, path and query parameters. To escape text for HTML, JSON, JavaScript or SQL, see the Escapers category.",
      "All of these tools treat text as UTF-8, so accented letters, non-Latin scripts and emoji survive both directions. When input can't be decoded, the error says why instead of returning garbled text.",
    ],
    picks: [
      { slug: "base64-encoder", when: "You need to put text or a credential in a data URI, an HTTP Basic header or a JSON field." },
      { slug: "base64-decoder", when: "You found a Base64 string in a token, a config or an email and want to see what it contains." },
      { slug: "base64-to-image", when: "A data URI or API field holds an image as Base64 and you want to see it and save it, or you need an icon as a data URI." },
      { slug: "url-encoder", when: "A query parameter contains spaces, &, = or non-ASCII characters and must be made safe for a URL." },
      { slug: "url-decoder", when: "A URL or log line is full of %20 and %C3%A9 sequences and you want the readable text." },
      { slug: "url-parser", when: "A long link or API call needs checking: which host and port it targets, and what each query parameter holds." },
    ],
    faq: [
      {
        question: "Is Base64 a form of encryption?",
        answer:
          "No. Base64 is a reversible representation that anyone can decode without a key. Never use it to hide passwords or secrets.",
      },
      {
        question: "When do I need URL encoding instead of HTML escaping?",
        answer:
          "Use URL encoding for values placed inside a URL, such as query parameters. Use HTML escaping for text placed inside HTML markup. A link inside a page can need both: the URL encoded first, then the whole attribute escaped.",
      },
      {
        question: "Why does decoding sometimes produce strange characters?",
        answer:
          "Usually the original bytes were not UTF-8 text, for example an image or a file in another character set. The Base64 and URL decoders report malformed input instead of quietly showing replacement characters.",
      },
    ],
    guides: ["base64-encoding-explained", "url-encoding-explained", "decode-jwt", "authentication-in-apis"],
  },

  developer: {
    title: "Developer Utilities – Regex, UUID, JWT, Hashes, Colours",
    h1: "Developer Utilities",
    metaDescription:
      "Test regular expressions, generate UUIDs, decode JWTs, convert timestamps, colours and number bases, and create MD5 or SHA-256 hashes, in your browser.",
    intro: [
      "These are the small utilities that come up during API work and debugging: trying out a regular expression on real text, creating unique IDs for test data, checking what a login token actually contains, translating the epoch numbers in logs and databases into dates, computing checksums, converting colour codes and switching numbers between hex, binary and decimal.",
      "The JWT decoder only decodes; it never sends the token anywhere, which is important because a JWT is a credential. UUIDs come from the browser's cryptographically secure random generator.",
    ],
    picks: [
      { slug: "regex-tester", when: "You are writing a regular expression for validation, search or a log filter and want to see what it matches before it goes into code." },
      { slug: "cron-expression-parser", when: "A crontab line or CI schedule needs checking, and you want it in plain words with the next run times before it goes live." },
      { slug: "uuid-generator", when: "You need one or up to 1,000 random version 4 UUIDs for database rows, test fixtures or request IDs." },
      { slug: "jwt-decoder", when: "A request is rejected and you want to read a token's claims, such as exp, iss and aud, and see when it expires." },
      { slug: "timestamp-converter", when: "A log or database shows 1735689600 or 1735689600000 and you need the date in UTC and your time zone." },
      { slug: "hash-generator", when: "You need the MD5 or SHA-256 checksum of a string, or want to check one against a value you were given." },
      { slug: "schema-validator", when: "You added structured data for products, FAQs, articles or events and want to catch missing required properties before Google does." },
      { slug: "color-converter", when: "A design hands you a hex code and the stylesheet needs rgb() or hsl(), or you want to know if text on it is readable." },
      { slug: "number-base-converter", when: "A bit mask, memory address or permission value is written in hex, binary or octal and you want it in decimal." },
    ],
    faq: [
      {
        question: "Does decoding a JWT verify its signature?",
        answer:
          "No. Decoding only reads the Base64URL-encoded header and payload. Checking the signature needs the issuer's secret or public key and must happen on your server.",
      },
      {
        question: "Can two generated UUIDs be the same?",
        answer:
          "In practice, no. A version 4 UUID has 122 random bits, so a duplicate is so unlikely that it is not a realistic concern for application IDs.",
      },
      {
        question: "How can I tell seconds from milliseconds in a timestamp?",
        answer:
          "Current dates are about 10 digits in seconds and 13 digits in milliseconds. The timestamp converter detects the unit from the size of the number and tells you which one it assumed.",
      },
    ],
    guides: ["jwt-explained", "decode-jwt", "cron-expressions-explained", "regex-basics", "uuid-versions-explained"],
  },

  text: {
    title: "Text Tools – Compare, Sort, Change Case, Count Words",
    h1: "Text Tools",
    metaDescription:
      "Compare two texts, sort lines, change case, count words and generate lorem ipsum placeholder text. Free, Unicode-aware text tools that run in your browser.",
    intro: [
      "Text tools handle the everyday chores of working with plain text: spotting what changed between two versions, putting a list in natural order, changing the case of names and identifiers, checking whether a description, post or commit message fits a length limit, and filling a mock-up with placeholder text.",
      "Counting and sorting are Unicode-aware, so an emoji counts as one character and words in non-Latin scripts are counted correctly. The text you paste stays in your browser.",
    ],
    picks: [
      { slug: "text-diff", when: "You have two versions of a document, config or list and need to see exactly which lines were added, removed or edited." },
      { slug: "text-sort", when: "You have a list of names, keys or file names to put in A–Z or Z–A order, with item2 before item10." },
      { slug: "word-counter", when: "You need word, character, sentence or paragraph counts, for example for a meta description or an essay limit." },
      { slug: "text-case-converter", when: "You need a list of labels as snake_case columns, camelCase variables or Title Case headings." },
      { slug: "lorem-ipsum-generator", when: "A wireframe, mock-up or test fixture needs a few paragraphs, sentences or words of filler text." },
      { slug: "number-to-words", when: "A cheque, invoice or contract needs an amount spelled out, or a puzzle uses the 1 = A letter code." },
    ],
    faq: [
      {
        question: "Does sorting treat uppercase and lowercase letters differently?",
        answer:
          "The sort tool compares lines the way a dictionary does, using your browser's locale rules, so Apple and apple end up next to each other instead of all capitals coming first. Numbers inside lines are compared by value, so file2 comes before file10.",
      },
      {
        question: "Are emoji counted as one character?",
        answer:
          "Yes. The word counter counts what you see as a character, so a flag or a family emoji built from several code points still counts once.",
      },
      {
        question: "Can I use these tools for code?",
        answer:
          "Yes, the sorter, case converter and word counter work on any plain text, including lists of identifiers, CSV columns or lines from a log file.",
      },
    ],
    guides: ["how-to-read-a-diff", "regex-basics", "what-is-api"],
  },

  formatter: {
    title: "Code Formatters – Beautify JS, TypeScript, CSS and More",
    h1: "Code Formatters and Minifiers",
    metaDescription:
      "Beautify HTML, JavaScript, TypeScript, CSS, SQL, PHP, Java, Vue and more, compile SCSS and LESS to CSS, validate and preview HTML, or minify HTML and CSS.",
    intro: [
      "Code is written to be read but shipped to be small. These tools go both ways: the formatters turn cramped or minified code into consistently indented source, and the minifiers strip comments and whitespace from HTML and CSS before deployment.",
      "The HTML, JavaScript, TypeScript, CSS, Markdown, GraphQL, Vue, Angular, LWC, MDX, Flow and Handlebars formatters run Prettier 3, the formatter most JavaScript projects use, so the output matches what your team's tooling produces; PHP and Java use Prettier's plugins for those languages, and SQL uses the sql-formatter library with 15 dialects. The SCSS and LESS compilers run the official Dart Sass and Less.js compilers. Each one parses the code first and reports syntax errors with a line and column.",
    ],
    picks: [
      { slug: "html-formatter", when: "A page, template or email is minified or badly indented, including the CSS and JavaScript inside it." },
      { slug: "javascript-formatter", when: "You have minified, pasted or inconsistently indented JavaScript or JSX to read or clean up." },
      { slug: "typescript-formatter", when: "You want Prettier formatting for TypeScript or TSX without setting up a project." },
      { slug: "css-formatter", when: "A stylesheet, SCSS or LESS file is on one line or badly indented and you need to read or edit it." },
      { slug: "scss-to-css", when: "You want to see the CSS a Sass mixin, loop or nested rule produces, or need plain CSS without a build step." },
      { slug: "less-to-css", when: "A Bootstrap 3 theme or older project is written in LESS and you need the compiled CSS or want to debug a variable." },
      { slug: "markdown-formatter", when: "A README or docs page has mixed list markers, ragged tables or inconsistent headings." },
      { slug: "graphql-formatter", when: "A GraphQL query copied from a network log or code is on one line and you want to see its structure." },
      { slug: "vue-formatter", when: "A Vue single-file component needs its template, script and styles formatted the way Prettier does in your project." },
      { slug: "angular-formatter", when: "An Angular component template has cramped bindings, pipes or @if and @for blocks to tidy." },
      { slug: "lwc-formatter", when: "A Salesforce Lightning Web Component template needs indenting without quoting its {property} bindings." },
      { slug: "mdx-formatter", when: "A docs page or blog post in MDX mixes Markdown with JSX components and imports." },
      { slug: "flow-formatter", when: "A React Native or legacy codebase uses Flow types that TypeScript tools can't parse." },
      { slug: "handlebars-formatter", when: "An Ember, Express or email template in Handlebars has nested blocks that are hard to follow." },
      { slug: "php-formatter", when: "A Laravel controller, WordPress template or legacy PHP file has inconsistent braces, arrays and indentation." },
      { slug: "java-formatter", when: "Java pasted from a review, log or old project needs consistent formatting without opening an IDE." },
      { slug: "sql-formatter", when: "A long query from an ORM log or a report is on one line and you need to see its joins and conditions." },
      { slug: "html-validator", when: "A page renders oddly or fails an audit and you need to find unclosed tags, bad nesting or duplicate ids." },
      { slug: "html-viewer", when: "You want to see how an HTML snippet, email or saved page renders, safely and without creating a file." },
      { slug: "html-minify", when: "You want to shrink an HTML page or email template by removing comments and indentation." },
      { slug: "css-minify", when: "You need a compact stylesheet for production without a build step." },
      { slug: "view-source", when: "You want to beautify cramped HTML so you can read how a page or template is built." },
    ],
    faq: [
      {
        question: "What is the difference between formatting and minifying code?",
        answer:
          "Formatting adds consistent whitespace and line breaks for people; minifying removes everything a browser doesn't need, for speed. Keep formatted code in your repository and serve the minified build.",
      },
      {
        question: "Can minifying or formatting break my code?",
        answer:
          "Neither tool changes what the code does. The formatters refuse to touch code they can't parse, and the minifiers keep preformatted text, strings and script content. Test the minified page in a browser before deploying all the same.",
      },
      {
        question: "Why use an online formatter instead of my editor?",
        answer:
          "For snippets from logs, chat or documentation, or on a machine without your usual setup. For files in a project, a Prettier configuration in the repository keeps everyone's formatting identical automatically.",
      },
    ],
    guides: ["rest-api-design", "what-is-api", "api-testing-tools"],
  },

  codegen: {
    title: "JSON to Code – TypeScript, Go, Java, C#, Python, Kotlin, Swift, Rust and Dart",
    h1: "JSON to Code Generators",
    metaDescription:
      "Generate typed models from a JSON sample: TypeScript, Go, Java, C#, Python, Kotlin, Swift, Rust and Dart types, or a JSON Schema, with optional and nested fields.",
    intro: [
      "Every typed language needs a model before it can read JSON safely, and writing those models by hand for a large API response takes time and invites typos. These generators read one JSON sample and write the types for you, with nested objects as separate named types and arrays of objects reduced to a single item type.",
      "All of them share the same inference rules: fields missing from some array items become optional, values that are sometimes null become nullable, whole numbers and decimals merge into a floating-point type, and anything the sample can't settle is typed as unknown, any or Object rather than guessed. Each language then follows its own conventions, from Go initialisms and json tags to Jackson annotations, System.Text.Json attributes, snake_case dataclass fields, Swift CodingKeys and serde renames. The JSON Schema generator applies the same rules to produce a validation schema instead of code.",
    ],
    picks: [
      { slug: "json-to-typescript", when: "A frontend or Node.js project consumes an API and you want interfaces for autocompletion and compile-time checks." },
      { slug: "json-to-go", when: "A Go service decodes JSON with encoding/json and needs structs with matching tags." },
      { slug: "json-to-java", when: "A Java or Spring Boot application reads JSON with Jackson and you want compact records instead of hand-written POJOs." },
      { slug: "json-to-csharp", when: "A .NET or ASP.NET Core project deserializes JSON with System.Text.Json." },
      { slug: "json-to-python", when: "A Python script or service works with JSON and you want typed dataclasses instead of nested dictionaries." },
      { slug: "json-to-kotlin", when: "An Android or Ktor app decodes JSON with kotlinx.serialization and needs @Serializable data classes." },
      { slug: "json-to-swift", when: "An iOS or macOS app decodes JSON with JSONDecoder and you want Codable structs." },
      { slug: "json-to-rust", when: "A Rust program parses JSON with serde_json and needs structs that derive Deserialize." },
      { slug: "json-to-dart", when: "A Flutter app needs model classes with fromJson and toJson without a build_runner step." },
      { slug: "json-to-json-schema", when: "You need a schema to validate payloads, document an API in OpenAPI 3.1 or check data in CI." },
    ],
    faq: [
      {
        question: "How accurate are types generated from a single JSON sample?",
        answer:
          "As accurate as the sample. Use a real response with every field filled in, and an array with several items when lists vary. Fields typed unknown, any or Object show exactly where the sample didn't contain enough information.",
      },
      {
        question: "Is my JSON sent to a server to generate the code?",
        answer:
          "No. Parsing and code generation run in your browser, so API responses containing customer data or tokens stay on your machine.",
      },
      {
        question: "Can I generate types from a JSON Schema instead of a sample?",
        answer:
          "These tools infer types from example data. A schema describes rules that one example can't show, such as allowed values; to check data against a schema, use the JSON Schema Validator.",
      },
    ],
    guides: ["what-is-json", "json-schema-basics", "rest-api-design"],
  },

  yaml: {
    title: "YAML Tools – Format, Validate and Convert YAML Online",
    h1: "YAML Tools",
    metaDescription:
      "Format and validate YAML online: catch bad indentation, tabs and duplicate keys in Kubernetes, Docker Compose and CI files before they fail.",
    intro: [
      "YAML is the configuration language of Kubernetes, Docker Compose, GitHub Actions, GitLab CI, Ansible and countless app settings files. Its reliance on indentation makes it pleasant to read and easy to break, usually with an error that appears only at deploy time.",
      "The YAML formatter parses your file and reports the first syntax problem with its line and column, then rewrites valid YAML with consistent 2-space indentation, keeping comments and anchors. The validator goes further and lists every error in the file at once. To move data between YAML and JSON, use the two converters in the Converters category. None of these tools upload the file.",
    ],
    picks: [
      { slug: "yaml-formatter", when: "A manifest, Compose file or CI pipeline fails to load, or its indentation has become inconsistent after edits." },
      { slug: "yaml-validator", when: "A long file has more than one problem and you want the full list of errors, with duplicate keys and broken aliases, before you deploy." },
      { slug: "yaml-viewer", when: "A manifest or values file is deeply nested and you want to see which parent each key belongs to, with anchors resolved." },
    ],
    faq: [
      {
        question: "What are the most common YAML mistakes?",
        answer:
          "Inconsistent indentation, tabs instead of spaces, a missing space after a colon, unclosed quotes or brackets, and the same key written twice in one mapping. All of them are reported with a position.",
      },
      {
        question: "Is YAML a superset of JSON?",
        answer:
          "Since YAML 1.2, almost every JSON document is also valid YAML, so a YAML parser can read JSON. The reverse is not true: comments, anchors and indentation-based structure have no JSON equivalent.",
      },
      {
        question: "Why does yes or no sometimes turn into true or false?",
        answer:
          "Older YAML 1.1 loaders treat words like yes, no, on and off as booleans, which famously turned the country code NO into false. Quote such values, as in country: \"NO\", to keep them strings in every loader.",
      },
    ],
    guides: ["yaml-vs-json", "what-is-json", "common-json-errors"],
  },

  xml: {
    title: "XML Tools – Format, Minify and Validate XML Online",
    h1: "XML Tools",
    metaDescription:
      "Format XML with clean indentation, minify it for transport, and check that it is well-formed with line numbers for every error. Free and browser-based.",
    intro: [
      "XML is still everywhere: sitemaps, RSS and Atom feeds, SVG images, SOAP services, Android layouts and Maven or .NET project files. The XML tools make it readable, make it compact, and tell you exactly where a document breaks the rules.",
      "Every XML tool checks well-formedness first: matching tags, a single root element, quoted attributes and escaped ampersands. The validator goes further, checking entities, names and namespace prefixes and listing several problems at once. Errors name the tag and the line, so a typo in a 2,000-line file takes seconds to find.",
    ],
    picks: [
      { slug: "xml-formatter", when: "You have XML on one line or with messy indentation and want to read its structure." },
      { slug: "xml-minify", when: "You want to strip comments and indentation before sending or storing XML." },
      { slug: "xml-validator", when: "A parser rejects a feed, sitemap or SOAP message and you need every reason, including entities and namespace prefixes." },
      { slug: "xml-viewer", when: "A large XML document is hard to follow as text and you want to browse its elements and attributes as an expandable tree." },
    ],
    faq: [
      {
        question: "What does well-formed XML mean?",
        answer:
          "It means the document follows XML's syntax rules: one root element, every tag closed and properly nested, attribute values in quotes, and & and < escaped in text. A parser must reject any document that breaks them.",
      },
      {
        question: "Is well-formed the same as valid?",
        answer:
          "No. Valid XML is well-formed and also matches a schema (XSD) or DTD that defines which elements are allowed. These tools check well-formedness only.",
      },
      {
        question: "Can I convert XML to JSON here?",
        answer:
          "Yes, the XML to JSON converter in the Converters category turns attributes into @keys and repeated elements into arrays.",
      },
    ],
    guides: ["what-is-api", "rest-vs-graphql", "what-is-json"],
  },
}

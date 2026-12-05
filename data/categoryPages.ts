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
    title: "JSON Tools – Format, Validate and Minify JSON Online",
    h1: "JSON Tools",
    metaDescription:
      "Free JSON tools that run in your browser: pretty-print JSON, find syntax errors by line and column, and minify JSON for APIs and config files. No upload.",
    intro: [
      "JSON is the format most APIs, config files and log pipelines use, and most problems with it fall into three jobs: reading it, finding what makes it invalid, and making it smaller. These three tools cover exactly those jobs, and the formatter and validator add a collapsible tree view for exploring large documents.",
      "Everything is parsed by JavaScript in your browser tab. API responses, tokens and customer records you paste are not sent to a server, which matters when the JSON comes from production.",
    ],
    picks: [
      { slug: "json-formatter", when: "You have a one-line API response or log entry and want to read it with indentation, or sort its keys." },
      { slug: "json-validator", when: "A parser rejects your JSON and you need the exact line, column and reason, such as a trailing comma or single quotes." },
      { slug: "json-minify", when: "You want the smallest valid JSON for a request body, an environment variable or a fixture file." },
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
    guides: ["what-is-json", "common-json-errors", "rest-api-design"],
  },

  converter: {
    title: "Data Converters – JSON, CSV and XML Online",
    h1: "JSON, CSV and XML Converters",
    metaDescription:
      "Convert JSON to CSV, CSV to JSON, JSON to XML and XML to JSON in your browser. Nested objects, quoted fields, attributes and repeated elements handled.",
    intro: [
      "Data rarely arrives in the format the next system wants: an API returns JSON but the report needs a spreadsheet, or a partner sends XML and your code speaks JSON. These converters move data between JSON, CSV and XML while keeping it intact.",
      "Each converter states its mapping rules on its page: nested JSON becomes dotted CSV columns, XML attributes become @keys, repeated XML elements become arrays. Because the rules are explicit, you can predict the output before you paste anything.",
    ],
    picks: [
      { slug: "json-to-csv", when: "You need an API response or export in Excel or Google Sheets, one row per object." },
      { slug: "csv-to-json", when: "You have a spreadsheet export and need an array of objects for code, fixtures or an import script." },
      { slug: "json-to-xml", when: "A legacy system, SOAP service or feed format requires XML and your data is in JSON." },
      { slug: "xml-to-json", when: "You received XML (a feed, a config or a SOAP response) and want to read or process it as JSON." },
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
    guides: ["what-is-json", "common-json-errors", "rest-vs-graphql"],
  },

  encoding: {
    title: "Encoding Tools – Base64, URL Encoding and HTML Entities",
    h1: "Encoding and Decoding Tools",
    metaDescription:
      "Encode and decode Base64, percent-encode URLs and escape HTML entities in your browser. UTF-8 and emoji safe, with clear errors for invalid input.",
    intro: [
      "Encoding changes how text is represented so it can travel safely through a channel that would otherwise break it: Base64 for binary data in text formats, percent-encoding for URLs, and HTML entities for text shown inside a web page. None of them is encryption, and each one is reversible.",
      "All of these tools treat text as UTF-8, so accented letters, non-Latin scripts and emoji survive both directions. When input can't be decoded, the error says why instead of returning garbled text.",
    ],
    picks: [
      { slug: "base64-encoder", when: "You need to put text or a credential in a data URI, an HTTP Basic header or a JSON field." },
      { slug: "base64-decoder", when: "You found a Base64 string in a token, a config or an email and want to see what it contains." },
      { slug: "url-encoder", when: "A query parameter contains spaces, &, = or non-ASCII characters and must be made safe for a URL." },
      { slug: "url-decoder", when: "A URL or log line is full of %20 and %C3%A9 sequences and you want the readable text." },
      { slug: "html-escape", when: "You want to show code or user text literally in a page, or turn &amp; and &eacute; back into characters." },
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
    guides: ["base64-encoding-explained", "url-encoding-explained", "authentication-in-apis"],
  },

  developer: {
    title: "Developer Utilities – UUIDs, JWT Decoding and Timestamps",
    h1: "Developer Utilities",
    metaDescription:
      "Generate UUID v4 identifiers, decode JWT headers and payloads, and convert Unix timestamps to dates. Small developer utilities that run in your browser.",
    intro: [
      "These are the small utilities that come up during API work and debugging: creating unique IDs for test data, checking what a login token actually contains, and translating the epoch numbers in logs and databases into dates.",
      "The JWT decoder only decodes; it never sends the token anywhere, which is important because a JWT is a credential. UUIDs come from the browser's cryptographically secure random generator.",
    ],
    picks: [
      { slug: "uuid-generator", when: "You need one or up to 1,000 random version 4 UUIDs for database rows, test fixtures or request IDs." },
      { slug: "jwt-decoder", when: "A request is rejected and you want to read a token's claims, such as exp, iss and aud, and see when it expires." },
      { slug: "timestamp-converter", when: "A log or database shows 1735689600 or 1735689600000 and you need the date in UTC and your time zone." },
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
    guides: ["jwt-explained", "uuid-versions-explained", "unix-timestamps-explained"],
  },

  text: {
    title: "Text Tools – Sort Lines and Count Words Online",
    h1: "Text Tools",
    metaDescription:
      "Sort lines from A to Z or Z to A, and count words, characters, sentences and paragraphs. Free, Unicode-aware text tools that keep your text in the browser.",
    intro: [
      "Text tools handle the everyday chores of working with plain text: putting a list in natural order and checking whether a description, post or commit message fits a length limit.",
      "Counting and sorting are Unicode-aware, so an emoji counts as one character and words in non-Latin scripts are counted correctly. The text you paste stays in your browser.",
    ],
    picks: [
      { slug: "text-sort", when: "You have a list of names, keys or file names to put in A–Z or Z–A order, with item2 before item10." },
      { slug: "word-counter", when: "You need word, character, sentence or paragraph counts, for example for a meta description or an essay limit." },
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
          "Yes, both work on any plain text, including lists of identifiers, CSV columns or lines from a log file.",
      },
    ],
    guides: ["what-is-api", "api-testing-tools", "error-handling-in-apis"],
  },

  formatter: {
    title: "Code Formatters – Beautify JS, TypeScript, CSS and More",
    h1: "Code Formatters and Minifiers",
    metaDescription:
      "Beautify JavaScript, TypeScript, CSS, SCSS, Markdown and GraphQL with Prettier, or minify HTML and CSS for production. Free, private, in your browser.",
    intro: [
      "Code is written to be read but shipped to be small. These tools go both ways: the formatters turn cramped or minified code into consistently indented source, and the minifiers strip comments and whitespace from HTML and CSS before deployment.",
      "The JavaScript, TypeScript, CSS, Markdown and GraphQL formatters run Prettier 3, the formatter most JavaScript projects use, so the output matches what your team's tooling produces. Each one parses the code first and reports syntax errors with a line and column.",
    ],
    picks: [
      { slug: "javascript-formatter", when: "You have minified, pasted or inconsistently indented JavaScript or JSX to read or clean up." },
      { slug: "typescript-formatter", when: "You want Prettier formatting for TypeScript or TSX without setting up a project." },
      { slug: "css-formatter", when: "A stylesheet, SCSS or LESS file is on one line or badly indented and you need to read or edit it." },
      { slug: "markdown-formatter", when: "A README or docs page has mixed list markers, ragged tables or inconsistent headings." },
      { slug: "graphql-formatter", when: "A GraphQL query copied from a network log or code is on one line and you want to see its structure." },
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

  yaml: {
    title: "YAML Tools – Format and Validate YAML Online",
    h1: "YAML Tools",
    metaDescription:
      "Format YAML and check its syntax online: catch bad indentation, tabs and duplicate keys in Kubernetes, Docker Compose and CI files before they fail.",
    intro: [
      "YAML is the configuration language of Kubernetes, Docker Compose, GitHub Actions, GitLab CI, Ansible and countless app settings files. Its reliance on indentation makes it pleasant to read and easy to break, usually with an error that appears only at deploy time.",
      "The YAML formatter parses your file and reports the first syntax problem with its line and column, then rewrites valid YAML with consistent 2-space indentation. Comments and anchors are kept, and the file never leaves your browser.",
    ],
    picks: [
      { slug: "yaml-formatter", when: "A manifest, Compose file or CI pipeline fails to load, or its indentation has become inconsistent after edits." },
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
    guides: ["what-is-json", "rest-api-design", "api-testing-tools"],
  },

  xml: {
    title: "XML Tools – Format, Minify and Check XML Online",
    h1: "XML Tools",
    metaDescription:
      "Format XML with clean indentation, minify it for transport, and check that it is well-formed with line numbers for every error. Free and browser-based.",
    intro: [
      "XML is still everywhere: sitemaps, RSS and Atom feeds, SVG images, SOAP services, Android layouts and Maven or .NET project files. The XML tools make it readable, make it compact, and tell you exactly where a document breaks the rules.",
      "Both tools check well-formedness first: matching tags, a single root element, quoted attributes and escaped ampersands. Errors name the tag and the line, so a typo in a 2,000-line file takes seconds to find.",
    ],
    picks: [
      { slug: "xml-formatter", when: "You have XML on one line or with messy indentation and want to read its structure." },
      { slug: "xml-minify", when: "You want to strip comments and indentation before sending or storing XML." },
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

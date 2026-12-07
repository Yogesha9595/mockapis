import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowLeftRight,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Binary,
  Boxes,
  Braces,
  CircleCheck,
  ClipboardCopy,
  Code2,
  FileCode,
  FileText,
  Globe,
  Lock,
  Quote,
  ScanSearch,
  Type,
  Upload,
  Wrench,
  Zap,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

import ToolSearch from "@/components/home/ToolSearch"
import { buttonVariants } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { liveToolLinks, toolCategories, categoryHref, type ToolLink } from "@/data/tools"
import { categoryPages } from "@/data/categoryPages"
import { getAllArticles } from "@/lib/blog/getAllArticles"
import { SITE_NAME, HOME_TITLE, SITE_DESCRIPTION, absoluteUrl, ownerRef, pageMetadata } from "@/lib/site"

/* ---------------- METADATA (title and description are defined once, in lib/site.ts) ---------------- */

export const metadata: Metadata = {
  ...pageMetadata({ title: HOME_TITLE, description: SITE_DESCRIPTION, path: "/" }),
  title: { absolute: HOME_TITLE }, // don't append the "| DevUtilities Lab" template to the homepage
}

/* ---------------- CONTENT CHOICES ---------------- */

/** Hand-picked everyday tools. Any that stop working simply drop out (filtered by liveToolLinks). */
const FEATURED = [
  "json-formatter",
  "json-validator",
  "jwt-decoder",
  "base64-encoder",
  "url-encoder",
  "sql-formatter",
  "timestamp-converter",
  "json-to-csv",
]

/** Quick links under the search box */
const POPULAR = ["json-formatter", "jwt-decoder", "base64-decoder", "sql-formatter", "excel-to-json", "uuid-generator"]

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  json: Braces,
  converter: ArrowLeftRight,
  encoding: Binary,
  escape: Quote,
  developer: Wrench,
  text: Type,
  formatter: Code2,
  xml: FileCode,
  yaml: FileText,
  codegen: Boxes,
}

const FAQ = [
  {
    q: `Are the tools on ${SITE_NAME} free?`,
    a: "Yes. Every tool is free to use, with no account, no sign-up and no usage quota. Open a tool and paste your data.",
  },
  {
    q: "Is the data I paste uploaded to a server?",
    a: "No. Formatting, validation, conversion and decoding all run in JavaScript in your browser tab, so your JSON, tokens, SQL and spreadsheets stay on your device. Optional analytics record which tool was used, never what you entered.",
  },
  {
    q: "What can I do with these developer tools?",
    a: "Format and validate JSON, XML and YAML; convert between JSON, CSV, Excel, XML and YAML; encode and decode Base64 and URLs; decode JWTs; generate UUIDs and hashes; convert Unix timestamps; test regular expressions; format code such as JavaScript, TypeScript, SQL, PHP and Java; compile SCSS and LESS; and generate TypeScript, Go, Java and other types from JSON.",
  },
  {
    q: "How are these tools different from other online formatters?",
    a: "They are built on the same open-source engines many projects use in their build, such as Prettier 3, Dart Sass and Less.js, so the output matches your tooling. Errors are reported with a line and column, and nothing you paste leaves the browser.",
  },
  {
    q: "Do the tools work on a phone or tablet?",
    a: "Yes. Every tool page adapts to small screens, supports file upload where it makes sense, and offers copy and download buttons for the result.",
  },
]

const sectionTitle = "text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
const sectionLead = "mt-2 max-w-2xl text-muted sm:text-lg"
const eyebrow = "text-sm font-semibold uppercase tracking-wider text-primary"
const inlineLink = "font-medium text-primary underline-offset-2 hover:underline"

/* ---------------- PIECES ---------------- */

function ToolCard({ tool }: { tool: ToolLink }) {
  const Icon = CATEGORY_ICONS[tool.category] ?? Wrench
  return (
    <Link href={tool.href} className="group block h-full rounded-container">
      <Card interactive className="flex h-full flex-col max-sm:p-4">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-control bg-primary/10 text-primary sm:h-10 sm:w-10">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <h3 className="mt-3 text-sm font-semibold leading-snug text-foreground group-hover:text-primary sm:mt-4 sm:text-base">{tool.name}</h3>
        <p className="mt-1 hidden flex-1 text-sm leading-relaxed text-muted sm:block">{tool.description}</p>
        <span className="mt-4 hidden items-center gap-1 text-sm font-medium text-primary sm:inline-flex">
          Open tool <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </Card>
    </Link>
  )
}

/** A static picture of the JSON Formatter at work (decorative; no script) */
function HeroPreview() {
  const k = "text-info"
  const s = "text-success"
  const n = "text-warning"
  return (
    <div aria-hidden="true" className="relative">
      <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-primary/10 blur-2xl" />
      <div className="overflow-hidden rounded-container border border-border bg-card shadow-raised">
        <div className="flex items-center gap-2 border-b border-border bg-surface px-4 py-3">
          <span className="h-3 w-3 rounded-full bg-danger/70" />
          <span className="h-3 w-3 rounded-full bg-warning/70" />
          <span className="h-3 w-3 rounded-full bg-success/70" />
          <span className="ml-3 truncate text-xs font-medium text-muted">JSON Formatter</span>
          <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-success-border bg-success-bg px-2 py-0.5 text-[11px] font-medium text-success">
            <Lock className="h-3 w-3" /> Runs locally
          </span>
        </div>
        <div className="space-y-4 p-4 font-mono text-[13px] leading-6">
          <div>
            <p className="mb-1 font-sans text-xs font-medium text-muted">Input</p>
            <p className="truncate rounded-control bg-surface px-3 py-2 text-muted">
              {'{"id":1042,"user":"Zoë","roles":["admin","dev"],"active":true}'}
            </p>
          </div>
          <div>
            <p className="mb-1 font-sans text-xs font-medium text-muted">Formatted</p>
            <pre className="overflow-hidden rounded-control bg-surface px-3 py-2 text-foreground">
              {"{\n  "}
              <span className={k}>&quot;id&quot;</span>: <span className={n}>1042</span>
              {",\n  "}
              <span className={k}>&quot;user&quot;</span>: <span className={s}>&quot;Zoë&quot;</span>
              {",\n  "}
              <span className={k}>&quot;roles&quot;</span>: [<span className={s}>&quot;admin&quot;</span>, <span className={s}>&quot;dev&quot;</span>]
              {",\n  "}
              <span className={k}>&quot;active&quot;</span>: <span className={n}>true</span>
              {"\n}"}
            </pre>
          </div>
          <p className="flex items-center gap-2 font-sans text-sm text-success">
            <CircleCheck className="h-4 w-4" /> Valid JSON · 6 lines · 0 bytes uploaded
          </p>
        </div>
      </div>
    </div>
  )
}

/** A directory tile: on phones a compact card that opens `href`; from sm up it also lists links */
function DirectoryTile({
  icon: Icon,
  title,
  href,
  subtitle,
  links,
  more,
}: {
  icon: LucideIcon
  title: string
  href: string
  subtitle: string
  links: { href: string; label: string }[]
  more: string
}) {
  return (
    <Card className="relative flex h-full flex-col max-sm:p-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-primary/10 text-primary">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="font-semibold text-foreground">
            {/* On phones the whole tile opens the page (the link's ::after covers the card) */}
            <Link href={href} className="hover:text-primary max-sm:after:absolute max-sm:after:inset-0">{title}</Link>
          </h3>
          <p className="text-xs font-medium text-muted">{subtitle}</p>
        </div>
      </div>
      <ul className="mt-4 hidden flex-1 space-y-1 sm:block">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="group/link -mx-2 flex items-center justify-between gap-2 rounded-control px-2 py-1.5 text-sm text-foreground hover:bg-surface hover:text-primary">
              <span className="truncate">{l.label}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover/link:opacity-100" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <Link href={href} className={`mt-3 hidden text-sm sm:inline ${inlineLink}`}>{more}</Link>
    </Card>
  )
}

/* ---------------- PAGE ---------------- */

export default function Home() {
  const live = liveToolLinks()
  const bySlug = (slug: string) => live.find((t) => t.slug === slug)
  const featured = FEATURED.map(bySlug).filter((t) => t !== undefined)
  const popular = POPULAR.map(bySlug).filter((t) => t !== undefined)
  const categories = toolCategories
    .map((c) => {
      const tools = live.filter((t) => t.category === c.id)
      // The category page's curated picks first, then any other tool in the category
      const picks = (categoryPages[c.id]?.picks ?? []).map((p) => tools.find((t) => t.slug === p.slug)).filter((t) => t !== undefined)
      const top = [...picks, ...tools].filter((t, i, all) => all.indexOf(t) === i).slice(0, 4)
      return { ...c, count: tools.length, top, href: categoryHref(c.id) }
    })
    .filter((c) => c.count > 0)
  const allGuides = getAllArticles()
  const latestGuides = [...allGuides].sort((a, b) => b.date.localeCompare(a.date))
  const guides = latestGuides.slice(0, 3)

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: absoluteUrl("/"),
      description: SITE_DESCRIPTION,
      inLanguage: "en",
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: SITE_NAME,
      url: absoluteUrl("/"),
      logo: absoluteUrl("/icon-512.png"),
      sameAs: ["https://github.com/devutilitieslab", "https://t.me/devutilities_lab"],
      founder: ownerRef,
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Popular developer tools",
      itemListElement: featured.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, url: absoluteUrl(t.href) })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ]

  return (
    <div className="space-y-20 sm:space-y-28">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* ---------------- HERO ---------------- */}
      <section aria-labelledby="hero-title" className="relative isolate -mt-6 pb-12 pt-12 sm:pb-16 sm:pt-20 lg:pt-24">
        {/* Full-bleed backdrop: the content stays aligned with the page, only the background spans the window */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden border-b border-border bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--primary)_7%,var(--background)),var(--background))]">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:56px_56px] opacity-70 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]" />
          <div className="absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-primary/15 blur-3xl" />
          <div className="absolute -right-32 top-1/3 h-[28rem] w-[28rem] rounded-full bg-info/10 blur-3xl" />
        </div>
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border border-success-border bg-success-bg/80 px-3 py-1 text-xs font-medium text-success backdrop-blur">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              {live.length} free tools · nothing leaves your browser
            </p>
            <h1 id="hero-title" className="mt-6 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl lg:leading-[1.05]">
              Developer tools that{" "}
              <span className="bg-gradient-to-r from-primary to-info bg-clip-text text-transparent">run in your browser</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
              Format and validate JSON, convert between JSON, CSV, Excel, XML and YAML, decode JWTs, encode Base64 and
              URLs, and format code. Free, fast and private: your data never leaves your device.
            </p>

            <div className="mt-8 max-w-xl rounded-container shadow-raised">
              <ToolSearch tools={live} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted">Popular:</span>
              {popular.map((t) => (
                <Link
                  key={t.slug}
                  href={t.href}
                  className="rounded-full border border-border bg-card/80 px-3 py-1 text-sm text-foreground backdrop-blur transition-colors hover:border-primary hover:text-primary"
                >
                  {t.name.replace(/ (Online|Tool|Converter|& Beautifier|& Validator)$/u, "")}
                </Link>
              ))}
            </div>

            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              {["No sign-up", "No uploads", "No usage limits"].map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <CircleCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="hidden min-w-0 md:block">
            <HeroPreview />
          </div>
        </div>

        <dl className="mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-container border border-border bg-border shadow-card sm:grid-cols-4">
          {[
            [String(live.length), "free tools"],
            [String(categories.length), "categories"],
            [String(allGuides.length), "in-depth guides"],
            ["0 bytes", "uploaded"],
          ].map(([value, label]) => (
            <div key={label} className="bg-card px-5 py-4">
              <dt className="sr-only">{label}</dt>
              <dd className="text-2xl font-semibold tracking-tight text-foreground">{value}</dd>
              <dd className="text-sm text-muted">{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ---------------- POPULAR TOOLS ---------------- */}
      <section aria-labelledby="featured-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={eyebrow}>Most used</p>
            <h2 id="featured-title" className={`mt-2 ${sectionTitle}`}>Popular developer tools</h2>
            <p className={sectionLead}>The utilities developers reach for every day, one click away.</p>
          </div>
          <Link href="/tools" className={buttonVariants({ variant: "secondary" })}>
            All {live.length} tools
          </Link>
        </div>
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {featured.map((tool) => (
            <li key={tool.slug}>
              <ToolCard tool={tool} />
            </li>
          ))}
        </ul>
      </section>

      {/* ---------------- CATEGORIES ---------------- */}
      <section aria-labelledby="categories-title">
        <p className={eyebrow}>Browse</p>
        <h2 id="categories-title" className={`mt-2 ${sectionTitle}`}>Tools by category</h2>
        <p className={sectionLead}>From JSON and data conversion to code formatting and type generation. Every tool listed here works today.</p>
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {categories.map((category) => (
            <li key={category.id}>
              <DirectoryTile
                icon={CATEGORY_ICONS[category.id] ?? Wrench}
                title={category.name}
                href={category.href ?? "/tools"}
                subtitle={`${category.count} ${category.count === 1 ? "tool" : "tools"}`}
                links={category.top.map((t) => ({ href: t.href, label: t.name }))}
                more={`View all ${category.count} →`}
              />
            </li>
          ))}
          <li>
            <DirectoryTile
              icon={BookOpen}
              title="Developer guides"
              href="/learn"
              subtitle={`${allGuides.length} in-depth guides`}
              links={latestGuides.slice(3, 7).map((a) => ({ href: `/learn/${a.slug}`, label: a.title }))}
              more={`All ${allGuides.length} guides →`}
            />
          </li>
          <li>
            <DirectoryTile
              icon={Globe}
              title="HTTP status codes"
              href="/http-status-codes"
              subtitle="Every code, 100 to 511"
              links={[
                ["401", "401 Unauthorized"],
                ["403", "403 Forbidden"],
                ["429", "429 Too Many Requests"],
                ["502", "502 Bad Gateway"],
              ].map(([code, label]) => ({ href: `/http-status-codes#${code}`, label }))}
              more="Full reference →"
            />
          </li>
        </ul>
      </section>

      {/* ---------------- WHY ---------------- */}
      <section aria-labelledby="why-title" className="rounded-[1.25rem] border border-border bg-card p-6 shadow-card sm:p-10">
        <p className={eyebrow}>Why {SITE_NAME}</p>
        <h2 id="why-title" className={`mt-2 ${sectionTitle}`}>Built for developers who care about their data</h2>
        <ul className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Lock,
              title: "Private by design",
              text: "Every tool runs in your browser tab. API responses, tokens and customer spreadsheets are never sent to a server.",
            },
            {
              icon: ScanSearch,
              title: "Errors you can act on",
              text: "Syntax errors point to the line and column, and every tool page lists the common errors with their causes and fixes.",
            },
            {
              icon: BadgeCheck,
              title: "Industry-standard engines",
              text: "Formatting with Prettier 3, Sass with Dart Sass, LESS with Less.js: the output matches what your build produces.",
            },
            {
              icon: Zap,
              title: "Free, fast, no sign-up",
              text: "No accounts, no quotas and no waiting for a server round trip. Open a tool and get the result instantly."
            },
          ].map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-semibold text-foreground">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section aria-labelledby="how-title">
        <p className={eyebrow}>How it works</p>
        <h2 id="how-title" className={`mt-2 ${sectionTitle}`}>From messy input to clean output in seconds</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            { icon: Upload, title: "Paste or upload", text: "Paste text, drop a file or load an example. Large files are read locally, never uploaded." },
            { icon: Zap, title: "Run it in your browser", text: "Format, validate, convert or decode with one click. The work happens on your own device." },
            { icon: ClipboardCopy, title: "Copy or download", text: "Copy the result, download it as a file, or keep working: your settings are remembered." },
          ].map(({ icon: Icon, title, text }, i) => (
            <li key={title}>
              <Card className="h-full">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{i + 1}</span>
                  <Icon className="h-5 w-5 text-muted" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-semibold text-foreground">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------------- GUIDES ---------------- */}
      {guides.length > 0 && (
        <section aria-labelledby="guides-title">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className={eyebrow}>Learn</p>
              <h2 id="guides-title" className={`mt-2 ${sectionTitle}`}>Latest developer guides</h2>
              <p className={sectionLead}>Practical, example-driven articles on APIs, JSON, encoding and security.</p>
            </div>
            <Link href="/learn" className={buttonVariants({ variant: "secondary" })}>
              All {allGuides.length} guides
            </Link>
          </div>
          <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {guides.map((article) => (
              <li key={article.slug}>
                <Link href={`/learn/${article.slug}`} className="group block h-full rounded-container">
                  <Card interactive className="flex h-full flex-col">
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">{article.category}</p>
                    <h3 className="mt-2 font-semibold leading-snug text-foreground group-hover:text-primary">{article.title}</h3>
                    {article.description && <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{article.description}</p>}
                    <p className="mt-4 text-xs text-muted">{article.readingTime}</p>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted">
            Also see the <Link href="/http-status-codes" className={inlineLink}>HTTP status codes reference</Link>, with
            every code from 100 to 511 explained.
          </p>
        </section>
      )}

      {/* ---------------- SEO CONTENT ---------------- */}
      <section aria-labelledby="seo-title" className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className={eyebrow}>Everyday tasks</p>
          <h2 id="seo-title" className={`mt-2 ${sectionTitle}`}>Developer utilities that respect your data</h2>
          <p className="mt-4 leading-relaxed text-muted">
            {SITE_NAME} is a collection of focused utilities for developers, testers and anyone who works with
            structured data. Each tool does one job, explains its errors clearly, and is listed only once it works.
          </p>
          <ul className="mt-6 space-y-3">
            {[
              "Processing happens in your browser tab, not on a server",
              "No account, no sign-up and no usage limits",
              "Errors show the line and column to fix",
              "Copy the result or download it as a file",
            ].map((item) => (
              <li key={item} className="flex gap-3 text-sm text-foreground">
                <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/tools" className={buttonVariants()}>Explore all tools</Link>
            <Link href="/about" className={buttonVariants({ variant: "secondary" })}>About {SITE_NAME}</Link>
          </div>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {[
            {
              icon: Braces,
              title: "Format and validate JSON",
              body: (
                <>
                  API responses are often minified onto a single line. The <Link href="/tools/json-formatter" className={inlineLink}>JSON formatter</Link>{" "}
                  indents them for reading, and the <Link href="/tools/json-validator" className={inlineLink}>JSON validator</Link> points to the exact
                  line and column of a syntax error, such as a trailing comma or an unquoted key.
                </>
              ),
            },
            {
              icon: Binary,
              title: "Base64 versus URL encoding",
              body: (
                <>
                  They solve different problems. <Link href="/tools/base64-encoder" className={inlineLink}>Base64</Link> turns any text into a safe set of
                  64 characters for embedding in JSON, headers or data URLs. <Link href="/tools/url-encoder" className={inlineLink}>URL encoding</Link>{" "}
                  escapes only the characters that have a special meaning in a URL, such as spaces, &amp; and =. Both
                  handle Unicode and emoji as UTF-8.
                </>
              ),
            },
            {
              icon: Lock,
              title: "Inspect tokens and timestamps",
              body: (
                <>
                  The <Link href="/tools/jwt-decoder" className={inlineLink}>JWT decoder</Link> shows a token&apos;s header, claims and expiry in readable
                  form. Decoding does not verify the signature; <Link href="/learn/decode-jwt" className={inlineLink}>how to decode a JWT</Link> explains
                  the difference. The <Link href="/tools/timestamp-converter" className={inlineLink}>Unix timestamp converter</Link> detects seconds or
                  milliseconds and shows UTC and your local time.
                </>
              ),
            },
            {
              icon: ArrowLeftRight,
              title: "Spreadsheets and code",
              body: (
                <>
                  Open an Excel file as JSON with <Link href="/tools/excel-to-json" className={inlineLink}>Excel to JSON</Link>, turn an API response into
                  a workbook with <Link href="/tools/json-to-excel" className={inlineLink}>JSON to Excel</Link>, or tidy a long query with the{" "}
                  <Link href="/tools/sql-formatter" className={inlineLink}>SQL formatter</Link>, without installing anything.
                </>
              ),
            },
          ].map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <Card className="h-full">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-semibold text-foreground">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------------- FAQ ---------------- */}
      <section aria-labelledby="home-faq-title" className="mx-auto max-w-3xl">
        <p className={`${eyebrow} text-center`}>FAQ</p>
        <h2 id="home-faq-title" className={`mt-2 text-center ${sectionTitle}`}>Frequently asked questions</h2>
        <div className="mt-8 divide-y divide-border rounded-container border border-border bg-card">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-5 py-4 sm:px-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-foreground [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="text-xl leading-none text-muted transition-transform group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-3 leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ---------------- CLOSING CTA ---------------- */}
      <section
        aria-labelledby="cta-title"
        className="relative overflow-hidden rounded-[1.25rem] border border-border bg-card px-6 py-12 text-center shadow-card sm:px-12 sm:py-16"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_16rem_at_50%_0%,color-mix(in_oklab,var(--primary)_14%,transparent),transparent)]"
        />
        <h2 id="cta-title" className={`relative ${sectionTitle}`}>Paste it, fix it, ship it</h2>
        <p className="relative mx-auto mt-3 max-w-xl text-muted sm:text-lg">
          {live.length} free tools that work in your browser, with no sign-up and nothing uploaded.
        </p>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/tools/json-formatter" className={buttonVariants({ size: "lg" })}>
            Open the JSON Formatter
          </Link>
          <Link href="/tools" className={buttonVariants({ variant: "secondary", size: "lg" })}>
            Browse all tools
          </Link>
        </div>
      </section>
    </div>
  )
}

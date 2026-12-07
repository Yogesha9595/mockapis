import Link from "next/link"
import { ArrowRight, Check, Info } from "lucide-react"

import Breadcrumb from "@/components/Breadcrumb"
import { ToolLayout } from "@/components/tools/ToolLayout"
import ToolWorkbench from "@/components/tools/ToolWorkbench"
import CompareWorkbench from "@/components/tools/CompareWorkbench"
import RegexWorkbench from "@/components/tools/RegexWorkbench"
import TableWorkbench from "@/components/tools/TableWorkbench"
import ImageWorkbench from "@/components/tools/ImageWorkbench"
import HtmlPreviewWorkbench from "@/components/tools/HtmlPreviewWorkbench"
import SpreadsheetWorkbench from "@/components/tools/SpreadsheetWorkbench"
import { Card } from "@/components/ui/Card"
import Badge from "@/components/ui/Badge"
import { liveToolLinks, toolCategories, categoryHref, type ToolLink } from "@/data/tools"
import type { ToolError, ToolExample, ToolPageContent } from "@/data/toolPages"
import { getToolDefinition } from "@/lib/tools/engine"
import { absoluteUrl, SITE_NAME } from "@/lib/site"
import { getAllArticles } from "@/lib/blog/getAllArticles"
import { categoryPages } from "@/data/categoryPages"

/* ==========================================================================
   Shared tool page template (server component).
   Only <ToolWorkbench> runs in the browser; everything else is static HTML.
   ========================================================================== */

type ToolPageProps = {
  slug: string
  category: string
  content: ToolPageContent
}

const sectionTitle = "text-lg font-semibold tracking-tight text-foreground sm:text-xl"

export default function ToolPage({ slug, category, content }: ToolPageProps) {
  const categoryInfo = toolCategories.find((c) => c.id === category)
  const catHref = categoryHref(category)
  const definition = getToolDefinition(slug)

  const appJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: content.h1,
    url: absoluteUrl(`/tools/${slug}`),
    description: content.metaDescription,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any (runs in the browser)",
    isAccessibleForFree: true,
    abstract: content.intro,
    inLanguage: "en",
    browserRequirements: "Requires JavaScript. Input is processed in the browser and never uploaded.",
    // What the page really offers: the tool's own actions (no invented ratings or reviews)
    ...(definition && { featureList: [definition.primary, ...(definition.extra ?? [])].map((a) => a.label) }),
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: absoluteUrl("/") },
    publisher: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") },
  }

  // The "How to use" steps as HowTo data, for answer engines that read step lists
  const howToJsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: `How to use the ${content.h1}`,
    step: content.howTo.map((text, i) => ({ "@type": "HowToStep", position: i + 1, text })),
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howToJsonLd) }} />

      <div className="mx-auto w-full max-w-6xl">
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "Tools", href: "/tools" },
            ...(categoryInfo ? [{ label: categoryInfo.name, href: catHref ?? undefined }] : []),
            { label: content.h1 },
          ]}
        />
      </div>

      <ToolLayout
        title={content.h1}
        description={content.intro}
        badges={<Badge variant="success">Runs in your browser</Badge>}
      >
        {definition?.layout === "regex" ? (
          <RegexWorkbench slug={slug} trackUsage={content.trackUsage === true} />
        ) : definition?.layout === "table" ? (
          <TableWorkbench slug={slug} trackUsage={content.trackUsage === true} />
        ) : definition?.layout === "image" ? (
          <ImageWorkbench slug={slug} trackUsage={content.trackUsage === true} />
        ) : definition?.layout === "spreadsheet" ? (
          <SpreadsheetWorkbench slug={slug} trackUsage={content.trackUsage === true} />
        ) : definition?.layout === "preview" ? (
          <HtmlPreviewWorkbench slug={slug} trackUsage={content.trackUsage === true} />
        ) : definition?.second ? (
          <CompareWorkbench slug={slug} trackUsage={content.trackUsage === true} />
        ) : (
          <ToolWorkbench
            slug={slug}
            trackUsage={content.trackUsage === true}
            // Prerendered in the editors until Monaco loads: a plain run of the primary action
            example={content.examples.find((e) => !e.error && !e.action && !e.options)}
          />
        )}

        {/* ---------------- CONTENT BELOW THE TOOL ---------------- */}
        {/* grid-cols-1 = minmax(0,1fr): without it the implicit column grows to the widest example line on phones */}
        <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0 space-y-12">
            {content.about && <About paragraphs={content.about} />}
            <HowToUse steps={content.howTo} />
            {definition && (
              <Examples
                examples={content.examples}
                inputLabel={definition.inputLabel}
                secondLabel={definition.second?.label}
                outputLabel={definition.outputLabel}
              />
            )}
            <CommonErrors errors={content.errors} />
            <FormatsAndLimits formats={content.formats} limitations={content.limitations} />
            <Faq items={content.faq} />
          </div>

          <aside aria-labelledby="related-title" className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            <RelatedTools slug={slug} category={category} preferred={content.related} />
            <RelatedGuides slug={slug} category={category} />
          </aside>
        </div>

      </ToolLayout>
    </>
  )
}

/* ---------------- SECTIONS ---------------- */

/** Guides whose frontmatter lists this tool; the ones that name it first come first */
/** Guides that list this tool in their frontmatter first, then the guides its category page recommends. */
function RelatedGuides({ slug, category }: { slug: string; category: string }) {
  const all = getAllArticles()
  const tagged = all
    .filter((a) => a.tools.includes(slug))
    .sort((a, b) => a.tools.indexOf(slug) - b.tools.indexOf(slug) || a.title.localeCompare(b.title))
  const fromCategory = (categoryPages[category]?.guides ?? [])
    .map((g) => all.find((a) => a.slug === g))
    .filter((a): a is (typeof all)[number] => a !== undefined)
  const guides = [...tagged, ...fromCategory].filter((a, i, list) => list.indexOf(a) === i).slice(0, 3)
  if (guides.length === 0) return null
  return (
    <Card>
      <h2 className="text-base font-semibold text-foreground">Guides</h2>
      <ul className="mt-3 space-y-1">
        {guides.map((g) => (
          <li key={g.slug}>
            <Link href={`/learn/${g.slug}`} className="group -mx-2 block rounded-control px-2 py-2 hover:bg-surface">
              <span className="block text-sm font-medium text-foreground group-hover:text-primary">{g.title}</span>
              <span className="block text-xs text-muted">{g.readingTime}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/learn" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">All guides →</Link>
    </Card>
  )
}

function About({ paragraphs }: { paragraphs: string[] }) {
  return (
    <section aria-labelledby="about-title">
      <h2 id="about-title" className={sectionTitle}>What this tool does</h2>
      <div className="mt-4 space-y-3">
        {paragraphs.map((p) => (
          <p key={p} className="leading-relaxed text-muted">{p}</p>
        ))}
      </div>
    </section>
  )
}

function HowToUse({ steps }: { steps: string[] }) {
  return (
    <section aria-labelledby="howto-title">
      <h2 id="howto-title" className={sectionTitle}>How to use</h2>
      <ol className="mt-4 space-y-3">
        {steps.map((step, i) => (
          <li key={i} className="flex gap-3">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface text-xs font-semibold text-foreground"
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <span className="leading-relaxed text-muted">{step}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function FormatsAndLimits({ formats, limitations }: { formats: string[]; limitations: string[] }) {
  return (
    <section aria-labelledby="formats-title" className="grid gap-6 md:grid-cols-2">
      <div>
        <h2 id="formats-title" className={sectionTitle}>Supported formats</h2>
        <ul className="mt-4 space-y-2.5">
          {formats.map((f, i) => (
            <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-muted">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h2 className={sectionTitle}>Limitations</h2>
        <ul className="mt-4 space-y-2.5">
          {limitations.map((l, i) => (
            <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <span>{l}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Examples({
  examples,
  inputLabel,
  secondLabel,
  outputLabel,
}: {
  examples: ToolExample[]
  inputLabel: string
  /** Compare tools: label of the second input */
  secondLabel?: string
  outputLabel: string
}) {
  const pre = "max-h-72 overflow-auto rounded-control border border-border bg-surface p-3 font-mono text-xs leading-relaxed text-foreground sm:text-sm"
  return (
    <section aria-labelledby="examples-title">
      <h2 id="examples-title" className={sectionTitle}>Worked examples</h2>
      <div className="mt-4 space-y-8">
        {examples.map((ex) => (
          <article key={ex.title} className="min-w-0">
            <h3 className="font-semibold text-foreground">{ex.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted">{ex.note}</p>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <figure className="min-w-0">
                <figcaption className="mb-1.5 text-sm font-medium text-foreground">
                  {inputLabel}
                  {ex.action && <span className="font-normal text-muted"> · {ex.action}</span>}
                </figcaption>
                <pre className={pre} tabIndex={0}><code>{ex.input}</code></pre>
              </figure>
              {ex.input2 !== undefined && (
                <figure className="min-w-0">
                  <figcaption className="mb-1.5 text-sm font-medium text-foreground">{secondLabel}</figcaption>
                  <pre className={pre} tabIndex={0}><code>{ex.input2}</code></pre>
                </figure>
              )}
              <figure className={ex.input2 !== undefined ? "min-w-0 md:col-span-2" : "min-w-0"}>
                <figcaption className="mb-1.5 text-sm font-medium text-foreground">{ex.error ? "Error message" : outputLabel}</figcaption>
                <pre className={pre} tabIndex={0}><code>{ex.output}</code></pre>
              </figure>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function CommonErrors({ errors }: { errors: ToolError[] }) {
  return (
    <section aria-labelledby="errors-title">
      <h2 id="errors-title" className={sectionTitle}>Common errors</h2>
      <dl className="mt-4 space-y-5">
        {errors.map((e) => (
          <div key={e.message} className="min-w-0">
            <dt className="break-words font-mono text-sm text-foreground">{e.message}</dt>
            <dd className="mt-1.5 space-y-1 text-sm leading-relaxed text-muted">
              <p>{e.cause}</p>
              <p>{e.fix}</p>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Faq({ items }: { items: { question: string; answer: string }[] }) {
  // Structured data mirrors exactly the visible questions and answers
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
  }
  return (
    <section aria-labelledby="faq-title">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <h2 id="faq-title" className={sectionTitle}>Frequently asked questions</h2>
      <div className="mt-4 divide-y divide-border rounded-container border border-border bg-card">
        {items.map((f, i) => (
          <details key={i} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium text-foreground marker:hidden hover:bg-surface [&::-webkit-details-marker]:hidden">
              <h3 className="text-base font-medium">{f.question}</h3>
              <span className="text-muted transition-transform group-open:rotate-45" aria-hidden="true">+</span>
            </summary>
            <p className="px-4 pb-4 text-sm leading-relaxed text-muted">{f.answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

function RelatedTools({ slug, category, preferred = [] }: { slug: string; category: string; preferred?: string[] }) {
  const live = liveToolLinks().filter((t) => t.slug !== slug)
  // Order: tools this page recommends, then same category, then anything else
  const ordered: ToolLink[] = [
    ...preferred.map((s) => live.find((t) => t.slug === s)).filter((t): t is ToolLink => t !== undefined),
    ...live.filter((t) => t.category === category),
    ...live,
  ]
  const related = ordered.filter((t, i) => ordered.findIndex((x) => x.slug === t.slug) === i).slice(0, 6)

  return (
    <Card>
      <h2 id="related-title" className="text-base font-semibold text-foreground">Related tools</h2>
      <ul className="mt-3 space-y-1">
        {related.map((t) => (
          <li key={t.slug}>
            <Link href={t.href} className="group -mx-2 flex items-center justify-between gap-2 rounded-control px-2 py-2 hover:bg-surface">
              <span className="min-w-0">
                <span className="block text-sm font-medium text-foreground group-hover:text-primary">{t.name}</span>
                <span className="block truncate text-xs text-muted">{t.description}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/tools" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">All tools →</Link>
    </Card>
  )
}

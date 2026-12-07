import { notFound } from "next/navigation"
import fs from "fs"
import path from "path"
import { compileMDX } from "next-mdx-remote/rsc"
import type { Metadata } from "next"
import Link from "next/link"
import { SITE_NAME, absoluteUrl, ownerRef, pageMetadata } from "@/lib/site"
import { getAllArticles, type Article } from "@/lib/blog/getAllArticles"
import { extractHeadings } from "@/lib/blog/content"
import { ArticleMeta, AuthorBox } from "@/components/blog/ArticleMeta"
import { createMdxComponents } from "@/components/blog/mdx"
import AdSlot from "@/components/ads/AdSlot"
import { ARTICLE_ADS, adPreviewEnabled, articleAdPositions } from "@/lib/ads"
import { liveToolLinks } from "@/data/tools"

/* ✅ Prerendered at build time (static export); unknown slugs are a real 404 */
export const dynamicParams = false

/* ---------------- TYPES ---------------- */
type Params = {
  params: Promise<{
    slug: string
  }>
}

/* Slugs map directly to file names, so only allow safe characters */
const SLUG_PATTERN = /^[a-z0-9-]+$/

function articlePath(slug: string): string | null {
  if (!SLUG_PATTERN.test(slug)) return null
  return path.join(process.cwd(), "content/learn", `${slug}.mdx`)
}

function findArticle(slug: string): Article | undefined {
  return getAllArticles().find((a) => a.slug === slug)
}

/* Featured image made by scripts/guide-images.mjs (1200×630); falls back to the site image */
function featuredImage(slug: string): string {
  const own = `/learn/${slug}/og.png`
  return fs.existsSync(path.join(process.cwd(), "public", own)) ? own : "/og-image.png"
}

/* ---------------- STATIC PARAMS ---------------- */
/* Every article in content/learn becomes a static page */
export async function generateStaticParams() {
  return getAllArticles().map((article) => ({ slug: article.slug }))
}

/* ---------------- METADATA ---------------- */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const article = findArticle(slug)
  if (!article) return {}

  return pageMetadata({
    title: article.title,
    description: article.description,
    path: `/learn/${slug}`,
    ogType: "article",
    article: { publishedTime: article.date, modifiedTime: article.updated, section: article.category },
    image: { url: featuredImage(slug), alt: article.title, width: 1200, height: 630 },
  })
}

/* ---------------- RELATED ---------------- */
/** Up to 3 other guides: same category first, then those sharing a linked tool, then the newest. */
function relatedArticles(current: Article, all: Article[]): Article[] {
  const score = (a: Article) =>
    (a.category === current.category ? 2 : 0) + (a.tools.some((t) => current.tools.includes(t)) ? 1 : 0)
  return all
    .filter((a) => a.slug !== current.slug)
    .sort((a, b) => score(b) - score(a) || b.updated.localeCompare(a.updated))
    .slice(0, 3)
}

/* ---------------- PAGE ---------------- */
export default async function ArticlePage({ params }: Params) {
  const { slug } = await params

  const filePath = articlePath(slug)
  const article = findArticle(slug)
  if (!filePath || !article || !fs.existsSync(filePath)) return notFound()

  let source = ""
  let content: React.ReactElement
  let headings: { text: string; id: string }[] = []
  const adPreview = adPreviewEnabled()

  try {
    source = fs.readFileSync(filePath, "utf-8")
    headings = extractHeadings(source.replace(/^---[\s\S]*?\n---/, ""))

    const result = await compileMDX({
      source,
      options: { parseFrontmatter: true },
      // In-content ads go before chosen ## headings (rules in lib/ads.ts)
      components: createMdxComponents({ adBeforeHeadings: articleAdPositions(headings.map((h) => h.id)), adPreview }),
    })

    content = result.content
  } catch (error) {
    console.error("MDX compile error:", error)
    return notFound()
  }

  const faqs = article.faqs
  const tools = liveToolLinks().filter((t) => article.tools.includes(t.slug))
  const related = relatedArticles(article, getAllArticles())

  /* ---------------- FAQ SCHEMA ---------------- */
  // The same questions are shown on the page (Google requires FAQ markup to match visible content)
  const faqSchema =
    faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((faq) => ({
            "@type": "Question",
            name: faq.q,
            acceptedAnswer: { "@type": "Answer", text: faq.a },
          })),
        }
      : null

  /* ---------------- ARTICLE SCHEMA ---------------- */
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.description,
    image: absoluteUrl(featuredImage(slug)),
    author: ownerRef,
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: absoluteUrl("/"),
      logo: { "@type": "ImageObject", url: absoluteUrl("/icon-512.png") },
    },
    datePublished: article.date,
    dateModified: article.updated,
    articleSection: article.category,
    ...(article.keywords.length > 0 ? { keywords: article.keywords.join(", ") } : {}),
    inLanguage: "en",
    mainEntityOfPage: { "@type": "WebPage", "@id": absoluteUrl(`/learn/${slug}`) },
  }

  /* ---------------- BREADCRUMB SCHEMA ---------------- */
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
      { "@type": "ListItem", position: 2, name: "Guides", item: absoluteUrl("/learn") },
      { "@type": "ListItem", position: 3, name: article.title, item: absoluteUrl(`/learn/${slug}`) },
    ],
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-10 grid lg:grid-cols-[minmax(0,1fr)_260px] gap-10">

      {/* SCHEMA */}
      {[articleSchema, breadcrumbSchema, faqSchema]
        .filter(Boolean)
        .map((schema, i) => (
          <script
            key={i}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
          />
        ))}

      {/* MAIN */}
      <article className="max-w-3xl min-w-0">

        <nav aria-label="Breadcrumb" className="text-sm mb-6 text-muted">
          <Link href="/" className="hover:underline">Home</Link> /{" "}
          <Link href="/learn" className="hover:underline">Guides</Link> /{" "}
          <span className="text-foreground">{article.title}</span>
        </nav>

        <h1 className="text-3xl md:text-4xl font-bold mb-4 tracking-tight text-foreground">
          {article.title}
        </h1>

        <p className="text-lg text-muted mb-4">{article.description}</p>

        <ArticleMeta
          published={article.date}
          updated={article.updated}
          readingTime={article.readingTime}
          category={article.category}
        />

        <div className="prose max-w-none">
          {content}
        </div>

        {/* AD: end of article, before the FAQ (readers who finished the guide) */}
        <AdSlot {...ARTICLE_ADS.articleEnd} name="articleEnd" preview={adPreview} />

        {/* FAQ (visible; same entries as the FAQ schema) */}
        {faqs.length > 0 && (
          <section aria-labelledby="faq" className="mt-12">
            <h2 id="faq" className="text-2xl font-semibold text-foreground mb-4">Frequently asked questions</h2>
            <div className="divide-y divide-border rounded-xl border border-border bg-card">
              {faqs.map((faq) => (
                <details key={faq.q} className="group px-5 py-4">
                  <summary className="cursor-pointer list-none font-medium text-foreground flex justify-between gap-4">
                    <span>{faq.q}</span>
                    <span aria-hidden="true" className="text-muted group-open:rotate-45 transition-transform">+</span>
                  </summary>
                  <p className="mt-3 text-muted leading-relaxed">{faq.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        <AuthorBox />

        {/* TOOLS USED IN THIS GUIDE */}
        {tools.length > 0 && (
          <section aria-labelledby="tools" className="mt-12">
            <h2 id="tools" className="text-xl font-semibold text-foreground mb-4">Free tools for this guide</h2>
            <ul className="grid sm:grid-cols-2 gap-3">
              {tools.map((tool) => (
                <li key={tool.slug}>
                  <Link href={tool.href} className="block h-full rounded-xl border border-border bg-card p-4 hover:border-primary transition-colors">
                    <span className="block font-medium text-foreground">{tool.name}</span>
                    <span className="mt-1 block text-sm text-muted">{tool.description}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* RELATED GUIDES */}
        {related.length > 0 && (
          <section aria-labelledby="related" className="mt-12 border-t border-border pt-8">
            <h2 id="related" className="text-xl font-semibold text-foreground mb-4">Related guides</h2>
            <ul className="grid gap-3">
              {related.map((a) => (
                <li key={a.slug}>
                  <Link href={`/learn/${a.slug}`} className="block rounded-xl border border-border bg-card p-4 hover:border-primary transition-colors">
                    <span className="block font-medium text-foreground">{a.title}</span>
                    <span className="mt-1 block text-sm text-muted line-clamp-2">{a.description}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm">
              <Link href="/learn" className="text-primary hover:underline">All guides →</Link>
            </p>
          </section>
        )}

      </article>

      {/* TOC */}
      <aside className="hidden lg:block">
        {/* AD: sidebar, desktop only. Above the TOC and not sticky, so the sticky TOC never covers it */}
        <AdSlot {...ARTICLE_ADS.articleSidebar} name="articleSidebar" preview={adPreview} className="mt-0! mb-6" />

        {headings.length > 0 && (
          <nav aria-label="Table of contents" className="sticky top-20 border border-border rounded-xl p-5 bg-card">
            <h2 className="font-semibold mb-3 text-foreground">On this page</h2>
            <ul className="space-y-2 text-sm text-muted">
              {headings.map((h) => (
                <li key={h.id}>
                  <a href={`#${h.id}`} className="hover:text-foreground transition-colors">
                    {h.text}
                  </a>
                </li>
              ))}
              {faqs.length > 0 && (
                <li><a href="#faq" className="hover:text-foreground transition-colors">FAQ</a></li>
              )}
            </ul>
          </nav>
        )}
      </aside>

    </div>
  )
}

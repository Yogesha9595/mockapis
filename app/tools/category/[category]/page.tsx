import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight } from "lucide-react"
import Breadcrumb from "@/components/Breadcrumb"
import { tools, isLive, liveToolLinks } from "@/data/tools"
import { categoryPages } from "@/data/categoryPages"
import { getAllArticles } from "@/lib/blog/getAllArticles"
import { absoluteUrl, pageMetadata } from "@/lib/site"

export const dynamic = "force-static"

// Only categories with a live generic tool exist; anything else is a real 404
export const dynamicParams = false

type PageProps = {
  params: Promise<{ category: string }>
}

export async function generateStaticParams() {
  const categories = Array.from(new Set(tools.filter(isLive).map((tool) => tool.category)))
  return categories.map((category) => ({ category }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { category } = await params
  const page = categoryPages[category]
  if (!page) return {}
  return pageMetadata({ title: page.title, description: page.metaDescription, path: `/tools/category/${category}` })
}

const sectionTitle = "text-lg font-semibold tracking-tight text-foreground sm:text-xl"

export default async function CategoryPage({ params }: PageProps) {
  const { category } = await params
  const page = categoryPages[category]
  // Generic and standalone tools (e.g. View Source) in this category
  const categoryTools = liveToolLinks().filter((t) => t.category === category)
  if (!page || categoryTools.length === 0) notFound()

  const guides = getAllArticles().filter((a) => page.guides.includes(a.slug))
  const whenFor = (slug: string) => page.picks.find((p) => p.slug === slug)?.when

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: page.h1,
    description: page.metaDescription,
    url: absoluteUrl(`/tools/category/${category}`),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: categoryTools.map((t, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: t.name,
        url: absoluteUrl(t.href),
      })),
    },
  }
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faq.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />

      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Tools", href: "/tools" }, { label: page.h1 }]} />

      <header className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{page.h1}</h1>
        {page.intro.map((p, i) => (
          <p key={i} className="mt-4 leading-relaxed text-muted">
            {p}
          </p>
        ))}
      </header>

      {/* Tool cards: what each tool is for, answer-first */}
      <section aria-labelledby="tools-title" className="mt-10">
        <h2 id="tools-title" className={sectionTitle}>
          Which tool do you need?
        </h2>
        <ul className={`mt-5 grid gap-4 sm:grid-cols-2 ${categoryTools.length % 2 === 0 && categoryTools.length <= 4 ? "" : "lg:grid-cols-3"}`}>
          {categoryTools.map((t) => (
            <li key={t.slug}>
              <Link
                href={t.href}
                className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary"
              >
                <span className="font-semibold text-foreground">{t.name}</span>
                <span className="mt-1 text-sm text-muted">{t.description}</span>
                {whenFor(t.slug) && (
                  <span className="mt-3 text-sm leading-relaxed text-foreground">
                    <span className="font-medium">Use it when: </span>
                    {whenFor(t.slug)}
                  </span>
                )}
                <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium text-info">
                  Open the tool <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-14 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="faq-title">
          <h2 id="faq-title" className={sectionTitle}>
            Frequently asked questions
          </h2>
          <dl className="mt-5 space-y-5">
            {page.faq.map((f) => (
              <div key={f.question} className="rounded-xl border border-border bg-card p-5">
                <dt className="font-semibold text-foreground">{f.question}</dt>
                <dd className="mt-2 leading-relaxed text-muted">{f.answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        {guides.length > 0 && (
          <aside aria-labelledby="guides-title" className="lg:self-start">
            <h2 id="guides-title" className={sectionTitle}>
              Related guides
            </h2>
            <ul className="mt-5 space-y-3">
              {guides.map((g) => (
                <li key={g.slug}>
                  <Link href={`/learn/${g.slug}`} className="block rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary">
                    <span className="block font-medium text-foreground">{g.title}</span>
                    <span className="mt-1 block text-sm text-muted">{g.readingTime}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </div>
  )
}

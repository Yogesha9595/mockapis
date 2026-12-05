import type { Metadata } from "next"
import Link from "next/link"
import Breadcrumb from "@/components/Breadcrumb"
import { confusedPairs, statusClasses, statusFaq } from "@/data/httpStatusCodes"
import { pageMetadata } from "@/lib/site"

export const metadata: Metadata = pageMetadata({
  title: "HTTP Status Codes: Full List with Meanings",
  description:
    "Every common HTTP status code explained, from 100 to 511, with what it means and when an API should send it. Plus 401 vs 403, 400 vs 422 and redirect codes.",
  path: "/http-status-codes",
})

const sectionTitle = "text-xl font-semibold tracking-tight text-foreground sm:text-2xl"

export default function StatusCodesPage() {
  const total = statusClasses.reduce((n, c) => n + c.codes.length, 0)
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: statusFaq.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "HTTP Status Codes" }]} />

      <header className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">HTTP Status Codes Reference</h1>
        <p className="mt-4 leading-relaxed text-muted">
          An HTTP status code is the three-digit number a server sends with every response to say how a request went. This
          reference explains the {total} codes you are likely to meet, what each one means according to the HTTP
          specification, and when an API should send it.
        </p>
        <p className="mt-3 leading-relaxed text-muted">
          The first digit is the class: <strong className="text-foreground">1xx</strong> informational,{" "}
          <strong className="text-foreground">2xx</strong> success, <strong className="text-foreground">3xx</strong> redirection,{" "}
          <strong className="text-foreground">4xx</strong> a problem with the request, and{" "}
          <strong className="text-foreground">5xx</strong> a problem on the server.
        </p>
      </header>

      {/* Jump links */}
      <nav aria-label="Status code classes" className="mt-8 flex flex-wrap gap-2">
        {statusClasses.map((c) => (
          <a
            key={c.range}
            href={`#class-${c.range}`}
            className="rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-primary"
          >
            {c.range} {c.title}
          </a>
        ))}
        <a
          href="#commonly-confused"
          className="rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-primary"
        >
          Commonly confused codes
        </a>
      </nav>

      {statusClasses.map((c) => (
        <section key={c.range} id={`class-${c.range}`} aria-labelledby={`title-${c.range}`} className="mt-12 scroll-mt-24">
          <h2 id={`title-${c.range}`} className={sectionTitle}>
            {c.range} {c.title}
          </h2>
          <p className="mt-2 max-w-3xl leading-relaxed text-muted">{c.summary}</p>
          <div className="mt-5 space-y-3">
            {c.codes.map((s) => (
              <article key={s.code} id={String(s.code)} className="scroll-mt-24 rounded-xl border border-border bg-card p-5">
                <h3 className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-mono text-lg font-bold text-foreground">{s.code}</span>
                  <span className="font-semibold text-foreground">{s.name}</span>
                  {s.spec && <span className="text-xs text-muted">{s.spec}</span>}
                </h3>
                <p className="mt-2 leading-relaxed text-foreground">{s.meaning}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.use}</p>
              </article>
            ))}
          </div>
        </section>
      ))}

      <section id="commonly-confused" aria-labelledby="confused-title" className="mt-14 scroll-mt-24">
        <h2 id="confused-title" className={sectionTitle}>
          Commonly confused status codes
        </h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {confusedPairs.map((p) => (
            <div key={p.title} className="rounded-xl border border-info-border bg-info-bg p-5">
              <h3 className="font-semibold text-foreground">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-foreground">{p.answer}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="faq-title" className="mt-14">
        <h2 id="faq-title" className={sectionTitle}>
          Frequently asked questions
        </h2>
        <dl className="mt-5 space-y-4">
          {statusFaq.map((f) => (
            <div key={f.question} className="rounded-xl border border-border bg-card p-5">
              <dt className="font-semibold text-foreground">{f.question}</dt>
              <dd className="mt-2 leading-relaxed text-muted">{f.answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-14 rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold text-foreground">Go further</h2>
        <ul className="mt-3 space-y-2 text-muted">
          <li>
            <Link href="/learn/error-handling-in-apis" className="font-medium text-info hover:underline">
              API error handling best practices
            </Link>{" "}
            explains how to design error bodies and choose codes consistently.
          </li>
          <li>
            <Link href="/learn/rest-api-design" className="font-medium text-info hover:underline">
              REST API design best practices
            </Link>{" "}
            covers resource naming, methods and status codes together.
          </li>
          <li>
            Debugging a failing response? Paste it into the{" "}
            <Link href="/tools/json-validator" className="font-medium text-info hover:underline">
              JSON Validator
            </Link>{" "}
            or decode its token with the{" "}
            <Link href="/tools/jwt-decoder" className="font-medium text-info hover:underline">
              JWT Decoder
            </Link>
            .
          </li>
        </ul>
      </section>
    </div>
  )
}

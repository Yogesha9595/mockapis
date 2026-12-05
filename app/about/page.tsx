import type { Metadata } from "next"
import Link from "next/link"
import { pageMetadata, SITE_NAME } from "@/lib/site"
import { liveToolLinks, toolCategories } from "@/data/tools"
import { getAllArticles } from "@/lib/blog/getAllArticles"

/*
 * The owner chose to stay anonymous (2026-12-05): "Who runs DevUtilities Lab" stays generic.
 * Adding a named owner later would strengthen trust signals for readers and ad reviewers.
 */

export const metadata: Metadata = pageMetadata({
  title: "About DevUtilities Lab",
  description:
    "DevUtilities Lab makes free developer tools that run entirely in your browser, plus practical guides with tested examples. How we work, how we're funded, and how to reach us.",
  path: "/about",
})

const CONTACT_EMAIL = "hello@devutilitieslab.com"

const h2 = "text-xl font-semibold tracking-tight text-foreground"
const p = "leading-relaxed text-muted"
const link = "font-medium text-primary underline underline-offset-2 hover:text-primary-hover"

export default function AboutPage() {
  const tools = liveToolLinks()
  const guides = getAllArticles()
  const categories = toolCategories
    .map((c) => ({ ...c, tools: tools.filter((t) => t.category === c.id) }))
    .filter((c) => c.tools.length > 0)

  return (
    <article className="mx-auto max-w-3xl space-y-10 py-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">About {SITE_NAME}</h1>
        <p className="text-lg leading-relaxed text-muted">
          {SITE_NAME} is a collection of free, fast developer tools that run entirely in your browser, together with
          practical guides that explain the technology behind them.
        </p>
      </header>

      <section className="space-y-3" aria-labelledby="what">
        <h2 id="what" className={h2}>What you&apos;ll find here</h2>
        <p className={p}>
          We build small, focused utilities for everyday development work: formatting and validating JSON, encoding
          and decoding Base64 and URLs, inspecting JSON Web Tokens, generating UUIDs, converting Unix timestamps, and
          minifying HTML, CSS and XML. There are currently {tools.length} tools:
        </p>
        <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {categories.map((c) => (
            <li key={c.id}>
              <p className="font-medium text-foreground">{c.name}</p>
              <ul className="mt-1 space-y-1 text-sm">
                {c.tools.map((t) => (
                  <li key={t.slug}>
                    <Link href={t.href} className="text-muted hover:text-foreground">{t.name}</Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <p className={p}>
          Our <Link href="/learn" className={link}>guides</Link> ({guides.length} so far) cover the concepts developers
          run into while using these tools: how APIs work, REST design, authentication, JSON errors, encodings, tokens
          and timestamps. We also maintain an <Link href="/http-status-codes" className={link}>HTTP status code
          reference</Link>.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="privacy">
        <h2 id="privacy" className={h2}>Private by design</h2>
        <p className={p}>
          Every tool processes your input on your own device. The text you paste and the files you open are not
          uploaded to our servers, and we don&apos;t store them. That makes the tools safe to use with API responses,
          tokens and configuration files that contain sensitive data. There are no accounts and no sign-up. The details,
          including the analytics and advertising services the site uses, are in
          our <Link href="/privacy-policy" className={link}>privacy policy</Link>.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="editorial">
        <h2 id="editorial" className={h2}>How we write our guides</h2>
        {/* TODO-REVIEW (owner): confirm this describes how guides are produced and reviewed */}
        <ul className="list-disc space-y-2 pl-6 text-muted">
          <li>
            <span className="text-foreground">Tested examples.</span> Code samples, encoded values, error messages and
            timestamps are run and checked before they are published, and the error messages name the runtime they
            came from.
          </li>
          <li>
            <span className="text-foreground">Primary sources.</span> Where a standard defines the behaviour (RFCs for
            HTTP, JSON, Base64, URLs, JWTs and UUIDs), we follow the standard and name it.
          </li>
          <li>
            <span className="text-foreground">Dated and maintained.</span> Each guide shows when it was published or
            last updated, and we revise guides when standards or tools change.
          </li>
          <li>
            <span className="text-foreground">Limits stated plainly.</span> Tool pages list what each tool does not do,
            for example that the JWT decoder does not verify signatures.
          </li>
          <li>
            <span className="text-foreground">Corrections welcome.</span> If you find a mistake, email us and we&apos;ll
            fix it.
          </li>
        </ul>
      </section>

      <section className="space-y-3" aria-labelledby="funding">
        <h2 id="funding" className={h2}>How the site is funded</h2>
        <p className={p}>
          {SITE_NAME} is free to use and is supported by advertising served by Google AdSense. Advertisers do not
          influence which tools we build or what our guides say. We don&apos;t publish sponsored articles or paid
          reviews.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="who">
        <h2 id="who" className={h2}>Who runs {SITE_NAME}</h2>
        <p className={p}>
          {SITE_NAME} is an independent project built and maintained by developers for developers. Tool ideas and
          improvements come largely from feedback, so if there&apos;s a utility you&apos;d like to see, tell us.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="contact">
        <h2 id="contact" className={h2}>Contact</h2>
        <p className={p}>
          Email <a href={`mailto:${CONTACT_EMAIL}`} className={link}>{CONTACT_EMAIL}</a> or see
          the <Link href="/contact" className={link}>contact page</Link> for bug reports, feature requests and
          corrections.
        </p>
      </section>
    </article>
  )
}

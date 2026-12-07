import type { Metadata } from "next"
import Link from "next/link"
import { absoluteUrl, OWNER, OWNER_ID, pageMetadata, SITE_NAME } from "@/lib/site"
import { liveToolLinks, toolCategories } from "@/data/tools"
import { getAllArticles } from "@/lib/blog/getAllArticles"

export const metadata: Metadata = pageMetadata({
  title: "About Us",
  description:
    "Who runs DevUtilities Lab: Yogesh Athawale, a QA engineer in Mumbai. How the free in-browser tools and guides are made, checked and funded.",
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

  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": OWNER_ID,
    name: OWNER.name,
    jobTitle: OWNER.jobTitle,
    url: absoluteUrl("/about"),
    address: {
      "@type": "PostalAddress",
      addressLocality: OWNER.locality,
      addressRegion: OWNER.region,
      addressCountry: OWNER.country,
    },
    sameAs: [OWNER.github],
    worksFor: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") },
  }

  return (
    <article className="mx-auto max-w-3xl space-y-10 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">About {SITE_NAME}</h1>
        <p className="text-lg leading-relaxed text-muted">
          {SITE_NAME} is a collection of free, fast developer tools that run entirely in your browser, together with
          practical guides that explain the technology behind them.
        </p>
      </header>

      <section className="space-y-3" aria-labelledby="who">
        <h2 id="who" className={h2}>Who runs {SITE_NAME}</h2>
        <p className={p}>
          I&apos;m <span className="font-medium text-foreground">{OWNER.name}</span>, a software test engineer (QA) based
          in {OWNER.locality}, {OWNER.region}, India. I&apos;ve worked on capital-markets and lending software, and
          I&apos;m NISM-certified in equity derivatives.
        </p>
        <p className={p}>
          Testing that kind of software means I deal with JSON payloads, API responses, JWTs, Base64 strings and
          timestamps every day. Most online tools for this either upload what you paste or ask you to sign up, which
          isn&apos;t something I want to do with real tokens and customer data. So I built the tools I wanted: fast, free,
          and running entirely in the browser, with nothing uploaded and no account. If there&apos;s a tool you&apos;d
          like to see, <Link href="/contact" className={link}>tell me</Link>.
        </p>
      </section>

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
        <h2 id="editorial" className={h2}>Editorial policy</h2>
        <p className={p}>
          I review every guide on this site before it goes live, and I&apos;m responsible for what it says. Where a
          standard defines the behaviour, the guide is checked against it: RFC 8259 for JSON, RFC 7519 for JSON Web
          Tokens, RFC 4648 for Base64, RFC 3986 for URLs, RFC 9110 for HTTP and RFC 9562 for UUIDs. Code samples,
          encoded values and error messages are run before they are published, so what you read matches what the tools
          and runtimes really do. When a spec, a library or one of the tools changes, I update the guides that depend
          on it. If you spot a mistake, send it through the <Link href="/contact" className={link}>contact page</Link>
          {" "}and I&apos;ll correct it.
        </p>
        <ul className="list-disc space-y-2 pl-6 text-muted">
          <li>
            <span className="text-foreground">Dated.</span> Each guide shows when it was published or last updated.
          </li>
          <li>
            <span className="text-foreground">Limits stated plainly.</span> Tool pages list what each tool does not do,
            for example that the JWT decoder does not verify signatures.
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

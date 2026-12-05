import type { Metadata } from "next"
import Link from "next/link"
import { pageMetadata, SITE_NAME } from "@/lib/site"

/* DRAFT — TODO-REVIEW: legal review of the wording below. Facts checked against the code (2026-12-05). */

export const metadata: Metadata = pageMetadata({
  title: "Disclaimer",
  description:
    "DevUtilities Lab disclaimer: tools and guides are provided for general and educational use, results should be checked, and how advertising and external links work.",
  path: "/disclaimer",
})

const LAST_UPDATED = "5 December 2026"
const CONTACT_EMAIL = "hello@devutilitieslab.com"

const h2 = "text-xl font-semibold tracking-tight text-foreground"
const p = "leading-relaxed text-muted"
const link = "font-medium text-primary underline underline-offset-2 hover:text-primary-hover"

export default function Disclaimer() {
  return (
    <article className="mx-auto max-w-3xl space-y-10 py-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Disclaimer</h1>
        <p className="text-sm text-muted">Last updated: {LAST_UPDATED}</p>
      </header>

      <section className="space-y-3" aria-labelledby="general">
        <h2 id="general" className={h2}>General information</h2>
        <p className={p}>
          The tools, guides and reference pages on {SITE_NAME} are published in good faith for general information
          and educational purposes. We work to keep them accurate and up to date, but we make no guarantees about
          their completeness, reliability or accuracy, and anything you do based on them is at your own risk.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="tools">
        <h2 id="tools" className={h2}>Tool results</h2>
        <p className={p}>
          Our tools are meant to help with everyday development tasks. Check their output before you use it in
          production systems, configuration or data migrations. Some tools have deliberate limits that are stated on
          each tool page. For example, the JWT decoder shows a token&apos;s contents but does not verify its
          signature, so it can&apos;t tell you whether a token is genuine.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="advice">
        <h2 id="advice" className={h2}>Not professional advice</h2>
        <p className={p}>
          Our guides explain programming and web technologies, including security topics such as authentication and
          tokens. They are not a substitute for a professional security review, legal advice or advice tailored to your
          system. Standards, libraries and best practices change, so check the date shown on each guide and consult
          the official documentation for anything critical.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="ads">
        <h2 id="ads" className={h2}>Advertising</h2>
        <p className={p}>
          {SITE_NAME} is free and is supported by advertisements served by Google AdSense. Ads are selected by Google,
          not by us, and showing an ad does not mean we endorse the product or company. We don&apos;t publish sponsored
          content or paid reviews, and advertisers have no influence over our tools or guides. How Google uses cookies
          for advertising is explained in our <Link href="/privacy-policy" className={link}>privacy policy</Link>.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="links">
        <h2 id="links" className={h2}>External links</h2>
        <p className={p}>
          Our pages link to other websites, such as specifications, documentation and third-party tools. We
          don&apos;t control those websites and aren&apos;t responsible for their content, availability or privacy
          practices. Product names and trademarks mentioned in our guides belong to their owners and are used only to
          identify those products.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="corrections">
        <h2 id="corrections" className={h2}>Errors and corrections</h2>
        <p className={p}>
          If you spot an error, email <a href={`mailto:${CONTACT_EMAIL}`} className={link}>{CONTACT_EMAIL}</a> with the
          page address and we&apos;ll correct it. Use of the website is also governed by
          our <Link href="/terms" className={link}>terms of service</Link>.
        </p>
      </section>
    </article>
  )
}

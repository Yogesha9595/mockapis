import type { Metadata } from "next"
import Link from "next/link"
import { pageMetadata, SITE_NAME } from "@/lib/site"

/*
 * DRAFT — pending legal review. Open questions for the reviewer:
 *  - Governing law is kept generic by the owner's choice (2026-12-05) until a lawyer reviews it.
 *  - TODO-REVIEW: whether consumer-protection carve-outs are needed for the liability section in your jurisdiction.
 *  - Code snippets in the guides: free to reuse without attribution, no warranty (owner decision, 2026-12-05).
 * Facts about how the site works were checked against the code (2026-12-05).
 */

export const metadata: Metadata = pageMetadata({
  title: "Terms of Service",
  description:
    "The terms for using DevUtilities Lab: free browser-based developer tools and guides, acceptable use, intellectual property, advertising, and limits of liability.",
  path: "/terms",
})

const LAST_UPDATED = "5 December 2026"
const CONTACT_EMAIL = "hello@devutilitieslab.com"

const h2 = "text-xl font-semibold tracking-tight text-foreground"
const p = "leading-relaxed text-muted"
const link = "font-medium text-primary underline underline-offset-2 hover:text-primary-hover"

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-10 py-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Terms of Service</h1>
        <p className="text-sm text-muted">Last updated: {LAST_UPDATED}</p>
      </header>

      <p className={p}>
        These terms apply to your use of {SITE_NAME} at devutilitieslab.com (the &ldquo;website&rdquo;), including its
        tools and guides. By using the website you agree to them. If you don&apos;t agree, please don&apos;t use the
        website.
      </p>

      <section className="space-y-3" aria-labelledby="service">
        <h2 id="service" className={h2}>The service</h2>
        <p className={p}>
          {SITE_NAME} provides free developer tools (such as JSON formatting, Base64 and URL encoding, JWT decoding,
          UUID generation and timestamp conversion) and educational guides. The tools run in your browser: the input
          you provide is processed on your device and is not uploaded to our servers. No account is needed.
        </p>
        <p className={p}>
          We may add, change or remove tools and content, or suspend the website, at any time and without notice.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="use">
        <h2 id="use" className={h2}>Acceptable use</h2>
        <p className={p}>You agree not to:</p>
        <ul className="list-disc space-y-2 pl-6 text-muted">
          <li>use the website for anything unlawful, or to process data you have no right to use;</li>
          <li>attempt to disrupt, overload or gain unauthorised access to the website or its infrastructure;</li>
          <li>scrape or copy the website&apos;s content in bulk, or republish our guides as your own;</li>
          <li>
            generate fraudulent clicks or impressions on advertisements, or encourage others to do so;
          </li>
          <li>misrepresent your affiliation with {SITE_NAME}.</li>
        </ul>
      </section>

      <section className="space-y-3" aria-labelledby="your-content">
        <h2 id="your-content" className={h2}>Your input and output</h2>
        <p className={p}>
          You keep all rights to the text and files you use with the tools, and to the results. Because processing
          happens in your browser, we don&apos;t receive or store them. You are responsible for the data you choose to
          process, and for keeping share links private: a share link contains your input, and anyone with the link
          can read it. See the <Link href="/privacy-policy" className={link}>privacy policy</Link> for details.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="ip">
        <h2 id="ip" className={h2}>Intellectual property</h2>
        <p className={p}>
          The website&apos;s design, text, guides, diagrams and code are owned by {SITE_NAME} or its licensors and are
          protected by copyright. You may link to any page and quote short excerpts with attribution.
        </p>
        <p className={p}>
          You may use the code snippets shown in our guides in your own projects, commercial or not, without
          attribution. They are provided as-is, without warranty.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="third-party">
        <h2 id="third-party" className={h2}>Advertising and third-party services</h2>
        <p className={p}>
          The website shows advertisements served by Google AdSense and uses services such as Google Analytics,
          Cloudflare and the jsDelivr CDN, each under its own terms and privacy policy. Advertisements are not
          endorsements, and we are not responsible for advertisers&apos; products, services or websites. Links to other
          websites are provided for convenience; we don&apos;t control their content.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="warranty">
        <h2 id="warranty" className={h2}>No warranty</h2>
        {/* TODO-REVIEW */}
        <p className={p}>
          The website, tools and guides are provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without
          warranties of any kind, express or implied, including accuracy, fitness for a particular purpose and
          non-infringement. Tool results and guide content may contain errors. Check important results independently
          before relying on them, especially in production systems or for security decisions. See also
          our <Link href="/disclaimer" className={link}>disclaimer</Link>.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="liability">
        <h2 id="liability" className={h2}>Limitation of liability</h2>
        {/* TODO-REVIEW: consumer-law carve-outs */}
        <p className={p}>
          To the fullest extent permitted by law, {SITE_NAME} is not liable for any indirect, incidental, special or
          consequential damages, or for loss of data, profits or business, arising from your use of, or inability to
          use, the website. Nothing in these terms limits liability that cannot be limited by law.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="changes">
        <h2 id="changes" className={h2}>Changes to these terms</h2>
        <p className={p}>
          We may update these terms. The date at the top shows the latest version, and continuing to use the website
          after a change means you accept the updated terms.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="law">
        <h2 id="law" className={h2}>Governing law</h2>
        <p className={p}>
          These terms are governed by the laws of the jurisdiction where the operator of {SITE_NAME} is established,
          without regard to conflict-of-law rules.
        </p>
      </section>

      <section className="space-y-3" aria-labelledby="contact">
        <h2 id="contact" className={h2}>Contact</h2>
        <p className={p}>
          Questions about these terms: <a href={`mailto:${CONTACT_EMAIL}`} className={link}>{CONTACT_EMAIL}</a>.
        </p>
      </section>
    </article>
  )
}

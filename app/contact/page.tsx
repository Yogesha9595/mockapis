import type { Metadata } from "next"
import Link from "next/link"
import { pageMetadata, SITE_NAME } from "@/lib/site"

export const metadata: Metadata = pageMetadata({
  title: "Contact Us",
  description:
    "Contact the DevUtilities Lab team by email for bug reports, feature requests, corrections to our guides, privacy questions or feedback.",
  path: "/contact",
})

const CONTACT_EMAIL = "hello@devutilitieslab.com"

const TOPICS = [
  {
    title: "Bug reports",
    desc: "Tell us which tool, what you did and what you expected. Please don't send sensitive input; a small example that reproduces the problem is ideal.",
  },
  { title: "Feature requests", desc: "Suggest a new tool or an improvement to an existing one. Many of our tools started as requests." },
  { title: "Corrections", desc: "Found a mistake in a guide or tool page? Send the page address and what should change, and we'll fix it." },
  { title: "Privacy questions", desc: "Questions about your data or requests about your rights. See also our privacy policy." },
]

const link = "font-medium text-primary underline underline-offset-2 hover:text-primary-hover"

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-10 py-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Contact {SITE_NAME}</h1>
        <p className="text-lg leading-relaxed text-muted">
          We read every message. Email is the best way to reach us.
        </p>
      </header>

      <section aria-labelledby="email" className="rounded-xl border border-border bg-card p-6 text-center shadow-card sm:p-8">
        <h2 id="email" className="text-sm font-medium text-muted">Email</h2>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="mt-2 inline-block break-all text-2xl font-semibold text-foreground underline-offset-4 hover:underline"
        >
          {CONTACT_EMAIL}
        </a>
        <p className="mt-3 text-sm text-muted">Response time: 24–48 hours.</p>
      </section>

      <section aria-labelledby="topics" className="space-y-4">
        <h2 id="topics" className="text-xl font-semibold tracking-tight text-foreground">What you can contact us about</h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {TOPICS.map((t) => (
            <li key={t.title} className="rounded-xl border border-border bg-card p-5">
              <h3 className="font-semibold text-foreground">{t.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">{t.desc}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="community" className="space-y-3">
        <h2 id="community" className="text-xl font-semibold tracking-tight text-foreground">Community</h2>
        <p className="leading-relaxed text-muted">
          You can also follow updates and talk to us on{" "}
          <a href="https://t.me/devutilities_lab" target="_blank" rel="noopener noreferrer" className={link}>
            Telegram<span className="sr-only"> (opens in a new tab)</span>
          </a>{" "}
          or{" "}
          <a href="https://github.com/devutilitieslab" target="_blank" rel="noopener noreferrer" className={link}>
            GitHub<span className="sr-only"> (opens in a new tab)</span>
          </a>
          .
        </p>
      </section>

      <p className="border-t border-border pt-6 text-sm text-muted">
        We use what you send only to reply to you. See our <Link href="/privacy-policy" className={link}>privacy policy</Link>.
      </p>
    </div>
  )
}

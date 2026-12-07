import type { Metadata } from "next"
import Link from "next/link"
import { MapPin, Clock } from "lucide-react"
import { FaGithub, FaTelegramPlane } from "react-icons/fa"
import { OWNER, pageMetadata, SITE_NAME } from "@/lib/site"
import PlainEmail from "@/components/PlainEmail"
import ContactForm from "@/components/ContactForm"

export const metadata: Metadata = pageMetadata({
  title: "Contact Us",
  description:
    "Contact DevUtilities Lab by email or the contact form for bug reports, tool requests, corrections to guides and privacy questions. Replies within 2 working days.",
  path: "/contact",
})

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
          {SITE_NAME} is run by <Link href="/about" className={link}>{OWNER.name}</Link>. I read every message, by email
          or through the form below.
        </p>
      </header>

      <section aria-labelledby="email" className="rounded-xl border border-border bg-card p-6 text-center shadow-card sm:p-8">
        <h2 id="email" className="text-sm font-medium text-muted">Email</h2>
        <p className="mt-2 break-all text-2xl font-semibold text-foreground">
          <PlainEmail className="underline-offset-4 hover:underline" />
        </p>
        <ul className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted">
          <li className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4" aria-hidden="true" /> Usually replies within 2 working days
          </li>
          <li className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4" aria-hidden="true" /> {OWNER.locality}, India
          </li>
        </ul>
      </section>

      <section aria-labelledby="form" className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-card sm:p-8">
        <div>
          <h2 id="form" className="text-xl font-semibold tracking-tight text-foreground">Send a message</h2>
          <p className="mt-1 text-sm text-muted">
            For a bug report, name the tool and give a small example that shows the problem. Please don&apos;t paste
            tokens, passwords or customer data.
          </p>
        </div>
        <ContactForm />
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
        <p className="leading-relaxed text-muted">You can also follow updates and get in touch here:</p>
        <ul className="flex flex-wrap gap-3">
          {[
            { href: "https://github.com/devutilitieslab", label: "GitHub", icon: FaGithub },
            { href: "https://t.me/devutilities_lab", label: "Telegram", icon: FaTelegramPlane },
          ].map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-control border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <Icon className="h-4 w-4" aria-hidden="true" /> {label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <p className="border-t border-border pt-6 text-sm text-muted">
        We use what you send only to reply to you. See our <Link href="/privacy-policy" className={link}>privacy policy</Link>.
      </p>
    </div>
  )
}

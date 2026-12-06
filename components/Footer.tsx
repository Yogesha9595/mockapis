import Link from "next/link"
import { FaGithub, FaTelegramPlane } from "react-icons/fa"
import { Coffee } from "lucide-react"
import { COMPANY_LINKS, LEGAL_LINKS, RESOURCE_LINKS } from "./nav/navData"
import { SITE_NAME } from "@/lib/site"
import ToolDirectory from "./nav/ToolDirectory"
import Logo from "./Logo"

/* Server component: no client JavaScript. Every link points to a real page. */

/* Only accounts verified to exist (2026-11-12). */
const SOCIAL = [
  { href: "https://github.com/devutilitieslab", label: "DevUtilities Lab on GitHub", icon: FaGithub },
  { href: "https://t.me/devutilities_lab", label: "DevUtilities Lab on Telegram", icon: FaTelegramPlane },
]

const linkClass = "text-sm text-muted transition-colors hover:text-primary"

/** Internal page → next/link. Non-page files (sitemap.xml) → plain <a>, so no client-side navigation is attempted. */
function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return /\.[a-z]+$/.test(href) ? (
    <a href={href} className={linkClass}>{children}</a>
  ) : (
    <Link href={href} className={linkClass}>{children}</Link>
  )
}

function Column({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map((l) => (
          <li key={l.href}>
            <FooterLink href={l.href}>{l.label}</FooterLink>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Footer() {
  return (
    // bg-surface: light gray in the light theme, dark slate in the dark theme. Borders use
    // foreground/10 because the theme's border colour equals the dark surface colour.
    <footer className="mt-20 border-t border-foreground/10 bg-surface">
      <ToolDirectory />
      <div className="mx-auto w-full max-w-[1920px] px-4 py-12 sm:px-6 lg:px-10 xl:px-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">

          {/* BRAND */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href="/" className="inline-flex rounded-control" aria-label={`${SITE_NAME} home`}>
              <Logo />
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
              Free developer tools for JSON, CSV, Excel and XML, encodings, tokens, timestamps and code formatting.
              Everything runs in your browser, with no sign-up and nothing uploaded.
            </p>
            <ul className="mt-5 flex gap-2" aria-label="Social media">
              {SOCIAL.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${label} (opens in a new tab)`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-control border border-foreground/10 bg-background text-muted transition-colors hover:border-primary hover:text-primary"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-muted">
              <Coffee className="mr-1.5 inline h-4 w-4 align-[-3px] text-primary" aria-hidden="true" />
              Find these tools useful? You can{" "}
              <a
                href="https://buymeacoffee.com/yogeshathawale"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-foreground underline decoration-foreground/30 underline-offset-2 transition-colors hover:text-primary hover:decoration-primary"
              >
                buy me a coffee
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              . It helps keep the site free.
            </p>
          </div>

          <nav aria-label="Footer" className="contents">
            <Column title="Resources" links={RESOURCE_LINKS} />
            <Column title="Company" links={COMPANY_LINKS} />
            <Column title="Legal" links={LEGAL_LINKS} />
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-foreground/10 pt-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {SITE_NAME}. Made for developers, free to use.</p>
          <p>
            Contact: <a href="mailto:hello@devutilitieslab.com" className="hover:text-primary">hello@devutilitieslab.com</a>
          </p>
        </div>
      </div>
    </footer>
  )
}

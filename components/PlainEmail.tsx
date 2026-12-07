import { CONTACT_EMAIL } from "@/lib/site"

/*
 * The contact address as a readable mailto link.
 *
 * Cloudflare's Email Address Obfuscation rewrites addresses in the HTML to
 * "[email protected]" plus a decoding script. Content between
 * <!--email_off--> and <!--email_on--> is skipped, so the address stays plain
 * text for visitors and crawlers even if the setting is switched back on.
 * React can't render HTML comments, hence the inner HTML (static, no user input).
 */
export default function PlainEmail({ className, email = CONTACT_EMAIL }: { className?: string; email?: string }) {
  const cls = className ? ` class="${className}"` : ""
  return (
    <span
      dangerouslySetInnerHTML={{
        __html: `<!--email_off--><a href="mailto:${email}"${cls}>${email}</a><!--email_on-->`,
      }}
    />
  )
}

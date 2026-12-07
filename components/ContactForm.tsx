"use client"

import { useState, type FormEvent } from "react"
import { CONTACT_EMAIL } from "@/lib/site"
import { EMPTY_CONTACT as EMPTY, CONTACT_LIMITS as LIMITS, validateContact as validate, type ContactFields as Fields, type ContactErrors as Errors } from "@/lib/contactForm"

/*
 * Contact form without a backend of our own.
 *
 * - NEXT_PUBLIC_FORM_ENDPOINT set (at build time): the message is POSTed as JSON
 *   to that form service (e.g. Formspree). Update the privacy policy if you enable it.
 * - Not set (default): the form opens the visitor's email app with the message
 *   filled in, addressed to CONTACT_EMAIL. Nothing is sent by the site itself.
 */
const ENDPOINT = process.env.NEXT_PUBLIC_FORM_ENDPOINT ?? ""

const input =
  "mt-1 block w-full rounded-control border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-red-500"

export default function ContactForm() {
  const [fields, setFields] = useState<Fields>(EMPTY)
  const [errors, setErrors] = useState<Errors>({})
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "mailto" | "failed">("idle")

  const set = (k: keyof Fields) => (ev: { target: { value: string } }) => {
    setFields((f) => ({ ...f, [k]: ev.target.value }))
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }))
  }

  async function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    const found = validate(fields)
    setErrors(found)
    const first = (Object.keys(found) as (keyof Fields)[])[0]
    if (first) {
      document.getElementById(`contact-${first}`)?.focus()
      return
    }

    if (!ENDPOINT) {
      const body = `${fields.message.trim()}\n\n— ${fields.name.trim()} (${fields.email.trim()})`
      window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(fields.subject.trim())}&body=${encodeURIComponent(body)}`
      setStatus("mailto")
      return
    }

    setStatus("sending")
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(fields),
      })
      if (!res.ok) throw new Error(String(res.status))
      setStatus("sent")
      setFields(EMPTY)
    } catch {
      setStatus("failed")
    }
  }

  const field = (k: keyof Fields, label: string, el: React.ReactNode) => (
    <div>
      <label htmlFor={`contact-${k}`} className="text-sm font-medium text-foreground">
        {label}
      </label>
      {el}
      {errors[k] && (
        <p id={`contact-${k}-error`} className="mt-1 text-sm text-red-600 dark:text-red-400">
          {errors[k]}
        </p>
      )}
    </div>
  )
  const a11y = (k: keyof Fields) => ({
    id: `contact-${k}`,
    name: k,
    value: fields[k],
    onChange: set(k),
    maxLength: LIMITS[k],
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `contact-${k}-error` : undefined,
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {field("name", "Name", <input type="text" autoComplete="name" className={input} {...a11y("name")} />)}
        {field("email", "Email", <input type="email" autoComplete="email" className={input} {...a11y("email")} />)}
      </div>
      {field("subject", "Subject", <input type="text" className={input} {...a11y("subject")} />)}
      {field("message", "Message", <textarea rows={6} className={`${input} resize-y`} {...a11y("message")} />)}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={status === "sending"}
          className="inline-flex items-center rounded-control bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
        >
          {status === "sending" ? "Sending…" : ENDPOINT ? "Send message" : "Open in my email app"}
        </button>
        {!ENDPOINT && <span className="text-xs text-muted">Your email app opens with the message filled in.</span>}
      </div>

      <div role="status" aria-live="polite" className="text-sm">
        {status === "sent" && (
          <p className="rounded-control border border-primary/40 bg-primary/10 p-3 text-foreground">
            Thanks, your message has been sent. I usually reply within 2 working days.
          </p>
        )}
        {status === "mailto" && (
          <p className="rounded-control border border-primary/40 bg-primary/10 p-3 text-foreground">
            Your email app should now be open with the message ready. Press send there to reach me. If nothing
            opened, email {CONTACT_EMAIL} directly.
          </p>
        )}
        {status === "failed" && (
          <p className="rounded-control border border-red-500/40 bg-red-500/10 p-3 text-foreground">
            The message couldn&apos;t be sent. Please try again, or email {CONTACT_EMAIL} directly.
          </p>
        )}
      </div>
    </form>
  )
}

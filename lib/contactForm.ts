/** Validation for the contact form (pure, shared with tests). */

export type ContactFields = { name: string; email: string; subject: string; message: string }
export type ContactErrors = Partial<Record<keyof ContactFields, string>>

export const EMPTY_CONTACT: ContactFields = { name: "", email: "", subject: "", message: "" }
export const CONTACT_LIMITS = { name: 100, email: 200, subject: 150, message: 5000 }

export function validateContact(f: ContactFields): ContactErrors {
  const e: ContactErrors = {}
  if (!f.name.trim()) e.name = "Enter your name."
  else if (f.name.length > CONTACT_LIMITS.name) e.name = `Keep your name under ${CONTACT_LIMITS.name} characters.`
  if (!f.email.trim()) e.email = "Enter your email address so I can reply."
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Enter a valid email address, like name@example.com."
  if (!f.subject.trim()) e.subject = "Enter a subject."
  else if (f.subject.length > CONTACT_LIMITS.subject) e.subject = `Keep the subject under ${CONTACT_LIMITS.subject} characters.`
  if (f.message.trim().length < 10) e.message = "Write a message of at least 10 characters."
  else if (f.message.length > CONTACT_LIMITS.message) e.message = `Keep the message under ${CONTACT_LIMITS.message} characters.`
  return e
}

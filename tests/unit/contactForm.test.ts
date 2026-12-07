import { test } from "node:test"
import assert from "node:assert/strict"
import { validateContact, EMPTY_CONTACT, CONTACT_LIMITS } from "../../lib/contactForm"

const ok = { name: "Asha 🚀", email: "asha@example.com", subject: "Bug in JSON Formatter", message: "The tree view does not open for 'naïve' keys." }

test("contact form: a complete message has no errors (Unicode and emoji allowed)", () => {
  assert.deepEqual(validateContact(ok), {})
})

test("contact form: every field is required", () => {
  const e = validateContact(EMPTY_CONTACT)
  assert.deepEqual(Object.keys(e).sort(), ["email", "message", "name", "subject"])
})

test("contact form: whitespace-only fields count as empty", () => {
  const e = validateContact({ name: "  ", email: " ", subject: "\n", message: "          " })
  assert.equal(Object.keys(e).length, 4)
})

test("contact form: invalid email addresses are rejected", () => {
  for (const email of ["asha", "asha@", "@example.com", "asha@example", "a b@example.com"]) {
    assert.match(validateContact({ ...ok, email }).email ?? "", /valid email/, email)
  }
})

test("contact form: message length limits", () => {
  assert.match(validateContact({ ...ok, message: "too short" }).message ?? "", /at least 10/)
  assert.match(validateContact({ ...ok, message: "x".repeat(CONTACT_LIMITS.message + 1) }).message ?? "", /under/)
})

import { test } from "node:test"
import assert from "node:assert/strict"
import { integerWords, lettersToNumbers, numbersToLetters, numbersToWords, type WordOptions } from "@/lib/tools/numberWords"

const words = (input: string, options?: WordOptions) => {
  const r = numbersToWords(input, options)
  assert.ok(r.ok, r.ok ? "" : r.error)
  return r.output
}
const err = (r: { ok: boolean; error?: string }) => (r.ok ? "ok" : r.error)

test("number to words: cardinals, scales and decimals", () => {
  assert.equal(integerWords("0"), "zero")
  assert.equal(integerWords("000120"), "one hundred twenty")
  assert.equal(integerWords("1000000000000"), "one trillion")
  assert.equal(integerWords("2000300"), "two million three hundred")
  assert.equal(words("13\n40\n99\n101\n1005\n-42.07\n.5\n−3\n1,234,567.89\n1_000"), [
    "thirteen", "forty", "ninety-nine", "one hundred one", "one thousand five", "minus forty-two point zero seven",
    "zero point five", "minus three", "one million two hundred thirty-four thousand five hundred sixty-seven point eight nine", "one thousand",
  ].join("\n"))
  assert.equal(words("-0"), "zero", "no 'minus zero'")
  assert.equal(words("1\n\n2"), "one\n\ntwo", "blank lines are kept")
  // BigInt keeps every digit of a 36-digit number exact
  assert.ok(words("999999999999999999999999999999999999").startsWith("nine hundred ninety-nine decillion nine hundred ninety-nine nonillion"))
  assert.ok(words("123456789012345678901").endsWith("twelve billion three hundred forty-five million six hundred seventy-eight thousand nine hundred one"))
})

test("number to words: British 'and' and letter case", () => {
  assert.equal(words("101\n1005\n2310", { british: true }), "one hundred and one\none thousand and five\ntwo thousand three hundred and ten")
  assert.equal(words("21", { letterCase: "sentence" }), "Twenty-one")
  assert.equal(words("1021", { letterCase: "title", british: true }), "One Thousand and Twenty-One")
  assert.equal(words("21", { letterCase: "upper" }), "TWENTY-ONE")
})

test("number to words: ordinals", () => {
  assert.equal(words("0\n1\n2\n3\n5\n8\n9\n12\n20\n21\n100\n1000001\n1.0", { style: "ordinal" }), [
    "zeroth", "first", "second", "third", "fifth", "eighth", "ninth", "twelfth", "twentieth", "twenty-first", "one hundredth", "one million first", "first",
  ].join("\n"))
  assert.equal(err(numbersToWords("3.5", { style: "ordinal" })), '"3.5" has a fraction; ordinals (first, second, …) exist only for whole numbers.')
  assert.equal(err(numbersToWords("-2", { style: "ordinal" })), '"-2" is negative; ordinals exist only for zero and positive whole numbers.')
})

test("number to words: cheque amounts round to cents", () => {
  assert.equal(words("1234.565\n0.5\n1000000\n99.999\n12.344", { style: "cheque", letterCase: "title" }), [
    "One Thousand Two Hundred Thirty-Four and 57/100", "Zero and 50/100", "One Million and 00/100", "One Hundred and 00/100", "Twelve and 34/100",
  ].join("\n"))
  assert.equal(err(numbersToWords("-5", { style: "cheque" })), "A cheque amount can't be negative.")
})

test("number to words: clear errors", () => {
  assert.equal(err(numbersToWords(" ")), "Enter a number first, or several numbers on separate lines.")
  assert.equal(err(numbersToWords("abc")), '"abc" is not a number.')
  assert.equal(err(numbersToWords("12\n1e6")), 'Line 2: "1e6" is in scientific notation; write the number out in digits.')
  assert.equal(err(numbersToWords("1.234.567")), '"1.234.567" uses dots between thousands; use commas for thousands and a dot for decimals.')
  assert.equal(err(numbersToWords("1,23")), '"1,23" is not a number.')
  assert.equal(err(numbersToWords("1" + "0".repeat(36))), `"1${"0".repeat(36)}" is too large; the limit is 36 digits before the decimal point (up to the decillions).`)
  assert.equal(err(numbersToWords("🚀")), '"🚀" is not a number.')
})

test("numbers to letters and back (A1Z26)", () => {
  assert.deepEqual(numbersToLetters("8 5 12 12 15 / 23 15 18 12 4"), { ok: true, output: "HELLO WORLD", note: "Converted with 1 = A, 2 = B … 26 = Z." })
  assert.equal((numbersToLetters("8-5-12-12-15 23-15-18-12-4\n4,5,22\n\n26") as { output: string }).output, "HELLO WORLD\nDEV\n\nZ")
  assert.equal(err(numbersToLetters("27")), "27 is outside 1 to 26; each number stands for one letter (1 = A, 26 = Z).")
  assert.equal(err(numbersToLetters("1 2\n0")), "Line 2: 0 is outside 1 to 26; each number stands for one letter (1 = A, 26 = Z).")
  assert.equal(err(numbersToLetters("85121215")), '"85121215" has no separators between its numbers; write them apart, such as 8 5 12.')
  assert.equal(err(numbersToLetters("8 x 5")), '"x" is not a number; use only numbers from 1 to 26 and separators.')
  assert.deepEqual(lettersToNumbers("Hello, World!\nZoë 👋"), {
    ok: true,
    output: "8-5-12-12-15 23-15-18-12-4\n26-15-5",
    note: "Converted with A = 1 … Z = 26; accents are dropped (é = e). 3 other characters were skipped.",
  })
  // round trip
  const there = lettersToNumbers("Round trip") as { output: string }
  assert.equal((numbersToLetters(there.output) as { output: string }).output, "ROUND TRIP")
  assert.equal(err(lettersToNumbers("123 🚀")), "The text has no letters from A to Z to convert.")
})

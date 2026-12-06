import { test } from "node:test"
import assert from "node:assert/strict"
import { describeJavaError, formatCode, formatPhp } from "@/lib/tools/codeFormat"
import { describeSqlError, formatSql } from "@/lib/tools/sqlFormat"

test("php: formats PHP 8 with Unicode, keeps interpolated strings double-quoted", async () => {
  assert.deepEqual(await formatCode("<?php\n$a=['x'=>\"Grüße 👋\",'y'=>fn($n)=>$n*2];", "php", { indent: 4, singleQuote: true }), {
    ok: true,
    output: "<?php\n$a = ['x' => 'Grüße 👋', 'y' => fn($n) => $n * 2];",
  })
  const r = await formatCode('<?php echo "Hi $name";', "php", { singleQuote: true })
  assert.ok(r.ok && r.output.includes('"Hi $name"'))
})

test("php: a snippet without <?php is formatted as code and the tag is removed again", async () => {
  assert.deepEqual(await formatPhp("$x=1;if($x){echo 'ok';}", { indent: 4 }), {
    ok: true,
    output: '$x = 1;\nif ($x) {\n    echo "ok";\n}',
    note: "No <?php tag was found, so the input was formatted as PHP code.",
  })
  // error lines are counted in the user's input, not including the added tag
  assert.deepEqual(await formatPhp("$a = 1;\n$b = ;"), { ok: false, error: "Syntax error, unexpected ';' (line 2, column 6)." })
  // HTML with PHP blocks is left to the parser as it is
  const tpl = await formatPhp("<p><?= $title ?></p>")
  assert.ok(tpl.ok && !tpl.note)
})

test("php: errors are one sentence with a line", async () => {
  assert.deepEqual(await formatCode("<?php\n$a = ;", "php"), { ok: false, error: "Syntax error, unexpected ';' (line 2, column 6)." })
  assert.deepEqual(await formatCode("<?php\nif ($a) {\n  echo 1;\n", "php"), { ok: false, error: "Syntax error, expecting '}' (line 4, column 1)." })
  assert.deepEqual(await formatPhp(" "), { ok: false, error: "Enter some PHP first." })
})

test("java: modern syntax and Unicode", async () => {
  const r = await formatCode('record P(String name){}\nclass A{String s(Object o){return switch(o){case P p->"Grüße "+p.name();default->"👋";};}}', "java", { indent: 4 })
  assert.deepEqual(r, {
    ok: true,
    output:
      'record P(String name) {}\n\nclass A {\n\n    String s(Object o) {\n        return switch (o) {\n            case P p -> "Grüße " + p.name();\n            default -> "👋";\n        };\n    }\n}',
  })
})

test("java: parser errors are rewritten", async () => {
  assert.deepEqual(await formatCode("class A {\n  void f() {\n    f()\n  }\n}", "java"), { ok: false, error: "Expected ';' but found '}' (line 4, column 3)." })
  assert.deepEqual(await formatCode("class A {\n", "java"), { ok: false, error: "Expected '}' but the code ended; a closing brace is missing." })
  assert.deepEqual(await formatCode("class A {}}", "java"), { ok: false, error: "Unexpected '}' with no open brace to close (line 1, column 11)." })
  assert.deepEqual(await formatCode("class A { int x = ; }", "java"), { ok: false, error: "A value, name or expression is missing here (line 1, column 19)." })
  assert.equal(describeJavaError("something else"), "The Java code could not be parsed.")
})

test("sql: dialects, keyword case and indent", async () => {
  assert.deepEqual(await formatSql("select id,name from users where city='Zürich 👋'", {}), {
    ok: true,
    output: "SELECT\n  id,\n  name\nFROM\n  users\nWHERE\n  city = 'Zürich 👋'",
  })
  assert.deepEqual(await formatSql("SELECT a FROM t", { keywordCase: "lower", indent: "\t" }), { ok: true, output: "select\n\ta\nfrom\n\tt" })
  assert.deepEqual(await formatSql("select `a` from t where x = ?", { dialect: "mysql", indent: 4 }), { ok: true, output: "SELECT\n    `a`\nFROM\n    t\nWHERE\n    x = ?" })
  assert.deepEqual(await formatSql("select a from t where x = $1", { dialect: "postgresql" }), { ok: true, output: "SELECT\n  a\nFROM\n  t\nWHERE\n  x = $1" })
})

test("sql: errors with a location and the right hint", async () => {
  assert.deepEqual(await formatSql("select a from t where x = $1", {}), {
    ok: false,
    error: 'Unexpected "$1" (line 1, column 27). This is often syntax that belongs to one database, such as $1 parameters or backtick quotes; choose that database as the dialect.',
  })
  assert.deepEqual(await formatSql("select 'abc", { dialect: "mysql" }), { ok: false, error: `Unexpected "'abc" (line 1, column 8). A string is not closed with a matching quote.` })
  assert.equal(describeSqlError("Parse error: Unexpected \"x\" at line 2 column 3.", "postgresql"), 'Unexpected "x" (line 2, column 3).')
  assert.deepEqual(await formatSql("", {}), { ok: false, error: "Enter a SQL query first." })
})

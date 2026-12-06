import { fail, ok, type ToolResult } from "./types"

/**
 * SQL formatter built on sql-formatter, loaded on first use. It re-indents
 * clauses, puts each selected column and condition on its own line and can
 * change the case of keywords. It formats; it doesn't check that tables or
 * columns exist, or that the query would run.
 */

export const SQL_DIALECTS = [
  { value: "sql", label: "Standard SQL" },
  { value: "mysql", label: "MySQL" },
  { value: "mariadb", label: "MariaDB" },
  { value: "postgresql", label: "PostgreSQL" },
  { value: "sqlite", label: "SQLite" },
  { value: "transactsql", label: "SQL Server (T-SQL)" },
  { value: "plsql", label: "Oracle PL/SQL" },
  { value: "bigquery", label: "BigQuery" },
  { value: "snowflake", label: "Snowflake" },
  { value: "redshift", label: "Amazon Redshift" },
  { value: "spark", label: "Spark SQL" },
  { value: "trino", label: "Trino / Presto" },
  { value: "duckdb", label: "DuckDB" },
  { value: "clickhouse", label: "ClickHouse" },
  { value: "db2", label: "IBM Db2" },
] as const

export type SqlDialect = (typeof SQL_DIALECTS)[number]["value"]
export type KeywordCase = "upper" | "lower" | "preserve"

export type SqlFormatOptions = {
  dialect?: SqlDialect
  indent?: number | string
  keywordCase?: KeywordCase
}

/** "Parse error: Unexpected "X" at line L column C." plus a dialect hint, as one sentence */
export function describeSqlError(message: string, dialect: SqlDialect): string {
  const first = message.split("\n")[0]
  const pos = /at line (\d+) column (\d+)/.exec(first)
  const at = pos ? ` (line ${pos[1]}, column ${pos[2]})` : ""
  const unexpected = /Unexpected "([\s\S]*?)"(?= at line|\.?$)/.exec(first)?.[1]
  const reason = unexpected !== undefined ? `Unexpected "${unexpected}"` : first.replace(/^Parse error:?\s*/i, "").replace(/\s*at line \d+ column \d+\.?$/, "").replace(/\.$/, "")
  const hint = /^['"]/.test(unexpected ?? "")
    ? " A string is not closed with a matching quote."
    : dialect === "sql"
      ? " This is often syntax that belongs to one database, such as $1 parameters or backtick quotes; choose that database as the dialect."
      : ""
  return `${reason}${at}.${hint}`
}

export async function formatSql(input: string, options: SqlFormatOptions = {}): Promise<ToolResult> {
  if (!input.trim()) return fail("Enter a SQL query first.")
  const dialect = options.dialect ?? "sql"
  const indent = options.indent ?? 2
  try {
    const { format } = await import("sql-formatter")
    const output = format(input, {
      language: dialect,
      useTabs: indent === "\t",
      tabWidth: typeof indent === "number" ? indent : 2,
      keywordCase: options.keywordCase ?? "upper",
    })
    return ok(output)
  } catch (error) {
    return fail(describeSqlError(String((error as { message?: unknown })?.message ?? error), dialect))
  }
}

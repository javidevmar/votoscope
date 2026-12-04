import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  GOLD_SQL,
  SQL_ELECTIONS,
  SQL_LATEST_ELECTION,
  SQL_NATIONAL_RESULTS,
} from "../app/api/_lib/gold.ts";

const GOLD_DOC = readFileSync(
  fileURLToPath(new URL("../../docs/db/gold.md", import.meta.url)),
  "utf8",
);

function contractViews(): Set<string> {
  const views = new Set<string>();
  for (const line of GOLD_DOC.split("\n")) {
    const match = /^\| `([a-z_]+)` \|/.exec(line);
    if (match) views.add(match[1]);
  }
  return views;
}

const WRITE_SQL = /\b(insert|update|delete|create|alter|drop|truncate)\b/i;
const SELECTS = /\bselect\b/i;

/** Reads a named export that may not exist yet, failing with a clear message. */
function exportedSql(module: object, name: string): string {
  const value = (module as Record<string, unknown>)[name];
  assert.ok(typeof value === "string", `falta la exportación ${name}`);
  return value;
}

function assertReadOnlyGoldSelect(sql: string, name: string): void {
  assert.doesNotMatch(sql, /;/, `${name}: una sola sentencia sin punto y coma`);
  assert.doesNotMatch(sql, WRITE_SQL, `${name}: solo SELECT de lectura`);
  assert.equal(
    sql.match(new RegExp(SELECTS, "gi"))?.length,
    1,
    `${name}: un único SELECT`,
  );

  const targets = [...sql.matchAll(/\b(?:from|join)\s+([a-z_][\w.]*)/gi)].map(
    (match) => match[1],
  );
  assert.ok(targets.length > 0, `${name}: consulta con FROM/JOIN`);
  const views = contractViews();
  for (const target of targets) {
    const [schema, view] = target.split(".");
    assert.equal(schema, "gold", `${name}: ${target} no apunta al esquema gold`);
    assert.ok(views.has(view), `${name}: ${view} no está en el contrato gold`);
  }
  assert.doesNotMatch(sql, /\b(silver|bronze)\./i, `${name}: nunca silver/bronze`);
}

// R17: every exported SQL is a single read-only SELECT over gold.* views.
test("every GOLD_SQL entry is a single read-only SELECT over contract views", async () => {
  const entries = Object.entries(GOLD_SQL);
  assert.deepEqual(Object.keys(GOLD_SQL).sort(), [
    "election_by_id",
    "elections",
    "latest_election",
    "national_results",
    "national_seats",
  ]);
  for (const [name, sql] of entries) assertReadOnlyGoldSelect(sql, name);
  assert.equal(GOLD_SQL.latest_election, SQL_LATEST_ELECTION);
  assert.equal(GOLD_SQL.national_results, SQL_NATIONAL_RESULTS);
  assert.equal(GOLD_SQL.elections, SQL_ELECTIONS);

  const gold = await import("../app/api/_lib/gold.ts");
  assert.equal(GOLD_SQL.election_by_id, exportedSql(gold, "SQL_ELECTION_BY_ID"));
  assert.equal(GOLD_SQL.national_seats, exportedSql(gold, "SQL_NATIONAL_SEATS"));
});

// R2: the latest election is the one with the highest election_date.
test("latest election query orders by election_date desc and limits to one", () => {
  assert.match(SQL_LATEST_ELECTION, /\bfrom\s+gold\.election_summary\b/i);
  assert.match(SQL_LATEST_ELECTION, /\border\s+by\s+election_date\s+desc\b/i);
  assert.match(SQL_LATEST_ELECTION, /\blimit\s+1\b/i);
});

// R2: national results are filtered by election id and the closed level vocabulary.
test("national results query filters by $1 and level = 'national'", () => {
  assert.match(SQL_NATIONAL_RESULTS, /\bfrom\s+gold\.result_by_area\b/i);
  assert.match(SQL_NATIONAL_RESULTS, /\bwhere\s+election_id\s*=\s*\$1\b/i);
  assert.match(SQL_NATIONAL_RESULTS, /\blevel\s*=\s*'national'/i);
});

// R6, R17: every election, all summary columns, newest first.
test("elections query lists every election ordered by date and id descending", () => {
  assert.match(SQL_ELECTIONS, /\bfrom\s+gold\.election_summary\b/i);
  for (const column of [
    "election_id",
    "election_type",
    "election_date",
    "election_name",
    "census",
    "null_votes",
    "blank_votes",
    "candidature_votes",
    "valid_votes",
    "voters",
    "turnout_pct",
  ]) {
    assert.match(SQL_ELECTIONS, new RegExp(`\\b${column}\\b`, "i"));
  }
  assert.doesNotMatch(SQL_ELECTIONS, /\bwhere\b/i, "lista todas las elecciones");
  assert.doesNotMatch(SQL_ELECTIONS, /\blimit\b/i, "lista todas las elecciones");
  assert.match(
    SQL_ELECTIONS,
    /\border\s+by\s+election_date\s+desc\s*,\s*election_id\s+desc\b/i,
  );
});

// R9, R17: the detail screen reads one election by its primary key.
test("election by id query filters election_summary by $1", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_ELECTION_BY_ID");

  assertReadOnlyGoldSelect(sql, "election_by_id");
  assert.match(sql, /\bfrom\s+gold\.election_summary\b/i);
  assert.match(sql, /\bwhere\s+election_id\s*=\s*\$1\b/i);
  for (const column of ["election_id", "election_date", "turnout_pct"]) {
    assert.match(sql, new RegExp(`\\b${column}\\b`, "i"), `falta ${column}`);
  }
  assert.doesNotMatch(sql, /\blimit\b/i, "una única fila por clave primaria");
});

// R11, R14, R17: national seats are summed per party from the calculated table.
test("national seats query sums election_seat per party and method", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_NATIONAL_SEATS");

  assertReadOnlyGoldSelect(sql, "national_seats");
  assert.match(sql, /\bfrom\s+gold\.election_seat\b/i);
  assert.match(sql, /\bsum\s*\(\s*seats\s*\)/i);
  assert.match(
    sql,
    /\bwhere\s+election_id\s*=\s*\$1\s+and\s+method\s*=\s*\$2\b/i,
  );
  assert.match(sql, /\bgroup\s+by\s+party_id\b/i);
  assert.match(
    sql,
    /\border\s+by\s+seats\s+desc\s*,\s*party_id\s+asc\b/i,
  );
});

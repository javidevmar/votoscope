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
    "community_results",
    "community_seats",
    "community_turnout",
    "election_by_id",
    "elections",
    "latest_election",
    "national_results",
    "national_seats",
    "poll_by_id",
    "poll_parties",
    "poll_pollsters",
    "poll_revisions",
    "poll_rows_by_ids",
    "polls_count",
    "polls_page_ids",
    "province_results_by_code",
    "province_results_by_community",
    "province_seats_by_code",
    "province_seats_by_community",
    "province_turnout",
  ]);
  for (const [name, sql] of entries) assertReadOnlyGoldSelect(sql, name);
  assert.equal(GOLD_SQL.latest_election, SQL_LATEST_ELECTION);
  assert.equal(GOLD_SQL.national_results, SQL_NATIONAL_RESULTS);
  assert.equal(GOLD_SQL.elections, SQL_ELECTIONS);

  const gold = await import("../app/api/_lib/gold.ts");
  assert.equal(GOLD_SQL.election_by_id, exportedSql(gold, "SQL_ELECTION_BY_ID"));
  assert.equal(GOLD_SQL.national_seats, exportedSql(gold, "SQL_NATIONAL_SEATS"));
  assert.equal(
    GOLD_SQL.community_results,
    exportedSql(gold, "SQL_COMMUNITY_RESULTS"),
  );
  assert.equal(
    GOLD_SQL.community_seats,
    exportedSql(gold, "SQL_COMMUNITY_SEATS"),
  );
  assert.equal(
    GOLD_SQL.province_results_by_community,
    exportedSql(gold, "SQL_PROVINCE_RESULTS_BY_COMMUNITY"),
  );
  assert.equal(
    GOLD_SQL.province_seats_by_community,
    exportedSql(gold, "SQL_PROVINCE_SEATS_BY_COMMUNITY"),
  );
  assert.equal(
    GOLD_SQL.province_results_by_code,
    exportedSql(gold, "SQL_PROVINCE_RESULTS_BY_CODE"),
  );
  assert.equal(
    GOLD_SQL.province_seats_by_code,
    exportedSql(gold, "SQL_PROVINCE_SEATS_BY_CODE"),
  );
  assert.equal(
    GOLD_SQL.community_turnout,
    exportedSql(gold, "SQL_COMMUNITY_TURNOUT"),
  );
  assert.equal(
    GOLD_SQL.province_turnout,
    exportedSql(gold, "SQL_PROVINCE_TURNOUT"),
  );
  assert.equal(GOLD_SQL.polls_count, exportedSql(gold, "SQL_POLLS_COUNT"));
  assert.equal(
    GOLD_SQL.polls_page_ids,
    exportedSql(gold, "SQL_POLLS_PAGE_IDS"),
  );
  assert.equal(GOLD_SQL.poll_by_id, exportedSql(gold, "SQL_POLL_BY_ID"));
  assert.equal(
    GOLD_SQL.poll_rows_by_ids,
    exportedSql(gold, "SQL_POLL_ROWS_BY_IDS"),
  );
  assert.equal(
    GOLD_SQL.poll_pollsters,
    exportedSql(gold, "SQL_POLL_POLLSTERS"),
  );
  assert.equal(GOLD_SQL.poll_parties, exportedSql(gold, "SQL_POLL_PARTIES"));
  assert.equal(
    GOLD_SQL.poll_revisions,
    exportedSql(gold, "SQL_POLL_REVISIONS"),
  );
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

// R2, R11, R17: community results are one read-only SELECT over
// gold.result_by_area filtered by election and level = 'community'.
test("community results query filters by $1 and level = 'community'", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_COMMUNITY_RESULTS");

  assertReadOnlyGoldSelect(sql, "community_results");
  assert.match(sql, /\bfrom\s+gold\.result_by_area\b/i);
  assert.match(sql, /\bwhere\s+election_id\s*=\s*\$1\b/i);
  assert.match(sql, /\blevel\s*=\s*'community'/i);
  for (const column of [
    "community_ine_code",
    "community_name",
    "party_id",
    "party_slug",
    "party_name",
    "party_color",
    "votes",
    "pct",
  ]) {
    assert.match(sql, new RegExp(`\\b${column}\\b`, "i"), `falta ${column}`);
  }
  assert.match(
    sql,
    /\border\s+by\s+community_ine_code\s+asc\s*,\s*votes\s+desc\s*,\s*party_id\s+asc\b/i,
  );
});

// R1, R8, R11, R17: community seats sum election_seat per community and party,
// joining result_by_area at province level to recover the community_ine_code.
test("community seats query sums election_seat per community and party", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_COMMUNITY_SEATS");

  assertReadOnlyGoldSelect(sql, "community_seats");
  assert.match(sql, /\bfrom\s+gold\.election_seat\b/i);
  assert.match(sql, /\bjoin\s+gold\.result_by_area\b/i);
  assert.match(sql, /\blevel\s*=\s*'province'/i);
  assert.match(sql, /\bsum\s*\(\s*[a-z_]*\.?seats\s*\)/i);
  assert.match(sql, /\belection_id\s*=\s*\$1\b/i);
  assert.match(sql, /\bmethod\s*=\s*\$2\b/i);
  assert.match(sql, /\bcommunity_ine_code\b/i);
  assert.match(sql, /\bgroup\s+by\b[\s\S]*\bcommunity_ine_code\b/i);
  assert.match(sql, /\bparty_id\b/i);
  assert.match(
    sql,
    /\border\s+by\s+[a-z_]*\.?community_ine_code\s+asc\b/i,
  );
});

// R4, R11, R17: provincial results of a community are one read-only SELECT over
// gold.result_by_area filtered by election, level = 'province' and community.
test("province results by community query filters by $1, level and community code", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_PROVINCE_RESULTS_BY_COMMUNITY");

  assertReadOnlyGoldSelect(sql, "province_results_by_community");
  assert.match(sql, /\bfrom\s+gold\.result_by_area\b/i);
  assert.match(sql, /\bwhere\s+election_id\s*=\s*\$1\b/i);
  assert.match(sql, /\blevel\s*=\s*'province'/i);
  assert.match(sql, /\bcommunity_ine_code\s*=\s*\$2\b/i);
  for (const column of [
    "community_ine_code",
    "community_name",
    "province_ine_code",
    "province_name",
    "party_id",
    "party_slug",
    "party_name",
    "party_color",
    "votes",
    "pct",
  ]) {
    assert.match(sql, new RegExp(`\\b${column}\\b`, "i"), `falta ${column}`);
  }
  assert.match(
    sql,
    /\border\s+by\s+province_ine_code\s+asc\s*,\s*votes\s+desc\s*,\s*party_id\s+asc\b/i,
  );
});

// R4, R11, R17: seats of every province in a community join election_seat with
// result_by_area (level = 'province') and filter by community code.
test("province seats by community query joins results and filters by community", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_PROVINCE_SEATS_BY_COMMUNITY");

  assertReadOnlyGoldSelect(sql, "province_seats_by_community");
  assert.match(sql, /\bfrom\s+gold\.election_seat\b/i);
  assert.match(sql, /\bjoin\s+gold\.result_by_area\b/i);
  assert.match(sql, /\blevel\s*=\s*'province'/i);
  assert.match(sql, /\belection_id\s*=\s*\$1\b/i);
  assert.match(sql, /\bmethod\s*=\s*\$2\b/i);
  assert.match(sql, /\bcommunity_ine_code\s*=\s*\$3\b/i);
  assert.match(sql, /\bprovince_ine_code\b/i);
  assert.match(sql, /\bparty_id\b/i);
  assert.match(sql, /\bseats\b/i);
  assert.doesNotMatch(sql, /\bsum\s*\(/i, "devuelve filas por provincia y partido");
  assert.match(
    sql,
    /\border\s+by\s+[a-z_]*\.?province_ine_code\s+asc\s*,\s*[a-z_]*\.?seats\s+desc\s*,\s*[a-z_]*\.?party_id\s+asc\b/i,
  );
});

// R13, R11, R17: one province's results are filtered by province_ine_code = $2.
test("province results by code query filters by $1, level and province code", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_PROVINCE_RESULTS_BY_CODE");

  assertReadOnlyGoldSelect(sql, "province_results_by_code");
  assert.match(sql, /\bfrom\s+gold\.result_by_area\b/i);
  assert.match(sql, /\bwhere\s+election_id\s*=\s*\$1\b/i);
  assert.match(sql, /\blevel\s*=\s*'province'/i);
  assert.match(sql, /\bprovince_ine_code\s*=\s*\$2\b/i);
  for (const column of [
    "community_ine_code",
    "community_name",
    "province_ine_code",
    "province_name",
    "party_id",
    "party_slug",
    "party_name",
    "party_color",
    "votes",
    "pct",
  ]) {
    assert.match(sql, new RegExp(`\\b${column}\\b`, "i"), `falta ${column}`);
  }
  assert.match(
    sql,
    /\border\s+by\s+votes\s+desc\s*,\s*party_id\s+asc\b/i,
  );
});

// R13, R11, R17: one province's seats come from election_seat by province code.
test("province seats by code query filters election_seat by province code", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_PROVINCE_SEATS_BY_CODE");

  assertReadOnlyGoldSelect(sql, "province_seats_by_code");
  assert.match(sql, /\bfrom\s+gold\.election_seat\b/i);
  assert.match(sql, /\bwhere\s+election_id\s*=\s*\$1\b/i);
  assert.match(sql, /\bmethod\s*=\s*\$2\b/i);
  assert.match(sql, /\bprovince_ine_code\s*=\s*\$3\b/i);
  for (const column of ["province_ine_code", "party_id", "seats"]) {
    assert.match(sql, new RegExp(`\\b${column}\\b`, "i"), `falta ${column}`);
  }
  assert.match(
    sql,
    /\border\s+by\s+seats\s+desc\s*,\s*party_id\s+asc\b/i,
  );
});

// R4, R5, R11, R17: the community turnout is one read-only SELECT over
// gold.station_turnout summing every count and recomputing the turnout with the
// same formula as gold.election_summary, grouped so an empty scope returns 0 rows.
test("community turnout query aggregates station_turnout by community", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_COMMUNITY_TURNOUT");

  assertReadOnlyGoldSelect(sql, "community_turnout");
  assert.match(sql, /\bfrom\s+gold\.station_turnout\b/i);
  for (const column of [
    "census",
    "null_votes",
    "blank_votes",
    "candidature_votes",
    "valid_votes",
    "voters",
  ]) {
    assert.match(
      sql,
      new RegExp(`\\bsum\\s*\\(\\s*${column}\\s*\\)`, "i"),
      `suma ${column}`,
    );
  }
  assert.match(
    sql,
    /\bround\s*\(\s*sum\s*\(\s*voters\s*\)\s*\*\s*100\.0\s*\/\s*nullif\s*\(\s*sum\s*\(\s*census\s*\)\s*,\s*0\s*\)\s*,\s*2\s*\)/i,
    "ROUND(SUM(voters) * 100.0 / NULLIF(SUM(census), 0), 2)",
  );
  assert.match(sql, /\bwhere\s+election_id\s*=\s*\$1\b/i);
  assert.match(sql, /\bcommunity_ine_code\s*=\s*\$2\b/i);
  assert.match(sql, /\bgroup\s+by\s+community_ine_code\b/i);
});

// R4, R5, R11, R17: the province turnout mirrors the community one filtering by
// province_ine_code and grouping by it.
test("province turnout query aggregates station_turnout by province", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_PROVINCE_TURNOUT");

  assertReadOnlyGoldSelect(sql, "province_turnout");
  assert.match(sql, /\bfrom\s+gold\.station_turnout\b/i);
  for (const column of [
    "census",
    "null_votes",
    "blank_votes",
    "candidature_votes",
    "valid_votes",
    "voters",
  ]) {
    assert.match(
      sql,
      new RegExp(`\\bsum\\s*\\(\\s*${column}\\s*\\)`, "i"),
      `suma ${column}`,
    );
  }
  assert.match(
    sql,
    /\bround\s*\(\s*sum\s*\(\s*voters\s*\)\s*\*\s*100\.0\s*\/\s*nullif\s*\(\s*sum\s*\(\s*census\s*\)\s*,\s*0\s*\)\s*,\s*2\s*\)/i,
    "ROUND(SUM(voters) * 100.0 / NULLIF(SUM(census), 0), 2)",
  );
  assert.match(sql, /\bwhere\s+election_id\s*=\s*\$1\b/i);
  assert.match(sql, /\bprovince_ine_code\s*=\s*\$2\b/i);
  assert.match(sql, /\bgroup\s+by\s+province_ine_code\b/i);
});

// R10, R16: polls_count counts distinct poll_ids over gold.poll_flat, filtered
// by the optional pollster and party slugs.
test("polls count query counts distinct poll ids with optional slug filters", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_POLLS_COUNT");

  assertReadOnlyGoldSelect(sql, "polls_count");
  assert.match(sql, /\bfrom\s+gold\.poll_flat\b/i);
  assert.match(sql, /\bcount\s*\(\s*distinct\s+poll_id\s*\)/i);
  assert.match(sql, /\$1::text\b/i);
  assert.match(sql, /\$2::text\b/i);
  assert.match(sql, /\bpollster_slug\s*=\s*\$1\b/i);
  assert.match(sql, /\bparty_slug\s*=\s*\$2\b/i);
});

// R3, R10, R16: polls_page_ids pages the distinct polls chronologically
// descending with LIMIT $3 OFFSET $4 and the same optional slug filters.
test("polls page ids query orders chronologically and pages with limit/offset", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_POLLS_PAGE_IDS");

  assertReadOnlyGoldSelect(sql, "polls_page_ids");
  assert.match(sql, /\bfrom\s+gold\.poll_flat\b/i);
  assert.match(
    sql,
    /\bgroup\s+by\s+poll_id\s*,\s*fieldwork_end\s*,\s*fieldwork_start\b/i,
  );
  assert.match(
    sql,
    /\border\s+by\s+coalesce\s*\(\s*fieldwork_end\s*,\s*fieldwork_start\s*\)\s+desc\s+nulls\s+last\s*,\s*poll_id\s+desc\b/i,
  );
  assert.match(sql, /\blimit\s+\$3\s+offset\s+\$4\b/i);
  assert.match(sql, /\$1::text\b/i);
  assert.match(sql, /\$2::text\b/i);
  assert.match(sql, /\bpollster_slug\s*=\s*\$1\b/i);
  assert.match(sql, /\bparty_slug\s*=\s*\$2\b/i);
});

// R3, R4, R10, R16: poll_rows_by_ids reads every column the DTO maps for the
// page ids and orders polls and their party results with the approved keys.
test("poll rows by ids query filters ANY($1::int[]) and orders results", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_POLL_ROWS_BY_IDS");

  assertReadOnlyGoldSelect(sql, "poll_rows_by_ids");
  assert.match(sql, /\bfrom\s+gold\.poll_flat\b/i);
  assert.match(sql, /\bpoll_id\s*=\s*any\s*\(\s*\$1::int\[\]\s*\)/i);
  for (const column of [
    "poll_id",
    "pollster_id",
    "pollster_slug",
    "pollster_name",
    "source",
    "election_type",
    "election_id",
    "fieldwork_start",
    "fieldwork_end",
    "sample_size",
    "turnout",
    "revision_id",
    "party_id",
    "party_slug",
    "party_name",
    "party_color",
    "pct",
    "seats_min",
    "seats_max",
  ]) {
    assert.match(sql, new RegExp(`\\b${column}\\b`, "i"), `falta ${column}`);
  }
  assert.match(
    sql,
    /\border\s+by\s+coalesce\s*\(\s*fieldwork_end\s*,\s*fieldwork_start\s*\)\s+desc\s+nulls\s+last\s*,\s*poll_id\s+desc\b/i,
    "sondeos por fecha descendente",
  );
  assert.match(
    sql,
    /\bpct\s+desc\s+nulls\s+last\s*,\s*seats_max\s+desc\s+nulls\s+last\s*,\s*seats_min\s+desc\s+nulls\s+last\s*,\s*party_name\s+asc\b/i,
    "resultados por pct, escaños y nombre",
  );
});

// R10, R16: the filter option lists are distinct read-only SELECTs over
// gold.poll_flat ordered by the visible label.
test("poll pollsters and parties queries list the distinct filter options", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const pollsters = exportedSql(gold, "SQL_POLL_POLLSTERS");
  const parties = exportedSql(gold, "SQL_POLL_PARTIES");

  assertReadOnlyGoldSelect(pollsters, "poll_pollsters");
  assert.match(pollsters, /\bfrom\s+gold\.poll_flat\b/i);
  assert.match(pollsters, /\bdistinct\b/i);
  for (const column of ["pollster_slug", "pollster_name"]) {
    assert.match(pollsters, new RegExp(`\\b${column}\\b`, "i"), `falta ${column}`);
  }
  assert.match(
    pollsters,
    /\border\s+by\s+pollster_name\s+asc\s*,\s*pollster_slug\s+asc\b/i,
  );

  assertReadOnlyGoldSelect(parties, "poll_parties");
  assert.match(parties, /\bfrom\s+gold\.poll_flat\b/i);
  assert.match(parties, /\bdistinct\b/i);
  for (const column of ["party_slug", "party_name", "party_color"]) {
    assert.match(parties, new RegExp(`\\b${column}\\b`, "i"), `falta ${column}`);
  }
  assert.match(
    parties,
    /\border\s+by\s+party_name\s+asc\s*,\s*party_slug\s+asc\b/i,
  );
});

// R9, R10, R16: poll_revisions lists the distinct Wikipedia revisions newest
// first so the attribution block keeps every loaded source.
test("poll revisions query lists distinct revision ids descending", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_POLL_REVISIONS");

  assertReadOnlyGoldSelect(sql, "poll_revisions");
  assert.match(sql, /\bfrom\s+gold\.poll_flat\b/i);
  assert.match(sql, /\bdistinct\s+revision_id\b/i);
  assert.match(sql, /\border\s+by\s+revision_id\s+desc\b/i);
});

// R9, R16, R21: poll_by_id reads one poll by its id with every DTO column and
// the party order used by the detail fiche.
test("poll by id query filters $1 and orders the party results", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const sql = exportedSql(gold, "SQL_POLL_BY_ID");

  assertReadOnlyGoldSelect(sql, "poll_by_id");
  assert.match(sql, /\bfrom\s+gold\.poll_flat\b/i);
  assert.match(sql, /\bwhere\s+poll_id\s*=\s*\$1\b/i);
  assert.doesNotMatch(sql, /\$2\b/, "el detalle solo recibe el id");
  for (const column of [
    "poll_id",
    "pollster_id",
    "pollster_slug",
    "pollster_name",
    "source",
    "election_type",
    "election_id",
    "fieldwork_start",
    "fieldwork_end",
    "sample_size",
    "turnout",
    "revision_id",
    "party_id",
    "party_slug",
    "party_name",
    "party_color",
    "pct",
    "seats_min",
    "seats_max",
  ]) {
    assert.match(sql, new RegExp(`\\b${column}\\b`, "i"), `falta ${column}`);
  }
  assert.match(
    sql,
    /\border\s+by\s+pct\s+desc\s+nulls\s+last\s*,\s*seats_max\s+desc\s+nulls\s+last\s*,\s*seats_min\s+desc\s+nulls\s+last\s*,\s*party_name\s+asc\s*,\s*party_slug\s+asc\b/i,
    "partidos por pct, escaños, nombre y slug",
  );
});

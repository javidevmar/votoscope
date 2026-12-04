import assert from "node:assert/strict";
import { after, test } from "node:test";

import { getPool, queryRows } from "../app/api/_lib/db.ts";
import {
  getLatestElection,
  getNationalResults,
} from "../app/api/_lib/gold.ts";

const UNAVAILABLE =
  /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|does not exist|password authentication|connect/i;

after(async () => {
  if (process.env.DATABASE_URL) await getPool().end();
});

function skipIfUnavailable(t: { skip: (reason?: string) => void }, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  if (UNAVAILABLE.test(message)) {
    t.skip(`Postgres no disponible: ${message}`);
    return;
  }
  throw error;
}

// R2, R3: the service reads the latest election and its national results.
test("latest election matches max(election_date) and national results are typed", async (t) => {
  if (!process.env.DATABASE_URL) {
    t.skip("DATABASE_URL no está definida");
    return;
  }

  let election;
  try {
    election = await getLatestElection();
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }

  if (!election) {
    t.skip("gold.election_summary está vacía");
    return;
  }

  const [latest] = await queryRows<{ max_date: string }>(
    "SELECT max(election_date)::text AS max_date FROM gold.election_summary",
  );
  const localDate = [
    election.electionDate.getFullYear(),
    String(election.electionDate.getMonth() + 1).padStart(2, "0"),
    String(election.electionDate.getDate()).padStart(2, "0"),
  ].join("-");
  assert.equal(
    localDate,
    latest.max_date,
    "la última elección es la de election_date máxima",
  );

  assert.equal(typeof election.electionId, "number");
  assert.equal(typeof election.electionType, "string");
  assert.ok(election.electionName === null || typeof election.electionName === "string");
  for (const value of [
    election.census,
    election.nullVotes,
    election.blankVotes,
    election.candidatureVotes,
    election.validVotes,
    election.voters,
  ]) {
    assert.equal(typeof value, "number");
    assert.ok(Number.isFinite(value));
  }
  assert.ok(
    election.turnoutPct === null ||
      (typeof election.turnoutPct === "number" && Number.isFinite(election.turnoutPct)),
  );

  const results = await getNationalResults(election.electionId);
  assert.ok(results.length > 0, "hay resultados nacionales");
  for (let index = 0; index < results.length; index += 1) {
    const result = results[index];
    assert.equal(typeof result.partyId, "number");
    assert.equal(typeof result.partySlug, "string");
    assert.equal(typeof result.partyName, "string");
    assert.ok(result.partyColor === null || typeof result.partyColor === "string");
    assert.equal(typeof result.votes, "number");
    assert.ok(result.pct === null || (result.pct >= 0 && result.pct <= 100));
    if (index > 0) {
      assert.ok(
        results[index - 1].votes >= result.votes,
        "los resultados llegan ordenados por votos descendentes",
      );
    }
  }
});

// R6, R9, R17: live list/detail/seats — descending elections, 404 by absence and
// the 350 Congress seats summed with the default D'Hondt method.
test("live: elections descend, getElectionById resolves or misses and seats sum to 350", async (t) => {
  const gold = await import("../app/api/_lib/gold.ts");
  assert.equal(typeof gold.getElections, "function", "falta getElections");
  assert.equal(typeof gold.getElectionById, "function", "falta getElectionById");
  assert.equal(typeof gold.getNationalSeats, "function", "falta getNationalSeats");

  if (!process.env.DATABASE_URL) {
    t.skip("DATABASE_URL no está definida");
    return;
  }

  let elections;
  try {
    elections = await gold.getElections();
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }
  if (elections.length === 0) {
    t.skip("gold.election_summary está vacía");
    return;
  }

  for (let index = 1; index < elections.length; index += 1) {
    const previous = elections[index - 1];
    const current = elections[index];
    const previousDay = previous.electionDate.getTime();
    const currentDay = current.electionDate.getTime();
    assert.ok(
      previousDay > currentDay ||
        (previousDay === currentDay && previous.electionId > current.electionId),
      "las elecciones llegan por election_date DESC, election_id DESC",
    );
  }

  const existing = await gold.getElectionById(elections[0].electionId);
  assert.ok(existing, "la elección existente se encuentra");
  assert.equal(existing.electionId, elections[0].electionId);
  assert.equal(existing.electionDate.getTime(), elections[0].electionDate.getTime());
  assert.equal(
    await gold.getElectionById(999_999_999),
    null,
    "una elección inexistente no existe",
  );

  const congress = elections.find((entry) => entry.electionType === "congress");
  if (!congress) {
    t.skip("no hay elecciones al Congreso en gold.election_summary");
    return;
  }

  const seats = await gold.getNationalSeats(congress.electionId);
  assert.ok(seats.length > 0, "hay escaños nacionales para el Congreso");
  let total = 0;
  for (const seat of seats) {
    assert.equal(typeof seat.partyId, "number");
    assert.equal(typeof seat.seats, "number");
    assert.ok(Number.isFinite(seat.seats) && seat.seats > 0);
    total += seat.seats;
  }
  assert.equal(total, 350, "las provincias de una general suman 350 escaños");
});

// R13: debug logging during a real query never leaks the connection or credentials.
test("debug logs never contain the connection URL or password", async (t) => {
  const url = process.env.DATABASE_URL;
  if (!url) {
    t.skip("DATABASE_URL no está definida");
    return;
  }

  const originalLevel = process.env.LOG_LEVEL;
  const originalConsole = { log: console.log, warn: console.warn, error: console.error };
  const lines: string[] = [];
  process.env.LOG_LEVEL = "debug";
  console.log = (line: string) => lines.push(line);
  console.warn = (line: string) => lines.push(line);
  console.error = (line: string) => lines.push(line);

  try {
    await getLatestElection();
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  } finally {
    console.log = originalConsole.log;
    console.warn = originalConsole.warn;
    console.error = originalConsole.error;
    if (originalLevel === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = originalLevel;
  }

  assert.ok(lines.length > 0, "LOG_LEVEL=debug registra la consulta");
  const output = lines.join("\n");
  assert.ok(!output.includes(url), "los logs no incluyen DATABASE_URL");
  const password = new URL(url).password;
  if (password) assert.ok(!output.includes(password), "los logs no incluyen la contraseña");
});

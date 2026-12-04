import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import * as latestElectionRoute from "../app/api/gold/latest-election/route.ts";
import * as nationalResultsRoute from "../app/api/gold/national-results/route.ts";
import { parseElectionId } from "../app/api/_lib/params.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const ROUTES = [
  "app/api/gold/latest-election/route.ts",
  "app/api/gold/national-results/route.ts",
  "app/api/gold/elections/route.ts",
];
const DYNAMIC_ROUTES = [
  "app/api/gold/elections/[id]/route.ts",
  "app/api/gold/elections/[id]/series/route.ts",
];
const APPROVED_ROUTES = [
  "app/api/gold/elections/[id]/route.ts",
  "app/api/gold/elections/[id]/series/route.ts",
  "app/api/gold/elections/route.ts",
  "app/api/gold/latest-election/route.ts",
  "app/api/gold/national-results/route.ts",
];

function read(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

function filesUnder(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const relative = `${dir}/${entry.name}`;
    return entry.isDirectory() ? filesUnder(relative) : [relative];
  });
}

// R2: electionId is a positive integer or a RangeError.
test("parseElectionId accepts positive integers and rejects everything else", () => {
  assert.equal(parseElectionId("1"), 1);
  assert.equal(parseElectionId("2023"), 2023);
  for (const raw of [null, "0", "-1", "abc", "", "1.5", " 1"]) {
    assert.throws(() => parseElectionId(raw), RangeError, `debe rechazar ${raw}`);
  }
});

// R2, R4, R19: each route exports GET, opts out of static rendering and caching.
test("each Route Handler declares GET, force-dynamic and Cache-Control: no-store", async () => {
  for (const path of ROUTES) {
    const source = read(path);
    assert.match(source, /export\s+(?:async\s+)?function\s+GET\b/, `${path}: falta GET`);
    assert.match(
      source,
      /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/,
      `${path}: falta force-dynamic`,
    );
    // The elections route may delegate the header to _lib/elections.ts.
    const noStore =
      /no-store/.test(source) ||
      (path.endsWith("/elections/route.ts") &&
        /no-store/.test(read("app/api/_lib/elections.ts")));
    assert.ok(noStore, `${path}: falta Cache-Control: no-store`);
    assert.doesNotMatch(source, /\b(?:SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)\b/);
    assert.doesNotMatch(source, /(?:from\s+["']pg["']|require\(\s*["']pg["']\s*\))/);
  }

  assert.equal(typeof latestElectionRoute.GET, "function");
  assert.equal(latestElectionRoute.dynamic, "force-dynamic");
  assert.equal(typeof nationalResultsRoute.GET, "function");
  assert.equal(nationalResultsRoute.dynamic, "force-dynamic");

  const electionsRoute = await import("../app/api/gold/elections/route.ts");
  assert.equal(typeof electionsRoute.GET, "function", "elections: falta GET");
  assert.equal(electionsRoute.dynamic, "force-dynamic", "elections: falta force-dynamic");
});

// R4: bad input is a 400 without touching the database; errors keep the no-store contract.
test("national-results returns 400 for an invalid electionId without a database", async () => {
  for (const query of ["", "?electionId=0", "?electionId=-1", "?electionId=abc"]) {
    const response = await nationalResultsRoute.GET(
      new Request(`http://localhost/api/gold/national-results${query}`),
    );
    assert.equal(response.status, 400, `query ${query}`);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = (await response.json()) as { error?: string };
    assert.equal(typeof body.error, "string");
  }
});

type ElectionRow = {
  electionId: number;
  electionType: string;
  electionDate: Date;
  electionName: string | null;
  census: number;
  nullVotes: number;
  blankVotes: number;
  candidatureVotes: number;
  validVotes: number;
  voters: number;
  turnoutPct: number | null;
};

function election(overrides: Partial<ElectionRow>): ElectionRow {
  return {
    electionId: 1,
    electionType: "congress",
    electionDate: new Date(2023, 6, 23),
    electionName: null,
    census: 37466432,
    nullVotes: 100,
    blankVotes: 200,
    candidatureVotes: 300,
    validVotes: 500,
    voters: 600,
    turnoutPct: 66.04,
    ...overrides,
  };
}

// R19: handleListElections serializes pg Dates as "YYYY-MM-DD", preserves the
// descending order and always answers Cache-Control: no-store.
test("handleListElections returns 200 { elections } with ISO dates and no-store", async () => {
  const { handleListElections } = await import("../app/api/_lib/elections.ts");
  const rows = [
    election({ electionId: 2, electionDate: new Date(2023, 6, 23), electionName: null }),
    election({
      electionId: 1,
      electionType: "congress",
      electionDate: new Date(2019, 10, 10),
      electionName: "Elecciones generales 2019",
      turnoutPct: null,
    }),
  ];

  const response = await handleListElections({ getElections: async () => rows });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = (await response.json()) as { elections?: Record<string, unknown>[] };
  assert.deepEqual(Object.keys(body), ["elections"]);
  assert.equal(body.elections?.length, 2);

  const elections = body.elections ?? [];
  assert.deepEqual(
    elections.map((entry) => entry.electionDate),
    ["2023-07-23", "2019-11-10"],
  );
  assert.deepEqual(
    elections.map((entry) => entry.electionId),
    [2, 1],
  );
  for (const entry of elections) {
    assert.match(String(entry.electionDate), /^\d{4}-\d{2}-\d{2}$/);
  }
  assert.equal(elections[0].electionName, null);
  assert.equal(elections[1].turnoutPct, null);
});

// R8, R19: an empty gold.election_summary is a 200 with an empty list, not an error.
test("handleListElections returns 200 with an empty elections array", async () => {
  const { handleListElections } = await import("../app/api/_lib/elections.ts");
  const response = await handleListElections({ getElections: async () => [] });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { elections: [] });
});

// R23: an unexpected reader failure is a masked 500 with no credentials, stack
// or SQL in the payload, logged and served with Cache-Control: no-store.
test("handleListElections masks failures as 500 { error: internal } and logs them", async () => {
  const { handleListElections } = await import("../app/api/_lib/elections.ts");
  const secret = "postgresql://votoscope_web:s3cret-pw@localhost:5434/votoscope";
  const logged: string[] = [];

  const response = await handleListElections(
    {
      getElections: async () => {
        throw new Error(`connect failed for ${secret}`);
      },
    },
    { error: (message: string) => logged.push(message) },
  );

  assert.equal(response.status, 500);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const text = await response.text();
  assert.deepEqual(JSON.parse(text), { error: "internal" });
  assert.doesNotMatch(text, /postgresql|votoscope_web|s3cret|\bat\s+\S+:\d+:\d+/i);
  assert.ok(logged.length > 0, "el fallo se registra en el logger");
});

// R21: the seat method is optional (default dhondt) and validates the closed regex.
test("parseSeatMethod defaults to dhondt and enforces the method regex", async () => {
  const { parseSeatMethod } = await import("../app/api/_lib/params.ts");

  assert.equal(parseSeatMethod(null), "dhondt");
  assert.equal(parseSeatMethod("dhondt"), "dhondt");
  assert.equal(parseSeatMethod("sainte_lague"), "sainte_lague");
  assert.equal(parseSeatMethod("a"), "a");
  assert.equal(parseSeatMethod("a".repeat(30)), "a".repeat(30));
  for (const raw of [
    "",
    "BAD!",
    "Dhondt",
    "1abc",
    "_dhondt",
    "dhondt ",
    "a".repeat(31),
    "dhondt;",
    "ñ",
  ]) {
    assert.throws(
      () => parseSeatMethod(raw),
      RangeError,
      `debe rechazar ${JSON.stringify(raw)}`,
    );
  }
});

// R20, R21, R22: the BFF is exactly the five handlers fixed by the design.
test("BFF inventory: exactly the five approved Route Handlers under app/api/gold", () => {
  const routes = filesUnder("app/api/gold")
    .filter((file) => file.endsWith("/route.ts"))
    .sort();
  assert.deepEqual(routes, APPROVED_ROUTES);
});

// R20, R14: the series payload builds `voteBars` with the same >3% national
// helper as the chart, not with the seat-based bar selection.
test("series voteBars use the >3% national helper", () => {
  const source = read("app/api/_lib/elections.ts");
  assert.match(
    source,
    /from\s+["']\.\.\/\.\.\/\.\.\/lib\/hemicycle\.ts["']/,
    "importa la lógica pura de lib/hemicycle.ts",
  );
  assert.match(
    source,
    /\bselectNationalBarParties\b/,
    "usa selectNationalBarParties",
  );
  assert.match(
    source,
    /voteBars\s*:\s*selectNationalBarParties\s*\(\s*merged\s*\)/,
    "voteBars aplica el filtro >3 % a los resultados",
  );
  assert.doesNotMatch(
    source,
    /voteBars\s*:\s*selectVoteBarParties\s*\(/,
    "voteBars no usa la selección por escaños",
  );
});

// R20, R21, R22: the two dynamic handlers follow the same Route Handler contract.
test("dynamic Route Handlers declare GET, force-dynamic and Cache-Control: no-store", () => {
  for (const path of DYNAMIC_ROUTES) {
    const source = read(path);
    assert.match(source, /export\s+(?:async\s+)?function\s+GET\b/, `${path}: falta GET`);
    assert.match(
      source,
      /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/,
      `${path}: falta force-dynamic`,
    );
    const noStore =
      /no-store/.test(source) || /no-store/.test(read("app/api/_lib/elections.ts"));
    assert.ok(noStore, `${path}: falta Cache-Control: no-store`);
    assert.match(source, /await\s+[\w.]*params/, `${path}: debe esperar params`);
    assert.doesNotMatch(source, /\b(?:SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)\b/);
    assert.doesNotMatch(source, /(?:from\s+["']pg["']|require\(\s*["']pg["']\s*\))/);
  }
});

// R21: both dynamic handlers reject bad input before touching PostgreSQL.
test("detail and series Route Handlers answer 400 and no-store for invalid id or method", async () => {
  const detailRoute = await import("../app/api/gold/elections/[id]/route.ts");
  const seriesRoute = await import("../app/api/gold/elections/[id]/series/route.ts");
  const context = (id: string) => ({ params: Promise.resolve({ id }) });

  for (const [label, route] of [
    ["detail", detailRoute],
    ["series", seriesRoute],
  ] as const) {
    const badId = await route.GET(
      new Request("http://localhost/api/gold/elections/abc"),
      context("abc"),
    );
    assert.equal(badId.status, 400, `${label}: id inválido`);
    assert.equal(badId.headers.get("cache-control"), "no-store");
    assert.deepEqual(await badId.json(), { error: "invalid_election_id" });

    const badMethod = await route.GET(
      new Request("http://localhost/api/gold/elections/1?method=BAD!"),
      context("1"),
    );
    assert.equal(badMethod.status, 400, `${label}: method inválido`);
    assert.equal(badMethod.headers.get("cache-control"), "no-store");
    assert.deepEqual(await badMethod.json(), { error: "invalid_method" });
  }
});

type NationalResultRow = {
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  votes: number;
  pct: number | null;
};

type NationalSeatRow = { partyId: number; seats: number };

type MergedRow = NationalResultRow & { seats: number };

type ElectionDto = Omit<ElectionRow, "electionDate"> & { electionDate: string };

type TurnoutDto = {
  census: number;
  voters: number;
  abstention: number;
  turnoutPct: number | null;
  abstentionPct: number | null;
  validVotes: number;
  candidatureVotes: number;
  blankVotes: number;
  nullVotes: number;
};

type DetailBody = {
  election: ElectionDto;
  summary: TurnoutDto;
  results: MergedRow[];
  totalSeats: number;
  method: string;
};

type SeriesBody = {
  electionId: number;
  method: string;
  totalSeats: number;
  majorityThreshold: number | null;
  seatChartMode: string;
  seats: MergedRow[];
  voteBars: MergedRow[];
  turnout: TurnoutDto;
};

const RESULTS: NationalResultRow[] = [
  {
    partyId: 1,
    partySlug: "pp",
    partyName: "Partido Popular",
    partyColor: "#1e3a8a",
    votes: 8_000_000,
    pct: 33.05,
  },
  {
    partyId: 2,
    partySlug: "psoe",
    partyName: "PSOE",
    partyColor: "#dc2626",
    votes: 7_000_000,
    pct: 28.92,
  },
  {
    partyId: 3,
    partySlug: "vox",
    partyName: "VOX",
    partyColor: "#16a34a",
    votes: 3_000_000,
    pct: 12.39,
  },
  {
    partyId: 4,
    partySlug: "sumar",
    partyName: "Sumar",
    partyColor: "#e11d48",
    votes: 3_000_000,
    pct: 12.39,
  },
  {
    partyId: 5,
    partySlug: "junts",
    partyName: "Junts",
    partyColor: null,
    votes: 400_000,
    pct: 1.65,
  },
  {
    partyId: 6,
    partySlug: "pacma",
    partyName: "PACMA",
    partyColor: null,
    votes: 100_000,
    pct: 0.41,
  },
];

const SEATS: NationalSeatRow[] = [
  { partyId: 1, seats: 137 },
  { partyId: 2, seats: 121 },
  { partyId: 3, seats: 33 },
  { partyId: 4, seats: 31 },
  { partyId: 5, seats: 28 },
];

function readerFor(
  calls: string[],
  data: {
    election?: ElectionRow | null;
    results?: NationalResultRow[];
    seats?: NationalSeatRow[];
  } = {},
) {
  return {
    getElectionById: async (electionId: number) => {
      calls.push(`election:${electionId}`);
      return data.election === undefined ? election({ electionId }) : data.election;
    },
    getNationalResults: async (electionId: number) => {
      calls.push(`results:${electionId}`);
      return data.results ?? RESULTS;
    },
    getNationalSeats: async (electionId: number, method: string) => {
      calls.push(`seats:${electionId}:${method}`);
      return data.seats ?? SEATS;
    },
  };
}

// R10, R20: detail merges national results with their seats and the turnout.
test("handleGetElectionDetail returns 200 with the merged standing and turnout", async () => {
  const { handleGetElectionDetail } = await import("../app/api/_lib/elections.ts");
  const calls: string[] = [];
  const response = await handleGetElectionDetail(
    "2023",
    null,
    readerFor(calls, { election: election({ electionId: 2023 }) }),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = (await response.json()) as DetailBody;

  assert.deepEqual(Object.keys(body).sort(), [
    "election",
    "method",
    "results",
    "summary",
    "totalSeats",
  ]);
  assert.equal(body.method, "dhondt");
  assert.equal(body.election.electionId, 2023);
  assert.equal(body.election.electionDate, "2023-07-23");
  assert.equal(body.totalSeats, 350);

  assert.deepEqual(
    body.results.map((entry) => entry.partyId),
    [1, 2, 3, 4, 5, 6],
    "orden seats DESC, votes DESC, partyName ASC",
  );
  assert.deepEqual(
    body.results.map((entry) => entry.seats),
    [137, 121, 33, 31, 28, 0],
  );
  assert.equal(body.results[4].partyColor, null, "partyColor nulo se conserva");
  assert.equal(body.results[2].votes, 3_000_000);

  assert.deepEqual(body.summary, {
    census: 37466432,
    voters: 600,
    abstention: 37465832,
    turnoutPct: 66.04,
    abstentionPct: 33.96,
    validVotes: 500,
    candidatureVotes: 300,
    blankVotes: 200,
    nullVotes: 100,
  });
  assert.ok(calls.includes("election:2023"));
  assert.ok(calls.includes("results:2023"));
  assert.ok(calls.includes("seats:2023:dhondt"));
  assert.equal(calls.length, 3);
});

// R21: invalid ids and methods are 400 before any reader is touched.
test("handleGetElectionDetail rejects invalid id or method with 400 before reading", async () => {
  const { handleGetElectionDetail } = await import("../app/api/_lib/elections.ts");
  const calls: string[] = [];
  const reader = readerFor(calls);

  for (const [rawId, rawMethod, error] of [
    ["abc", null, "invalid_election_id"],
    ["0", null, "invalid_election_id"],
    ["-1", null, "invalid_election_id"],
    ["2023", "BAD!", "invalid_method"],
    ["2023", "Dhondt", "invalid_method"],
    ["2023", "", "invalid_method"],
  ] as const) {
    const response = await handleGetElectionDetail(rawId, rawMethod, reader);
    assert.equal(response.status, 400, `${rawId} / ${rawMethod}`);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error });
  }
  assert.deepEqual(calls, [], "no se consulta la base de datos");
});

// R22: a missing election is 404 without querying results or seats.
test("handleGetElectionDetail answers 404 without reading results or seats", async () => {
  const { handleGetElectionDetail } = await import("../app/api/_lib/elections.ts");
  const calls: string[] = [];
  const reader = {
    ...readerFor(calls, { election: null }),
    getNationalResults: async () => {
      throw new Error("no debe consultar gold.result_by_area");
    },
    getNationalSeats: async () => {
      throw new Error("no debe consultar gold.election_seat");
    },
  };

  const response = await handleGetElectionDetail("999999999", null, reader);

  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { error: "election_not_found" });
  assert.deepEqual(calls, ["election:999999999"]);
});

// R23: a failing detail read is masked as 500 and logged without credentials.
test("handleGetElectionDetail masks failures as 500 and logs without credentials", async () => {
  const { handleGetElectionDetail } = await import("../app/api/_lib/elections.ts");
  const secret = "postgresql://votoscope_web:s3cret-pw@localhost:5434/votoscope";
  const logged: string[] = [];

  const response = await handleGetElectionDetail(
    "2023",
    null,
    {
      getElectionById: async () => {
        throw new Error(`connect failed for ${secret}`);
      },
      getNationalResults: async () => [],
      getNationalSeats: async () => [],
    },
    { error: (message: string) => logged.push(message) },
  );

  assert.equal(response.status, 500);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const text = await response.text();
  assert.deepEqual(JSON.parse(text), { error: "internal" });
  assert.doesNotMatch(text, /postgresql|votoscope_web|s3cret|\bat\s+\S+:\d+:\d+/i);
  assert.ok(logged.length > 0, "el fallo se registra en el logger");
  assert.doesNotMatch(logged.join("\n"), /postgresql|s3cret/i);
});

// R20, R11: series exposes the seat chart mode, majority and vote bars.
test("handleGetElectionSeries returns 200 with the seat and turnout payload", async () => {
  const { handleGetElectionSeries } = await import("../app/api/_lib/elections.ts");
  const calls: string[] = [];
  const response = await handleGetElectionSeries(
    "2023",
    null,
    readerFor(calls, { election: election({ electionId: 2023 }) }),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = (await response.json()) as SeriesBody;

  assert.deepEqual(Object.keys(body).sort(), [
    "electionId",
    "majorityThreshold",
    "method",
    "seatChartMode",
    "seats",
    "totalSeats",
    "turnout",
    "voteBars",
  ]);
  assert.equal(body.electionId, 2023);
  assert.equal(body.method, "dhondt");
  assert.equal(body.totalSeats, 350);
  assert.equal(body.majorityThreshold, 176);
  assert.equal(body.seatChartMode, "circles");
  assert.deepEqual(
    body.seats.map((entry) => entry.partyId),
    [1, 2, 3, 4, 5],
    "solo partidos con escaños, ordenados",
  );
  assert.ok(body.seats.every((entry) => entry.seats > 0));
  assert.deepEqual(
    body.voteBars.map((entry) => entry.partyId),
    [1, 2, 4, 3],
    "solo pct > 3, con votos DESC y nombre ASC en el empate",
  );
  assert.ok(
    body.voteBars.every(
      (entry) => entry.pct !== null && entry.pct > 3,
    ),
    "el 1,65 % y el 0,41 % quedan fuera de voteBars",
  );
  assert.equal(body.turnout.abstention, 37465832);
  assert.equal(body.turnout.abstentionPct, 33.96);
  assert.ok(calls.includes("seats:2023:dhondt"));
});

// R11, R12, R13: series maps <25 seats to half-donut and 0 seats to empty.
test("handleGetElectionSeries maps the seat chart mode at the 25-seat threshold", async () => {
  const { handleGetElectionSeries } = await import("../app/api/_lib/elections.ts");
  const calls: string[] = [];

  const halfDonut = await handleGetElectionSeries(
    "2023",
    null,
    readerFor(calls, {
      election: election({ electionId: 2023 }),
      seats: [
        { partyId: 1, seats: 12 },
        { partyId: 2, seats: 8 },
      ],
    }),
  );
  const small = (await halfDonut.json()) as SeriesBody;
  assert.equal(small.totalSeats, 20);
  assert.equal(small.majorityThreshold, 11);
  assert.equal(small.seatChartMode, "half-donut");
  assert.equal(small.seats.length, 2);

  const empty = await handleGetElectionSeries(
    "2023",
    null,
    readerFor(calls, {
      election: election({ electionId: 2023 }),
      seats: [],
    }),
  );
  const missing = (await empty.json()) as SeriesBody;
  assert.equal(missing.totalSeats, 0);
  assert.equal(missing.majorityThreshold, null);
  assert.equal(missing.seatChartMode, "empty");
  assert.deepEqual(missing.seats, []);
  assert.deepEqual(
    missing.voteBars.map((entry) => entry.partyId),
    [1, 2, 4, 3],
    "sin escaños, voteBars filtra por pct > 3 y ordena por votos",
  );
  assert.ok(missing.voteBars.every((entry) => entry.seats === 0));
});

// R21, R22: series rejects bad input with 400 and a missing election with 404.
test("handleGetElectionSeries answers 400/404 without reading results or seats", async () => {
  const { handleGetElectionSeries } = await import("../app/api/_lib/elections.ts");
  const calls: string[] = [];
  const reader = {
    ...readerFor(calls, { election: null }),
    getNationalResults: async () => {
      throw new Error("no debe consultar gold.result_by_area");
    },
    getNationalSeats: async () => {
      throw new Error("no debe consultar gold.election_seat");
    },
  };

  for (const [rawId, rawMethod, error] of [
    ["abc", null, "invalid_election_id"],
    ["2023", "BAD!", "invalid_method"],
  ] as const) {
    const response = await handleGetElectionSeries(rawId, rawMethod, reader);
    assert.equal(response.status, 400, `${rawId} / ${rawMethod}`);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error });
  }
  assert.deepEqual(calls, [], "no se consulta la base de datos");

  const missing = await handleGetElectionSeries("999999999", null, reader);
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get("cache-control"), "no-store");
  assert.deepEqual(await missing.json(), { error: "election_not_found" });
  assert.deepEqual(calls, ["election:999999999"]);
});

// R23: a failing series read is masked as 500 and logged without credentials.
test("handleGetElectionSeries masks failures as 500 and logs without credentials", async () => {
  const { handleGetElectionSeries } = await import("../app/api/_lib/elections.ts");
  const secret = "postgresql://votoscope_web:s3cret-pw@localhost:5434/votoscope";
  const logged: string[] = [];

  const response = await handleGetElectionSeries(
    "2023",
    null,
    {
      getElectionById: async () => {
        throw new Error(`connect failed for ${secret}`);
      },
      getNationalResults: async () => [],
      getNationalSeats: async () => [],
    },
    { error: (message: string) => logged.push(message) },
  );

  assert.equal(response.status, 500);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const text = await response.text();
  assert.deepEqual(JSON.parse(text), { error: "internal" });
  assert.doesNotMatch(text, /postgresql|votoscope_web|s3cret|\bat\s+\S+:\d+:\d+/i);
  assert.ok(logged.length > 0, "el fallo se registra en el logger");
  assert.doesNotMatch(logged.join("\n"), /postgresql|s3cret/i);
});

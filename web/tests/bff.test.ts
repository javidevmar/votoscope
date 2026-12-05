import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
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
  "app/api/gold/elections/[id]/territory/route.ts",
  "app/api/gold/elections/route.ts",
  "app/api/gold/latest-election/route.ts",
  "app/api/gold/national-results/route.ts",
  "app/api/gold/polls/[id]/route.ts",
  "app/api/gold/polls/route.ts",
];
const TERRITORY_ROUTE = "app/api/gold/elections/[id]/territory/route.ts";
const POLLS_ROUTE = "app/api/gold/polls/route.ts";
const POLLS_DETAIL_ROUTE = "app/api/gold/polls/[id]/route.ts";
const POLLS_MODULE = "app/api/_lib/polls.ts";

function requiredFunction<T>(module: object, name: string): T {
  const value = (module as Record<string, unknown>)[name];
  assert.equal(typeof value, "function", `falta la exportación ${name}`);
  return value as T;
}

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

// R13, R16: the BFF is exactly the eight handlers fixed by the design.
test("BFF inventory: exactly the eight approved Route Handlers under app/api/gold", () => {
  const routes = filesUnder("app/api/gold")
    .filter((file) => file.endsWith("/route.ts"))
    .sort();
  assert.deepEqual(routes, APPROVED_ROUTES);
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

// R20, R11: series exposes the seat chart mode, majority and turnout (no bars).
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
  ]);
  assert.equal("voteBars" in body, false, "el payload ya no incluye voteBars");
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
  assert.equal("voteBars" in missing, false, "sin barras tampoco hay voteBars");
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

// R13, R14: the territory level is only "community" | "province".
test("parseTerritoryLevel accepts community/province and rejects the rest", async () => {
  const params = await import("../app/api/_lib/params.ts");
  const parseTerritoryLevel = requiredFunction<(raw: string | null) => string>(
    params,
    "parseTerritoryLevel",
  );

  assert.equal(parseTerritoryLevel("community"), "community");
  assert.equal(parseTerritoryLevel("province"), "province");
  for (const raw of [null, "", "national", "Community", " community", "ccaa"]) {
    assert.throws(
      () => parseTerritoryLevel(raw),
      RangeError,
      `debe rechazar ${JSON.stringify(raw)}`,
    );
  }
});

// R13, R14: community INE codes are exactly "01".."19".
test("parseCommunityIneCode accepts 01..19 and rejects everything else", async () => {
  const params = await import("../app/api/_lib/params.ts");
  const parseCommunityIneCode = requiredFunction<(raw: string | null) => string>(
    params,
    "parseCommunityIneCode",
  );

  for (let code = 1; code <= 19; code += 1) {
    const raw = String(code).padStart(2, "0");
    assert.equal(parseCommunityIneCode(raw), raw);
  }
  for (const raw of [null, "", "00", "20", "1", "001", "19 ", "BAD!"]) {
    assert.throws(
      () => parseCommunityIneCode(raw),
      RangeError,
      `debe rechazar ${JSON.stringify(raw)}`,
    );
  }
});

// R13, R14: province INE codes are exactly "01".."52".
test("parseProvinceIneCode accepts 01..52 and rejects everything else", async () => {
  const params = await import("../app/api/_lib/params.ts");
  const parseProvinceIneCode = requiredFunction<(raw: string | null) => string>(
    params,
    "parseProvinceIneCode",
  );

  for (let code = 1; code <= 52; code += 1) {
    const raw = String(code).padStart(2, "0");
    assert.equal(parseProvinceIneCode(raw), raw);
  }
  for (const raw of [null, "", "00", "53", "1", "052", "28 ", "BAD!"]) {
    assert.throws(
      () => parseProvinceIneCode(raw),
      RangeError,
      `debe rechazar ${JSON.stringify(raw)}`,
    );
  }
});

// R6, R7: ?ccaa is no longer read by the detail page: the helper is gone with
// the embedded breakdown (feature 24 amendment 2026-12-04).

// R13, R20: the territory Route Handler follows the same contract as the
// dynamic handlers and delegates the SQL to the injectable BFF module.
test("territory Route Handler declares GET, force-dynamic, awaits params and no-store", () => {
  assert.ok(existsSync(join(root, TERRITORY_ROUTE)), `falta ${TERRITORY_ROUTE}`);
  assert.ok(
    existsSync(join(root, "app/api/_lib/territory.ts")),
    "falta app/api/_lib/territory.ts",
  );

  const source = read(TERRITORY_ROUTE);
  assert.match(source, /export\s+(?:async\s+)?function\s+GET\b/, "falta GET");
  assert.match(
    source,
    /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/,
    "falta force-dynamic",
  );
  assert.match(source, /await\s+[\w.]*params/, "debe esperar params");
  const noStore =
    /no-store/.test(source) ||
    /no-store/.test(read("app/api/_lib/territory.ts"));
  assert.ok(noStore, "falta Cache-Control: no-store");
  assert.doesNotMatch(source, /\b(?:SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)\b/);
  assert.doesNotMatch(source, /(?:from\s+["']pg["']|require\(\s*["']pg["']\s*\))/);
});

type CommunityResultRow = {
  communityIneCode: string;
  communityName: string;
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  votes: number;
  pct: number | null;
};

type CommunitySeatRow = {
  communityIneCode: string;
  partyId: number;
  seats: number;
};

type ProvinceResultRow = {
  communityIneCode: string;
  communityName: string;
  provinceIneCode: string;
  provinceName: string;
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  votes: number;
  pct: number | null;
};

type ProvinceSeatRow = {
  provinceIneCode: string;
  partyId: number;
  seats: number;
};

type TerritoryAreaBody = {
  level: "community" | "province";
  code: string;
  name: string;
  communityIneCode: string;
  communityName: string;
  provinceIneCode: string | null;
  provinceName: string | null;
  totalSeats: number;
  majorityThreshold: number | null;
  seatChartMode: string;
  results: Array<{
    partyId: number;
    partyName: string;
    votes: number;
    seats: number;
  }>;
};

type TerritoryBody = {
  electionId: number;
  level: "community" | "province";
  method: string;
  communityIneCode: string | null;
  provinceIneCode: string | null;
  areas: TerritoryAreaBody[];
};

const COMMUNITY_RESULTS: CommunityResultRow[] = [
  {
    communityIneCode: "01",
    communityName: "Andalucía",
    partyId: 1,
    partySlug: "partido-a",
    partyName: "Partido A",
    partyColor: "#00447c",
    votes: 200,
    pct: 20,
  },
  {
    communityIneCode: "01",
    communityName: "Andalucía",
    partyId: 2,
    partySlug: "partido-b",
    partyName: "Partido B",
    partyColor: null,
    votes: 100,
    pct: 10,
  },
  {
    communityIneCode: "02",
    communityName: "Aragón",
    partyId: 10,
    partySlug: "partido-a",
    partyName: "Partido A",
    partyColor: "#00447c",
    votes: 1000,
    pct: 50,
  },
];

const COMMUNITY_SEATS: CommunitySeatRow[] = [
  { communityIneCode: "01", partyId: 1, seats: 4 },
  { communityIneCode: "01", partyId: 2, seats: 2 },
  { communityIneCode: "02", partyId: 10, seats: 30 },
];

const PROVINCE_RESULTS: ProvinceResultRow[] = [
  {
    communityIneCode: "01",
    communityName: "Andalucía",
    provinceIneCode: "41",
    provinceName: "Sevilla",
    partyId: 1,
    partySlug: "partido-a",
    partyName: "Partido A",
    partyColor: "#00447c",
    votes: 800,
    pct: 80,
  },
  {
    communityIneCode: "01",
    communityName: "Andalucía",
    provinceIneCode: "41",
    provinceName: "Sevilla",
    partyId: 2,
    partySlug: "partido-b",
    partyName: "Partido B",
    partyColor: null,
    votes: 200,
    pct: 20,
  },
  {
    communityIneCode: "01",
    communityName: "Andalucía",
    provinceIneCode: "04",
    provinceName: "Almería",
    partyId: 1,
    partySlug: "partido-a",
    partyName: "Partido A",
    partyColor: "#00447c",
    votes: 500,
    pct: 50,
  },
];

const PROVINCE_SEATS: ProvinceSeatRow[] = [
  { provinceIneCode: "41", partyId: 1, seats: 8 },
  { provinceIneCode: "41", partyId: 2, seats: 4 },
  { provinceIneCode: "04", partyId: 1, seats: 6 },
];

const PROVINCE_RESULTS_BY_CODE: ProvinceResultRow[] = [
  {
    communityIneCode: "13",
    communityName: "Comunidad de Madrid",
    provinceIneCode: "28",
    provinceName: "Madrid",
    partyId: 20,
    partySlug: "partido-a",
    partyName: "Partido A",
    partyColor: "#00447c",
    votes: 2000,
    pct: 60,
  },
  {
    communityIneCode: "13",
    communityName: "Comunidad de Madrid",
    provinceIneCode: "28",
    provinceName: "Madrid",
    partyId: 21,
    partySlug: "partido-b",
    partyName: "Partido B",
    partyColor: null,
    votes: 1000,
    pct: 30,
  },
];

const PROVINCE_SEATS_BY_CODE: ProvinceSeatRow[] = [
  { provinceIneCode: "28", partyId: 20, seats: 25 },
  { provinceIneCode: "28", partyId: 21, seats: 12 },
];

type TerritoryInput = {
  rawId: string | null | undefined;
  rawLevel: string | null;
  rawCommunity: string | null;
  rawProvince: string | null;
  rawMethod: string | null;
};

type HandleElectionTerritory = (
  input: TerritoryInput,
  reader: object,
  log?: { error: (message: string) => void },
) => Promise<Response>;

/** Loads the territory handler only when the module exists (clean RED). */
async function loadTerritoryHandler(): Promise<HandleElectionTerritory> {
  const path = join(root, "app/api/_lib/territory.ts");
  assert.ok(existsSync(path), "falta app/api/_lib/territory.ts");
  const territoryModule = await import("../app/api/_lib/territory.ts");
  return requiredFunction<HandleElectionTerritory>(
    territoryModule,
    "handleGetElectionTerritory",
  );
}

function territoryInput(overrides: Partial<TerritoryInput> = {}): TerritoryInput {
  return {
    rawId: "2023",
    rawLevel: "community",
    rawCommunity: null,
    rawProvince: null,
    rawMethod: null,
    ...overrides,
  };
}

function territoryReader(
  calls: string[],
  data: {
    election?: ElectionRow | null;
    results?: CommunityResultRow[];
    seats?: CommunitySeatRow[];
    failResults?: boolean;
    provinceResults?: ProvinceResultRow[];
    provinceSeats?: ProvinceSeatRow[];
    provinceResultsByCode?: ProvinceResultRow[];
    provinceSeatsByCode?: ProvinceSeatRow[];
  } = {},
) {
  return {
    getElectionById: async (electionId: number) => {
      calls.push(`election:${electionId}`);
      return data.election === undefined
        ? election({ electionId })
        : data.election;
    },
    getCommunityResults: async (electionId: number) => {
      calls.push(`community-results:${electionId}`);
      if (data.failResults) {
        throw new Error(
          "connect failed for postgresql://votoscope_web:s3cret-pw@localhost:5434/votoscope",
        );
      }
      return data.results ?? COMMUNITY_RESULTS;
    },
    getCommunitySeats: async (electionId: number, method: string) => {
      calls.push(`community-seats:${electionId}:${method}`);
      return data.seats ?? COMMUNITY_SEATS;
    },
    getProvinceResultsByCommunity: async (
      electionId: number,
      communityIneCode: string,
    ) => {
      calls.push(
        `province-results-by-community:${electionId}:${communityIneCode}`,
      );
      return data.provinceResults ?? PROVINCE_RESULTS;
    },
    getProvinceSeatsByCommunity: async (
      electionId: number,
      communityIneCode: string,
      method: string,
    ) => {
      calls.push(
        `province-seats-by-community:${electionId}:${communityIneCode}:${method}`,
      );
      return data.provinceSeats ?? PROVINCE_SEATS;
    },
    getProvinceResultsByCode: async (
      electionId: number,
      provinceIneCode: string,
    ) => {
      calls.push(`province-results-by-code:${electionId}:${provinceIneCode}`);
      return data.provinceResultsByCode ?? PROVINCE_RESULTS_BY_CODE;
    },
    getProvinceSeatsByCode: async (
      electionId: number,
      provinceIneCode: string,
      method: string,
    ) => {
      calls.push(
        `province-seats-by-code:${electionId}:${provinceIneCode}:${method}`,
      );
      return data.provinceSeatsByCode ?? PROVINCE_SEATS_BY_CODE;
    },
  };
}

// R13, R17: level=community returns the grouped areas with their seat chart
// mode, default D'Hondt method and Cache-Control: no-store.
test("handleGetElectionTerritory returns 200 for level=community", async () => {
  const handleGetElectionTerritory = await loadTerritoryHandler();
  const calls: string[] = [];
  const response = await handleGetElectionTerritory(
    territoryInput(),
    territoryReader(calls, { election: election({ electionId: 2023 }) }),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = (await response.json()) as TerritoryBody;

  assert.deepEqual(Object.keys(body).sort(), [
    "areas",
    "communityIneCode",
    "electionId",
    "level",
    "method",
    "provinceIneCode",
  ]);
  assert.equal(body.electionId, 2023);
  assert.equal(body.level, "community");
  assert.equal(body.method, "dhondt");
  assert.equal(body.communityIneCode, null);
  assert.equal(body.provinceIneCode, null);

  assert.deepEqual(
    body.areas.map((area) => area.code),
    ["01", "02"],
  );
  assert.equal(body.areas[0].level, "community");
  assert.equal(body.areas[0].name, "Andalucía");
  assert.equal(body.areas[0].totalSeats, 6);
  assert.equal(body.areas[0].majorityThreshold, 4);
  assert.equal(body.areas[0].seatChartMode, "donut");
  assert.deepEqual(
    body.areas[0].results.map((standing) => standing.partyId),
    [1, 2],
    "seats DESC",
  );
  assert.equal(body.areas[1].totalSeats, 30);
  assert.equal(body.areas[1].seatChartMode, "donut");

  assert.ok(
    calls.includes("community-results:2023"),
    "consulta gold.result_by_area por CCAA",
  );
  assert.ok(
    calls.includes("community-seats:2023:dhondt"),
    "consulta gold.election_seat con dhondt",
  );
  assert.ok(!calls.some((call) => call.startsWith("province-")));
});

// R13, R10: a scope without seats reports seatChartMode "empty" and no majority
// threshold instead of a half-donut/circles mode.
test("handleGetElectionTerritory reports seatChartMode empty for a 0-seat scope", async () => {
  const handleGetElectionTerritory = await loadTerritoryHandler();
  const calls: string[] = [];
  const response = await handleGetElectionTerritory(
    territoryInput(),
    territoryReader(calls, {
      election: election({ electionId: 2023 }),
      results: [
        {
          communityIneCode: "03",
          communityName: "Asturias",
          partyId: 30,
          partySlug: "partido-a",
          partyName: "Partido A",
          partyColor: "#00447c",
          votes: 10,
          pct: 100,
        },
      ],
      seats: [],
    }),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = (await response.json()) as TerritoryBody;

  assert.deepEqual(
    body.areas.map((area) => area.code),
    ["03"],
  );
  assert.equal(body.areas[0].totalSeats, 0);
  assert.equal(body.areas[0].majorityThreshold, null);
  assert.equal(body.areas[0].seatChartMode, "empty");
  assert.deepEqual(
    body.areas[0].results.map((standing) => standing.seats),
    [0],
    "la candidatura conserva su fila con 0 escaños",
  );
});

// R14, R17: invalid id/method/level/community answer 400 without any reader call.
test("handleGetElectionTerritory rejects invalid input with 400 before reading", async () => {
  const handleGetElectionTerritory = await loadTerritoryHandler();
  const calls: string[] = [];
  const reader = territoryReader(calls);

  const cases: Array<[Partial<TerritoryInput>, string]> = [
    [{ rawId: "abc" }, "invalid_election_id"],
    [{ rawId: "0" }, "invalid_election_id"],
    [{ rawId: "-1" }, "invalid_election_id"],
    [{ rawMethod: "BAD!" }, "invalid_method"],
    [{ rawMethod: "Dhondt" }, "invalid_method"],
    [{ rawLevel: null }, "invalid_level"],
    [{ rawLevel: "national" }, "invalid_level"],
    [{ rawCommunity: "99" }, "invalid_community_code"],
    [{ rawCommunity: "BAD!" }, "invalid_community_code"],
  ];

  for (const [overrides, error] of cases) {
    const response = await handleGetElectionTerritory(
      territoryInput(overrides),
      reader,
    );
    assert.equal(response.status, 400, `${JSON.stringify(overrides)} -> ${error}`);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error });
  }
  assert.deepEqual(calls, [], "no se consulta la base de datos");
});

// R15, R17: a missing election is 404 without reading results or seats.
test("handleGetElectionTerritory answers 404 without reading results or seats", async () => {
  const handleGetElectionTerritory = await loadTerritoryHandler();
  const calls: string[] = [];
  const reader = {
    ...territoryReader(calls, { election: null }),
    getCommunityResults: async () => {
      throw new Error("no debe consultar gold.result_by_area");
    },
    getCommunitySeats: async () => {
      throw new Error("no debe consultar gold.election_seat");
    },
  };

  const response = await handleGetElectionTerritory(
    territoryInput({ rawId: "999999999" }),
    reader,
  );

  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { error: "election_not_found" });
  assert.deepEqual(calls, ["election:999999999"]);
});

// R16, R17: an unexpected read failure is a masked 500 with no credentials in
// the payload or the logs, served with Cache-Control: no-store.
test("handleGetElectionTerritory masks failures as 500 and logs without credentials", async () => {
  const handleGetElectionTerritory = await loadTerritoryHandler();
  const calls: string[] = [];
  const logged: string[] = [];

  const response = await handleGetElectionTerritory(
    territoryInput(),
    territoryReader(calls, { failResults: true }),
    { error: (message: string) => logged.push(message) },
  );

  assert.equal(response.status, 500);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const text = await response.text();
  assert.deepEqual(JSON.parse(text), { error: "internal" });
  assert.doesNotMatch(text, /postgresql|votoscope_web|s3cret|\bat\s+\S+:\d+:\d+/i);
  assert.ok(logged.length > 0, "el fallo se registra en el logger");
  assert.doesNotMatch(logged.join("\n"), /postgresql|votoscope_web|s3cret/i);
});

// R4, R5, R8, R9, R13: level=province with a community returns the provinces of
// that community sorted by province code, with their seats and seat chart mode.
test("handleGetElectionTerritory returns 200 for level=province&community=01", async () => {
  const handleGetElectionTerritory = await loadTerritoryHandler();
  const calls: string[] = [];
  const response = await handleGetElectionTerritory(
    territoryInput({
      rawLevel: "province",
      rawCommunity: "01",
      rawProvince: null,
    }),
    territoryReader(calls, { election: election({ electionId: 2023 }) }),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = (await response.json()) as TerritoryBody;

  assert.equal(body.electionId, 2023);
  assert.equal(body.level, "province");
  assert.equal(body.method, "dhondt");
  assert.equal(body.communityIneCode, "01");
  assert.equal(body.provinceIneCode, null);
  assert.deepEqual(
    body.areas.map((area) => area.provinceIneCode),
    ["04", "41"],
    "provincias ordenadas por province_ine_code ASC",
  );
  assert.deepEqual(
    body.areas.map((area) => area.totalSeats),
    [6, 12],
  );
  assert.deepEqual(
    body.areas.map((area) => area.seatChartMode),
    ["donut", "donut"],
  );
  assert.equal(body.areas[1].name, "Sevilla");
  assert.equal(body.areas[1].communityName, "Andalucía");
  assert.deepEqual(
    body.areas[1].results.map((standing) => standing.partyId),
    [1, 2],
    "seats DESC",
  );

  assert.ok(
    calls.includes("province-results-by-community:2023:01"),
    "consulta gold.result_by_area por comunidad",
  );
  assert.ok(
    calls.includes("province-seats-by-community:2023:01:dhondt"),
    "consulta gold.election_seat por comunidad con dhondt",
  );
  assert.ok(!calls.some((call) => call.startsWith("community-")));
});

// R5, R8, R9, R13: level=province with a province code returns only that
// province, its results and its seats (Madrid, 37 seats -> full donut).
test("handleGetElectionTerritory returns 200 for level=province&province=28", async () => {
  const handleGetElectionTerritory = await loadTerritoryHandler();
  const calls: string[] = [];
  const response = await handleGetElectionTerritory(
    territoryInput({
      rawLevel: "province",
      rawCommunity: null,
      rawProvince: "28",
    }),
    territoryReader(calls, { election: election({ electionId: 2023 }) }),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = (await response.json()) as TerritoryBody;

  assert.equal(body.level, "province");
  assert.equal(body.communityIneCode, null);
  assert.equal(body.provinceIneCode, "28");
  assert.equal(body.areas.length, 1);
  assert.equal(body.areas[0].code, "28");
  assert.equal(body.areas[0].name, "Madrid");
  assert.equal(body.areas[0].communityIneCode, "13");
  assert.equal(body.areas[0].totalSeats, 37);
  assert.equal(body.areas[0].majorityThreshold, 19);
  assert.equal(body.areas[0].seatChartMode, "donut");
  assert.deepEqual(
    body.areas[0].results.map((standing) => standing.partyId),
    [20, 21],
  );

  assert.ok(calls.includes("province-results-by-code:2023:28"));
  assert.ok(calls.includes("province-seats-by-code:2023:28:dhondt"));
  assert.ok(!calls.some((call) => call.startsWith("community-")));
});

// R13: level=community with a community code filters the community list to that
// community while still reading the community results and seats.
test("handleGetElectionTerritory returns 200 for level=community&community=01", async () => {
  const handleGetElectionTerritory = await loadTerritoryHandler();
  const calls: string[] = [];
  const response = await handleGetElectionTerritory(
    territoryInput({ rawLevel: "community", rawCommunity: "01" }),
    territoryReader(calls, { election: election({ electionId: 2023 }) }),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = (await response.json()) as TerritoryBody;

  assert.equal(body.level, "community");
  assert.equal(body.communityIneCode, "01");
  assert.equal(body.provinceIneCode, null);
  assert.deepEqual(
    body.areas.map((area) => area.code),
    ["01"],
    "solo la comunidad seleccionada",
  );
  assert.equal(body.areas[0].totalSeats, 6);

  assert.ok(calls.includes("community-results:2023"));
  assert.ok(calls.includes("community-seats:2023:dhondt"));
  assert.ok(!calls.some((call) => call.startsWith("province-")));
});

// R14: incoherent level/filter combinations and invalid province codes answer
// 400 with the exact error before any reader call.
test("handleGetElectionTerritory rejects incoherent filters with 400 before reading", async () => {
  const handleGetElectionTerritory = await loadTerritoryHandler();
  const calls: string[] = [];
  const reader = territoryReader(calls);

  const cases: Array<[Partial<TerritoryInput>, string]> = [
    [
      { rawLevel: "community", rawCommunity: null, rawProvince: "28" },
      "invalid_territory_filter",
    ],
    [
      { rawLevel: "province", rawCommunity: null, rawProvince: null },
      "invalid_territory_filter",
    ],
    [
      { rawLevel: "province", rawCommunity: "01", rawProvince: "28" },
      "invalid_territory_filter",
    ],
    [
      { rawLevel: "province", rawCommunity: null, rawProvince: "99" },
      "invalid_province_code",
    ],
    [
      { rawLevel: "province", rawCommunity: null, rawProvince: "BAD!" },
      "invalid_province_code",
    ],
  ];

  for (const [overrides, error] of cases) {
    const response = await handleGetElectionTerritory(
      territoryInput(overrides),
      reader,
    );
    assert.equal(response.status, 400, `${JSON.stringify(overrides)} -> ${error}`);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error });
  }
  assert.deepEqual(calls, [], "no se consulta la base de datos");
});

// R14: the Route Handler answers 400 + no-store for every invalid parameter and
// incoherent combination without touching PostgreSQL.
test("territory Route Handler answers 400 and no-store for invalid input", async () => {
  const route = await import("../app/api/gold/elections/[id]/territory/route.ts");
  const context = (id: string) => ({ params: Promise.resolve({ id }) });

  const cases: Array<[string, string, string]> = [
    ["abc", "", "invalid_election_id"],
    ["2023", "?level=community&method=BAD!", "invalid_method"],
    ["2023", "", "invalid_level"],
    ["2023", "?level=community&community=99", "invalid_community_code"],
    ["2023", "?level=province&province=99", "invalid_province_code"],
    [
      "2023",
      "?level=community&province=28",
      "invalid_territory_filter",
    ],
    ["2023", "?level=province", "invalid_territory_filter"],
    [
      "2023",
      "?level=province&community=01&province=28",
      "invalid_territory_filter",
    ],
  ];

  for (const [id, query, error] of cases) {
    const response = await route.GET(
      new Request(`http://localhost/api/gold/elections/${id}/territory${query}`),
      context(id),
    );
    assert.equal(response.status, 400, `${id} ${query} -> ${error}`);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error });
  }
});

// R14: the provincial gold services validate INE codes and method with a
// RangeError before invoking queryRows (no database in this test).
test("provincial gold services reject invalid codes and methods with RangeError", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const resultsByCommunity = requiredFunction<
    (electionId: number, communityIneCode: string) => Promise<unknown>
  >(gold, "getProvinceResultsByCommunity");
  const seatsByCommunity = requiredFunction<
    (electionId: number, communityIneCode: string, method: string) => Promise<unknown>
  >(gold, "getProvinceSeatsByCommunity");
  const resultsByCode = requiredFunction<
    (electionId: number, provinceIneCode: string) => Promise<unknown>
  >(gold, "getProvinceResultsByCode");
  const seatsByCode = requiredFunction<
    (electionId: number, provinceIneCode: string, method: string) => Promise<unknown>
  >(gold, "getProvinceSeatsByCode");

  await assert.rejects(resultsByCommunity(1, "99"), RangeError);
  await assert.rejects(resultsByCommunity(1, "BAD!"), RangeError);
  await assert.rejects(seatsByCommunity(1, "01", "BAD!"), RangeError);
  await assert.rejects(resultsByCode(1, "99"), RangeError);
  await assert.rejects(resultsByCode(1, "BAD!"), RangeError);
  await assert.rejects(seatsByCode(1, "28", "BAD!"), RangeError);
});

// R4, R6, R14, R17: the territorial turnout services validate the INE code with
// a RangeError before invoking queryRows (no database in this test).
test("turnout gold services reject invalid INE codes with RangeError", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const getCommunityTurnout = requiredFunction<
    (electionId: number, communityIneCode: string) => Promise<unknown>
  >(gold, "getCommunityTurnout");
  const getProvinceTurnout = requiredFunction<
    (electionId: number, provinceIneCode: string) => Promise<unknown>
  >(gold, "getProvinceTurnout");

  for (const code of ["00", "20", "abc"]) {
    await assert.rejects(
      getCommunityTurnout(1, code),
      RangeError,
      `community ${code}`,
    );
  }
  for (const code of ["00", "53", "abc"]) {
    await assert.rejects(
      getProvinceTurnout(1, code),
      RangeError,
      `province ${code}`,
    );
  }
});

// ---------------------------------------------------------------------------
// Feature 25 T1 — paginated polls BFF (`GET /api/gold/polls`).
// ---------------------------------------------------------------------------

type PollRowFixture = {
  pollId: number;
  pollsterId: number;
  pollsterSlug: string;
  pollsterName: string;
  source: string;
  electionType: string;
  electionId: number | null;
  fieldworkStart: Date | string | null;
  fieldworkEnd: Date | string | null;
  sampleSize: number | null;
  turnout: number | null;
  revisionId: number;
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  pct: number | null;
  seatsMin: number | null;
  seatsMax: number | null;
};

type PollsBody = {
  polls: Array<{
    pollId: number;
    pollsterName: string;
    source: string;
    revisionId: number;
    revisionUrl: string;
    results: Array<{ partyName: string; pct: number | null }>;
  }>;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasPrevious: boolean;
    hasNext: boolean;
  };
  filters: { pollster: string | null; party: string | null };
  availableFilters: {
    pollsters: Array<{ pollsterSlug: string; pollsterName: string }>;
    parties: Array<{
      partySlug: string;
      partyName: string;
      partyColor: string | null;
    }>;
  };
  attribution: {
    license: string;
    licenseUrl: string;
    wikipediaPage: string;
    wikipediaUrl: string;
    revisions: Array<{ revisionId: number; url: string }>;
  };
};

type PollsReaderInput = {
  rawPollster: string | null;
  rawParty: string | null;
  rawPage: string | null;
  rawPageSize: string | null;
};

type HandleListPolls = (
  input: PollsReaderInput,
  reader: object,
  log?: { error: (message: string) => void },
) => Promise<Response>;

/** Loads the polls handler only when the module exists (clean RED). */
async function loadPollsHandler(): Promise<HandleListPolls> {
  const path = join(root, POLLS_MODULE);
  assert.ok(existsSync(path), `falta ${POLLS_MODULE}`);
  const pollsModule = (await import("../app/api/_lib/polls.ts")) as Record<
    string,
    unknown
  >;
  return requiredFunction<HandleListPolls>(pollsModule, "handleListPolls");
}

const POLLS_POLLSTERS = [
  { pollsterSlug: "40db", pollsterName: "40dB" },
  { pollsterSlug: "cis", pollsterName: "CIS" },
];

const POLLS_PARTIES = [
  { partySlug: "pp", partyName: "Partido Popular", partyColor: "#1e3a8a" },
  { partySlug: "psoe", partyName: "PSOE", partyColor: "#dc2626" },
];

const POLLS_REVISIONS = [1383194971];

function pollRow(
  overrides: Partial<PollRowFixture> &
    Pick<PollRowFixture, "pollId" | "partyId" | "partyName">,
): PollRowFixture {
  return {
    pollsterId: 1,
    pollsterSlug: "40db",
    pollsterName: "40dB",
    source: "40dB/Prisa",
    electionType: "congress",
    electionId: 1,
    fieldworkStart: new Date(2026, 9, 27),
    fieldworkEnd: new Date(2026, 9, 30),
    sampleSize: 1000,
    turnout: 70.4,
    revisionId: 1383194971,
    partySlug: overrides.partyName.toLowerCase().replace(/\s+/g, "-"),
    partyColor: "#00447c",
    pct: 30,
    seatsMin: 120,
    seatsMax: 124,
    ...overrides,
  };
}

const POLLS_ROWS: PollRowFixture[] = [
  pollRow({
    pollId: 2,
    partyId: 1,
    partyName: "Partido Popular",
    pct: 33.1,
    seatsMin: 130,
    seatsMax: 135,
  }),
  pollRow({ pollId: 2, partyId: 2, partyName: "PSOE", pct: 30.4 }),
  pollRow({
    pollId: 1,
    fieldworkStart: new Date(2025, 11, 29),
    fieldworkEnd: new Date(2025, 11, 31),
    partyId: 1,
    partyName: "Partido Popular",
    pct: 33.2,
  }),
  pollRow({
    pollId: 1,
    fieldworkStart: new Date(2025, 11, 29),
    fieldworkEnd: new Date(2025, 11, 31),
    partyId: 2,
    partyName: "PSOE",
    pct: 28.9,
  }),
];

function pollsReader(
  calls: string[],
  data: {
    total?: number;
    pollIds?: number[];
    rows?: PollRowFixture[];
    pollsters?: typeof POLLS_POLLSTERS;
    parties?: typeof POLLS_PARTIES;
    revisions?: number[];
  } = {},
) {
  return {
    getPollsCount: async (filters: {
      pollster: string | null;
      party: string | null;
    }) => {
      calls.push(`count:${filters.pollster}:${filters.party}`);
      return data.total ?? 42;
    },
    getPollsPageIds: async (query: {
      pollster: string | null;
      party: string | null;
      page: number;
      pageSize: number;
    }) => {
      calls.push(
        `ids:${query.pollster}:${query.party}:${query.page}:${query.pageSize}`,
      );
      return data.pollIds ?? [2, 1];
    },
    getPollRowsByIds: async (pollIds: readonly number[]) => {
      calls.push(`rows:${pollIds.join(",")}`);
      return data.rows ?? POLLS_ROWS;
    },
    getPollPollsters: async () => {
      calls.push("pollsters");
      return data.pollsters ?? POLLS_POLLSTERS;
    },
    getPollParties: async () => {
      calls.push("parties");
      return data.parties ?? POLLS_PARTIES;
    },
    getPollRevisions: async () => {
      calls.push("revisions");
      return data.revisions ?? POLLS_REVISIONS;
    },
  };
}

// R13, R16: the polls Route Handler follows the BFF contract, delegates the
// validation and the no-store response and never contains SQL or pg.
test("polls Route Handler declares GET, force-dynamic and no-store without SQL or pg", async () => {
  assert.ok(existsSync(join(root, POLLS_ROUTE)), `falta ${POLLS_ROUTE}`);
  assert.ok(existsSync(join(root, POLLS_MODULE)), `falta ${POLLS_MODULE}`);

  const source = read(POLLS_ROUTE);
  assert.match(source, /export\s+(?:async\s+)?function\s+GET\b/, "falta GET");
  assert.match(
    source,
    /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/,
    "falta force-dynamic",
  );
  const noStore =
    /no-store/.test(source) || /no-store/.test(read(POLLS_MODULE));
  assert.ok(noStore, "falta Cache-Control: no-store");
  assert.match(source, /_lib\/polls\.ts/, "delega en app/api/_lib/polls.ts");
  assert.match(source, /\bhandleListPolls\b/, "delega en handleListPolls");
  assert.match(
    source,
    /\breadPollsRouteParams\b/,
    "lee los params con readPollsRouteParams",
  );
  assert.doesNotMatch(source, /\b(?:SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)\b/);
  assert.doesNotMatch(source, /(?:from\s+["']pg["']|require\(\s*["']pg["']\s*\))/);

  const route = await import("../app/api/gold/polls/route.ts");
  assert.equal(typeof route.GET, "function", "falta GET");
  assert.equal(route.dynamic, "force-dynamic", "falta force-dynamic");
});

// R13, R16: a valid request answers 200 + no-store with polls, pagination,
// filters, available filters and the CC BY-SA attribution.
test("handleListPolls returns 200 with the paged polls, filters and attribution", async () => {
  const handleListPolls = await loadPollsHandler();
  const calls: string[] = [];
  const response = await handleListPolls(
    { rawPollster: "40db", rawParty: null, rawPage: null, rawPageSize: null },
    pollsReader(calls),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = (await response.json()) as PollsBody;

  assert.deepEqual(Object.keys(body).sort(), [
    "attribution",
    "availableFilters",
    "filters",
    "pagination",
    "polls",
  ]);
  assert.deepEqual(body.filters, { pollster: "40db", party: null });
  assert.deepEqual(body.pagination, {
    page: 1,
    pageSize: 25,
    total: 42,
    totalPages: 2,
    hasPrevious: false,
    hasNext: true,
  });
  assert.deepEqual(body.availableFilters, {
    pollsters: POLLS_POLLSTERS,
    parties: POLLS_PARTIES,
  });
  assert.equal(body.attribution.license, "CC BY-SA 4.0");
  assert.equal(
    body.attribution.licenseUrl,
    "https://creativecommons.org/licenses/by-sa/4.0/",
  );
  assert.equal(
    body.attribution.wikipediaPage,
    "Opinion polling for the 2026 Spanish general election",
  );
  assert.equal(
    body.attribution.wikipediaUrl,
    "https://en.wikipedia.org/wiki/Opinion_polling_for_the_2026_Spanish_general_election",
  );
  assert.deepEqual(body.attribution.revisions, [
    {
      revisionId: 1383194971,
      url: "https://en.wikipedia.org/w/index.php?title=Opinion_polling_for_the_2026_Spanish_general_election&oldid=1383194971",
    },
  ]);

  assert.deepEqual(
    body.polls.map((poll) => poll.pollId),
    [2, 1],
    "fecha de trabajo de campo descendente",
  );
  const [latest, older] = body.polls;
  assert.equal(latest.pollsterName, "40dB");
  assert.equal(latest.source, "40dB/Prisa");
  assert.equal(latest.revisionId, 1383194971);
  assert.ok(
    latest.revisionUrl.endsWith("oldid=1383194971"),
    "cada fila enlaza su revisión",
  );
  assert.deepEqual(
    latest.results.map((result) => result.partyName),
    ["Partido Popular", "PSOE"],
    "resultados por pct DESC",
  );
  assert.equal(older.pollId, 1);

  assert.deepEqual(
    calls.filter((call) => call.startsWith("rows:")),
    ["rows:2,1"],
    "consulta las filas de los ids de la página",
  );
  assert.ok(calls.includes("count:40db:null"), "filtra el conteo por encuestadora");
  assert.ok(calls.includes("ids:40db:null:1:25"), "pagina por defecto 1/25");
  assert.ok(calls.includes("pollsters"));
  assert.ok(calls.includes("parties"));
  assert.ok(calls.includes("revisions"));
});

// R6, R13: a page without polls still answers 200 + no-store and never queries
// the row service with an empty id list.
test("handleListPolls returns 200 with an empty polls page and no row query", async () => {
  const handleListPolls = await loadPollsHandler();
  const calls: string[] = [];
  const reader = pollsReader(calls, { total: 0, pollIds: [] });
  const response = await handleListPolls(
    { rawPollster: null, rawParty: null, rawPage: null, rawPageSize: null },
    {
      ...reader,
      getPollRowsByIds: async () => {
        throw new Error("no debe consultar gold.poll_flat sin ids");
      },
    },
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = (await response.json()) as PollsBody;

  assert.deepEqual(body.polls, []);
  assert.deepEqual(body.pagination, {
    page: 1,
    pageSize: 25,
    total: 0,
    totalPages: 0,
    hasPrevious: false,
    hasNext: false,
  });
  assert.ok(calls.includes("count:null:null"));
  assert.deepEqual(
    calls.filter((call) => call.startsWith("rows:")),
    [],
    "sin ids no hay consulta de filas",
  );
});

// R15, R16: an unexpected reader failure is a masked 500 with no credentials in
// the payload or the logs, served with Cache-Control: no-store.
test("handleListPolls masks failures as 500 and logs without credentials", async () => {
  const handleListPolls = await loadPollsHandler();
  const secret = "postgresql://votoscope_web:s3cret-pw@localhost:5434/votoscope";
  const logged: string[] = [];

  const response = await handleListPolls(
    { rawPollster: null, rawParty: null, rawPage: null, rawPageSize: null },
    {
      ...pollsReader([]),
      getPollsCount: async () => {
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
  assert.doesNotMatch(
    logged.join("\n"),
    /postgresql|votoscope_web|s3cret/i,
    "el log no filtra credenciales",
  );
});

// ---------------------------------------------------------------------------
// Feature 25 T3 — strict polls validators, defensive gold services and the
// 400/200 matrix of GET /api/gold/polls.
// ---------------------------------------------------------------------------

type ParsedPollsSearchParams = {
  pollster: string | null;
  party: string | null;
  page: number;
  pageSize: number;
  invalidParams: string[];
};

function pollsInput(overrides: Partial<PollsReaderInput> = {}): PollsReaderInput {
  return {
    rawPollster: null,
    rawParty: null,
    rawPage: null,
    rawPageSize: null,
    ...overrides,
  };
}

// R8, R11: real pollster slugs (leading digits, trailing digits, single-letter
// segments, up to 60 chars) pass; anything outside the shared pattern fails.
test("parseOptionalPollSlug accepts real slugs and rejects the rest", async () => {
  const params = await import("../app/api/_lib/params.ts");
  const parseOptionalPollSlug = requiredFunction<
    (raw: string | null, name: "pollster" | "party") => string | null
  >(params, "parseOptionalPollSlug");

  assert.equal(parseOptionalPollSlug(null, "pollster"), null);
  assert.equal(parseOptionalPollSlug(null, "party"), null);
  for (const slug of [
    "40db",
    "opina-360",
    "u-p-n",
    "jxcat-junts",
    "a",
    "a".repeat(60),
  ]) {
    assert.equal(
      parseOptionalPollSlug(slug, "pollster"),
      slug,
      `debe aceptar ${slug}`,
    );
    assert.equal(parseOptionalPollSlug(slug, "party"), slug);
  }
  for (const raw of [
    "",
    "40DB",
    "-40db",
    "40db-",
    "a".repeat(61),
    "40 db",
    "BAD!",
    "40db;drop",
    "ñ",
  ]) {
    assert.throws(
      () => parseOptionalPollSlug(raw, "pollster"),
      RangeError,
      `debe rechazar ${JSON.stringify(raw)}`,
    );
  }
});

// R8, R11: page defaults to 1 and accepts only the strict decimal range 1..100000.
test("parsePollPage defaults to 1 and enforces 1..100000", async () => {
  const params = await import("../app/api/_lib/params.ts");
  const parsePollPage = requiredFunction<(raw: string | null) => number>(
    params,
    "parsePollPage",
  );

  assert.equal(parsePollPage(null), 1);
  assert.equal(parsePollPage("1"), 1);
  assert.equal(parsePollPage("2"), 2);
  assert.equal(parsePollPage("99999"), 99999);
  assert.equal(parsePollPage("100000"), 100000);
  for (const raw of ["", "0", "01", "-1", "1.5", "abc", "100001", " 1"]) {
    assert.throws(
      () => parsePollPage(raw),
      RangeError,
      `debe rechazar ${JSON.stringify(raw)}`,
    );
  }
});

// R8, R11: pageSize defaults to 25 and accepts only the strict decimal range 1..100.
test("parsePollPageSize defaults to 25 and enforces 1..100", async () => {
  const params = await import("../app/api/_lib/params.ts");
  const parsePollPageSize = requiredFunction<(raw: string | null) => number>(
    params,
    "parsePollPageSize",
  );

  assert.equal(parsePollPageSize(null), 25);
  assert.equal(parsePollPageSize("1"), 1);
  assert.equal(parsePollPageSize("25"), 25);
  assert.equal(parsePollPageSize("100"), 100);
  for (const raw of ["", "0", "025", "-1", "1.5", "101", "abc"]) {
    assert.throws(
      () => parsePollPageSize(raw),
      RangeError,
      `debe rechazar ${JSON.stringify(raw)}`,
    );
  }
});

// R8: the native GET form sends empty strings for "Todas"; the page treats them
// as missing, while any non-empty invalid value falls back to the safe default
// and is reported in invalidParams before the BFF reads PostgreSQL.
test("parsePollsSearchParams ignores empty form values and reports invalid ones", async () => {
  const params = await import("../app/api/_lib/params.ts");
  const parsePollsSearchParams = requiredFunction<
    (raw: Record<string, string | string[] | undefined>) => ParsedPollsSearchParams
  >(params, "parsePollsSearchParams");

  assert.deepEqual(parsePollsSearchParams({}), {
    pollster: null,
    party: null,
    page: 1,
    pageSize: 25,
    invalidParams: [],
  });
  assert.deepEqual(
    parsePollsSearchParams({ pollster: "", party: "", page: "", pageSize: "" }),
    {
      pollster: null,
      party: null,
      page: 1,
      pageSize: 25,
      invalidParams: [],
    },
    "las opciones «Todas» del formulario no son un error",
  );
  assert.deepEqual(
    parsePollsSearchParams({
      pollster: ["40db"],
      party: ["pp"],
      page: ["2"],
      pageSize: ["50"],
    }),
    {
      pollster: "40db",
      party: "pp",
      page: 2,
      pageSize: 50,
      invalidParams: [],
    },
    "acepta los arrays de searchParams de Next",
  );
  assert.deepEqual(
    parsePollsSearchParams({
      pollster: "40db",
      party: "pp",
      page: "2",
      pageSize: "50",
    }),
    {
      pollster: "40db",
      party: "pp",
      page: 2,
      pageSize: 50,
      invalidParams: [],
    },
  );
  assert.deepEqual(
    parsePollsSearchParams({
      pollster: "40DB",
      party: "BAD!",
      page: "abc",
      pageSize: "101",
    }),
    {
      pollster: null,
      party: null,
      page: 1,
      pageSize: 25,
      invalidParams: ["pollster", "party", "page", "pageSize"],
    },
    "los cuatro valores inválidos vuelven a sus defectos y se listan",
  );
  assert.deepEqual(
    parsePollsSearchParams({
      pollster: "40db",
      party: "BAD!",
      page: "2",
      pageSize: "0",
    }),
    {
      pollster: "40db",
      party: null,
      page: 2,
      pageSize: 25,
      invalidParams: ["party", "pageSize"],
    },
    "solo se restablecen los parámetros inválidos",
  );
});

// R11: the gold services reject invalid slugs, paging values and poll ids with a
// RangeError before querying PostgreSQL (no database in this test).
test("polls gold services reject invalid input with RangeError before querying", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const getPollsCount = requiredFunction<
    (filters: { pollster: string | null; party: string | null }) => Promise<number>
  >(gold, "getPollsCount");
  const getPollsPageIds = requiredFunction<
    (query: {
      pollster: string | null;
      party: string | null;
      page: number;
      pageSize: number;
    }) => Promise<number[]>
  >(gold, "getPollsPageIds");
  const getPollRowsByIds = requiredFunction<
    (pollIds: readonly number[]) => Promise<unknown>
  >(gold, "getPollRowsByIds");

  for (const filters of [
    { pollster: "BAD!", party: null },
    { pollster: "-40db", party: null },
    { pollster: null, party: "UPPER" },
    { pollster: null, party: "BAD!" },
  ]) {
    await assert.rejects(
      getPollsCount(filters),
      RangeError,
      `count ${JSON.stringify(filters)}`,
    );
  }

  for (const query of [
    { pollster: "BAD!", party: null, page: 1, pageSize: 25 },
    { pollster: null, party: "UPPER", page: 1, pageSize: 25 },
    { pollster: null, party: null, page: 0, pageSize: 25 },
    { pollster: null, party: null, page: 100001, pageSize: 25 },
    { pollster: null, party: null, page: 1, pageSize: 0 },
    { pollster: null, party: null, page: 1, pageSize: 101 },
    { pollster: null, party: null, page: 1.5, pageSize: 25 },
  ]) {
    await assert.rejects(
      getPollsPageIds(query),
      RangeError,
      `ids ${JSON.stringify(query)}`,
    );
  }

  for (const pollIds of [
    [0],
    [-1],
    [1.5],
    [Number.NaN],
    [Number.MAX_SAFE_INTEGER + 1],
  ]) {
    await assert.rejects(
      getPollRowsByIds(pollIds),
      RangeError,
      `rows ${JSON.stringify(pollIds)}`,
    );
  }
  assert.deepEqual(
    await getPollRowsByIds([]),
    [],
    "una lista vacía de ids no consulta la base",
  );
});

// R14: the direct Route Handler answers 400 + no-store for every invalid
// parameter, including empty strings, before reaching the reader or PostgreSQL.
test("polls Route Handler answers 400 and no-store for every invalid parameter", async () => {
  const route = await import("../app/api/gold/polls/route.ts");

  const cases: Array<[string, string]> = [
    ["?pollster=BAD!", "invalid_pollster"],
    ["?pollster=", "invalid_pollster"],
    ["?pollster=-40db", "invalid_pollster"],
    ["?party=UPPER", "invalid_party"],
    ["?party=", "invalid_party"],
    ["?page=0", "invalid_page"],
    ["?page=abc", "invalid_page"],
    ["?page=1.5", "invalid_page"],
    ["?pageSize=101", "invalid_page_size"],
    ["?pageSize=abc", "invalid_page_size"],
    ["?pageSize=", "invalid_page_size"],
  ];

  for (const [query, error] of cases) {
    const response = await route.GET(
      new Request(`http://localhost/api/gold/polls${query}`),
    );
    assert.equal(response.status, 400, `${query} -> ${error}`);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error });
  }
});

// R14: handleListPolls validates the four params before touching any reader call.
test("handleListPolls answers 400 for each invalid parameter before reading", async () => {
  const handleListPolls = await loadPollsHandler();
  const calls: string[] = [];
  const reader = pollsReader(calls);

  const cases: Array<[Partial<PollsReaderInput>, string]> = [
    [{ rawPollster: "BAD!" }, "invalid_pollster"],
    [{ rawPollster: "" }, "invalid_pollster"],
    [{ rawParty: "UPPER" }, "invalid_party"],
    [{ rawParty: "" }, "invalid_party"],
    [{ rawPage: "0" }, "invalid_page"],
    [{ rawPage: "abc" }, "invalid_page"],
    [{ rawPageSize: "101" }, "invalid_page_size"],
    [{ rawPageSize: "" }, "invalid_page_size"],
  ];

  for (const [overrides, error] of cases) {
    const response = await handleListPolls(pollsInput(overrides), reader);
    assert.equal(response.status, 400, `${JSON.stringify(overrides)} -> ${error}`);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error });
  }
  assert.deepEqual(calls, [], "no se consulta la base de datos");
});

// R13, R14: a fully valid filtered page answers 200 with the echoed filters and
// the page metadata; a page beyond the last one is a 200 with no polls.
test("handleListPolls returns 200 for filtered and out-of-range pages", async () => {
  const handleListPolls = await loadPollsHandler();

  const filteredCalls: string[] = [];
  const filtered = await handleListPolls(
    pollsInput({
      rawPollster: "40db",
      rawParty: "alianca-cat",
      rawPage: "2",
      rawPageSize: "50",
    }),
    pollsReader(filteredCalls, { total: 120, pollIds: [2, 1] }),
  );

  assert.equal(filtered.status, 200);
  assert.equal(filtered.headers.get("cache-control"), "no-store");
  const filteredBody = (await filtered.json()) as PollsBody;
  assert.deepEqual(filteredBody.filters, {
    pollster: "40db",
    party: "alianca-cat",
  });
  assert.deepEqual(filteredBody.pagination, {
    page: 2,
    pageSize: 50,
    total: 120,
    totalPages: 3,
    hasPrevious: true,
    hasNext: true,
  });
  assert.deepEqual(
    filteredBody.polls.map((poll) => poll.pollId),
    [2, 1],
  );
  assert.ok(filteredCalls.includes("count:40db:alianca-cat"));
  assert.ok(filteredCalls.includes("ids:40db:alianca-cat:2:50"));

  const outOfRangeCalls: string[] = [];
  const outOfRange = await handleListPolls(
    pollsInput({ rawPage: "5", rawPageSize: "25" }),
    pollsReader(outOfRangeCalls, { total: 3, pollIds: [] }),
  );

  assert.equal(outOfRange.status, 200);
  assert.equal(outOfRange.headers.get("cache-control"), "no-store");
  const outOfRangeBody = (await outOfRange.json()) as PollsBody;
  assert.deepEqual(outOfRangeBody.polls, []);
  assert.deepEqual(outOfRangeBody.pagination, {
    page: 5,
    pageSize: 25,
    total: 3,
    totalPages: 1,
    hasPrevious: true,
    hasNext: false,
  });
  assert.ok(outOfRangeCalls.includes("count:null:null"));
  assert.ok(outOfRangeCalls.includes("ids:null:null:5:25"));
  assert.deepEqual(
    outOfRangeCalls.filter((call) => call.startsWith("rows:")),
    [],
    "una página fuera de rango no consulta filas",
  );
});

// ---------------------------------------------------------------------------
// Feature 25 T6 — poll detail BFF (`GET /api/gold/polls/[id]`) and its
// `handleGetPollDetail` / `getPollRowsById` contracts.
// ---------------------------------------------------------------------------

const POLL_DETAIL_ID = 3492;

const POLL_DETAIL_ROWS: PollRowFixture[] = [
  pollRow({
    pollId: POLL_DETAIL_ID,
    partyId: 1,
    partyName: "Partido Popular",
    pct: 33.2,
    seatsMin: 114,
    seatsMax: 118,
  }),
  pollRow({
    pollId: POLL_DETAIL_ID,
    partyId: 2,
    partyName: "PSOE",
    pct: 28.9,
    seatsMin: 100,
    seatsMax: 110,
  }),
  pollRow({
    pollId: POLL_DETAIL_ID,
    partyId: 3,
    partyName: "VOX",
    pct: 12.4,
    seatsMin: 28,
    seatsMax: 32,
  }),
  pollRow({
    pollId: POLL_DETAIL_ID,
    partyId: 4,
    partyName: "Sumar",
    pct: 5.1,
    seatsMin: null,
    seatsMax: null,
  }),
];

type PollDetailBody = {
  poll: {
    pollId: number;
    pollsterName: string;
    source: string;
    fieldworkStart: string | null;
    fieldworkEnd: string | null;
    revisionId: number;
    revisionUrl: string;
  };
  seatChart: {
    totalSeats: number;
    majorityThreshold: number | null;
    seatChartMode: string;
    hasRanges: boolean;
    seats: Array<{
      partyId: number;
      partySlug: string;
      partyName: string;
      partyColor: string | null;
      votes?: number | null;
      pct: number | null;
      seats: number;
      seatsDisplay?: string;
    }>;
  };
  attribution: PollsBody["attribution"];
};

type HandleGetPollDetail = (
  rawId: string | null | undefined,
  reader: {
    getPollRowsById: (pollId: number) => Promise<PollRowFixture[]>;
  },
  log?: { error: (message: string) => void },
) => Promise<Response>;

function pollDetailReader(
  calls: number[],
  rows: PollRowFixture[] = POLL_DETAIL_ROWS,
) {
  return {
    getPollRowsById: async (pollId: number) => {
      calls.push(pollId);
      return rows;
    },
  };
}

/** Loads the poll detail handler only when the module exists (clean RED). */
async function loadPollDetailHandler(): Promise<HandleGetPollDetail> {
  const path = join(root, POLLS_MODULE);
  assert.ok(existsSync(path), `falta ${POLLS_MODULE}`);
  const pollsModule = (await import("../app/api/_lib/polls.ts")) as Record<
    string,
    unknown
  >;
  return requiredFunction<HandleGetPollDetail>(pollsModule, "handleGetPollDetail");
}

// R9, R10: poll ids are positive safe integers; every other route value is a
// RangeError before any database access.
test("parsePollId accepts positive integers and rejects the rest", async () => {
  const params = await import("../app/api/_lib/params.ts");
  const parsePollId = requiredFunction<(raw: string | null) => number>(
    params,
    "parsePollId",
  );

  assert.equal(parsePollId("1"), 1);
  assert.equal(parsePollId("3492"), 3492);
  assert.equal(parsePollId("9007199254740991"), Number.MAX_SAFE_INTEGER);
  for (const raw of [
    null,
    "",
    "0",
    "01",
    "-1",
    "1.5",
    "abc",
    " 1",
    "9007199254740992",
  ]) {
    assert.throws(
      () => parsePollId(raw),
      RangeError,
      `debe rechazar ${JSON.stringify(raw)}`,
    );
  }
});

// R9, R17: the detail Route Handler follows the BFF contract, awaits params,
// validates the id before the reader and never contains SQL or pg.
test("poll detail Route Handler declares GET, force-dynamic, awaits params and no-store", async () => {
  assert.ok(existsSync(join(root, POLLS_DETAIL_ROUTE)), `falta ${POLLS_DETAIL_ROUTE}`);

  const source = read(POLLS_DETAIL_ROUTE);
  assert.match(source, /export\s+(?:async\s+)?function\s+GET\b/, "falta GET");
  assert.match(
    source,
    /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/,
    "falta force-dynamic",
  );
  const noStore =
    /no-store/.test(source) || /no-store/.test(read(POLLS_MODULE));
  assert.ok(noStore, "falta Cache-Control: no-store");
  assert.match(source, /await\s+[\w.]*params/, "debe esperar params");
  assert.match(source, /_lib\/polls\.ts/, "delega en app/api/_lib/polls.ts");
  assert.match(source, /\bhandleGetPollDetail\b/, "delega en handleGetPollDetail");
  assert.match(source, /\bgetPollRowsById\b/, "inyecta getPollRowsById");
  assert.doesNotMatch(source, /\b(?:SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)\b/);
  assert.doesNotMatch(source, /(?:from\s+["']pg["']|require\(\s*["']pg["']\s*\))/);

  const routeModule = "../app/api/gold/polls/[id]/route.ts";
  const route = (await import(routeModule)) as {
    GET: (
      request: Request,
      context: { params: Promise<{ id: string }> },
    ) => Promise<Response>;
    dynamic: string;
  };
  assert.equal(typeof route.GET, "function", "falta GET");
  assert.equal(route.dynamic, "force-dynamic", "falta force-dynamic");

  for (const id of ["abc", "0", "01", "-1", "1.5", ""]) {
    const response = await route.GET(
      new Request(`http://localhost/api/gold/polls/${id}`),
      { params: Promise.resolve({ id }) },
    );
    assert.equal(response.status, 400, `id ${JSON.stringify(id)}`);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error: "invalid_poll_id" });
  }
});

// R17, R21: getPollRowsById rejects invalid ids before querying and accepts a
// valid nonexistent id (which resolves to no rows, not an error).
test("getPollRowsById validates the id with RangeError before querying", async () => {
  const gold = await import("../app/api/_lib/gold.ts");
  const getPollRowsById = requiredFunction<
    (pollId: number) => Promise<PollRowFixture[]>
  >(gold, "getPollRowsById");

  for (const pollId of [
    0,
    -1,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    await assert.rejects(
      getPollRowsById(pollId),
      RangeError,
      `debe rechazar ${pollId}`,
    );
  }
});

// R21: a valid poll answers 200 + no-store with the poll, the estimated seat
// chart (mean of ranges preserved) and the CC BY-SA attribution.
test("handleGetPollDetail returns 200 with the poll, estimated seat chart and attribution", async () => {
  const handleGetPollDetail = await loadPollDetailHandler();
  const calls: number[] = [];
  const response = await handleGetPollDetail(
    String(POLL_DETAIL_ID),
    pollDetailReader(calls),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = (await response.json()) as PollDetailBody;

  assert.deepEqual(Object.keys(body).sort(), [
    "attribution",
    "poll",
    "seatChart",
  ]);
  assert.equal(body.poll.pollId, POLL_DETAIL_ID);
  assert.equal(body.poll.pollsterName, "40dB");
  assert.equal(body.poll.source, "40dB/Prisa");
  assert.equal(body.poll.fieldworkStart, "2026-10-27");
  assert.equal(body.poll.fieldworkEnd, "2026-10-30");
  assert.equal(body.poll.revisionId, 1383194971);
  assert.ok(
    body.poll.revisionUrl.endsWith("oldid=1383194971"),
    "el sondeo enlaza su revisión de Wikipedia",
  );

  assert.deepEqual(body.seatChart, {
    totalSeats: 251,
    majorityThreshold: null,
    seatChartMode: "circles",
    hasRanges: true,
    seats: [
      {
        partyId: 1,
        partySlug: "partido-popular",
        partyName: "Partido Popular",
        partyColor: "#00447c",
        votes: null,
        pct: 33.2,
        seats: 116,
        seatsDisplay: "114–118",
      },
      {
        partyId: 2,
        partySlug: "psoe",
        partyName: "PSOE",
        partyColor: "#00447c",
        votes: null,
        pct: 28.9,
        seats: 105,
        seatsDisplay: "100–110",
      },
      {
        partyId: 3,
        partySlug: "vox",
        partyName: "VOX",
        partyColor: "#00447c",
        votes: null,
        pct: 12.4,
        seats: 30,
        seatsDisplay: "28–32",
      },
    ],
  });
  assert.equal(body.attribution.license, "CC BY-SA 4.0");
  assert.deepEqual(body.attribution.revisions, [
    {
      revisionId: 1383194971,
      url: "https://en.wikipedia.org/w/index.php?title=Opinion_polling_for_the_2026_Spanish_general_election&oldid=1383194971",
    },
  ]);
  assert.deepEqual(calls, [POLL_DETAIL_ID], "lee solo el sondeo pedido");
});

// R13, R21: a poll without seat projection answers 200 with an empty seat chart
// instead of erroring.
test("handleGetPollDetail reports seatChartMode empty without projected seats", async () => {
  const handleGetPollDetail = await loadPollDetailHandler();
  const calls: number[] = [];
  const response = await handleGetPollDetail(
    String(POLL_DETAIL_ID),
    pollDetailReader(calls, [
      pollRow({
        pollId: POLL_DETAIL_ID,
        partyId: 1,
        partyName: "Partido Popular",
        pct: 33.2,
        seatsMin: null,
        seatsMax: null,
      }),
      pollRow({
        pollId: POLL_DETAIL_ID,
        partyId: 2,
        partyName: "PSOE",
        pct: 28.9,
        seatsMin: null,
        seatsMax: null,
      }),
    ]),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = (await response.json()) as PollDetailBody;
  assert.equal(body.poll.pollId, POLL_DETAIL_ID);
  assert.deepEqual(body.seatChart, {
    totalSeats: 0,
    majorityThreshold: null,
    seatChartMode: "empty",
    hasRanges: false,
    seats: [],
  });
  assert.deepEqual(calls, [POLL_DETAIL_ID]);
});

// R30: the detail BFF reports 176 only for a complete Congress projection and
// null for partial/inflated/non-congress polls (never 181/126/111/135).
test("handleGetPollDetail computes 176 only for complete Congress projections", async () => {
  const handleGetPollDetail = await loadPollDetailHandler();
  const detailId = 7001;
  const cases: Array<{
    label: string;
    electionType: string;
    seatsMin: number;
    seatsMax: number;
    totalSeats: number;
    expected: number | null;
  }> = [
    {
      label: "congress completo 360 con rangos",
      electionType: "congress",
      seatsMin: 358,
      seatsMax: 362,
      totalSeats: 360,
      expected: 176,
    },
    {
      label: "congress exacto 350",
      electionType: "congress",
      seatsMin: 350,
      seatsMax: 350,
      totalSeats: 350,
      expected: 176,
    },
    {
      label: "congress inflado 364",
      electionType: "congress",
      seatsMin: 364,
      seatsMax: 364,
      totalSeats: 364,
      expected: null,
    },
    {
      label: "no congress 350",
      electionType: "european",
      seatsMin: 350,
      seatsMax: 350,
      totalSeats: 350,
      expected: null,
    },
  ];

  for (const testCase of cases) {
    const calls: number[] = [];
    const response = await handleGetPollDetail(
      String(detailId),
      pollDetailReader(calls, [
        pollRow({
          pollId: detailId,
          electionType: testCase.electionType,
          partyId: 1,
          partyName: "Partido A",
          pct: 40,
          seatsMin: testCase.seatsMin,
          seatsMax: testCase.seatsMax,
        }),
      ]),
    );

    assert.equal(response.status, 200, testCase.label);
    assert.equal(response.headers.get("cache-control"), "no-store", testCase.label);
    const body = (await response.json()) as PollDetailBody;
    assert.equal(body.seatChart.totalSeats, testCase.totalSeats, testCase.label);
    assert.equal(
      body.seatChart.majorityThreshold,
      testCase.expected,
      testCase.label,
    );
    assert.deepEqual(calls, [detailId], testCase.label);
  }
});

// R22: every invalid id is a 400 + no-store before any reader call.
test("handleGetPollDetail answers 400 for invalid ids before reading", async () => {
  const handleGetPollDetail = await loadPollDetailHandler();
  const calls: number[] = [];
  const reader = pollDetailReader(calls);

  for (const rawId of [
    null,
    undefined,
    "",
    "0",
    "01",
    "-1",
    "1.5",
    "abc",
    " 1",
    String(Number.MAX_SAFE_INTEGER + 1),
  ]) {
    const response = await handleGetPollDetail(rawId, reader);
    assert.equal(response.status, 400, `debe rechazar ${JSON.stringify(rawId)}`);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error: "invalid_poll_id" });
  }
  assert.deepEqual(calls, [], "no se consulta la base de datos");
});

// R23: a valid id without rows is a 404 + no-store.
test("handleGetPollDetail answers 404 for a missing poll", async () => {
  const handleGetPollDetail = await loadPollDetailHandler();
  const calls: number[] = [];
  const response = await handleGetPollDetail(
    "999999999",
    pollDetailReader(calls, []),
  );

  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { error: "poll_not_found" });
  assert.deepEqual(calls, [999999999]);
});

// R24: an unexpected reader failure is a masked 500 with no credentials in the
// payload or the logs, served with Cache-Control: no-store.
test("handleGetPollDetail masks failures as 500 and logs without credentials", async () => {
  const handleGetPollDetail = await loadPollDetailHandler();
  const secret = "postgresql://votoscope_web:s3cret-pw@localhost:5434/votoscope";
  const logged: string[] = [];

  const response = await handleGetPollDetail(
    String(POLL_DETAIL_ID),
    {
      getPollRowsById: async () => {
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
  assert.doesNotMatch(
    logged.join("\n"),
    /postgresql|votoscope_web|s3cret/i,
    "el log no filtra credenciales",
  );
});

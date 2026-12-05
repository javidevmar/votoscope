import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

type PollFlatRow = {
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

type PollPartyResult = {
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  pct: number | null;
  seatsMin: number | null;
  seatsMax: number | null;
};

type Poll = {
  pollId: number;
  pollsterId: number;
  pollsterSlug: string;
  pollsterName: string;
  source: string;
  electionType: string;
  electionId: number | null;
  fieldworkStart: string | null;
  fieldworkEnd: string | null;
  pollDate: string | null;
  sampleSize: number | null;
  turnout: number | null;
  revisionId: number;
  revisionUrl: string;
  results: PollPartyResult[];
};

type PollAttribution = {
  license: string;
  licenseUrl: string;
  wikipediaPage: string;
  wikipediaUrl: string;
  revisions: Array<{ revisionId: number; url: string }>;
};

type PollsPagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
};

const POLLS_MODULE = fileURLToPath(new URL("../lib/polls.ts", import.meta.url));

/**
 * Loads `web/lib/polls.ts` only when it exists, so the RED phase fails with the
 * missing module contract instead of an obscure loader error.
 */
async function loadPolls(): Promise<Record<string, unknown>> {
  assert.ok(existsSync(POLLS_MODULE), "falta web/lib/polls.ts");
  return (await import("../lib/polls.ts")) as Record<string, unknown>;
}

function requiredFunction<T>(pollsModule: object, name: string): T {
  const value = (pollsModule as Record<string, unknown>)[name];
  assert.equal(typeof value, "function", `polls.ts debe exportar ${name}`);
  return value as T;
}

function row(
  overrides: Partial<PollFlatRow> &
    Pick<PollFlatRow, "pollId" | "partyId" | "partyName">,
): PollFlatRow {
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

/**
 * Two polls deliberately out of order: the newest (id 2) has a later field-work
 * date than the oldest (id 1), so the grouping must sort by pollDate DESC.
 */
const POLL_ROWS: PollFlatRow[] = [
  row({
    pollId: 1,
    fieldworkStart: new Date(2025, 11, 29),
    fieldworkEnd: new Date(2025, 11, 31),
    partyId: 2,
    partyName: "PSOE",
    pct: 28.9,
    seatsMin: 100,
    seatsMax: 105,
  }),
  row({
    pollId: 2,
    partyId: 1,
    partyName: "PP",
    pct: 33.1,
    seatsMin: 130,
    seatsMax: 135,
  }),
  row({
    pollId: 1,
    fieldworkStart: new Date(2025, 11, 29),
    fieldworkEnd: new Date(2025, 11, 31),
    partyId: 1,
    partyName: "PP",
    pct: 33.2,
  }),
  row({ pollId: 2, partyId: 2, partyName: "PSOE", pct: 30.4 }),
];

// R3: rows of gold.poll_flat collapse into one PollDto per poll_id with the
// pollster, source, field-work dates, sample, turnout, revision and results.
test("groupPollFlatRows groups rows by pollId and maps the poll header", async () => {
  const pollsModule = await loadPolls();
  const groupPollFlatRows = requiredFunction<
    (rows: readonly PollFlatRow[]) => Poll[]
  >(pollsModule, "groupPollFlatRows");

  const polls = groupPollFlatRows([...POLL_ROWS].reverse());

  assert.deepEqual(
    polls.map((poll) => poll.pollId),
    [2, 1],
    "sondeos por fecha de trabajo de campo descendente",
  );
  assert.equal(polls.length, 2, "una entrada por poll_id");

  const [latest, older] = polls;
  assert.equal(latest.pollsterId, 1);
  assert.equal(latest.pollsterSlug, "40db");
  assert.equal(latest.pollsterName, "40dB");
  assert.equal(latest.source, "40dB/Prisa");
  assert.equal(latest.electionType, "congress");
  assert.equal(latest.electionId, 1);
  assert.deepEqual(
    [latest.fieldworkStart, latest.fieldworkEnd, latest.pollDate],
    ["2026-10-27", "2026-10-30", "2026-10-30"],
    "fechas ISO y pollDate = fieldworkEnd ?? fieldworkStart",
  );
  assert.equal(latest.sampleSize, 1000);
  assert.equal(latest.turnout, 70.4);
  assert.equal(latest.revisionId, 1383194971);
  assert.equal(
    latest.revisionUrl,
    "https://en.wikipedia.org/w/index.php?title=Opinion_polling_for_the_2026_Spanish_general_election&oldid=1383194971",
    "cada sondeo enlaza su revisión de Wikipedia",
  );

  assert.deepEqual(
    latest.results.map((result) => result.partyName),
    ["PP", "PSOE"],
    "resultados de partido ordenados por pct DESC",
  );
  assert.deepEqual(older.results, [
    {
      partyId: 1,
      partySlug: "pp",
      partyName: "PP",
      partyColor: "#00447c",
      pct: 33.2,
      seatsMin: 120,
      seatsMax: 124,
    },
    {
      partyId: 2,
      partySlug: "psoe",
      partyName: "PSOE",
      partyColor: "#00447c",
      pct: 28.9,
      seatsMin: 100,
      seatsMax: 105,
    },
  ]);

  assert.deepEqual(groupPollFlatRows([]), [], "sin filas no hay sondeos");
});

// R3: calendar days never drift, a null end falls back to the start and polls
// without dates go last, breaking ties by poll_id DESC.
test("groupPollFlatRows keeps calendar days, the pollDate fallback and NULLS LAST", async () => {
  const pollsModule = await loadPolls();
  const groupPollFlatRows = requiredFunction<
    (rows: readonly PollFlatRow[]) => Poll[]
  >(pollsModule, "groupPollFlatRows");

  const polls = groupPollFlatRows([
    row({
      pollId: 9,
      fieldworkStart: null,
      fieldworkEnd: null,
      partyId: 1,
      partyName: "PP",
    }),
    row({
      pollId: 3,
      fieldworkStart: "2026-01-05",
      fieldworkEnd: null,
      partyId: 1,
      partyName: "PP",
    }),
    row({
      pollId: 5,
      fieldworkStart: new Date(2026, 0, 5),
      fieldworkEnd: new Date(2026, 0, 6),
      partyId: 1,
      partyName: "PP",
    }),
    row({
      pollId: 7,
      fieldworkStart: new Date(2026, 0, 5),
      fieldworkEnd: new Date(2026, 0, 5),
      partyId: 1,
      partyName: "PP",
    }),
  ]);

  assert.deepEqual(
    polls.map((poll) => poll.pollId),
    [5, 7, 3, 9],
    "fecha descendente, empate por poll_id DESC y NULLS LAST",
  );
  assert.deepEqual(
    [polls[0].fieldworkStart, polls[0].fieldworkEnd, polls[0].pollDate],
    ["2026-01-05", "2026-01-06", "2026-01-06"],
  );
  assert.deepEqual(
    [polls[1].fieldworkStart, polls[1].fieldworkEnd, polls[1].pollDate],
    ["2026-01-05", "2026-01-05", "2026-01-05"],
    "un solo día de trabajo de campo",
  );
  assert.deepEqual(
    [polls[2].fieldworkStart, polls[2].fieldworkEnd, polls[2].pollDate],
    ["2026-01-05", null, "2026-01-05"],
    "sin fecha de fin, pollDate usa el inicio",
  );
  assert.deepEqual(
    [polls[3].fieldworkStart, polls[3].fieldworkEnd, polls[3].pollDate],
    [null, null, null],
    "sin fechas no se inventa un día",
  );
});

// R3: party results sort by pct DESC NULLS LAST, seatsMax DESC NULLS LAST,
// seatsMin DESC NULLS LAST and partyName ASC.
test("groupPollFlatRows orders party results by pct, seats and name", async () => {
  const pollsModule = await loadPolls();
  const groupPollFlatRows = requiredFunction<
    (rows: readonly PollFlatRow[]) => Poll[]
  >(pollsModule, "groupPollFlatRows");

  const poll = groupPollFlatRows([
    row({ pollId: 1, partyId: 1, partyName: "A", pct: 30, seatsMin: 110, seatsMax: 120 }),
    row({ pollId: 1, partyId: 2, partyName: "B", pct: 30, seatsMin: 100, seatsMax: 130 }),
    row({ pollId: 1, partyId: 3, partyName: "C", pct: 30, seatsMin: 125, seatsMax: 130 }),
    row({ pollId: 1, partyId: 4, partyName: "D", pct: 35, seatsMin: 5, seatsMax: 5 }),
    row({ pollId: 1, partyId: 5, partyName: "E", pct: null, seatsMin: 3, seatsMax: 10 }),
    row({ pollId: 1, partyId: 6, partyName: "F", pct: null, seatsMin: 3, seatsMax: 10 }),
    row({ pollId: 1, partyId: 7, partyName: "G", pct: null, seatsMin: null, seatsMax: null }),
  ])[0];

  assert.deepEqual(
    poll.results.map((result) => result.partyName),
    ["D", "C", "B", "A", "E", "F", "G"],
    "pct DESC NULLS LAST, seatsMax DESC, seatsMin DESC y partyName ASC",
  );
});

// R9: the permanent Wikipedia revision URL is fixed to the polling page and
// rejects ids that are not positive safe integers.
test("buildWikipediaRevisionUrl pins the Wikipedia revision and rejects bad ids", async () => {
  const pollsModule = await loadPolls();
  const buildWikipediaRevisionUrl = requiredFunction<(revisionId: number) => string>(
    pollsModule,
    "buildWikipediaRevisionUrl",
  );

  assert.equal(
    buildWikipediaRevisionUrl(1383194971),
    "https://en.wikipedia.org/w/index.php?title=Opinion_polling_for_the_2026_Spanish_general_election&oldid=1383194971",
  );
  for (const revisionId of [
    0,
    -1,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    assert.throws(
      () => buildWikipediaRevisionUrl(revisionId),
      RangeError,
      `debe rechazar ${revisionId}`,
    );
  }
});

// R9: the attribution block dedupes and sorts the revisions descending and
// names the CC BY-SA 4.0 licence with its canonical link.
test("buildPollAttribution dedupes revisions and names the CC BY-SA 4.0 licence", async () => {
  const pollsModule = await loadPolls();
  const buildPollAttribution = requiredFunction<
    (revisionIds: readonly number[]) => PollAttribution
  >(pollsModule, "buildPollAttribution");

  const attribution = buildPollAttribution([
    1383194971, 1383194972, 1383194971,
  ]);

  assert.equal(attribution.license, "CC BY-SA 4.0");
  assert.equal(
    attribution.licenseUrl,
    "https://creativecommons.org/licenses/by-sa/4.0/",
  );
  assert.equal(
    attribution.wikipediaPage,
    "Opinion polling for the 2026 Spanish general election",
  );
  assert.equal(
    attribution.wikipediaUrl,
    "https://en.wikipedia.org/wiki/Opinion_polling_for_the_2026_Spanish_general_election",
  );
  assert.deepEqual(
    attribution.revisions.map((revision) => revision.revisionId),
    [1383194972, 1383194971],
    "revisiones deduplicadas y descendentes",
  );
  for (const revision of attribution.revisions) {
    assert.equal(
      revision.url,
      `https://en.wikipedia.org/w/index.php?title=Opinion_polling_for_the_2026_Spanish_general_election&oldid=${revision.revisionId}`,
    );
  }

  assert.deepEqual(buildPollAttribution([]).revisions, [], "sin revisiones");
});

// R13: pagination metadata is derived from total/page/pageSize and an empty
// result has zero pages, no previous and no next.
test("computePollsPagination derives totalPages, hasPrevious and hasNext", async () => {
  const pollsModule = await loadPolls();
  const computePollsPagination = requiredFunction<
    (total: number, page: number, pageSize: number) => PollsPagination
  >(pollsModule, "computePollsPagination");

  assert.deepEqual(computePollsPagination(0, 1, 25), {
    page: 1,
    pageSize: 25,
    total: 0,
    totalPages: 0,
    hasPrevious: false,
    hasNext: false,
  });
  assert.deepEqual(computePollsPagination(60, 1, 25), {
    page: 1,
    pageSize: 25,
    total: 60,
    totalPages: 3,
    hasPrevious: false,
    hasNext: true,
  });
  assert.deepEqual(computePollsPagination(60, 2, 25), {
    page: 2,
    pageSize: 25,
    total: 60,
    totalPages: 3,
    hasPrevious: true,
    hasNext: true,
  });
  assert.deepEqual(computePollsPagination(60, 3, 25), {
    page: 3,
    pageSize: 25,
    total: 60,
    totalPages: 3,
    hasPrevious: true,
    hasNext: false,
  });
  const outOfRange = computePollsPagination(60, 9, 25);
  assert.equal(outOfRange.totalPages, 3, "el total real no depende de la página");
  assert.equal(outOfRange.hasPrevious, true);
  assert.equal(outOfRange.hasNext, false, "más allá de la última no hay siguiente");
});

// R7: the canonical /sondeos href starts at the collection route and carries
// the active filters and the pagination as query params.
test("buildPollsHref builds the /sondeos route with the active query state", async () => {
  const pollsModule = await loadPolls();
  const buildPollsHref = requiredFunction<
    (params: {
      pollster?: string | null;
      party?: string | null;
      page?: number | null;
      pageSize?: number | null;
      defaultPageSize?: number;
    }) => string
  >(pollsModule, "buildPollsHref");

  assert.equal(buildPollsHref({}), "/sondeos", "ruta base sin parámetros");

  const full = new URL(
    buildPollsHref({
      pollster: "40db",
      party: "alianca-cat",
      page: 2,
      pageSize: 50,
    }),
    "http://localhost",
  );
  assert.equal(full.pathname, "/sondeos");
  assert.equal(full.searchParams.get("pollster"), "40db");
  assert.equal(full.searchParams.get("party"), "alianca-cat");
  assert.equal(full.searchParams.get("page"), "2");
  assert.equal(full.searchParams.get("pageSize"), "50");
});

function partyResult(
  partyId: number,
  partyName: string,
  overrides: Partial<PollPartyResult> = {},
): PollPartyResult {
  return {
    partyId,
    partySlug: partyName.toLowerCase(),
    partyName,
    partyColor: "#00447c",
    pct: 30,
    seatsMin: 10,
    seatsMax: 12,
    ...overrides,
  };
}

type PaginationItem =
  | { kind: "page"; page: number; current: boolean }
  | { kind: "ellipsis"; key: string };

// R7: up to seven pages are listed one by one; longer ranges keep the first,
// the last, the immediate surroundings of the current page and ellipses.
test("buildPaginationWindow lists short ranges and compacts long ones", async () => {
  const pollsModule = await loadPolls();
  const buildPaginationWindow = requiredFunction<
    (page: number, totalPages: number) => PaginationItem[]
  >(pollsModule, "buildPaginationWindow");

  const labels = (items: PaginationItem[]) =>
    items.map((item) => (item.kind === "page" ? String(item.page) : "…"));

  assert.deepEqual(labels(buildPaginationWindow(1, 0)), [], "sin páginas");
  assert.deepEqual(labels(buildPaginationWindow(1, 1)), ["1"]);
  assert.deepEqual(
    labels(buildPaginationWindow(4, 7)),
    ["1", "2", "3", "4", "5", "6", "7"],
    "hasta siete páginas se listan completas",
  );
  assert.deepEqual(
    buildPaginationWindow(4, 7)
      .filter((item): item is Extract<PaginationItem, { kind: "page" }> =>
        item.kind === "page",
      )
      .map((item) => item.current),
    [false, false, false, true, false, false, false],
    "solo la página actual queda marcada",
  );

  assert.deepEqual(
    labels(buildPaginationWindow(1, 10)),
    ["1", "2", "…", "10"],
    "la primera página conserva su entorno inmediato y la última",
  );
  assert.deepEqual(
    labels(buildPaginationWindow(2, 10)),
    ["1", "2", "3", "…", "10"],
  );
  assert.deepEqual(
    labels(buildPaginationWindow(5, 10)),
    ["1", "…", "4", "5", "6", "…", "10"],
    "el entorno inmediato de la página actual y las dos elipsis",
  );
  assert.deepEqual(
    labels(buildPaginationWindow(10, 10)),
    ["1", "…", "9", "10"],
    "la última página conserva su entorno inmediato y la primera",
  );

  const ellipses = buildPaginationWindow(5, 10).filter(
    (item): item is Extract<PaginationItem, { kind: "ellipsis" }> =>
      item.kind === "ellipsis",
  );
  assert.equal(ellipses.length, 2, "hay una elipsis por cada hueco");
  assert.ok(
    ellipses.every((ellipsis) => ellipsis.key.length > 0),
    "cada elipsis tiene una clave",
  );
  assert.equal(
    new Set(ellipses.map((ellipsis) => ellipsis.key)).size,
    ellipses.length,
    "las claves de las elipsis son únicas",
  );
});

// R6, R7: the 1-based visible range is clamped to the real total and is null for
// an empty result or a page beyond the last one.
test("formatPaginationRange computes the 1-based range or null", async () => {
  const pollsModule = await loadPolls();
  const formatPaginationRange = requiredFunction<
    (
      total: number,
      page: number,
      pageSize: number,
    ) => { from: number; to: number } | null
  >(pollsModule, "formatPaginationRange");

  assert.deepEqual(formatPaginationRange(60, 1, 25), { from: 1, to: 25 });
  assert.deepEqual(formatPaginationRange(60, 2, 25), { from: 26, to: 50 });
  assert.deepEqual(formatPaginationRange(60, 3, 25), { from: 51, to: 60 });
  assert.deepEqual(
    formatPaginationRange(61, 3, 25),
    { from: 51, to: 61 },
    "la última página se recorta al total real",
  );
  assert.equal(
    formatPaginationRange(0, 1, 25),
    null,
    "sin sondeos no hay rango",
  );
  assert.equal(
    formatPaginationRange(60, 4, 25),
    null,
    "una página fuera de rango no tiene rango",
  );
});

// R7: the canonical href omits null/empty filters and the default page and
// pageSize, keeping the active filters when the user paginates.
test("buildPollsHref omits empty filters and default pagination", async () => {
  const pollsModule = await loadPolls();
  const buildPollsHref = requiredFunction<
    (params: {
      pollster?: string | null;
      party?: string | null;
      page?: number | null;
      pageSize?: number | null;
      defaultPageSize?: number;
    }) => string
  >(pollsModule, "buildPollsHref");

  assert.equal(
    buildPollsHref({ pollster: null, party: null, page: 1, pageSize: 25 }),
    "/sondeos",
    "null, page 1 y pageSize 25 no ensucian la URL",
  );
  assert.equal(
    buildPollsHref({ pollster: "", party: "", page: null, pageSize: null }),
    "/sondeos",
    "los filtros vacíos del formulario se omiten",
  );

  const customDefault = new URL(
    buildPollsHref({
      pollster: "40db",
      party: null,
      page: 1,
      pageSize: 50,
      defaultPageSize: 50,
    }),
    "http://localhost",
  );
  assert.equal(customDefault.pathname, "/sondeos");
  assert.deepEqual([...customDefault.searchParams.keys()], ["pollster"]);
  assert.equal(customDefault.searchParams.get("pollster"), "40db");

  const preserved = new URL(
    buildPollsHref({
      pollster: "40db",
      party: "alianca-cat",
      page: 3,
      pageSize: 25,
    }),
    "http://localhost",
  );
  assert.deepEqual([...preserved.searchParams.keys()].sort(), [
    "page",
    "party",
    "pollster",
  ]);
  assert.equal(preserved.searchParams.get("page"), "3");
  assert.equal(preserved.searchParams.get("pollster"), "40db");
  assert.equal(preserved.searchParams.get("party"), "alianca-cat");
  assert.equal(
    preserved.searchParams.get("pageSize"),
    null,
    "el tamaño por defecto no viaja en la URL",
  );
});

// R5: every listing row links to its own poll detail route. Only positive safe
// integer ids are accepted; anything else is a RangeError.
test("buildPollHref builds /sondeos/<id> and rejects invalid ids", async () => {
  const pollsModule = await loadPolls();
  const buildPollHref = requiredFunction<(pollId: number) => string>(
    pollsModule,
    "buildPollHref",
  );

  assert.equal(buildPollHref(1), "/sondeos/1");
  assert.equal(buildPollHref(3492), "/sondeos/3492");
  assert.equal(
    buildPollHref(Number.MAX_SAFE_INTEGER),
    "/sondeos/9007199254740991",
    "acepta cualquier entero positivo seguro",
  );

  for (const pollId of [
    0,
    -1,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    assert.throws(
      () => buildPollHref(pollId),
      RangeError,
      `debe rechazar ${pollId}`,
    );
  }
});

// R5: the highlighted party is the first force by default, the party selected
// in the URL when its slug matches, the first force as fallback for an unknown
// slug, and null when the poll has no results.
test("selectPollHighlightParty picks the first force or the filtered party", async () => {
  const pollsModule = await loadPolls();
  const selectPollHighlightParty = requiredFunction<
    (
      results: readonly PollPartyResult[],
      selectedPartySlug?: string | null,
    ) => PollPartyResult | null
  >(pollsModule, "selectPollHighlightParty");

  const results = [
    partyResult(1, "PP", {
      partySlug: "pp",
      pct: 33.1,
      seatsMin: 130,
      seatsMax: 135,
    }),
    partyResult(2, "PSOE", { partySlug: "psoe", pct: 30.4 }),
    partyResult(3, "VOX", { partySlug: "vox", pct: 12.4 }),
  ];

  assert.equal(
    selectPollHighlightParty(results)?.partyName,
    "PP",
    "sin filtro destaca la primera fuerza",
  );
  assert.equal(
    selectPollHighlightParty(results, null)?.partyName,
    "PP",
    "un filtro nulo también destaca la primera fuerza",
  );
  assert.equal(
    selectPollHighlightParty(results, "")?.partyName,
    "PP",
    "un slug vacío no coincide con ningún partido",
  );
  assert.equal(
    selectPollHighlightParty(results, "vox")?.partyName,
    "VOX",
    "con filtro destaca el partido seleccionado",
  );
  assert.equal(
    selectPollHighlightParty(results, "psoe")?.partyName,
    "PSOE",
  );
  assert.equal(
    selectPollHighlightParty(results, "alianca-cat")?.partyName,
    "PP",
    "un slug ausente cae en la primera fuerza",
  );
  assert.equal(
    selectPollHighlightParty([], "pp"),
    null,
    "sin resultados no hay partido destacado",
  );
  assert.equal(selectPollHighlightParty([]), null);
});

type ScopePartyStanding = {
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  votes?: number | null;
  pct: number | null;
  seats: number;
  seatsDisplay?: string;
};

type PollSeatChartSummary = {
  totalSeats: number;
  majorityThreshold: number | null;
  seatChartMode: string;
  hasRanges: boolean;
  standings: ScopePartyStanding[];
};

type ScopeSummaryMetric = {
  label: string;
  value: string;
  detail?: string;
};

// R12: the estimated seats are the arithmetic mean of the range, rounded
// half-up, with a single bound passed through and negatives clamped to zero.
test("computeEstimatedSeats averages ranges and clamps negatives to zero", async () => {
  const pollsModule = await loadPolls();
  const computeEstimatedSeats = requiredFunction<
    (seatsMin: number | null, seatsMax: number | null) => number
  >(pollsModule, "computeEstimatedSeats");

  assert.equal(computeEstimatedSeats(null, null), 0, "sin proyección");
  assert.equal(computeEstimatedSeats(null, 133), 133, "solo máximo");
  assert.equal(computeEstimatedSeats(133, null), 133, "solo mínimo");
  assert.equal(computeEstimatedSeats(null, 6.4), 6, "redondeo del extremo único");
  assert.equal(computeEstimatedSeats(6.6, null), 7);
  assert.equal(
    computeEstimatedSeats(133, 133),
    133,
    "un rango exacto conserva su valor",
  );
  assert.equal(computeEstimatedSeats(114, 118), 116, "media par");
  assert.equal(
    computeEstimatedSeats(6, 7),
    7,
    "media semientera redondeada half-up",
  );
  assert.equal(computeEstimatedSeats(0, 1), 1);
  assert.equal(computeEstimatedSeats(0, 0), 0);
  assert.equal(
    computeEstimatedSeats(-10, -4),
    0,
    "los negativos se recortan a cero",
  );
  assert.equal(computeEstimatedSeats(-3, null), 0);
});

// R14: poll results adapt to the shared standing: votes are null, seats are the
// estimated mean and the display preserves the published min–max range. The
// order is seats DESC, pct DESC NULLS LAST, seatsMax DESC, seatsMin DESC,
// partyName ASC and partyId ASC.
test("buildPollStandings maps votes, seats and the min–max display in order", async () => {
  const pollsModule = await loadPolls();
  const buildPollStandings = requiredFunction<
    (results: readonly PollPartyResult[]) => ScopePartyStanding[]
  >(pollsModule, "buildPollStandings");

  const standings = buildPollStandings([
    partyResult(3, "VOX", { pct: 28.9, seatsMin: 100, seatsMax: 110 }),
    partyResult(7, "CUP", { pct: null, seatsMin: 1, seatsMax: 10 }),
    partyResult(1, "PP", { pct: 33.2, seatsMin: 130, seatsMax: 135 }),
    partyResult(6, "Junts", { pct: null, seatsMin: 2, seatsMax: 10 }),
    partyResult(5, "ERC", { pct: null, seatsMin: 2, seatsMax: 10 }),
    partyResult(4, "Sumar", { pct: null, seatsMin: 3, seatsMax: 9 }),
    partyResult(2, "PSOE", { pct: 33.2, seatsMin: 100, seatsMax: 110 }),
    partyResult(9, "Bildu", { pct: null, seatsMin: 2, seatsMax: 10 }),
    partyResult(8, "Bildu", { pct: null, seatsMin: 2, seatsMax: 10 }),
    partyResult(10, "PACMA", { pct: null, seatsMin: null, seatsMax: null }),
    partyResult(11, "PDeCAT", { pct: null, seatsMin: 133, seatsMax: 133 }),
    partyResult(12, "Recortes Cero", {
      pct: null,
      seatsMin: 0,
      seatsMax: 0,
    }),
  ]);

  assert.deepEqual(
    standings.map((standing) => standing.partyName),
    [
      "PP",
      "PDeCAT",
      "PSOE",
      "VOX",
      "Bildu",
      "Bildu",
      "ERC",
      "Junts",
      "CUP",
      "Sumar",
      "Recortes Cero",
      "PACMA",
    ],
    "seats DESC, pct DESC NULLS LAST, seatsMax DESC, seatsMin DESC, nombre y id",
  );
  assert.deepEqual(
    standings
      .filter((standing) => standing.partyName === "Bildu")
      .map((standing) => standing.partyId),
    [8, 9],
    "el empate exacto se rompe por partyId ASC",
  );

  for (const standing of standings) {
    assert.equal(standing.votes, null, "las encuestas no guardan votos absolutos");
  }
  const byName = new Map(
    standings.map((standing) => [standing.partyName, standing]),
  );
  assert.equal(byName.get("PP")?.seats, 133);
  assert.equal(byName.get("PP")?.seatsDisplay, "130–135", "rango preservado");
  assert.equal(byName.get("PDeCAT")?.seats, 133);
  assert.equal(byName.get("PDeCAT")?.seatsDisplay, "133", "proyección exacta");
  assert.equal(byName.get("VOX")?.seats, 105);
  assert.equal(byName.get("VOX")?.seatsDisplay, "100–110");
  assert.equal(byName.get("Sumar")?.seats, 6);
  assert.equal(byName.get("Sumar")?.seatsDisplay, "3–9");
  assert.equal(
    byName.get("Recortes Cero")?.seatsDisplay,
    "0",
    "cero es un valor real",
  );
  assert.equal(byName.get("PACMA")?.seats, 0);
  assert.equal(byName.get("PACMA")?.seatsDisplay, "—", "sin proyección");
  assert.equal(
    byName.get("PP")?.partyColor,
    "#00447c",
    "conserva el color del partido",
  );
});

// R30: only a complete Congress projection (340–360) has an absolute majority;
// partial, inflated and non-congress polls have no comparable threshold.
test("computePollMajorityThreshold returns 176 only for complete Congress polls", async () => {
  const pollsModule = await loadPolls();
  const computePollMajorityThreshold = requiredFunction<
    (totalSeats: number, electionType?: string) => number | null
  >(pollsModule, "computePollMajorityThreshold");

  for (const totalSeats of [0, 15, 220, 251, 268, 339]) {
    assert.equal(
      computePollMajorityThreshold(totalSeats),
      null,
      `${totalSeats} escaños no completan la cámara`,
    );
  }
  for (const totalSeats of [340, 350, 360]) {
    assert.equal(
      computePollMajorityThreshold(totalSeats),
      176,
      `${totalSeats} escaños: mayoría absoluta del Congreso`,
    );
  }
  for (const totalSeats of [361, 364]) {
    assert.equal(
      computePollMajorityThreshold(totalSeats),
      null,
      `${totalSeats} escaños exceden el reparto estándar`,
    );
  }
  assert.equal(
    computePollMajorityThreshold(350, "european"),
    null,
    "otro tipo de elección no comparte la mayoría del Congreso",
  );
  assert.equal(
    computePollMajorityThreshold(350, "congress"),
    176,
    "congress completo explícito",
  );
});

// R30: the seat-chart summary keeps totalSeats/hasRanges but only reports 176
// for a complete Congress projection; partial/inflated/other types are null.
test("buildPollSeatChartSummary totals seats and selects the chart mode", async () => {
  const pollsModule = await loadPolls();
  const buildPollSeatChartSummary = requiredFunction<
    (
      results: readonly PollPartyResult[],
      electionType?: string,
    ) => PollSeatChartSummary
  >(pollsModule, "buildPollSeatChartSummary");

  const circles = buildPollSeatChartSummary([
    partyResult(1, "PP", { pct: 33.2, seatsMin: 130, seatsMax: 135 }),
    partyResult(2, "PSOE", { pct: 28.9, seatsMin: 100, seatsMax: 110 }),
    partyResult(3, "VOX", { pct: 12.4, seatsMin: 28, seatsMax: 32 }),
  ]);
  assert.equal(circles.totalSeats, 268, "suma de las medias redondeadas");
  assert.equal(
    circles.majorityThreshold,
    null,
    "268 escaños no completan la cámara: sin mayoría artificial",
  );
  assert.equal(circles.seatChartMode, "circles");
  assert.equal(circles.hasRanges, true, "hay rangos min ≠ max");
  assert.deepEqual(
    circles.standings.map((standing) => standing.partyName),
    ["PP", "PSOE", "VOX"],
    "incluye el standing ordenado",
  );

  const halfDonut = buildPollSeatChartSummary([
    partyResult(1, "PP", { pct: 30, seatsMin: 10, seatsMax: 10 }),
    partyResult(2, "PSOE", { pct: 20, seatsMin: 5, seatsMax: 5 }),
  ]);
  assert.equal(halfDonut.totalSeats, 15);
  assert.equal(halfDonut.majorityThreshold, null, "nunca 8");
  assert.equal(halfDonut.seatChartMode, "half-donut");
  assert.equal(halfDonut.hasRanges, false, "todos los extremos coinciden");

  const empty = buildPollSeatChartSummary([
    partyResult(1, "PP", { pct: 30, seatsMin: null, seatsMax: null }),
  ]);
  assert.equal(empty.totalSeats, 0);
  assert.equal(empty.majorityThreshold, null);
  assert.equal(empty.seatChartMode, "empty");
  assert.equal(empty.hasRanges, false);
  assert.equal(empty.standings[0].seats, 0);
  assert.equal(empty.standings[0].seatsDisplay, "—");

  const singleBound = buildPollSeatChartSummary([
    partyResult(1, "PP", { pct: 30, seatsMin: null, seatsMax: 5 }),
  ]);
  assert.equal(singleBound.totalSeats, 5);
  assert.equal(singleBound.majorityThreshold, null);
  assert.equal(singleBound.hasRanges, true, "un solo extremo también es rango");

  const partial = buildPollSeatChartSummary([
    partyResult(1, "PP", { pct: 33.1, seatsMin: 110, seatsMax: 110 }),
    partyResult(2, "PSOE", { pct: 29.6, seatsMin: 110, seatsMax: 110 }),
  ]);
  assert.equal(partial.totalSeats, 220);
  assert.equal(partial.majorityThreshold, null, "nunca 111");

  for (const totalSeats of [340, 350, 360]) {
    const complete = buildPollSeatChartSummary([
      partyResult(1, "PP", {
        pct: 33.1,
        seatsMin: totalSeats - 2,
        seatsMax: totalSeats + 2,
      }),
    ]);
    assert.equal(complete.totalSeats, totalSeats);
    assert.equal(
      complete.majorityThreshold,
      176,
      `${totalSeats} escaños: 176, nunca 181`,
    );
    assert.equal(complete.hasRanges, true);
  }

  const inflated = buildPollSeatChartSummary([
    partyResult(1, "PP", { pct: 33.1, seatsMin: 364, seatsMax: 364 }),
  ]);
  assert.equal(inflated.totalSeats, 364);
  assert.equal(inflated.majorityThreshold, null);

  const otherType = buildPollSeatChartSummary(
    [partyResult(1, "PP", { pct: 33.1, seatsMin: 350, seatsMax: 350 })],
    "european",
  );
  assert.equal(otherType.totalSeats, 350);
  assert.equal(otherType.majorityThreshold, null, "otro tipo de elección");
});

// R30: the editorial description distinguishes complete, partial, inflated and
// empty projections, explaining when the absolute majority is omitted.
test("formatPollSeatChartDescription explains the majority-reference state", async () => {
  const pollsModule = await loadPolls();
  const formatPollSeatChartDescription = requiredFunction<
    (summary: {
      totalSeats: number;
      majorityThreshold: number | null;
      hasRanges: boolean;
    }) => string
  >(pollsModule, "formatPollSeatChartDescription");

  assert.equal(
    formatPollSeatChartDescription({
      totalSeats: 350,
      majorityThreshold: 176,
      hasRanges: true,
    }),
    "Escaños estimados con la media redondeada de los rangos publicados.",
  );
  assert.equal(
    formatPollSeatChartDescription({
      totalSeats: 350,
      majorityThreshold: 176,
      hasRanges: false,
    }),
    "Escaños estimados publicados por la encuestadora.",
  );
  const partial = formatPollSeatChartDescription({
    totalSeats: 220,
    majorityThreshold: null,
    hasRanges: true,
  });
  assert.match(partial, /Proyección parcial/);
  assert.match(partial, /220 escaños estimados/);
  assert.match(partial, /se omite la mayoría absoluta/);

  const outside = formatPollSeatChartDescription({
    totalSeats: 364,
    majorityThreshold: null,
    hasRanges: false,
  });
  assert.match(outside, /364 escaños estimados/);
  assert.match(outside, /no corresponde al reparto estándar de 350 escaños/);
  assert.match(outside, /se omite la mayoría absoluta/);

  assert.equal(
    formatPollSeatChartDescription({
      totalSeats: 0,
      majorityThreshold: null,
      hasRanges: false,
    }),
    "Este sondeo no incluye proyección de escaños.",
  );
});

// R11: the detail breadcrumb labels the poll with its pollster and its field-work
// dates, or only the pollster when both dates are null.
test("formatPollBreadcrumbLabel joins the pollster and the field-work dates", async () => {
  const pollsModule = await loadPolls();
  const formatPollBreadcrumbLabel = requiredFunction<
    (poll: {
      pollsterName: string;
      fieldworkStart: string | null;
      fieldworkEnd: string | null;
    }) => string
  >(pollsModule, "formatPollBreadcrumbLabel");

  assert.equal(
    formatPollBreadcrumbLabel({
      pollsterName: "40dB",
      fieldworkStart: "2026-10-27",
      fieldworkEnd: "2026-10-30",
    }),
    "40dB · 27–30 oct 2026",
  );
  assert.equal(
    formatPollBreadcrumbLabel({
      pollsterName: "CIS",
      fieldworkStart: "2026-10-27",
      fieldworkEnd: null,
    }),
    "CIS · 27 oct 2026",
    "un solo extremo se muestra como un día",
  );
  assert.equal(
    formatPollBreadcrumbLabel({
      pollsterName: "CIS",
      fieldworkStart: null,
      fieldworkEnd: null,
    }),
    "CIS",
    "sin fechas solo queda la encuestadora",
  );
});

// R11: the poll summary card shows exactly the six poll metrics (no Elección or
// Revisión), with polls-specific labels/detail and honest em dashes for nulls.
test("buildPollSummaryMetrics builds the six poll metrics", async () => {
  const pollsModule = await loadPolls();
  const buildPollSummaryMetrics = requiredFunction<
    (
      poll: Poll,
      estimatedTotalSeats: number,
      hasSeatRanges: boolean,
    ) => ScopeSummaryMetric[]
  >(pollsModule, "buildPollSummaryMetrics");

  const poll: Poll = {
    pollId: 3492,
    pollsterId: 1,
    pollsterSlug: "40db",
    pollsterName: "40dB",
    source: "40dB/Prisa",
    electionType: "congress",
    electionId: 1,
    fieldworkStart: "2026-10-27",
    fieldworkEnd: "2026-10-30",
    pollDate: "2026-10-30",
    sampleSize: 1000,
    turnout: 70.4,
    revisionId: 1383194971,
    revisionUrl:
      "https://en.wikipedia.org/w/index.php?title=Opinion_polling_for_the_2026_Spanish_general_election&oldid=1383194971",
    results: [],
  };

  const metrics = buildPollSummaryMetrics(poll, 268, true);
  assert.deepEqual(metrics, [
    { label: "Encuestadora", value: "40dB" },
    { label: "Fuente", value: "40dB/Prisa" },
    { label: "Trabajo de campo", value: "27–30 oct 2026" },
    { label: "Muestra", value: "1.000", detail: "entrevistas" },
    { label: "Participación", value: "70,40 %", detail: "estimada" },
    {
      label: "Escaños estimados",
      value: "268",
      detail: "media de rangos",
    },
  ]);
  assert.deepEqual(
    metrics.map((metric) => metric.label),
    [
      "Encuestadora",
      "Fuente",
      "Trabajo de campo",
      "Muestra",
      "Participación",
      "Escaños estimados",
    ],
    "el orden exacto de las seis métricas",
  );
  assert.equal(
    metrics.some(
      (metric) => metric.label === "Elección" || metric.label === "Revisión",
    ),
    false,
    "sin las métricas Elección ni Revisión",
  );

  const sparse = buildPollSummaryMetrics(
    { ...poll, sampleSize: null, turnout: null },
    0,
    false,
  );
  assert.equal(sparse.length, 6, "siempre son seis métricas");
  assert.deepEqual(sparse[3], { label: "Muestra", value: "—" });
  assert.deepEqual(sparse[4], { label: "Participación", value: "—" });
  assert.deepEqual(sparse[5], { label: "Escaños estimados", value: "—" });
  assert.equal("detail" in sparse[3], false, "sin detalle engañoso");
  assert.equal("detail" in sparse[4], false, "sin detalle engañoso");
  assert.equal("detail" in sparse[5], false, "sin detalle engañoso");

  const zeroRanges = buildPollSummaryMetrics(poll, 0, true);
  assert.deepEqual(
    zeroRanges[5],
    { label: "Escaños estimados", value: "—" },
    "cero escaños no anuncia «media de rangos»",
  );
});

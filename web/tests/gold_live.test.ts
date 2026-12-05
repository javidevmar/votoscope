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

// R4, R5, R8, R9, R11, R17: the live territorial services resolve the 19
// communities (350 Congress seats), the 8 Andalusian provinces and Madrid.
test("live: 19 communities sum 350 Congress seats and province breakdowns resolve", async (t) => {
  if (!process.env.DATABASE_URL) {
    t.skip("DATABASE_URL no está definida");
    return;
  }

  const gold = await import("../app/api/_lib/gold.ts");
  for (const name of [
    "getCommunityResults",
    "getCommunitySeats",
    "getProvinceResultsByCommunity",
    "getProvinceSeatsByCommunity",
    "getProvinceResultsByCode",
    "getProvinceSeatsByCode",
  ]) {
    assert.equal(
      typeof (gold as Record<string, unknown>)[name],
      "function",
      `falta ${name}`,
    );
  }

  let elections;
  try {
    elections = await gold.getElections();
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }
  const congress = elections.find((entry) => entry.electionType === "congress");
  if (!congress) {
    t.skip("no hay elecciones al Congreso en gold.election_summary");
    return;
  }

  let communityResults;
  let communitySeats;
  try {
    [communityResults, communitySeats] = await Promise.all([
      gold.getCommunityResults(congress.electionId),
      gold.getCommunitySeats(congress.electionId),
    ]);
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }
  if (communityResults.length === 0) {
    t.skip("gold.result_by_area no tiene nivel community para el Congreso");
    return;
  }

  const communities = new Set(
    communityResults.map((row) => row.communityIneCode),
  );
  assert.equal(communities.size, 19, "los resultados cubren las 19 CCAA");

  let totalSeats = 0;
  for (const seat of communitySeats) {
    assert.equal(typeof seat.seats, "number");
    assert.ok(Number.isFinite(seat.seats) && seat.seats > 0);
    totalSeats += seat.seats;
  }
  assert.equal(
    totalSeats,
    350,
    "las 19 comunidades suman los 350 escaños del Congreso",
  );

  let andaluciaResults;
  let andaluciaSeats;
  try {
    [andaluciaResults, andaluciaSeats] = await Promise.all([
      gold.getProvinceResultsByCommunity(congress.electionId, "01"),
      gold.getProvinceSeatsByCommunity(congress.electionId, "01"),
    ]);
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }

  const andaluciaProvinces = new Set(
    andaluciaResults.map((row) => row.provinceIneCode),
  );
  assert.equal(andaluciaProvinces.size, 8, "Andalucía devuelve sus 8 provincias");
  assert.equal(
    new Set(andaluciaSeats.map((seat) => seat.provinceIneCode)).size,
    8,
    "las 8 provincias andaluzas tienen escaños",
  );
  assert.equal(
    andaluciaSeats.reduce((sum, seat) => sum + seat.seats, 0),
    61,
    "Andalucía reparte 61 escaños",
  );

  let madridResults;
  let madridSeats;
  try {
    [madridResults, madridSeats] = await Promise.all([
      gold.getProvinceResultsByCode(congress.electionId, "28"),
      gold.getProvinceSeatsByCode(congress.electionId, "28"),
    ]);
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }

  assert.ok(madridResults.length > 0, "Madrid devuelve resultados por código");
  assert.ok(madridSeats.length > 0, "Madrid devuelve escaños por código");
  assert.ok(
    madridResults.every((row) => row.provinceIneCode === "28"),
    "los resultados por código son de la provincia 28",
  );
  assert.ok(
    madridSeats.every((seat) => seat.provinceIneCode === "28"),
    "los escaños por código son de la provincia 28",
  );
  assert.equal(
    madridSeats.reduce((sum, seat) => sum + seat.seats, 0),
    37,
    "Madrid reparte 37 escaños",
  );
});

type LiveTurnout = {
  census: number;
  nullVotes: number;
  blankVotes: number;
  candidatureVotes: number;
  validVotes: number;
  voters: number;
  turnoutPct: number | null;
};

// R4, R6, R11, R17: live turnout aggregates are finite and coherent for a real
// Congress election, and null for a missing election (skips without a database).
test("live: community and province turnout are finite and coherent", async (t) => {
  if (!process.env.DATABASE_URL) {
    t.skip("DATABASE_URL no está definida");
    return;
  }

  const gold = await import("../app/api/_lib/gold.ts");
  const services = gold as unknown as {
    getCommunityTurnout?: (
      electionId: number,
      communityIneCode: string,
    ) => Promise<LiveTurnout | null>;
    getProvinceTurnout?: (
      electionId: number,
      provinceIneCode: string,
    ) => Promise<LiveTurnout | null>;
  };
  const getCommunityTurnout = services.getCommunityTurnout;
  const getProvinceTurnout = services.getProvinceTurnout;
  assert.equal(
    typeof getCommunityTurnout,
    "function",
    "falta getCommunityTurnout",
  );
  assert.equal(typeof getProvinceTurnout, "function", "falta getProvinceTurnout");

  let elections;
  try {
    elections = await gold.getElections();
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }
  const congress = elections.find((entry) => entry.electionType === "congress");
  if (!congress) {
    t.skip("no hay elecciones al Congreso en gold.election_summary");
    return;
  }

  let community: LiveTurnout | null;
  let province: LiveTurnout | null;
  try {
    [community, province] = await Promise.all([
      getCommunityTurnout!(congress.electionId, "01"),
      getProvinceTurnout!(congress.electionId, "28"),
    ]);
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }
  if (!community || !province) {
    t.skip("gold.station_turnout no tiene filas para la elección");
    return;
  }

  for (const [scope, turnout] of [
    ["community 01", community],
    ["province 28", province],
  ] as const) {
    for (const field of [
      "census",
      "nullVotes",
      "blankVotes",
      "candidatureVotes",
      "validVotes",
      "voters",
    ] as const) {
      const value = turnout[field];
      assert.equal(typeof value, "number", `${scope}: ${field} numérico`);
      assert.ok(Number.isFinite(value), `${scope}: ${field} finito`);
    }
    assert.ok(turnout.census > 0, `${scope}: census > 0`);
    assert.ok(turnout.voters <= turnout.census, `${scope}: voters <= census`);
    assert.equal(typeof turnout.turnoutPct, "number", `${scope}: turnoutPct`);
    assert.ok(
      Number.isFinite(turnout.turnoutPct) &&
        (turnout.turnoutPct as number) >= 0 &&
        (turnout.turnoutPct as number) <= 100,
      `${scope}: turnoutPct dentro de 0..100`,
    );
  }

  assert.equal(
    await getCommunityTurnout!(999_999_999, "01"),
    null,
    "una elección inexistente no tiene turnout de CCAA",
  );
  assert.equal(
    await getProvinceTurnout!(999_999_999, "28"),
    null,
    "una elección inexistente no tiene turnout de provincia",
  );
});

// R4, R5, R11, R13: the live poll services page, filter and list the available
// options over gold.poll_flat; skips without a database or with an empty view.
test("live: poll services paginate, filter and list the available options", async (t) => {
  if (!process.env.DATABASE_URL) {
    t.skip("DATABASE_URL no está definida");
    return;
  }

  const gold = await import("../app/api/_lib/gold.ts");
  const { groupPollFlatRows } = await import("../lib/polls.ts");
  for (const name of [
    "getPollsCount",
    "getPollsPageIds",
    "getPollRowsByIds",
    "getPollPollsters",
    "getPollParties",
    "getPollRevisions",
  ]) {
    assert.equal(
      typeof (gold as Record<string, unknown>)[name],
      "function",
      `falta ${name}`,
    );
  }

  let total: number;
  try {
    total = await gold.getPollsCount({ pollster: null, party: null });
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }
  if (total === 0) {
    t.skip("gold.poll_flat está vacía");
    return;
  }
  assert.ok(
    Number.isSafeInteger(total) && total > 0,
    "el total de sondeos es un entero positivo",
  );

  const pageSize = 5;
  let firstIds: number[];
  let firstRows: Awaited<ReturnType<typeof gold.getPollRowsByIds>>;
  try {
    firstIds = await gold.getPollsPageIds({
      pollster: null,
      party: null,
      page: 1,
      pageSize,
    });
    firstRows = await gold.getPollRowsByIds(firstIds);
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }

  assert.ok(firstIds.length > 0, "la primera página tiene sondeos");
  assert.ok(
    firstIds.length <= pageSize,
    "la página respeta el pageSize solicitado",
  );
  assert.equal(
    new Set(firstIds).size,
    firstIds.length,
    "los poll_id de la página no se repiten",
  );
  for (const pollId of firstIds) {
    assert.ok(
      Number.isSafeInteger(pollId) && pollId > 0,
      `poll_id positivo y seguro: ${pollId}`,
    );
  }
  assert.ok(firstRows.length >= firstIds.length, "hay al menos una fila por sondeo");

  for (const row of firstRows) {
    assert.ok(firstIds.includes(row.pollId), "las filas son de los ids pedidos");
    assert.equal(typeof row.pollsterName, "string");
    assert.equal(typeof row.source, "string");
    assert.equal(typeof row.partyName, "string");
    assert.ok(
      typeof row.fieldworkStart === "object" || typeof row.fieldworkStart === "string",
      "fieldworkStart llega como fecha o ISO",
    );
    assert.ok(
      Number.isSafeInteger(row.revisionId) && row.revisionId > 0,
      "revisionId positivo y seguro",
    );
    assert.ok(
      row.pct === null || Number.isFinite(row.pct),
      "pct numérico o nulo",
    );
    assert.ok(
      row.turnout === null || Number.isFinite(row.turnout),
      "turnout numérico o nulo",
    );
  }

  const polls = groupPollFlatRows(firstRows);
  assert.deepEqual(
    polls.map((poll) => poll.pollId),
    firstIds,
    "los sondeos llegan por fecha de trabajo de campo descendente",
  );
  for (let index = 1; index < polls.length; index += 1) {
    const previous = polls[index - 1];
    const current = polls[index];
    if (previous.pollDate === current.pollDate) {
      assert.ok(
        previous.pollId > current.pollId,
        "empate de fecha resuelto por poll_id DESC",
      );
    } else if (previous.pollDate === null) {
      assert.fail("los sondeos sin fecha deben ir al final");
    } else if (current.pollDate !== null) {
      assert.ok(
        previous.pollDate > current.pollDate,
        "fechas ISO en orden descendente",
      );
    }
  }
  for (const poll of polls) {
    assert.ok(poll.results.length > 0, "cada sondeo conserva sus partidos");
    assert.ok(
      poll.pollDate === null || /^\d{4}-\d{2}-\d{2}$/.test(poll.pollDate),
      "pollDate es ISO o nulo",
    );
  }

  if (total > pageSize) {
    const secondIds = await gold.getPollsPageIds({
      pollster: null,
      party: null,
      page: 2,
      pageSize,
    });
    assert.ok(secondIds.length > 0, "la segunda página tiene sondeos");
    assert.equal(
      secondIds.some((pollId) => firstIds.includes(pollId)),
      false,
      "las páginas no repiten sondeos",
    );
  }

  const pollsterSlug = firstRows[0].pollsterSlug;
  const filteredTotal = await gold.getPollsCount({
    pollster: pollsterSlug,
    party: null,
  });
  assert.ok(
    filteredTotal > 0 && filteredTotal <= total,
    "el filtro por encuestadora devuelve un subconjunto no vacío",
  );
  const filteredIds = await gold.getPollsPageIds({
    pollster: pollsterSlug,
    party: null,
    page: 1,
    pageSize: 3,
  });
  assert.ok(filteredIds.length > 0, "la encuestadora filtrada tiene sondeos");
  assert.ok(filteredIds.length <= 3, "el filtro conserva el pageSize");
  const filteredRows = await gold.getPollRowsByIds(filteredIds);
  assert.ok(
    filteredRows.length > 0 &&
      filteredRows.every((row) => row.pollsterSlug === pollsterSlug),
    "todas las filas son de la encuestadora filtrada",
  );

  const partySlug = firstRows[0].partySlug;
  const partyTotal = await gold.getPollsCount({
    pollster: null,
    party: partySlug,
  });
  assert.ok(partyTotal > 0, "el filtro por partido tiene sondeos");
  const partyIds = await gold.getPollsPageIds({
    pollster: null,
    party: partySlug,
    page: 1,
    pageSize: 3,
  });
  assert.ok(partyIds.length > 0, "el partido filtrado tiene sondeos");
  const partyRows = await gold.getPollRowsByIds(partyIds);
  const partiesByPoll = new Map<number, Set<string>>();
  for (const row of partyRows) {
    const slugs = partiesByPoll.get(row.pollId) ?? new Set<string>();
    slugs.add(row.partySlug);
    partiesByPoll.set(row.pollId, slugs);
  }
  for (const pollId of partyIds) {
    assert.ok(
      partiesByPoll.get(pollId)?.has(partySlug),
      `el sondeo ${pollId} está filtrado por contener ${partySlug}`,
    );
  }

  const pollsters = await gold.getPollPollsters();
  assert.ok(pollsters.length > 0, "hay encuestadoras disponibles");
  assert.ok(
    pollsters.every(
      (option) =>
        typeof option.pollsterSlug === "string" &&
        typeof option.pollsterName === "string",
    ),
    "las encuestadoras tienen slug y nombre",
  );
  assert.ok(
    pollsters.some((option) => option.pollsterSlug === pollsterSlug),
    "la encuestadora filtrada aparece en las opciones",
  );

  const parties = await gold.getPollParties();
  assert.ok(parties.length > 0, "hay partidos disponibles");
  assert.ok(
    parties.every(
      (option) =>
        typeof option.partySlug === "string" &&
        typeof option.partyName === "string" &&
        (option.partyColor === null || typeof option.partyColor === "string"),
    ),
    "los partidos tienen slug, nombre y color opcional",
  );
  assert.ok(
    parties.some((option) => option.partySlug === partySlug),
    "el partido filtrado aparece en las opciones",
  );

  const revisions = await gold.getPollRevisions();
  assert.ok(revisions.length > 0, "hay revisiones de Wikipedia");
  for (let index = 0; index < revisions.length; index += 1) {
    const revision = revisions[index];
    assert.ok(
      Number.isSafeInteger(revision) && revision > 0,
      "revisionId positivo y seguro",
    );
    if (index > 0) {
      assert.ok(
        revisions[index - 1] > revision,
        "las revisiones llegan deduplicadas y descendentes",
      );
    }
  }
  for (const row of firstRows) {
    assert.ok(
      revisions.includes(row.revisionId),
      "cada revisión de las filas está en el listado",
    );
  }
});

// R9, R17: the live detail service resolves one existing poll and returns [] for
// a valid missing id; skips without a database or with an empty view.
test("live: getPollRowsById resolves one poll and returns [] for a missing id", async (t) => {
  if (!process.env.DATABASE_URL) {
    t.skip("DATABASE_URL no está definida");
    return;
  }

  const gold = await import("../app/api/_lib/gold.ts");
  const services = gold as unknown as {
    getPollsPageIds?: (query: {
      pollster: string | null;
      party: string | null;
      page: number;
      pageSize: number;
    }) => Promise<number[]>;
    getPollRowsById?: (pollId: number) => Promise<
      Awaited<ReturnType<typeof gold.getPollRowsByIds>>
    >;
  };
  const getPollRowsById = services.getPollRowsById;
  assert.equal(typeof getPollRowsById, "function", "falta getPollRowsById");
  const getPollsPageIds = services.getPollsPageIds;
  assert.equal(typeof getPollsPageIds, "function", "falta getPollsPageIds");

  let ids: number[];
  try {
    ids = await getPollsPageIds!({
      pollster: null,
      party: null,
      page: 1,
      pageSize: 1,
    });
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }
  if (ids.length === 0) {
    t.skip("gold.poll_flat está vacía");
    return;
  }

  const pollId = ids[0];
  let rows: Awaited<ReturnType<typeof gold.getPollRowsByIds>>;
  try {
    rows = await getPollRowsById!(pollId);
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }
  assert.ok(rows.length > 0, "el sondeo existente devuelve sus filas");
  assert.ok(
    rows.every((row) => row.pollId === pollId),
    "todas las filas son del sondeo pedido",
  );
  for (const row of rows) {
    assert.equal(typeof row.partyName, "string", "partyName tipado");
    assert.ok(
      Number.isSafeInteger(row.revisionId) && row.revisionId > 0,
      "revisionId positivo y seguro",
    );
    assert.ok(row.pct === null || Number.isFinite(row.pct), "pct numérico o nulo");
    assert.ok(
      row.seatsMin === null || Number.isFinite(row.seatsMin),
      "seatsMin numérico o nulo",
    );
    assert.ok(
      row.seatsMax === null || Number.isFinite(row.seatsMax),
      "seatsMax numérico o nulo",
    );
  }

  let missing: Awaited<ReturnType<typeof gold.getPollRowsByIds>>;
  try {
    missing = await getPollRowsById!(999_999_999);
  } catch (error) {
    skipIfUnavailable(t, error);
    return;
  }
  assert.deepEqual(missing, [], "un sondeo inexistente devuelve []");
});

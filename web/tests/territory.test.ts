import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { formatInteger, formatPercent } from "../lib/format.ts";

type CommunityResult = {
  communityIneCode: string;
  communityName: string;
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  votes: number;
  pct: number | null;
};

type CommunitySeat = {
  communityIneCode: string;
  partyId: number;
  seats: number;
};

type Standing = {
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  votes: number;
  pct: number | null;
  seats: number;
};

type Area = {
  level: "community" | "province";
  code: string;
  name: string;
  communityIneCode: string;
  communityName: string;
  provinceIneCode: string | null;
  provinceName: string | null;
  totalSeats: number;
  majorityThreshold: number | null;
  seatChartMode: "empty" | "half-donut" | "donut" | "circles";
  results: Standing[];
};

type ScopeSummaryMetric = {
  label: string;
  value: string;
  detail?: string;
};

function metric(
  metrics: readonly ScopeSummaryMetric[],
  label: string,
): ScopeSummaryMetric {
  const found = metrics.find((entry) => entry.label === label);
  assert.ok(found, `falta la métrica «${label}»`);
  return found;
}

const TERRITORY_MODULE = fileURLToPath(
  new URL("../lib/territory.ts", import.meta.url),
);

/**
 * Loads `web/lib/territory.ts` only when it exists, so the RED phase fails with
 * the missing module contract instead of an obscure loader error.
 */
async function loadTerritory(): Promise<Record<string, unknown>> {
  assert.ok(existsSync(TERRITORY_MODULE), "falta web/lib/territory.ts");
  return (await import("../lib/territory.ts")) as Record<string, unknown>;
}

function requiredFunction<T>(module: object, name: string): T {
  const value = (module as Record<string, unknown>)[name];
  assert.equal(typeof value, "function", `territory.ts debe exportar ${name}`);
  return value as T;
}

function result(
  overrides: Partial<CommunityResult> &
    Pick<
      CommunityResult,
      "communityIneCode" | "communityName" | "partyId" | "partyName" | "votes"
    >,
): CommunityResult {
  return {
    partySlug: overrides.partyName.toLowerCase().replace(/\s+/g, "-"),
    partyColor: "#00447c",
    pct: 10,
    ...overrides,
  };
}

function seat(
  communityIneCode: string,
  partyId: number,
  seats: number,
): CommunitySeat {
  return { communityIneCode, partyId, seats };
}

/**
 * Two electoral communities plus one without calculated seats, deliberately
 * out of order so the grouping must sort by community_ine_code ascending.
 */
const RESULTS: CommunityResult[] = [
  result({
    communityIneCode: "02",
    communityName: "Aragón",
    partyId: 10,
    partyName: "Partido A",
    votes: 1000,
  }),
  result({
    communityIneCode: "01",
    communityName: "Andalucía",
    partyId: 1,
    partyName: "Partido A",
    votes: 200,
  }),
  result({
    communityIneCode: "02",
    communityName: "Aragón",
    partyId: 11,
    partyName: "Zeta",
    votes: 50,
  }),
  result({
    communityIneCode: "01",
    communityName: "Andalucía",
    partyId: 2,
    partyName: "Partido B",
    votes: 100,
  }),
  result({
    communityIneCode: "02",
    communityName: "Aragón",
    partyId: 12,
    partyName: "Alfa",
    votes: 50,
  }),
  result({
    communityIneCode: "01",
    communityName: "Andalucía",
    partyId: 3,
    partyName: "Partido C",
    votes: 50,
  }),
  result({
    communityIneCode: "03",
    communityName: "Asturias",
    partyId: 1,
    partyName: "Partido A",
    votes: 10,
  }),
];

const SEATS: CommunitySeat[] = [
  seat("02", 12, 5),
  seat("01", 1, 2),
  seat("02", 10, 20),
  seat("01", 2, 2),
  seat("02", 11, 5),
  seat("01", 3, 2),
];

// R2, R17: communities are sorted by community_ine_code ascending, their seats
// are summed per community and every result keeps its province columns empty.
test("groupCommunityStandings sorts communities by INE code and merges their seats", async () => {
  const territory = await loadTerritory();
  const groupCommunityStandings = requiredFunction<
    (results: readonly CommunityResult[], seats: readonly CommunitySeat[]) => Area[]
  >(territory, "groupCommunityStandings");

  const areas = groupCommunityStandings(RESULTS, SEATS);

  assert.deepEqual(
    areas.map((area) => area.communityIneCode),
    ["01", "02", "03"],
    "orden community_ine_code ASC",
  );
  assert.deepEqual(
    areas.map((area) => area.code),
    ["01", "02", "03"],
  );
  assert.deepEqual(
    areas.map((area) => area.name),
    ["Andalucía", "Aragón", "Asturias"],
  );
  assert.deepEqual(
    areas.map((area) => area.communityName),
    ["Andalucía", "Aragón", "Asturias"],
  );
  assert.deepEqual(
    areas.map((area) => area.totalSeats),
    [6, 30, 0],
    "escaños fusionados y sumados por comunidad",
  );
  for (const area of areas) {
    assert.equal(area.level, "community");
    assert.equal(area.provinceIneCode, null);
    assert.equal(area.provinceName, null);
  }

  const andalucia = areas[0];
  assert.deepEqual(
    andalucia.results.map((standing) => standing.partyId),
    [1, 2, 3],
    "fusión de escaños por partyId",
  );
  assert.deepEqual(
    andalucia.results.map((standing) => standing.seats),
    [2, 2, 2],
  );
});

// R2, R8, R9, R10, R17: every community with seats uses the full donut (no
// 25-seat threshold in the territories) and the candidatures are ordered
// seats DESC, votes DESC, partyName ASC.
test("groupCommunityStandings applies the donut seat mode and orders candidatures", async () => {
  const territory = await loadTerritory();
  const groupCommunityStandings = requiredFunction<
    (results: readonly CommunityResult[], seats: readonly CommunitySeat[]) => Area[]
  >(territory, "groupCommunityStandings");

  const areas = groupCommunityStandings(RESULTS, SEATS);
  const [andalucia, aragon, asturias] = areas;

  assert.equal(andalucia.seatChartMode, "donut", "6 escaños -> donut");
  assert.equal(andalucia.majorityThreshold, 4);
  assert.equal(aragon.seatChartMode, "donut", "30 escaños -> donut");
  assert.equal(aragon.majorityThreshold, 16);
  assert.equal(asturias.seatChartMode, "empty", "0 escaños -> empty");
  assert.equal(asturias.majorityThreshold, null);

  assert.deepEqual(
    aragon.results.map((standing) => standing.partyId),
    [10, 12, 11],
    "seats DESC; empate a votos y escaños resuelto por partyName ASC",
  );
  assert.deepEqual(
    aragon.results.map((standing) => standing.seats),
    [20, 5, 5],
  );
  assert.deepEqual(
    asturias.results.map((standing) => ({
      partyId: standing.partyId,
      seats: standing.seats,
    })),
    [{ partyId: 1, seats: 0 }],
    "una candidatura sin escaños conserva su fila con 0",
  );
});

// R2, R5: the community link is now the independent /elecciones/[id]/ccaa/[code]
// route (the `?ccaa=` detail link is gone).
test("buildCommunityHref builds the independent community route", async () => {
  const territory = await loadTerritory();
  const buildCommunityHref = requiredFunction<
    (electionId: number, communityIneCode: string) => string
  >(territory, "buildCommunityHref");

  assert.equal(buildCommunityHref(24, "01"), "/elecciones/24/ccaa/01");
  assert.equal(buildCommunityHref(24, "19"), "/elecciones/24/ccaa/19");
  assert.equal(buildCommunityHref(2023, "07"), "/elecciones/2023/ccaa/07");
});

// R5, R6: province scopes are independent pages under /elecciones/[id]/provincia.
test("buildProvinceHref builds the independent province route", async () => {
  const territory = await loadTerritory();
  const buildProvinceHref = requiredFunction<
    (electionId: number, provinceIneCode: string) => string
  >(territory, "buildProvinceHref");

  assert.equal(buildProvinceHref(24, "05"), "/elecciones/24/provincia/05");
  assert.equal(buildProvinceHref(24, "52"), "/elecciones/24/provincia/52");
  assert.equal(buildProvinceHref(2023, "28"), "/elecciones/2023/provincia/28");
});

// R5, R6: the breadcrumb label prefers the election name and falls back to the
// concise type + year ("Congreso 2023"), accepting Date and ISO strings.
test("formatElectionBreadcrumbLabel prefers the name and falls back to type + year", async () => {
  const territory = await loadTerritory();
  const formatElectionBreadcrumbLabel = requiredFunction<
    (election: {
      electionType: string;
      electionDate: Date | string;
      electionName: string | null;
    }) => string
  >(territory, "formatElectionBreadcrumbLabel");

  assert.equal(
    formatElectionBreadcrumbLabel({
      electionType: "congress",
      electionDate: new Date(2023, 6, 23),
      electionName: "Generales 2023",
    }),
    "Generales 2023",
    "el nombre propio manda",
  );
  assert.equal(
    formatElectionBreadcrumbLabel({
      electionType: "congress",
      electionDate: new Date(2023, 6, 23),
      electionName: null,
    }),
    "Congreso 2023",
  );
  assert.equal(
    formatElectionBreadcrumbLabel({
      electionType: "congress",
      electionDate: "2019-11-10",
      electionName: null,
    }),
    "Congreso 2019",
    "acepta fechas ISO y usa el año real",
  );
});

type AreaTurnout = {
  census: number;
  nullVotes: number;
  blankVotes: number;
  candidatureVotes: number;
  validVotes: number;
  voters: number;
  turnoutPct: number | null;
};

const TURNOUT_LABELS = [
  "Censo",
  "Votantes",
  "Participación",
  "Abstención",
  "Votos válidos",
  "Votos a candidaturas",
  "Votos en blanco",
  "Votos nulos",
];

const TURNOUT: AreaTurnout = {
  census: 1_000_000,
  nullVotes: 1_000,
  blankVotes: 9_000,
  candidatureVotes: 600_000,
  validVotes: 609_000,
  voters: 700_000,
  turnoutPct: 70,
};

// R4, R5, R6, R17: the shared helper renders the exact eight turnout/vote
// metrics of the national fiche in es-ES, in the design order.
test("buildTurnoutSummaryMetrics formats the eight shared metrics in es-ES", async () => {
  const territory = await loadTerritory();
  const buildTurnoutSummaryMetrics = requiredFunction<
    (source: AreaTurnout | null) => ScopeSummaryMetric[]
  >(territory, "buildTurnoutSummaryMetrics");

  assert.deepEqual(buildTurnoutSummaryMetrics(TURNOUT), [
    {
      label: "Censo",
      value: formatInteger(1_000_000),
      detail: "electores",
    },
    { label: "Votantes", value: formatInteger(700_000) },
    {
      label: "Participación",
      value: formatPercent(70),
      detail: "sobre el censo",
    },
    {
      label: "Abstención",
      value: formatPercent(30),
      detail: `${formatInteger(300_000)} electores`,
    },
    {
      label: "Votos válidos",
      value: formatInteger(609_000),
      detail: "contabilizados",
    },
    {
      label: "Votos a candidaturas",
      value: formatInteger(600_000),
      detail: "válidos",
    },
    {
      label: "Votos en blanco",
      value: formatInteger(9_000),
      detail: "válidos",
    },
    {
      label: "Votos nulos",
      value: formatInteger(1_000),
      detail: "no válidos",
    },
  ]);
});

// R5, R6, R17: with turnoutPct null (empty census) participation and abstention
// fall back to "—" while the real integer counters keep their values.
test("buildTurnoutSummaryMetrics shows em dashes for a null turnout percentage", async () => {
  const territory = await loadTerritory();
  const buildTurnoutSummaryMetrics = requiredFunction<
    (source: AreaTurnout | null) => ScopeSummaryMetric[]
  >(territory, "buildTurnoutSummaryMetrics");

  const metrics = buildTurnoutSummaryMetrics({
    census: 5_000,
    nullVotes: 10,
    blankVotes: 20,
    candidatureVotes: 2_000,
    validVotes: 2_500,
    voters: 3_000,
    turnoutPct: null,
  });

  assert.deepEqual(
    metrics.map((entry) => entry.label),
    TURNOUT_LABELS,
  );
  assert.equal(metric(metrics, "Participación").value, "—");
  assert.equal(metric(metrics, "Abstención").value, "—");
  assert.equal(metric(metrics, "Censo").value, formatInteger(5_000));
  assert.equal(metric(metrics, "Votantes").value, formatInteger(3_000));
  assert.equal(metric(metrics, "Votos válidos").value, formatInteger(2_500));
  assert.equal(
    metric(metrics, "Votos a candidaturas").value,
    formatInteger(2_000),
  );
  assert.equal(metric(metrics, "Votos en blanco").value, formatInteger(20));
  assert.equal(metric(metrics, "Votos nulos").value, formatInteger(10));
});

// R5, R6, R10, R17: without rows in gold.station_turnout the helper still
// renders the eight labels with "—" and never invents zeros or "0 electores".
test("buildTurnoutSummaryMetrics keeps the eight labels with em dashes when empty", async () => {
  const territory = await loadTerritory();
  const buildTurnoutSummaryMetrics = requiredFunction<
    (source: AreaTurnout | null) => ScopeSummaryMetric[]
  >(territory, "buildTurnoutSummaryMetrics");

  const metrics = buildTurnoutSummaryMetrics(null);

  assert.deepEqual(
    metrics.map((entry) => entry.label),
    TURNOUT_LABELS,
    "las mismas 8 etiquetas en el mismo orden",
  );
  for (const entry of metrics) {
    assert.equal(entry.value, "—", `«${entry.label}» cae a "—"`);
    assert.doesNotMatch(
      entry.value,
      /\d/,
      `«${entry.label}» no inventa ceros`,
    );
    if (entry.detail !== undefined) {
      assert.doesNotMatch(
        entry.detail,
        /\d/,
        `«${entry.label}» no muestra cifras inventadas`,
      );
    }
  }
  assert.ok(
    metrics.every((entry) => entry.detail !== "0 electores"),
    'no muestra "0 electores"',
  );
});

// R2: the table's "leading force" is the first ordered standing, or null when a
// community has no results.
test("getLeadingStanding returns the first standing or null", async () => {
  const territory = await loadTerritory();
  const groupCommunityStandings = requiredFunction<
    (results: readonly CommunityResult[], seats: readonly CommunitySeat[]) => Area[]
  >(territory, "groupCommunityStandings");
  const getLeadingStanding = requiredFunction<
    (area: Area) => Standing | null
  >(territory, "getLeadingStanding");

  const areas = groupCommunityStandings(RESULTS, SEATS);
  assert.deepEqual(getLeadingStanding(areas[0]), areas[0].results[0]);
  assert.deepEqual(getLeadingStanding(areas[2]), areas[2].results[0]);
  assert.equal(
    getLeadingStanding({ ...areas[0], results: [] }),
    null,
    "sin candidaturas no hay fuerza líder",
  );
});

type ProvinceResult = {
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

type ProvinceSeat = {
  provinceIneCode: string;
  partyId: number;
  seats: number;
};

function provinceResult(
  overrides: Partial<ProvinceResult> &
    Pick<
      ProvinceResult,
      | "communityIneCode"
      | "communityName"
      | "provinceIneCode"
      | "provinceName"
      | "partyId"
      | "partyName"
      | "votes"
    >,
): ProvinceResult {
  return {
    partySlug: overrides.partyName.toLowerCase().replace(/\s+/g, "-"),
    partyColor: "#00447c",
    pct: 10,
    ...overrides,
  };
}

function provinceSeat(
  provinceIneCode: string,
  partyId: number,
  seats: number,
): ProvinceSeat {
  return { provinceIneCode, partyId, seats };
}

/**
 * Provinces from four communities, deliberately out of order: Barcelona `32`
 * and Madrid `37` (circles), Sevilla `12` and Ceuta `1` (half-donut) and
 * Melilla without seats (empty). Madrid also has a votes/name tie among its
 * seatless candidatures to prove the deterministic sort.
 */
const PROVINCE_RESULTS: ProvinceResult[] = [
  provinceResult({
    communityIneCode: "01",
    communityName: "Andalucía",
    provinceIneCode: "41",
    provinceName: "Sevilla",
    partyId: 1,
    partyName: "Partido A",
    votes: 800,
  }),
  provinceResult({
    communityIneCode: "09",
    communityName: "Cataluña",
    provinceIneCode: "08",
    provinceName: "Barcelona",
    partyId: 10,
    partyName: "Partido A",
    votes: 1000,
  }),
  provinceResult({
    communityIneCode: "13",
    communityName: "Comunidad de Madrid",
    provinceIneCode: "28",
    provinceName: "Madrid",
    partyId: 20,
    partyName: "Partido A",
    votes: 2000,
  }),
  provinceResult({
    communityIneCode: "18",
    communityName: "Ceuta",
    provinceIneCode: "51",
    provinceName: "Ceuta",
    partyId: 40,
    partyName: "Partido A",
    votes: 100,
  }),
  provinceResult({
    communityIneCode: "19",
    communityName: "Melilla",
    provinceIneCode: "52",
    provinceName: "Melilla",
    partyId: 50,
    partyName: "Partido A",
    votes: 50,
  }),
  provinceResult({
    communityIneCode: "01",
    communityName: "Andalucía",
    provinceIneCode: "41",
    provinceName: "Sevilla",
    partyId: 2,
    partyName: "Partido B",
    votes: 600,
  }),
  provinceResult({
    communityIneCode: "09",
    communityName: "Cataluña",
    provinceIneCode: "08",
    provinceName: "Barcelona",
    partyId: 11,
    partyName: "Partido B",
    votes: 900,
  }),
  provinceResult({
    communityIneCode: "09",
    communityName: "Cataluña",
    provinceIneCode: "08",
    provinceName: "Barcelona",
    partyId: 12,
    partyName: "Partido C",
    votes: 100,
  }),
  provinceResult({
    communityIneCode: "13",
    communityName: "Comunidad de Madrid",
    provinceIneCode: "28",
    provinceName: "Madrid",
    partyId: 21,
    partyName: "Partido B",
    votes: 900,
  }),
  provinceResult({
    communityIneCode: "13",
    communityName: "Comunidad de Madrid",
    provinceIneCode: "28",
    provinceName: "Madrid",
    partyId: 22,
    partyName: "Alfa",
    votes: 200,
  }),
  provinceResult({
    communityIneCode: "13",
    communityName: "Comunidad de Madrid",
    provinceIneCode: "28",
    provinceName: "Madrid",
    partyId: 23,
    partyName: "Zeta",
    votes: 200,
  }),
];

const PROVINCE_SEATS: ProvinceSeat[] = [
  provinceSeat("41", 1, 8),
  provinceSeat("08", 10, 20),
  provinceSeat("28", 20, 25),
  provinceSeat("51", 40, 1),
  provinceSeat("41", 2, 4),
  provinceSeat("08", 11, 12),
  provinceSeat("28", 21, 12),
];

// R5, R17: provinces are sorted by province_ine_code ascending, keep their
// community columns and sum their seats per province.
test("groupProvinceStandings sorts provinces by INE code and merges their seats", async () => {
  const territory = await loadTerritory();
  const groupProvinceStandings = requiredFunction<
    (results: readonly ProvinceResult[], seats: readonly ProvinceSeat[]) => Area[]
  >(territory, "groupProvinceStandings");

  const areas = groupProvinceStandings(PROVINCE_RESULTS, PROVINCE_SEATS);

  assert.deepEqual(
    areas.map((area) => area.provinceIneCode),
    ["08", "28", "41", "51", "52"],
    "orden province_ine_code ASC",
  );
  assert.deepEqual(
    areas.map((area) => area.code),
    ["08", "28", "41", "51", "52"],
  );
  assert.deepEqual(
    areas.map((area) => area.name),
    ["Barcelona", "Madrid", "Sevilla", "Ceuta", "Melilla"],
  );
  assert.deepEqual(
    areas.map((area) => area.provinceName),
    ["Barcelona", "Madrid", "Sevilla", "Ceuta", "Melilla"],
  );
  assert.deepEqual(
    areas.map((area) => area.communityIneCode),
    ["09", "13", "01", "18", "19"],
  );
  assert.deepEqual(
    areas.map((area) => area.totalSeats),
    [32, 37, 12, 1, 0],
    "escaños fusionados y sumados por provincia",
  );
  for (const area of areas) {
    assert.equal(area.level, "province");
  }

  const sevilla = areas[2];
  assert.deepEqual(
    sevilla.results.map((standing) => standing.partyId),
    [1, 2],
    "fusión de escaños por partyId",
  );
  assert.deepEqual(
    sevilla.results.map((standing) => standing.seats),
    [8, 4],
  );
});

// R5, R8, R9, R10, R17: every province with seats uses the full donut (1..61)
// and only 0 is empty; candidatures are ordered seats DESC, votes DESC, name ASC.
test("groupProvinceStandings applies the donut seat mode and orders candidatures", async () => {
  const territory = await loadTerritory();
  const groupProvinceStandings = requiredFunction<
    (results: readonly ProvinceResult[], seats: readonly ProvinceSeat[]) => Area[]
  >(territory, "groupProvinceStandings");

  const [barcelona, madrid, sevilla, ceuta, melilla] = groupProvinceStandings(
    PROVINCE_RESULTS,
    PROVINCE_SEATS,
  );

  assert.equal(barcelona.seatChartMode, "donut", "32 escaños -> donut");
  assert.equal(barcelona.majorityThreshold, 17);
  assert.equal(madrid.seatChartMode, "donut", "37 escaños -> donut");
  assert.equal(madrid.majorityThreshold, 19);
  assert.equal(sevilla.seatChartMode, "donut", "12 escaños -> donut");
  assert.equal(sevilla.majorityThreshold, 7);
  assert.equal(ceuta.seatChartMode, "donut", "1 escaño -> donut");
  assert.equal(ceuta.majorityThreshold, 1);
  assert.equal(melilla.seatChartMode, "empty", "0 escaños -> empty");
  assert.equal(melilla.majorityThreshold, null);

  assert.deepEqual(
    barcelona.results.map((standing) => standing.partyId),
    [10, 11, 12],
    "seats DESC",
  );
  assert.deepEqual(
    madrid.results.map((standing) => standing.partyId),
    [20, 21, 22, 23],
    "empate a votos sin escaño resuelto por partyName ASC",
  );
  assert.deepEqual(
    melilla.results.map((standing) => ({
      partyId: standing.partyId,
      seats: standing.seats,
    })),
    [{ partyId: 50, seats: 0 }],
    "una candidatura sin escaños conserva su fila con 0",
  );
});

// R4, R5: the selected area is looked up by its INE code, or null when absent.
test("findSelectedArea returns the area with the given INE code or null", async () => {
  const territory = await loadTerritory();
  const groupCommunityStandings = requiredFunction<
    (results: readonly CommunityResult[], seats: readonly CommunitySeat[]) => Area[]
  >(territory, "groupCommunityStandings");
  const groupProvinceStandings = requiredFunction<
    (results: readonly ProvinceResult[], seats: readonly ProvinceSeat[]) => Area[]
  >(territory, "groupProvinceStandings");
  const findSelectedArea = requiredFunction<
    (areas: readonly Area[], code: string | null) => Area | null
  >(territory, "findSelectedArea");

  const provinces = groupProvinceStandings(PROVINCE_RESULTS, PROVINCE_SEATS);
  assert.deepEqual(findSelectedArea(provinces, "41"), provinces[2]);
  assert.deepEqual(findSelectedArea(provinces, "28"), provinces[1]);
  assert.equal(findSelectedArea(provinces, null), null, "sin código no hay área");
  assert.equal(findSelectedArea(provinces, "99"), null, "código ausente");

  const communities = groupCommunityStandings(RESULTS, SEATS);
  assert.deepEqual(findSelectedArea(communities, "02"), communities[1]);
});

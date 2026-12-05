import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(`../../${relative}`, import.meta.url)), "utf8");
}

function assertContains(source: string, values: string[], document: string): void {
  for (const value of values) {
    assert.ok(source.includes(value), `${document} debe mencionar ${value}`);
  }
}

// R15: the frontend constitution documents the scaffold, BFF, role, logging and tests.
test("web/AGENTS.md documents the scaffold, BFF, role, logging and tests", () => {
  const agents = read("web/AGENTS.md");
  assertContains(
    agents,
    [
      "votoscope_web",
      "app/api/",
      "pnpm test",
      "node --test",
      "LOG_LEVEL",
      "ALTER ROLE",
      "docs/db/gold.md",
    ],
    "web/AGENTS.md",
  );
});

// R16: conventions fixes the web test strategy, BFF rule, logging and pnpm.
test(".agents/conventions.md includes the web strategy", () => {
  const conventions = read(".agents/conventions.md");
  assertContains(
    conventions,
    ["node --test", "web/tests", "pnpm", "app/api/", "LOG_LEVEL"],
    ".agents/conventions.md",
  );
  assert.doesNotMatch(conventions, /se decidirá en su scaffold/i);
});

// R17: architecture and environment describe the scaffold as done.
test("architecture and environment no longer call the web pending", () => {
  const architecture = read(".agents/architecture.md");
  const environment = read(".agents/environment.md");

  for (const [document, source] of [
    [".agents/architecture.md", architecture],
    [".agents/environment.md", environment],
  ] as const) {
    assert.doesNotMatch(source, /pendiente de scaffold/i, `${document} sigue pendiente`);
    assertContains(source, ["web/", "pnpm dev", "votoscope_web"], document);
  }
  assertContains(environment, [".env.local"], ".agents/environment.md");
});

// R19: the frontend README is the human quickstart.
test("web/README.md is the quickstart guide", () => {
  const readme = read("web/README.md");
  assertContains(
    readme,
    [
      "Node",
      "24",
      "pnpm",
      "pnpm dev",
      ".env.local",
      "votoscope_web",
      "app/api/",
      "shadcn",
      "docs/db/gold.md",
    ],
    "web/README.md",
  );
});

function section(source: string, heading: string): string {
  const start = source.indexOf(heading);
  assert.ok(start >= 0, `falta la sección ${heading}`);
  const body = source.slice(start + heading.length);
  const end = body.search(/\n## /);
  return end === -1 ? body : body.slice(0, end);
}

// R25: the frontend constitution documents the Stitch layout, chart stack,
// shadcn/ui components, elections routes and the BFF surface of feature 23.
test("web/AGENTS.md documents the elections UI, chart stack and BFF surface", () => {
  const agents = read("web/AGENTS.md");

  assertContains(
    agents,
    [
      "Stitch",
      "Inter",
      "recharts",
      "react-is",
      "/elecciones",
      "/elecciones/[id]",
      "/api/gold/elections",
      "/api/gold/elections/[id]",
      "/api/gold/elections/[id]/series",
      "getElections",
      "getElectionById",
      "getNationalSeats",
      "lib/format.ts",
      "lib/hemicycle.ts",
    ],
    "web/AGENTS.md",
  );

  for (const component of ["badge", "table", "separator", "sheet", "chart"]) {
    assert.match(
      agents,
      new RegExp(`\\b${component}\\b`),
      `web/AGENTS.md debe documentar el componente shadcn/ui ${component}`,
    );
  }
});

// R25: the gold contract maps both elections screens (including election_seat)
// without dropping the existing rows.
test("docs/db/gold.md maps /elecciones and /elecciones/[id] to gold relations", () => {
  const gold = read("docs/db/gold.md");
  const contract = section(gold, "## Contrato gold ↔ front");
  const rows = contract
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|"));

  assert.ok(
    rows.some((row) => row.includes("/elecciones") && !row.includes("/elecciones/[id]")),
    "docs/db/gold.md debe documentar la fila de /elecciones en Contrato gold ↔ front",
  );
  assert.ok(
    rows.some(
      (row) => row.includes("/elecciones/[id]") && row.includes("election_seat"),
    ),
    "docs/db/gold.md debe documentar /elecciones/[id] con gold.election_seat",
  );
  assertContains(
    contract,
    [
      "Resultados — portada",
      "Resultados — nacional",
      "Sondeos — tabla",
      "election_summary",
      "result_by_area",
      "election_seat",
    ],
    "docs/db/gold.md (Contrato gold ↔ front)",
  );
});

// R25: conventions approves the chart stack used by the web.
test(".agents/conventions.md approves recharts and react-is for the web", () => {
  const conventions = read(".agents/conventions.md");
  const dependencies = section(conventions, "## Dependencias");

  assertContains(dependencies, ["recharts", "react-is", "pnpm"], ".agents/conventions.md");
});

// R25: the README lists the new routes and BFF endpoints.
test("web/README.md lists the elections routes and BFF endpoints", () => {
  const readme = read("web/README.md");

  assertContains(
    readme,
    [
      "/elecciones",
      "/elecciones/[id]",
      "/api/gold/elections",
      "/api/gold/elections/[id]",
      "/api/gold/elections/[id]/series",
    ],
    "web/README.md",
  );
});

// R18: the gold contract maps the independent CCAA and province pages to
// result_by_area + election_seat, keeps every previous contract row and
// retires the ?ccaa query.
test("docs/db/gold.md maps the CCAA and province routes without ?ccaa", () => {
  const gold = read("docs/db/gold.md");
  const contract = section(gold, "## Contrato gold ↔ front");
  const rows = contract
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|"));

  for (const previous of [
    "Elecciones — índice",
    "Elecciones — ficha",
    "Resultados — portada",
    "Resultados — nacional",
    "Resultados — mapa de CCAA",
    "Resultados — provincia",
    "Resultados — municipio",
    "Resultados — escaños nacionales",
    "Resultados — escaños por provincia",
    "Resultados — mesas del municipio",
    "Resultados — detalle de mesa",
    "Sondeos — tendencia",
    "Sondeos — tabla",
  ]) {
    assert.ok(
      rows.some((row) => row.startsWith(`| ${previous}`)),
      `docs/db/gold.md debe conservar la fila "${previous}" del Contrato gold ↔ front`,
    );
  }

  assert.ok(
    rows.some(
      (row) =>
        row.includes("desglose por CCAA") &&
        row.includes("/elecciones/[id]") &&
        row.includes("/elecciones/[id]/ccaa/[code]") &&
        row.includes("result_by_area") &&
        row.includes("election_seat") &&
        row.includes("station_turnout") &&
        row.includes("community_ine_code") &&
        row.includes("level = 'community'"),
    ),
    "docs/db/gold.md debe mapear el desglose por CCAA (/elecciones/[id] y /elecciones/[id]/ccaa/[code]) con result_by_area + election_seat + station_turnout, agregado por CCAA y level = 'community'",
  );

  assert.ok(
    rows.some(
      (row) =>
        row.includes("desglose provincial") &&
        row.includes("/elecciones/[id]/ccaa/[code]") &&
        row.includes("/elecciones/[id]/provincia/[code]") &&
        row.includes("result_by_area") &&
        row.includes("election_seat") &&
        row.includes("station_turnout") &&
        row.includes("province_ine_code") &&
        row.includes("level = 'province'"),
    ),
    "docs/db/gold.md debe mapear el desglose provincial (/elecciones/[id]/ccaa/[code] y /elecciones/[id]/provincia/[code]) con result_by_area + election_seat + station_turnout y level = 'province'",
  );

  assertContains(
    contract,
    [
      "/api/gold/elections/[id]/territory",
      "community_ine_code",
      "election_seat",
      "result_by_area",
      "station_turnout",
    ],
    "docs/db/gold.md (Contrato gold ↔ front)",
  );

  assert.doesNotMatch(
    gold,
    /\?ccaa/,
    "docs/db/gold.md no debe mencionar ?ccaa tras la enmienda",
  );
});

// R18: the frontend constitution documents the independent territory pages,
// breadcrumbs, donut, shared components, BFF module, pure logic, services and
// validators, without the retired ?ccaa query or components.
test("web/AGENTS.md documents the territory pages, shared components and BFF", () => {
  const agents = read("web/AGENTS.md");

  assertContains(
    agents,
    [
      "/elecciones/[id]/ccaa/[code]",
      "/elecciones/[id]/provincia/[code]",
      "/api/gold/elections/[id]/territory",
      "_lib/territory.ts",
      "lib/territory.ts",
      "components/election-scope-view.tsx",
      "components/scope-header.tsx",
      "components/scope-summary-card.tsx",
      "components/seat-chart.tsx",
      "components/results-table.tsx",
      "components/territory-list.tsx",
      "getCommunityResults",
      "getCommunitySeats",
      "getProvinceResultsByCommunity",
      "getProvinceSeatsByCommunity",
      "getProvinceResultsByCode",
      "getProvinceSeatsByCode",
      "getCommunityTurnout",
      "getProvinceTurnout",
      "buildTurnoutSummaryMetrics",
      "station_turnout",
      "parseTerritoryLevel",
      "parseCommunityIneCode",
      "parseProvinceIneCode",
    ],
    "web/AGENTS.md",
  );

  assert.match(
    agents,
    /breadcrumb/i,
    "web/AGENTS.md debe documentar los breadcrumbs de las páginas territoriales",
  );
  assert.match(
    agents,
    /donut/i,
    "web/AGENTS.md debe documentar el donut completo de CCAA y provincia",
  );
  assert.match(
    agents,
    /sin línea divisoria|sin guía/i,
    "web/AGENTS.md debe documentar el donut limpio sin línea divisoria de mayoría",
  );
  assert.match(
    agents,
    /8 métricas|ocho métricas/i,
    "web/AGENTS.md debe documentar las 8 métricas de participación y votos compartidas",
  );

  assert.doesNotMatch(
    agents,
    /\?ccaa/,
    "web/AGENTS.md no debe mencionar ?ccaa tras la enmienda",
  );
  for (const retired of [
    "territory-breakdown",
    "seat-hemicycle",
    "national-results-table",
    "DONUT_VIEWBOX",
    "computeDonutMajorityAngle",
    "computeDonutMajorityGuide",
  ]) {
    assert.ok(
      !agents.includes(retired),
      `web/AGENTS.md no debe mencionar el componente retirado ${retired}`,
    );
  }
});

// R18: the quickstart lists the independent territory routes and the BFF
// endpoint without the retired ?ccaa query or components.
test("web/README.md lists the territory routes and endpoint without ?ccaa", () => {
  const readme = read("web/README.md");

  assertContains(
    readme,
    [
      "/elecciones/[id]",
      "/elecciones/[id]/ccaa/[code]",
      "/elecciones/[id]/provincia/[code]",
      "/api/gold/elections/[id]/territory",
      "station_turnout",
    ],
    "web/README.md",
  );

  assert.match(
    readme,
    /turnout|participación/i,
    "web/README.md debe documentar el turnout territorial",
  );

  assert.doesNotMatch(
    readme,
    /\?ccaa/,
    "web/README.md no debe mencionar ?ccaa tras la enmienda",
  );
  for (const retired of [
    "territory-breakdown",
    "seat-hemicycle",
    "national-results-table",
    "DONUT_VIEWBOX",
    "computeDonutMajorityAngle",
    "computeDonutMajorityGuide",
  ]) {
    assert.ok(
      !readme.includes(retired),
      `web/README.md no debe mencionar el componente retirado ${retired}`,
    );
  }
});

// R26: the gold contract maps the polls list and detail screens, keeps every
// previous row and documents filters, server pagination, the estimated hemicycle
// and the CC BY-SA attribution.
test("docs/db/gold.md maps /sondeos and /sondeos/[id] to gold.poll_flat", () => {
  const gold = read("docs/db/gold.md");
  const contract = section(gold, "## Contrato gold ↔ front");
  const rows = contract
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|"));

  for (const previous of [
    "Elecciones — índice",
    "Elecciones — ficha",
    "Elecciones — desglose por CCAA",
    "Elecciones — desglose provincial",
    "Resultados — portada",
    "Resultados — nacional",
    "Resultados — mapa de CCAA",
    "Resultados — provincia",
    "Resultados — municipio",
    "Resultados — escaños nacionales",
    "Resultados — escaños por provincia",
    "Resultados — mesas del municipio",
    "Resultados — detalle de mesa",
    "Sondeos — tendencia",
    "Sondeos — tabla",
  ]) {
    assert.ok(
      rows.some((row) => row.startsWith(`| ${previous}`)),
      `docs/db/gold.md debe conservar la fila "${previous}" del Contrato gold ↔ front`,
    );
  }

  const tableRow =
    rows.find((row) => row.startsWith("| Sondeos — tabla")) ?? "";
  assert.ok(tableRow, 'falta la fila "Sondeos — tabla"');
  for (const token of [
    "/sondeos",
    "poll_flat",
    "pollster_slug",
    "party_slug",
    "CC BY-SA",
    "Fuente:",
    "source",
    "revision_id",
    "/api/gold/polls",
  ]) {
    assert.ok(tableRow.includes(token), `Sondeos — tabla debe incluir ${token}`);
  }
  assert.match(
    tableRow,
    /paginaci[oó]n en servidor|limit\s+\$3\s+offset\s+\$4/i,
    "Sondeos — tabla debe documentar la paginación en servidor",
  );

  const detailRow =
    rows.find((row) => row.startsWith("| Sondeos — ficha")) ?? "";
  assert.ok(detailRow, 'falta la fila "Sondeos — ficha"');
  for (const token of [
    "/sondeos/[id]",
    "poll_flat",
    "poll_id = $1",
    "media",
    "hemiciclo",
    "6 métricas",
    "CC BY-SA",
    "Fuente:",
    "source",
    "revision_id",
    "/api/gold/polls/[id]",
  ]) {
    assert.ok(
      detailRow.includes(token),
      `Sondeos — ficha debe incluir ${token}`,
    );
  }
});

// R26: the frontend constitution documents the polls routes, BFF module, the 20
// GOLD_SQL entries, services, validators, shared components, auxiliaries and
// test file, without the retired polls table.
test("web/AGENTS.md documents the polls routes, BFF, shared components and tests", () => {
  const agents = read("web/AGENTS.md");

  assertContains(
    agents,
    [
      "/sondeos",
      "/sondeos/[id]",
      "/api/gold/polls",
      "/api/gold/polls/[id]",
      "_lib/polls.ts",
      "components/index-table.tsx",
      "components/scope-header.tsx",
      "components/election-scope-view.tsx",
      "components/seat-chart.tsx",
      "components/results-table.tsx",
      "components/scope-summary-card.tsx",
      "polls-filters",
      "polls-pagination",
      "components/polls-attribution.tsx",
      "site-nav.tsx",
      "polls.test.ts",
    ],
    "web/AGENTS.md",
  );
  assert.match(
    agents,
    /\/sondeos(?!\/)/,
    "web/AGENTS.md debe documentar la ruta /sondeos",
  );
  assert.match(
    agents,
    /\/api\/gold\/polls(?!\/)/,
    "web/AGENTS.md debe documentar el endpoint /api/gold/polls",
  );
  assert.match(
    agents,
    /(?<!_)lib\/polls\.ts/,
    "web/AGENTS.md debe documentar lib/polls.ts",
  );

  for (const service of [
    "getPollsCount",
    "getPollsPageIds",
    "getPollRowsByIds",
    "getPollRowsById",
    "getPollPollsters",
    "getPollParties",
    "getPollRevisions",
  ]) {
    assert.match(
      agents,
      new RegExp(`\\b${service}\\b`),
      `web/AGENTS.md debe documentar ${service}`,
    );
  }
  for (const validator of [
    "parsePollId",
    "parseOptionalPollSlug",
    "parsePollPage",
    "parsePollPageSize",
    "parsePollsSearchParams",
  ]) {
    assert.match(
      agents,
      new RegExp(`\\b${validator}\\b`),
      `web/AGENTS.md debe documentar ${validator}`,
    );
  }

  const goldSql = agents.indexOf("GOLD_SQL");
  assert.ok(goldSql !== -1, "web/AGENTS.md debe documentar GOLD_SQL");
  assert.match(
    agents.slice(Math.max(0, goldSql - 200), goldSql + 800),
    /\b20\b/,
    "web/AGENTS.md debe documentar las 20 entradas de GOLD_SQL",
  );
  assert.match(
    agents,
    /Sondeos/,
    "web/AGENTS.md debe documentar el enlace «Sondeos»",
  );
  assert.ok(
    !agents.includes("polls-table"),
    "web/AGENTS.md no debe mencionar el retirado polls-table",
  );
  assert.match(
    agents,
    /\bsource\b/,
    "web/AGENTS.md debe documentar la prop source de polls-attribution",
  );
  assert.ok(
    !agents.includes("oldid"),
    "web/AGENTS.md no debe mencionar oldid en la atribución visible",
  );
  assert.doesNotMatch(
    agents,
    /Revisiones cargadas/i,
    "web/AGENTS.md no debe documentar el bloque de revisiones cargadas",
  );
  assert.doesNotMatch(
    agents,
    /revisi[oó]n\s+\d/i,
    "web/AGENTS.md no debe documentar enlaces revisión <id>",
  );
});

// R26: the quickstart lists the polls list/detail routes and endpoints, the
// shared list/detail, filters, server pagination, estimated hemicycle and the
// CC BY-SA attribution, without the retired polls table.
test("web/README.md lists the polls routes, shared list/detail and BFF endpoints", () => {
  const readme = read("web/README.md");

  assertContains(
    readme,
    [
      "/sondeos/[id]",
      "/api/gold/polls",
      "/api/gold/polls/[id]",
      "filtros",
      "paginación en servidor",
      "hemiciclo",
      "CC BY-SA",
    ],
    "web/README.md",
  );
  assert.match(
    readme,
    /\/sondeos(?!\/)/,
    "web/README.md debe listar la ruta /sondeos",
  );
  assert.match(
    readme,
    /\/api\/gold\/polls(?!\/)/,
    "web/README.md debe listar el endpoint /api/gold/polls",
  );
  assert.match(
    readme,
    /compartid|IndexTable|ElectionScopeView/,
    "web/README.md debe documentar el listado y la ficha compartidos",
  );
  assert.match(
    readme,
    /6 métricas/,
    "web/README.md debe documentar las 6 métricas del resumen del sondeo",
  );
  assert.match(
    readme,
    /8 métricas/,
    "web/README.md debe conservar las 8 métricas de participación/votos de las elecciones",
  );
  assert.ok(
    !readme.includes("polls-table"),
    "web/README.md no debe mencionar el retirado polls-table",
  );
  assert.doesNotMatch(
    readme,
    /oldid|Revisiones cargadas|revisi[oó]n\s+\d/i,
    "web/README.md no debe mencionar oldid ni revisiones de la atribución visible",
  );
});

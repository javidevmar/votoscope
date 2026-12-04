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

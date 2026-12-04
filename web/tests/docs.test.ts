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

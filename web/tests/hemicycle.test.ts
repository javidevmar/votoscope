import assert from "node:assert/strict";
import { test } from "node:test";

import { PARTY_FALLBACK_COLOR } from "../lib/format.ts";

type Standing = {
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  votes: number;
  pct: number | null;
  seats: number;
};

type Dot = {
  cx: number;
  cy: number;
  r: number;
  partyId: number;
  partySlug: string;
  partyName: string;
  color: string;
};

type ViewBox = { width: number; height: number; cx: number; cy: number };

function standing(
  overrides: Partial<Standing> & Pick<Standing, "partyId" | "partyName" | "seats" | "votes">,
): Standing {
  return {
    partySlug: overrides.partyName.toLowerCase().replace(/\s+/g, "-"),
    partyColor: "#00447c",
    pct: 10,
    ...overrides,
  };
}

function result(
  overrides: Partial<Standing> & Pick<Standing, "partyId" | "partyName" | "votes">,
): Standing {
  return standing({ seats: 0, ...overrides });
}

/** Strips the seats so the fixture matches a `gold.result_by_area` row. */
function resultsOf(parties: readonly Standing[]) {
  return parties.map((party) => ({
    partyId: party.partyId,
    partySlug: party.partySlug,
    partyName: party.partyName,
    partyColor: party.partyColor,
    votes: party.votes,
    pct: party.pct,
  }));
}

/** A Congress-like 350-seat distribution plus a party without seats. */
const CONGRESS: Standing[] = [
  standing({
    partyId: 1,
    partyName: "Partido Popular",
    partyColor: "#1e3a8a",
    votes: 8_000_000,
    pct: 33.05,
    seats: 137,
  }),
  standing({
    partyId: 2,
    partyName: "PSOE",
    partyColor: "#dc2626",
    votes: 7_000_000,
    pct: 28.92,
    seats: 121,
  }),
  standing({
    partyId: 3,
    partyName: "VOX",
    partyColor: "#16a34a",
    votes: 3_000_000,
    pct: 12.39,
    seats: 33,
  }),
  standing({
    partyId: 4,
    partyName: "Sumar",
    partyColor: "#e11d48",
    votes: 3_000_000,
    pct: 12.39,
    seats: 31,
  }),
  standing({
    partyId: 5,
    partyName: "Junts",
    partyColor: null,
    votes: 400_000,
    pct: 1.65,
    seats: 28,
  }),
  standing({
    partyId: 6,
    partyName: "PACMA",
    partyColor: null,
    votes: 100_000,
    pct: 0.41,
    seats: 0,
  }),
];

function assertDots(
  dots: readonly Dot[],
  parties: readonly Standing[],
  viewBox: ViewBox,
): void {
  const expectedSeats = parties.reduce((total, party) => total + party.seats, 0);
  assert.equal(dots.length, expectedSeats, "un punto por escaño");
  for (const party of parties) {
    assert.equal(
      dots.filter((dot) => dot.partyId === party.partyId).length,
      party.seats,
      `puntos exactos para ${party.partyName}`,
    );
  }
  for (const dot of dots) {
    assert.ok(Number.isFinite(dot.cx) && Number.isFinite(dot.cy) && Number.isFinite(dot.r));
    assert.ok(dot.r > 0, "los puntos tienen radio positivo");
    assert.ok(dot.cx - dot.r >= 0 && dot.cx + dot.r <= viewBox.width, "cx dentro del viewBox");
    assert.ok(dot.cy - dot.r >= 0 && dot.cy + dot.r <= viewBox.height, "cy dentro del viewBox");
  }
}

// R11, R12, R24: the Stitch threshold is 25 seats and the viewBox is fixed.
test("HEMICYCLE_DOT_THRESHOLD is 25 and the viewBox matches Stitch", async () => {
  const hemicycle = await import("../lib/hemicycle.ts");
  assert.equal(hemicycle.HEMICYCLE_DOT_THRESHOLD, 25);
  assert.deepEqual(
    { ...hemicycle.HEMICYCLE_VIEWBOX },
    { width: 520, height: 280, cx: 260, cy: 260 },
  );
  assert.ok(Object.isFrozen(hemicycle.HEMICYCLE_VIEWBOX));
});

// R11, R12: 25 or more seats use circles; 1..24 use the half-donut; 0 is empty.
test("selectSeatChartMode switches on the 25-seat threshold", async () => {
  const { selectSeatChartMode } = await import("../lib/hemicycle.ts");
  assert.equal(selectSeatChartMode(0), "empty");
  assert.equal(selectSeatChartMode(1), "half-donut");
  assert.equal(selectSeatChartMode(24), "half-donut");
  assert.equal(selectSeatChartMode(25), "circles");
  assert.equal(selectSeatChartMode(350), "circles");
});

// R11, R13: majority is floor(totalSeats / 2) + 1, null without seats.
test("computeMajorityThreshold is floor(total/2)+1 with a null empty case", async () => {
  const { computeMajorityThreshold } = await import("../lib/hemicycle.ts");
  assert.equal(computeMajorityThreshold(350), 176);
  assert.equal(computeMajorityThreshold(25), 13);
  assert.equal(computeMajorityThreshold(37), 19);
  assert.equal(computeMajorityThreshold(1), 1);
  assert.equal(computeMajorityThreshold(0), null);
});

// R11: the dashed majority guide is the radial angle (pi = left, 0 = right)
// halfway between the majority-th seat and the next one, so the seats on its
// left reach `floor(total/2)+1`. No guide without seats.
test("computeMajorityGuide marks the boundary after the majority seat", async () => {
  const hemicycle = await import("../lib/hemicycle.ts");
  assert.equal(
    typeof hemicycle.computeMajorityGuide,
    "function",
    "exporta computeMajorityGuide",
  );
  assert.equal(hemicycle.computeMajorityGuide(0), null, "sin escaños no hay guía");

  const cases: Array<{ total: number; parties: Standing[] }> = [
    { total: 350, parties: CONGRESS },
    {
      total: 25,
      parties: [
        standing({ partyId: 1, partyName: "Partido A", votes: 300_000, seats: 10 }),
        standing({ partyId: 2, partyName: "Partido B", votes: 200_000, seats: 8 }),
        standing({ partyId: 3, partyName: "Partido C", votes: 100_000, seats: 7 }),
      ],
    },
  ];

  for (const { total, parties } of cases) {
    const layout = hemicycle.buildHemicycleDots(parties);
    assert.equal(layout.totalSeats, total);
    const threshold = layout.majorityThreshold;
    assert.ok(threshold !== null && threshold > 0, `${total}: umbral definido`);
    const angleOf = (dot: Dot) =>
      Math.atan2(
        hemicycle.HEMICYCLE_VIEWBOX.cy - dot.cy,
        dot.cx - hemicycle.HEMICYCLE_VIEWBOX.cx,
      );
    const lastMajority = angleOf(layout.dots[threshold - 1]);
    const firstBeyond = angleOf(layout.dots[threshold]);
    const guide = hemicycle.computeMajorityGuide(total);
    assert.equal(typeof guide, "number", `${total}: guía numérica`);
    assert.ok(
      Math.abs((guide as number) - (lastMajority + firstBeyond) / 2) < 1e-9,
      `${total}: la guía cae entre el escaño ${threshold} y el siguiente`,
    );
    assert.ok(
      (guide as number) > 0 && (guide as number) < Math.PI,
      `${total}: ángulo semicircular`,
    );
  }
});

// R11, R24: the 350-seat hemicycle has one dot per seat, inside the viewBox.
test("buildHemicycleDots places exactly the 350 Stitch seats", async () => {
  const hemicycle = await import("../lib/hemicycle.ts");
  const layout = hemicycle.buildHemicycleDots(CONGRESS);

  assert.equal(layout.mode, "circles");
  assert.equal(layout.totalSeats, 350);
  assert.equal(layout.majorityThreshold, 176);
  assertDots(layout.dots, CONGRESS, hemicycle.HEMICYCLE_VIEWBOX);

  const junts = layout.dots.find((dot: Dot) => dot.partyId === 5);
  assert.ok(junts, "hay puntos de Junts");
  assert.equal(junts.color, PARTY_FALLBACK_COLOR, "partyColor nulo usa el fallback");
  assert.equal(junts.partySlug, "junts");
  assert.equal(junts.partyName, "Junts");
  assert.ok(
    layout.dots.filter((dot: Dot) => dot.partyId !== 5).every((dot: Dot) => dot.color !== PARTY_FALLBACK_COLOR),
    "los partidos con color propio conservan su color",
  );
});

// R11: the 25 boundary and a 37-seat district (Madrid) both use circles.
test("buildHemicycleDots handles 25 and 37 seat charts", async () => {
  const hemicycle = await import("../lib/hemicycle.ts");
  const cases: Array<{ total: number; parties: Standing[] }> = [
    {
      total: 25,
      parties: [
        standing({ partyId: 1, partyName: "Partido A", votes: 300_000, seats: 10 }),
        standing({ partyId: 2, partyName: "Partido B", votes: 200_000, seats: 8 }),
        standing({ partyId: 3, partyName: "Partido C", votes: 100_000, seats: 7 }),
      ],
    },
    {
      total: 37,
      parties: [
        standing({ partyId: 1, partyName: "Partido A", votes: 1_000_000, seats: 16 }),
        standing({ partyId: 2, partyName: "Partido B", votes: 800_000, seats: 12 }),
        standing({ partyId: 3, partyName: "Partido C", votes: 300_000, seats: 9 }),
      ],
    },
  ];

  for (const { total, parties } of cases) {
    const layout = hemicycle.buildHemicycleDots(parties);
    assert.equal(layout.mode, "circles", `${total} escaños usan círculos`);
    assert.equal(layout.totalSeats, total);
    assert.equal(layout.majorityThreshold, Math.floor(total / 2) + 1);
    assertDots(layout.dots, parties, hemicycle.HEMICYCLE_VIEWBOX);
  }
});

// R13: no seats means an empty layout, never a division by zero.
test("buildHemicycleDots is empty for no seats", async () => {
  const hemicycle = await import("../lib/hemicycle.ts");
  const layout = hemicycle.buildHemicycleDots([]);
  assert.equal(layout.mode, "empty");
  assert.equal(layout.totalSeats, 0);
  assert.equal(layout.majorityThreshold, null);
  assert.deepEqual(layout.dots, []);
});

// R10, R14: merge seats into results and sort seats DESC, votes DESC, name ASC.
test("mergeNationalResultsWithSeats sorts by seats, votes and party name", async () => {
  const { mergeNationalResultsWithSeats } = await import("../lib/hemicycle.ts");
  const results = resultsOf(CONGRESS);
  const seats = CONGRESS.filter((party) => party.seats > 0).map((party) => ({
    partyId: party.partyId,
    seats: party.seats,
  }));

  const merged = mergeNationalResultsWithSeats(results, seats);

  assert.deepEqual(
    merged.map((entry: Standing) => entry.partyId),
    [1, 2, 3, 4, 5, 6],
  );
  assert.deepEqual(
    merged.map((entry: Standing) => entry.seats),
    [137, 121, 33, 31, 28, 0],
  );
  assert.equal(merged[4].partyColor, null, "partyColor nulo se conserva");
  assert.equal(merged[1].votes, 7_000_000);
  assert.equal(merged[1].pct, 28.92);
});

// R14: equal seats fall back to votes DESC and then partyName ASC.
test("mergeNationalResultsWithSeats breaks seats ties by votes and name", async () => {
  const { mergeNationalResultsWithSeats } = await import("../lib/hemicycle.ts");
  const results = [
    result({ partyId: 10, partyName: "Zeta", votes: 100 }),
    result({ partyId: 11, partyName: "Alfa", votes: 100 }),
    result({ partyId: 12, partyName: "Beta", votes: 200 }),
  ];
  const seats = [
    { partyId: 10, seats: 10 },
    { partyId: 11, seats: 10 },
    { partyId: 12, seats: 10 },
  ];

  const merged = mergeNationalResultsWithSeats(results, seats);
  assert.deepEqual(
    merged.map((entry: Standing) => entry.partyName),
    ["Beta", "Alfa", "Zeta"],
  );
});

// R14: with no seat rows every party keeps zero seats and the votes order.
test("mergeNationalResultsWithSeats keeps every party when the seats list is empty", async () => {
  const { mergeNationalResultsWithSeats } = await import("../lib/hemicycle.ts");
  const results = resultsOf(CONGRESS);

  const merged = mergeNationalResultsWithSeats(results, []);

  assert.deepEqual(
    merged.map((entry: Standing) => entry.partyId),
    [1, 2, 4, 3, 5, 6],
    "votos DESC y nombre ASC en el empate VOX/Sumar",
  );
  assert.ok(merged.every((entry: Standing) => entry.seats === 0));
});

// R14: the national vote bar chart shows only candidatures strictly above the
// 3% national threshold, regardless of seats, ordered by votes descending.
test("selectNationalBarParties keeps only parties strictly above 3% by votes", async () => {
  const hemicycle = await import("../lib/hemicycle.ts");
  assert.equal(
    typeof hemicycle.selectNationalBarParties,
    "function",
    "exporta selectNationalBarParties",
  );

  const boundary: Standing[] = [
    standing({
      partyId: 1,
      partyName: "Alta",
      votes: 3_306_000,
      pct: 33.06,
      seats: 120,
    }),
    standing({
      partyId: 2,
      partyName: "Dentro",
      votes: 301_000,
      pct: 3.01,
      seats: 0,
    }),
    standing({
      partyId: 3,
      partyName: "Justo en el límite",
      votes: 900_000,
      pct: 3,
      seats: 40,
    }),
    standing({
      partyId: 4,
      partyName: "Fuera",
      votes: 299_000,
      pct: 2.99,
      seats: 25,
    }),
    standing({
      partyId: 5,
      partyName: "Sin dato",
      votes: 800_000,
      pct: null,
      seats: 10,
    }),
  ];

  const selected = hemicycle.selectNationalBarParties(boundary);
  assert.deepEqual(
    selected.map((entry: Standing) => entry.partyId),
    [1, 2],
    "estrictamente > 3: el 3 exacto y el nulo quedan fuera aunque tengan escaños",
  );
  assert.ok(
    selected.every((entry: Standing) => entry.pct !== null && entry.pct > 3),
    "solo porcentajes > 3",
  );

  const shuffled: Standing[] = [
    standing({ partyId: 10, partyName: "Tres", votes: 100, pct: 5, seats: 0 }),
    standing({ partyId: 11, partyName: "Uno", votes: 300, pct: 4, seats: 0 }),
    standing({ partyId: 12, partyName: "Zeta", votes: 200, pct: 10, seats: 0 }),
    standing({ partyId: 13, partyName: "Alfa", votes: 200, pct: 6, seats: 0 }),
  ];
  assert.deepEqual(
    hemicycle
      .selectNationalBarParties(shuffled)
      .map((entry: Standing) => entry.partyId),
    [11, 13, 12, 10],
    "votos DESC y nombre ASC en el empate",
  );
});

// R14: no candidature above the threshold means an empty bar list; the
// threshold is configurable and stays strict.
test("selectNationalBarParties returns an empty list and accepts a custom threshold", async () => {
  const { selectNationalBarParties } = await import("../lib/hemicycle.ts");
  assert.deepEqual(selectNationalBarParties([]), []);

  const parties: Standing[] = [
    standing({ partyId: 1, partyName: "Alta", votes: 500, pct: 33.06, seats: 0 }),
    standing({ partyId: 2, partyName: "Media", votes: 400, pct: 8, seats: 0 }),
  ];
  assert.deepEqual(
    selectNationalBarParties(parties, 10).map((entry: Standing) => entry.partyId),
    [1],
    "umbral configurable",
  );
  assert.deepEqual(
    selectNationalBarParties(parties, 8).map((entry: Standing) => entry.partyId),
    [1],
    "el umbral exacto queda fuera",
  );
});

// R14 (audit 5/7): the detail table keeps the seat-holding candidatures
// always visible and groups the rest, preserving the merged order.
test("splitSeatlessParties keeps seat holders visible and groups the rest", async () => {
  const { splitSeatlessParties } = await import("../lib/hemicycle.ts");
  assert.equal(
    typeof splitSeatlessParties,
    "function",
    "exporta splitSeatlessParties",
  );

  const { withSeats, seatless } = splitSeatlessParties(CONGRESS);
  assert.deepEqual(
    withSeats.map((entry: Standing) => entry.partyId),
    [1, 2, 3, 4, 5],
    "las candidaturas con escaño conservan el orden",
  );
  assert.deepEqual(
    seatless.map((entry: Standing) => entry.partyId),
    [6],
    "las candidaturas sin escaño se agrupan aparte",
  );
  assert.ok(
    withSeats.every((entry: Standing) => entry.seats > 0),
    "el grupo visible solo tiene escaños",
  );
  assert.ok(
    seatless.every((entry: Standing) => entry.seats === 0),
    "el grupo agrupado no tiene escaños",
  );

  const noSeats = splitSeatlessParties(
    CONGRESS.filter((party) => party.seats === 0),
  );
  assert.deepEqual(noSeats.withSeats, [], "sin escaños no hay filas visibles");
  assert.deepEqual(
    noSeats.seatless.map((entry: Standing) => entry.partyId),
    [6],
  );

  assert.deepEqual(
    splitSeatlessParties([]),
    { withSeats: [], seatless: [] },
    "sin candidaturas ambos grupos están vacíos",
  );
});

// R14: the vote bar chart's X axis spans 0-50% and grows in steps of 10 above
// 50% (51 -> 60, 62 -> 70, 71 -> 80, 100 -> 100). Null pct is ignored and an
// empty list falls back to 50.
test("computeVoteBarDomainMax keeps a 0-50% axis and rounds up in tens above 50", async () => {
  const hemicycle = await import("../lib/hemicycle.ts");
  // Cast while the export does not exist yet, so `tsc --noEmit` stays clean in
  // the RED phase; the runtime check below is the real contract.
  const computeVoteBarDomainMax = (
    hemicycle as unknown as {
      computeVoteBarDomainMax: (standings: readonly Standing[]) => number;
    }
  ).computeVoteBarDomainMax;
  assert.equal(
    typeof computeVoteBarDomainMax,
    "function",
    "exporta computeVoteBarDomainMax",
  );

  const cases: Array<{ pct: number | null; expected: number }> = [
    { pct: 33.06, expected: 50 },
    { pct: 50, expected: 50 },
    { pct: 51, expected: 60 },
    { pct: 62, expected: 70 },
    { pct: 71, expected: 80 },
    { pct: 100, expected: 100 },
  ];
  for (const { pct, expected } of cases) {
    const standings = [
      standing({ partyId: 1, partyName: "Alta", votes: 1_000, pct, seats: 0 }),
    ];
    assert.equal(
      computeVoteBarDomainMax(standings),
      expected,
      `pct ${pct} -> ${expected}`,
    );
  }

  assert.equal(
    computeVoteBarDomainMax([]),
    50,
    "sin candidaturas el eje llega a 50",
  );

  assert.equal(
    computeVoteBarDomainMax([
      standing({ partyId: 1, partyName: "Sin dato", votes: 2_000, pct: null, seats: 0 }),
      standing({ partyId: 2, partyName: "Alta", votes: 1_000, pct: 62, seats: 0 }),
    ]),
    70,
    "el pct nulo se ignora y manda el máximo real",
  );
});

// R14: the table's mini bars share the chart's adaptive 0-50% scale instead of
// drawing pct against 100. Width is 0 for a null/non-positive pct or a
// non-positive domain, and capped at 100.
test("computeVoteBarWidthPct scales the mini bars against the adaptive domain", async () => {
  const hemicycle = await import("../lib/hemicycle.ts");
  // Cast while the export does not exist yet, so `tsc --noEmit` stays clean in
  // the RED phase; the runtime check below is the real contract.
  const computeVoteBarWidthPct = (
    hemicycle as unknown as {
      computeVoteBarWidthPct: (pct: number | null, domainMax: number) => number;
    }
  ).computeVoteBarWidthPct;
  assert.equal(
    typeof computeVoteBarWidthPct,
    "function",
    "exporta computeVoteBarWidthPct",
  );

  const cases: Array<{ pct: number | null; domainMax: number; expected: number }> = [
    { pct: 33.06, domainMax: 50, expected: 66.12 },
    { pct: 62, domainMax: 70, expected: 88.57 },
    { pct: 12.33, domainMax: 50, expected: 24.66 },
    { pct: 100, domainMax: 100, expected: 100 },
    { pct: 0, domainMax: 50, expected: 0 },
    { pct: -5, domainMax: 50, expected: 0 },
    { pct: null, domainMax: 50, expected: 0 },
    { pct: 50, domainMax: 0, expected: 0 },
  ];
  for (const { pct, domainMax, expected } of cases) {
    const width = computeVoteBarWidthPct(pct, domainMax);
    assert.equal(
      Number(width.toFixed(2)),
      expected,
      `pct ${pct} / domain ${domainMax} -> ${expected}`,
    );
  }
});

// R10: abstention is the complement of the already-aggregated gold summary.
test("computeTurnoutBreakdown derives abstention from the summary", async () => {
  const { computeTurnoutBreakdown } = await import("../lib/hemicycle.ts");

  assert.deepEqual(
    computeTurnoutBreakdown({
      census: 24_743_612,
      voters: 17_112_000,
      turnoutPct: 66.04,
      validVotes: 17_000_000,
      candidatureVotes: 16_800_000,
      blankVotes: 200_000,
      nullVotes: 112_000,
    }),
    {
      census: 24_743_612,
      voters: 17_112_000,
      abstention: 7_631_612,
      turnoutPct: 66.04,
      abstentionPct: 33.96,
      validVotes: 17_000_000,
      candidatureVotes: 16_800_000,
      blankVotes: 200_000,
      nullVotes: 112_000,
    },
  );
});

// R10: null turnout gives a null abstention percentage; abstention never goes below 0.
test("computeTurnoutBreakdown handles null turnout and voters above census", async () => {
  const { computeTurnoutBreakdown } = await import("../lib/hemicycle.ts");

  const unknown = computeTurnoutBreakdown({
    census: 1_000,
    voters: 100,
    turnoutPct: null,
    validVotes: 90,
    candidatureVotes: 80,
    blankVotes: 10,
    nullVotes: 10,
  });
  assert.equal(unknown.turnoutPct, null);
  assert.equal(unknown.abstentionPct, null);
  assert.equal(unknown.abstention, 900);

  const overCapacity = computeTurnoutBreakdown({
    census: 100,
    voters: 120,
    turnoutPct: 120,
    validVotes: 110,
    candidatureVotes: 100,
    blankVotes: 10,
    nullVotes: 10,
  });
  assert.equal(overCapacity.abstention, 0);
  assert.equal(overCapacity.abstentionPct, -20);

  const rounded = computeTurnoutBreakdown({
    census: 9_000,
    voters: 3_000,
    turnoutPct: 33.333,
    validVotes: 2_900,
    candidatureVotes: 2_800,
    blankVotes: 100,
    nullVotes: 100,
  });
  assert.equal(rounded.abstentionPct, 66.67, "dos decimales");
});

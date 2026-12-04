import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

function read(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

function filesUnder(dir: string): string[] {
  const absolute = join(root, dir);
  if (!existsSync(absolute)) return [];
  return readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
    const relative = `${dir}/${entry.name}`;
    return entry.isDirectory() ? filesUnder(relative) : [relative];
  });
}

/** Reads the `--custom-property: value;` declarations of one CSS block. */
function cssVariables(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const block = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
  const variables: Record<string, string> = {};
  for (const match of block.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
    variables[match[1]] = match[2].trim().toLowerCase();
  }
  return variables;
}

const pkg = JSON.parse(read("package.json")) as {
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  packageManager?: string;
  engines?: Record<string, string>;
};

// SQL keywords / statements, matched case-insensitively.
const SQL_PATTERN =
  /\b(?:select\s+[\s\S]*?\bfrom|insert\s+into|update\s+\w+\s+set|delete\s+from|create\s+(?:table|view|schema|role)|alter\s+(?:table|schema|role)|drop\s+(?:table|view|schema|role)|truncate\s+)/i;
const PG_IMPORT = /(?:from\s+["']pg["']|require\(\s*["']pg["']\s*\))/;

test("package.json: scripts, package manager and approved dependencies", () => {
  for (const script of ["dev", "build", "start", "lint", "test"]) {
    assert.ok(pkg.scripts[script], `falta el script ${script}`);
  }
  assert.match(pkg.packageManager ?? "", /^pnpm@10\.28\./);
  assert.match(pkg.engines?.node ?? "", />=\s*24/);

  for (const dependency of [
    "next",
    "react",
    "react-dom",
    "pg",
    "class-variance-authority",
    "clsx",
    "tailwind-merge",
    "lucide-react",
    "@radix-ui/react-slot",
  ]) {
    assert.ok(pkg.dependencies[dependency], `falta la dependencia ${dependency}`);
  }
  for (const dependency of [
    "typescript",
    "@types/node",
    "@types/react",
    "@types/react-dom",
    "@types/pg",
    "eslint",
    "eslint-config-next",
    "tailwindcss",
    "tw-animate-css",
  ]) {
    assert.ok(pkg.devDependencies[dependency], `falta la devDependency ${dependency}`);
  }
  assert.ok(
    pkg.devDependencies["@tailwindcss/postcss"] ??
      pkg.devDependencies["@tailwindcss/turbopack"],
    "falta el pipeline CSS de Tailwind",
  );

  assert.ok(existsSync(join(root, "pnpm-lock.yaml")), "falta pnpm-lock.yaml");
  assert.ok(
    !existsSync(join(root, "package-lock.json")),
    "no debe haber package-lock.json (gestor: pnpm)",
  );
});

test("App Router: layout, pages and the BFF routes exist", () => {
  assert.ok(existsSync(join(root, "app/layout.tsx")), "falta app/layout.tsx");
  assert.ok(existsSync(join(root, "app/page.tsx")), "falta app/page.tsx");
  assert.ok(
    existsSync(join(root, "app/elecciones/page.tsx")),
    "falta app/elecciones/page.tsx",
  );
  assert.ok(
    existsSync(join(root, "app/api/gold/latest-election/route.ts")),
    "falta el Route Handler latest-election",
  );
  assert.ok(
    existsSync(join(root, "app/api/gold/national-results/route.ts")),
    "falta el Route Handler national-results",
  );
  assert.ok(
    existsSync(join(root, "app/api/gold/elections/route.ts")),
    "falta el Route Handler elections",
  );

  const routes = filesUnder("app")
    .filter((file) => file.endsWith("/route.ts"))
    .sort();
  // T1: the approved design fixes exactly these six BFF handlers; any extra
  // or missing route fails the inventory.
  const approvedRoutes = [
    "app/api/gold/elections/[id]/route.ts",
    "app/api/gold/elections/[id]/series/route.ts",
    "app/api/gold/elections/[id]/territory/route.ts",
    "app/api/gold/elections/route.ts",
    "app/api/gold/latest-election/route.ts",
    "app/api/gold/national-results/route.ts",
  ];
  assert.deepEqual(
    routes,
    approvedRoutes,
    "inventario exacto de los seis Route Handlers de app/api/gold",
  );
  for (const expected of [
    "app/api/gold/elections/route.ts",
    "app/api/gold/latest-election/route.ts",
    "app/api/gold/national-results/route.ts",
  ]) {
    assert.ok(routes.includes(expected), `falta ${expected}`);
  }
});

test("BFF boundary: SQL and pg only under app/api/", () => {
  const outsideBff = [
    ...filesUnder("app").filter((file) => !file.startsWith("app/api/")),
    ...filesUnder("components"),
    ...filesUnder("lib"),
  ].filter((file) => /\.(ts|tsx)$/.test(file));

  for (const file of outsideBff) {
    const source = read(file);
    assert.doesNotMatch(source, SQL_PATTERN, `${file} contiene SQL`);
    assert.doesNotMatch(source, PG_IMPORT, `${file} importa pg`);
    assert.doesNotMatch(source, /\bNEXT_PUBLIC_DATABASE_URL\b/, `${file} expone la URL`);
    assert.doesNotMatch(source, /["']use server["']/, `${file} define Server Actions`);
  }

  const db = read("app/api/_lib/db.ts");
  const gold = read("app/api/_lib/gold.ts");
  assert.match(db, PG_IMPORT, "db.ts debe usar pg");
  assert.match(gold, /\bSELECT\b/i, "gold.ts debe contener el SQL de gold.*");
  assert.match(gold, /\bfrom\s+gold\./i, "gold.ts debe consultar el esquema gold");
});

test("page: Server Component using the BFF service and a shadcn component", () => {
  const page = read("app/page.tsx");
  assert.match(page, /@\/app\/api\/_lib\/gold\.ts/, "la portada importa el servicio del BFF");
  assert.match(page, /@\/components\/ui\//, "la portada usa un componente de shadcn");
  assert.match(
    page,
    /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/,
    "la portada declara force-dynamic",
  );
  assert.doesNotMatch(page, /["']use client["']/, "la portada no es componente cliente");

  for (const file of filesUnder("lib").filter((path) => /\.(ts|tsx)$/.test(path))) {
    assert.doesNotMatch(read(file), /["']use client["']/, `${file} no puede ser cliente`);
  }
});

// R6, R7, R8, R18: /elecciones is a dynamic Server Component that reads the
// gold elections service, formats type/date/name/turnout and links to each id.
test("elecciones page: force-dynamic Server Component over getElections", () => {
  const page = read("app/elecciones/page.tsx");
  assert.match(page, /@\/app\/api\/_lib\/gold\.ts/, "usa el servicio del BFF");
  assert.match(page, /\bgetElections\b/, "llama a getElections");
  assert.match(page, /@\/lib\/format\.ts/, "usa las utilidades de formato");
  assert.match(page, /\bformatElectionType\b/, "formatea el tipo de elección");
  assert.match(page, /\bformatDate\b/, "formatea la fecha en es-ES");
  assert.match(page, /\bformatPercent\b/, "formatea la participación en es-ES");
  assert.match(page, /\belectionName\s*\?\?/, "fallback de nombre nulo");
  assert.match(page, /tabular-nums/, "cifras con tabular-nums");
  assert.match(page, /\/elecciones\/\$\{/, "enlaza a /elecciones/[id]");
  assert.match(
    page,
    /(?:elections|rows)\.length\s*===?\s*0|!\s*(?:elections|rows)\.length/,
    "renderiza un estado vacío sin filas",
  );

  assert.match(
    page,
    /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/,
    "declara force-dynamic",
  );
  assert.doesNotMatch(page, /["']use client["']/, "es un Server Component");
  assert.doesNotMatch(page, /["']use server["']/, "no declara Server Actions");
  assert.doesNotMatch(page, SQL_PATTERN, "no contiene SQL");
  assert.doesNotMatch(page, PG_IMPORT, "no importa pg");
  assert.doesNotMatch(page, /\bNEXT_PUBLIC_DATABASE_URL\b/, "no expone la URL");
});

test("environment: .env.example with the read-only role, never NEXT_PUBLIC_", () => {
  const env = read(".env.example");
  assert.match(
    env,
    /^DATABASE_URL=postgresql:\/\/votoscope_web:[^@\s]+@localhost:5434\/votoscope$/m,
  );
  assert.match(env, /^LOG_LEVEL=INFO$/m);
  assert.doesNotMatch(env, /NEXT_PUBLIC_DATABASE_URL/);
});

test("UI system: shadcn and Tailwind tokens are configured", () => {
  const components = JSON.parse(read("components.json")) as {
    tailwind?: { css?: string; cssVariables?: boolean };
  };
  assert.equal(components.tailwind?.css, "app/globals.css");
  assert.equal(components.tailwind?.cssVariables, true);
  assert.ok(filesUnder("components/ui").length > 0, "components/ui/ está vacío");

  const utils = read("lib/utils.ts");
  assert.match(utils, /export\s+function\s+cn\b/);

  const css = read("app/globals.css");
  assert.match(css, /@import\s+["']tailwindcss["']/);
  assert.match(css, /--background:/);
  assert.match(css, /--foreground:/);
});

// R4: only the approved chart stack (recharts ^3 + its react-is ^19 peer,
// design §"Dependencias nuevas") may be installed.
test("dependencies: approved chart stack and no other chart library", () => {
  assert.match(
    pkg.dependencies.recharts ?? "",
    /^\^3(?:\.|$)/,
    "falta recharts ^3 en dependencies",
  );
  assert.match(
    pkg.dependencies["react-is"] ?? "",
    /^\^19(?:\.|$)/,
    "falta react-is ^19 en dependencies (peer de recharts v3 con pnpm)",
  );
  for (const name of [
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.devDependencies ?? {}),
  ]) {
    assert.doesNotMatch(
      name,
      /^(?:d3|chart\.js|echarts|victory|nivo|@nivo\/)/i,
      `librería de gráficos no aprobada: ${name}`,
    );
  }
});

// R4: the approved shadcn/ui primitives live under components/ui/.
test("UI system: approved shadcn/ui components are installed", () => {
  for (const component of ["badge", "table", "separator", "sheet", "chart"]) {
    const path = `components/ui/${component}.tsx`;
    assert.ok(existsSync(join(root, path)), `falta ${path}`);
  }
});

// R1: Stitch "Institutional Democracy System" colour tokens (design table).
test("globals.css: Stitch design tokens", () => {
  const css = read("app/globals.css");
  const rootVars = cssVariables(css, ":root");
  const expected: Record<string, string> = {
    "--primary": "#00447c",
    "--primary-foreground": "#ffffff",
    "--primary-hover": "#004e8f",
    "--background": "#f8fafc",
    "--surface-dim": "#f8fafc",
    "--card": "#ffffff",
    "--surface": "#ffffff",
    "--surface-container": "#f1f5f9",
    "--foreground": "#0f172a",
    "--muted-foreground": "#475569",
    "--text-muted": "#94a3b8",
    "--border": "#e2e8f0",
    "--border-subtle": "#f1f5f9",
    "--success": "#10b981",
    "--destructive": "#ef4444",
    "--sidebar": "#00447c",
  };
  for (const [variable, hex] of Object.entries(expected)) {
    assert.equal(
      rootVars[variable.slice(2)],
      hex,
      `${variable} debe valer ${hex}`,
    );
  }
  for (const hex of [
    "#00447c",
    "#f8fafc",
    "#f1f5f9",
    "#0f172a",
    "#475569",
    "#94a3b8",
    "#e2e8f0",
    "#10b981",
    "#ef4444",
  ]) {
    assert.match(css, new RegExp(hex, "i"), `falta el token ${hex}`);
  }
});

// R1, R2: Inter via next/font/google and the shared AppShell in the root layout.
test("layout: Inter from next/font/google and the common AppShell", () => {
  const layout = read("app/layout.tsx");
  assert.match(
    layout,
    /import\s*\{\s*Inter\s*\}\s*from\s*["']next\/font\/google["']/,
    "layout importa Inter de next/font/google",
  );
  assert.match(layout, /\bInter\s*\(/, "layout instancia la fuente Inter");
  assert.match(
    layout,
    /variable:\s*["']--font-sans["']/,
    'Inter enlaza la variable "--font-sans"',
  );
  assert.doesNotMatch(layout, /\bGeist\b/, "la fuente Geist se sustituye por Inter");

  assert.match(layout, /@\/components\/app-shell/, "layout usa AppShell");
  assert.match(layout, /<AppShell[\s>]/, "layout monta AppShell");
  assert.match(layout, /\{children\}/, "AppShell envuelve a children");
  assert.doesNotMatch(layout, /<main\b/, "el <main> pertenece a AppShell");
  assert.doesNotMatch(layout, /["']use client["']/);
});

// R2, R3, R18: Stitch shell — desktop sidebar, sticky mobile header with the
// Sheet drawer (site-nav), a single <main> and the honest attribution footer.
test("app-shell: desktop sidebar, mobile header, single main and attribution footer", () => {
  const shell = read("components/app-shell.tsx");
  assert.doesNotMatch(shell, /["']use client["']/, "AppShell es Server Component");
  assert.match(shell, /@\/components\/site-nav/, "AppShell monta SiteNav");
  assert.match(shell, /\blg:/, "la barra lateral aparece en escritorio (lg)");
  assert.match(shell, /272px|17rem/, "barra lateral de 272px");
  assert.match(shell, /bg-sidebar|#00447c/, "barra lateral azul Stitch");
  assert.match(shell, /sticky/, "cabecera móvil sticky");

  assert.equal(
    (shell.match(/<main\b/g) ?? []).length,
    1,
    "AppShell declara el único <main>",
  );
  assert.match(shell, /max-w-\[1280px\]/, "el <main> limita a 1280px");

  assert.match(
    shell,
    /infoelectoral\.interior\.gob\.es/,
    "el pie atribuye los resultados al Ministerio del Interior",
  );
  assert.match(shell, /CC BY-SA/, "el pie atribuye los sondeos a Wikipedia");
  assert.doesNotMatch(
    shell,
    /Junta Electoral Central/,
    "el pie no suplanta a la Junta Electoral Central",
  );

  for (const file of ["app/layout.tsx", "app/page.tsx", "app/elecciones/page.tsx"]) {
    assert.doesNotMatch(
      read(file),
      /<main\b/,
      `${file} no debe declarar su propio <main> (lo aporta AppShell)`,
    );
  }
});

// R2: client navigation with only the existing routes and the mobile drawer.
test("site-nav: active links to / and /elecciones with a Sheet drawer", () => {
  const nav = read("components/site-nav.tsx");
  assert.match(nav, /["']use client["']/, "SiteNav es Client Component");
  assert.match(nav, /@\/components\/ui\/sheet/, "usa el Sheet de shadcn/ui");
  assert.match(nav, /\bSheetTrigger\b/, "abre el cajón móvil");
  assert.match(nav, /\bSheetContent\b/, "renderiza el contenido del cajón");
  assert.match(nav, /next\/navigation/, "usa la navegación de Next");
  assert.match(nav, /\busePathname\b/, "deriva la ruta activa de usePathname");
  assert.match(nav, /\bNAV_ITEMS\b/, "declara los enlaces de navegación");
  assert.match(nav, /Inicio/, "incluye el enlace Inicio");
  assert.match(nav, /Elecciones/, "incluye el enlace Elecciones");
  assert.match(nav, /["']\/elecciones["']/, "enlaza a /elecciones");
  assert.match(nav, /href:\s*["']\/["']|["']\/["']/, "enlaza a /");
  assert.match(nav, /pathname/, "usa pathname para el estado activo");
  assert.doesNotMatch(nav, /Junta Electoral Central/);
  assert.doesNotMatch(nav, SQL_PATTERN, "SiteNav no contiene SQL");
  assert.doesNotMatch(nav, PG_IMPORT, "SiteNav no importa pg");
});

// R5, R18: the home page is a dynamic Server Component inside the common
// layout that links to /elecciones and the latest election without SQL.
test("home page: dynamic Server Component inside the common layout", () => {
  const page = read("app/page.tsx");
  assert.match(
    page,
    /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/,
    "la portada declara force-dynamic",
  );
  assert.doesNotMatch(page, /["']use client["']/, "es un Server Component");
  assert.doesNotMatch(page, /["']use server["']/, "no declara Server Actions");
  assert.doesNotMatch(page, /<main\b/, "vive dentro del <main> de AppShell");

  assert.match(page, /@\/app\/api\/_lib\/gold\.ts/, "usa el servicio del BFF");
  assert.match(page, /\bgetLatestElection\b/, "carga la última elección");
  assert.match(page, /@\/lib\/format\.ts/, "reutiliza las utilidades de formato");
  assert.match(
    page,
    /\b(?:formatInteger|formatPercent|formatDate)\b/,
    "formatea con lib/format.ts",
  );
  assert.match(page, /\/elecciones["']/, "enlaza al índice /elecciones");
  assert.match(page, /\/elecciones\/\$\{/, "enlaza a la última elección");

  assert.doesNotMatch(page, SQL_PATTERN, "no contiene SQL");
  assert.doesNotMatch(page, PG_IMPORT, "no importa pg");
  assert.doesNotMatch(page, /\bNEXT_PUBLIC_DATABASE_URL\b/, "no expone la URL");
});

// R1, R2, R3, R8, R17: /elecciones/[id] is a dynamic Server Component that
// validates the id, reads the national + community data through the BFF and
// composes the shared national fiche with the linked CCAA list only — no
// searchParams, no ?ccaa= and no provincial queries.
test("election detail page: national scope with the linked CCAA list only", () => {
  const page = read("app/elecciones/[id]/page.tsx");
  assert.match(page, /@\/app\/api\/_lib\/gold\.ts/, "usa el servicio del BFF");
  for (const service of [
    "getElectionById",
    "getNationalResults",
    "getNationalSeats",
    "getCommunityResults",
    "getCommunitySeats",
  ]) {
    assert.match(page, new RegExp(`\\b${service}\\b`), `consulta ${service}`);
  }
  assert.match(page, /\bparseElectionId\b/, "valida el id con parseElectionId");
  assert.match(
    page,
    /\bnotFound\s*\(/,
    "invoca notFound() para ids inválidos o inexistentes",
  );
  assert.match(page, /next\/navigation/, "importa notFound de next/navigation");
  assert.match(
    page,
    /await\s+[\w.]*params\b/,
    "espera los params asíncronos de Next 16",
  );

  assert.match(page, /@\/lib\/format\.ts/, "usa las utilidades de formato");
  assert.match(page, /\bformatInteger\b/, "formatea cifras en es-ES");
  assert.match(page, /\bformatPercent\b/, "formatea porcentajes en es-ES");
  assert.match(
    page,
    /\bbuildTurnoutSummaryMetrics\s*\(/,
    "reutiliza el helper compartido de las 8 métricas",
  );
  assert.doesNotMatch(
    page,
    /label:\s*["'](?:Censo|Votantes|Participación|Abstención)["']/,
    "no duplica el array inline de métricas",
  );
  assert.match(page, /\bformatDate\s*\(/, "el subtítulo muestra la fecha");
  assert.match(page, /\belectionName\b/, "el título usa electionName con fallback");

  assert.match(
    page,
    /@\/components\/election-scope-view/,
    "importa ElectionScopeView",
  );
  assert.match(page, /<ElectionScopeView\b/, "monta la ficha compartida");
  assert.match(
    page,
    /seatChartVariant=["']circles["']/,
    "el ámbito nacional conserva el hemiciclo de círculos",
  );
  assert.match(page, /@\/components\/territory-list/, "importa TerritoryList");
  assert.match(page, /<TerritoryList\b/, "monta el listado territorial");
  assert.match(
    page,
    /@\/lib\/territory\.ts/,
    "usa la lógica pura de lib/territory.ts",
  );
  assert.match(page, /\bgroupCommunityStandings\b/, "agrupa las CCAA");
  assert.match(
    page,
    /\bbuildCommunityHref\s*\(/,
    "enlaza cada comunidad a /elecciones/[id]/ccaa/[code]",
  );
  assert.match(page, /\bhrefForArea\b/, "delega el href en TerritoryList");

  assert.doesNotMatch(page, /\bsearchParams\b/, "la página ya no lee searchParams");
  assert.doesNotMatch(page, /\?ccaa=/, "sin enlaces ?ccaa=");
  assert.doesNotMatch(
    page,
    /\bbuild(?:Community|Province)SummaryMetrics\b/,
    "sin los builders de resumen retirados",
  );
  assert.doesNotMatch(
    page,
    /\bparseOptionalCommunityParam\b/,
    "sin el validador ?ccaa retirado",
  );
  assert.doesNotMatch(
    page,
    /\bgetProvince(?:Results|Seats)ByCommunity\b/,
    "sin consultas provinciales en el ámbito nacional",
  );
  assert.doesNotMatch(
    page,
    /@\/components\/(?:seat-hemicycle|national-results-table|territory-breakdown)/,
    "no importa los componentes retirados",
  );

  assert.match(
    page,
    /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/,
    "declara force-dynamic",
  );
  assert.doesNotMatch(page, /["']use client["']/, "es un Server Component");
  assert.doesNotMatch(page, /<main\b/, "vive dentro del <main> de AppShell");
  assert.doesNotMatch(page, /["']use server["']/, "no declara Server Actions");
  assert.doesNotMatch(page, SQL_PATTERN, "no contiene SQL");
  assert.doesNotMatch(page, PG_IMPORT, "no importa pg");
  assert.doesNotMatch(page, /\bNEXT_PUBLIC_DATABASE_URL\b/, "no expone la URL");
});

// R8, R9, R10, R17: the shared SeatChart keeps the SVG circles for the national
// hemicycle and draws a clean full 360° donut (startAngle 90, endAngle -270)
// with no radial majority line; only the circles branch keeps the guide.
test("seat-chart: circles keeps the majority guide and the donut stays clean", () => {
  const path = "components/seat-chart.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const chart = read(path);

  assert.match(chart, /["']use client["']/, "es un Client Component");
  assert.match(chart, /\bvariant\b/, "declara la prop variant");
  assert.match(chart, /["']circles["']/, "soporta la variante circles");
  assert.match(chart, /["']donut["']/, "soporta la variante donut");
  assert.match(chart, /\bbuildHemicycleDots\b/, "usa buildHemicycleDots");
  assert.match(chart, /<circle\b/, "dibuja elementos <circle> SVG");
  assert.match(chart, /\bcomputeMajorityGuide\b/, "calcula la guía del hemiciclo");
  assert.match(
    chart,
    /\bselectTerritorySeatChartMode\b/,
    "el donut resuelve el modo con selectTerritorySeatChartMode",
  );
  assert.doesNotMatch(
    chart,
    /computeDonutMajorityGuide|DONUT_VIEWBOX/,
    "el donut ya no calcula la guía radial de mayoría",
  );
  assert.doesNotMatch(
    chart,
    /viewBox=["']0 0 200 200["']/,
    "sin el overlay SVG 200x200 de la línea divisoria",
  );

  const lines = chart.match(/<line\b/g) ?? [];
  assert.equal(
    lines.length,
    1,
    "solo queda la guía discontinua del hemiciclo nacional",
  );
  const dotsIndex = chart.search(/layout\.dots\.map/);
  const lineIndex = chart.search(/<line\b/);
  assert.ok(dotsIndex !== -1, "dibuja los puntos de escaño");
  assert.ok(
    lineIndex > dotsIndex,
    "la única <line> pertenece a la rama circles",
  );
  assert.match(
    chart.slice(Math.max(0, lineIndex - 800), lineIndex + 800),
    /majorityGuide/,
    "la línea usa la guía del hemiciclo",
  );

  assert.match(chart, /Mayoría absoluta/, "conserva el badge de mayoría");
  assert.match(chart, /["']escaños["']/, "conserva el contador total central");
  assert.match(chart, /@\/components\/ui\/chart/, "usa ChartContainer");
  assert.match(chart, /\bChartContainer\b/, "envuelve el gráfico");
  assert.match(chart, /\bPieChart\b/, "dibuja el donut con PieChart");
  assert.match(chart, /startAngle=\{90\}/, "el donut completo empieza a las 12");
  assert.match(chart, /endAngle=\{-270\}/, "el donut completo cierra los 360°");
  assert.match(chart, /["']empty["']/, "estado vacío para 0 escaños");
  assert.doesNotMatch(
    chart,
    /(?<![\w.])176(?![\w.])/,
    "no hardcodea 176 (usa el umbral calculado)",
  );
  assert.doesNotMatch(chart, SQL_PATTERN, "no contiene SQL");
  assert.doesNotMatch(chart, PG_IMPORT, "no importa pg");
  assert.doesNotMatch(chart, /\bNEXT_PUBLIC_DATABASE_URL\b/, "no expone la URL");
  assert.doesNotMatch(chart, /["']use server["']/, "no define Server Actions");
});

// R5, R14, R17: the shared ResultsTable uses the shadcn Table, scoped headers,
// the em-dash fallback and an informative empty state; seatless candidatures
// fold into the <details> «Otras candidaturas».
test("results-table: shadcn Table, scoped headers, em-dash fallback and empty state", () => {
  const path = "components/results-table.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const table = read(path);
  assert.match(table, /@\/components\/ui\/table/, "usa el Table de shadcn/ui");
  assert.match(table, /\bTable\b/, "renderiza Table");
  assert.match(table, /—/, 'fallback "—" para escaños/porcentajes nulos');
  assert.match(table, /PARTY_FALLBACK_COLOR|#94a3b8/, "color de partido con fallback");
  assert.match(table, /partyColor/, "usa partyColor de gold");

  const heads = (table.match(/<TableHead\b/g) ?? []).length;
  const scopes = (table.match(/scope=["']col["']/g) ?? []).length;
  assert.ok(heads > 0, "la tabla declara cabeceras");
  assert.equal(scopes, heads, 'todas las cabeceras declaran scope="col"');

  assert.match(
    table,
    /\.length\s*===?\s*0|!\s*[\w.]+\.length|["']empty["']/,
    "estado vacío sin filas",
  );
  assert.doesNotMatch(table, /["']use client["']/, "es un Server Component");
  assert.doesNotMatch(table, SQL_PATTERN, "no contiene SQL");
  assert.doesNotMatch(table, PG_IMPORT, "no importa pg");
  assert.doesNotMatch(table, /\bNEXT_PUBLIC_DATABASE_URL\b/, "no expone la URL");
  assert.doesNotMatch(table, /["']use server["']/, "no define Server Actions");
});

// R14: the table's mini bars keep the adaptive 0-50% scale. The domain is
// computed from the complete standings and each bar width comes from
// `computeVoteBarWidthPct`, never from `pct` drawn against 100.
test("results-table: mini bars use the adaptive 0-50% scale", () => {
  const path = "components/results-table.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const table = read(path);
  assert.match(
    table,
    /\bcomputeVoteBarDomainMax\b/,
    "importa y usa computeVoteBarDomainMax",
  );
  assert.match(
    table,
    /\bcomputeVoteBarWidthPct\b/,
    "importa y usa computeVoteBarWidthPct",
  );
  assert.match(
    table,
    /\bcomputeVoteBarDomainMax\s*\(\s*standings\s*\)/,
    "calcula el dominio con las standings completas de la tabla",
  );
  assert.match(
    table,
    /\bcomputeVoteBarWidthPct\s*\([^)]*\bdomainMax\b\s*\)/,
    "el ancho de la barra usa el helper y el dominio",
  );
  assert.match(
    table,
    /width:\s*`\$\{computeVoteBarWidthPct\(/,
    "el style width se deriva de computeVoteBarWidthPct",
  );
  assert.doesNotMatch(
    table,
    /Math\.min\(\s*100\s*,\s*Math\.max\(\s*0\s*,\s*pct\s*\)\s*\)/,
    "no calcula el ancho directamente sobre pct/100",
  );
  assert.doesNotMatch(
    table,
    /width:\s*`\$\{pct\}%`/,
    "no pinta el pct crudo como ancho",
  );
});

// R16, R18: the 404 page is styled inside the common layout and offers the
// routes that exist, without reaching the data layer.
test("not-found page: Stitch 404 with links to / and /elecciones", () => {
  const notFound = read("app/not-found.tsx");
  assert.match(notFound, /404|no encontrada/i, "es una página 404");
  assert.match(notFound, /href=["']\/["']/, "enlaza a /");
  assert.match(notFound, /["']\/elecciones["']/, "enlaza a /elecciones");
  assert.doesNotMatch(notFound, /<main\b/, "vive dentro del <main> de AppShell");
  assert.doesNotMatch(notFound, SQL_PATTERN, "no contiene SQL");
  assert.doesNotMatch(notFound, PG_IMPORT, "no importa pg");
  assert.doesNotMatch(notFound, /\bNEXT_PUBLIC_DATABASE_URL\b/, "no expone la URL");
  assert.doesNotMatch(notFound, /["']use server["']/, "no define Server Actions");
});

// R12, R18: every file added by the detail/territory slices lives outside
// app/api/ and keeps the BFF boundary clean.
test("BFF boundary: detail page, shared components and 404 stay outside the data layer", () => {
  for (const file of [
    "app/elecciones/[id]/page.tsx",
    "app/elecciones/[id]/ccaa/[code]/page.tsx",
    "app/elecciones/[id]/provincia/[code]/page.tsx",
    "app/not-found.tsx",
    "components/scope-header.tsx",
    "components/scope-summary-card.tsx",
    "components/seat-chart.tsx",
    "components/results-table.tsx",
    "components/election-scope-view.tsx",
    "components/territory-list.tsx",
  ]) {
    assert.ok(existsSync(join(root, file)), `falta ${file}`);
    const source = read(file);
    assert.doesNotMatch(source, SQL_PATTERN, `${file} contiene SQL`);
    assert.doesNotMatch(source, PG_IMPORT, `${file} importa pg`);
    assert.doesNotMatch(
      source,
      /\bNEXT_PUBLIC_DATABASE_URL\b/,
      `${file} expone la URL`,
    );
    assert.doesNotMatch(source, /["']use server["']/, `${file} define Server Actions`);
  }
});

// ---------------------------------------------------------------------------
// Design audit correction (progress/design_audit_web_elections.md): structural
// assertions for the approved mobile, hierarchy and style-house fixes. These
// tests only pin the visible contract (column visibility, unique titles, no
// duplicated data, no forbidden classes); the implementer chooses the rest.
// ---------------------------------------------------------------------------

// Audit 1 + 5: on <640px the index date column collapses and the date moves
// under the election name; the detail table hides the votes column and the
// proportional % bar, keeping the percentage text.
test("mobile tables: secondary columns collapse and the index date moves under the name", () => {
  const index = read("app/elecciones/page.tsx");
  const fechaHead =
    /<TableHead\b[^>]*>\s*Fecha\s*<\/TableHead>/.exec(index)?.[0] ?? "";
  assert.match(fechaHead, /\bhidden\b/, "la columna Fecha se oculta en móvil");
  assert.match(fechaHead, /\bsm:table-cell\b/, "la columna Fecha reaparece desde sm");

  const firstCell =
    /<TableCell\b[^>]*>([\s\S]*?)<\/TableCell>/.exec(index)?.[1] ?? "";
  assert.match(
    firstCell,
    /\bformatDate\s*\(/,
    "la fecha se muestra bajo el nombre en móvil",
  );

  const table = read("components/results-table.tsx");
  const votosHead =
    /<TableHead\b[^>]*>\s*Votos\s*<\/TableHead>/.exec(table)?.[0] ?? "";
  assert.match(votosHead, /\bhidden\b/, "la columna Votos se oculta en móvil");
  assert.match(votosHead, /\bsm:table-cell\b/, "la columna Votos reaparece desde sm");

  const pctBar =
    /<span\b[^>]*\bh-1\.5\b[^>]*>/.exec(table)?.[0] ?? "";
  assert.match(pctBar, /\bhidden\b/, "la mini-barra de % se oculta en móvil");
  assert.match(pctBar, /\bsm:/, "la mini-barra de % reaparece desde sm");
});

// Audit 2 (compact ficha): the shared ScopeSummaryCard owns the single Card with
// a 2-column dt/dd grid, while the national page keeps the eight turnout
// metrics as its summary input.
test("scope-summary-card: single card with the compact 2-column dl", () => {
  const path = "components/scope-summary-card.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const card = read(path);

  assert.equal(
    (card.match(/<Card\b/g) ?? []).length,
    1,
    "una sola Card de resumen en ScopeSummaryCard",
  );
  const dlBlock = /<dl\b[\s\S]*?<\/dl>/.exec(card)?.[0] ?? "";
  assert.ok(dlBlock, "las métricas viven en un <dl>");
  const dlTag = /<dl\b[^>]*>/.exec(dlBlock)?.[0] ?? "";
  assert.match(
    dlTag,
    /(?:^|["'\s])grid-cols-2(?:["'\s])/,
    "el <dl> de métricas es 2 columnas",
  );
  assert.match(dlBlock, /<dt\b/, "cada métrica tiene su <dt>");
  assert.match(dlBlock, /<dd\b/, "cada métrica tiene su valor en <dd>");
  assert.match(card, /\bmetrics\b/, "recibe las métricas");
  assert.match(card, /tabular-nums/, "cifras con tabular-nums");
  assert.doesNotMatch(card, /["']use client["']/, "es un Server Component");
  assert.doesNotMatch(card, /["']use server["']/, "no define Server Actions");
  assert.doesNotMatch(card, SQL_PATTERN, "no contiene SQL");
  assert.doesNotMatch(card, PG_IMPORT, "no importa pg");
});

// R1, R17: the national page reuses the shared helper instead of duplicating
// the eight metrics inline (the labels themselves live in lib/territory.ts).
test("election detail: reuses buildTurnoutSummaryMetrics for the eight metrics", () => {
  const page = read("app/elecciones/[id]/page.tsx");
  assert.match(
    page,
    /\bbuildTurnoutSummaryMetrics\s*\(/,
    "usa el helper compartido de las 8 métricas",
  );
  for (const label of [
    "Censo",
    "Votantes",
    "Participación",
    "Abstención",
    "Votos válidos",
    "Votos a candidaturas",
    "Votos en blanco",
    "Votos nulos",
  ]) {
    assert.doesNotMatch(
      page,
      new RegExp(`label:\\s*["']${label}["']`),
      `no duplica la métrica «${label}» inline`,
    );
  }
  assert.match(page, /\bsummaryMetrics\b/, "pasa las métricas a la ficha compartida");
  assert.match(page, /tabular-nums/, "cifras con tabular-nums");
});

// Desktop space: ElectionScopeView owns the 12-column row (lg-only) with the
// seat chart in 8 columns and the summary card in 4.
test("election-scope-view: 12-column row with the seat chart and summary card", () => {
  const path = "components/election-scope-view.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const view = read(path);

  assert.match(view, /<ScopeHeader\b/, "compone ScopeHeader");
  assert.match(view, /<SeatChart\b/, "monta el gráfico de escaños");
  assert.match(view, /<ScopeSummaryCard\b/, "monta la tarjeta resumen");
  assert.match(view, /<ResultsTable\b/, "monta la tabla de resultados");
  assert.match(view, /\blg:grid-cols-12\b/, "rejilla de 12 columnas en escritorio");
  assert.doesNotMatch(
    view,
    /(?:^|["'\s])grid-cols-12(?:["'\s])/,
    "la rejilla de 12 columnas no se aplica en móvil",
  );
  assert.match(
    view,
    /<div\b[^>]*\blg:col-span-8\b[^>]*>[\s\S]{0,240}<SeatChart\b/,
    "el gráfico ocupa 8 columnas",
  );
  assert.match(
    view,
    /<div\b[^>]*\blg:col-span-4\b[^>]*>[\s\S]{0,240}<ScopeSummaryCard\b/,
    "la tarjeta resumen ocupa 4 columnas",
  );
  assert.match(view, /\{children\}/, "reserva el slot para el listado territorial");
  assert.match(view, /\bseatChartVariant\b/, "recibe la variante del gráfico");
  assert.match(view, /\bsummaryMetrics\b/, "recibe las métricas del resumen");
  assert.match(view, /\bresultsTitle\b/, "recibe el título de resultados");
  assert.match(view, /<h2\b/, "la sección de resultados lleva su h2");
  assert.doesNotMatch(view, /["']use client["']/, "es un Server Component");
  assert.doesNotMatch(view, /["']use server["']/, "no define Server Actions");
  assert.doesNotMatch(view, SQL_PATTERN, "no contiene SQL");
  assert.doesNotMatch(view, PG_IMPORT, "no importa pg");
});

// Desktop space: the results table spans the full width below the chart/summary
// row; the bar chart is gone.
test("election-scope-view: results table spans the full width below the grid", () => {
  const view = read("components/election-scope-view.tsx");
  const chartIndex = view.indexOf("<SeatChart");
  const tableIndex = view.indexOf("<ResultsTable");
  assert.ok(chartIndex > 0, "monta el gráfico de escaños");
  assert.ok(tableIndex > chartIndex, "la tabla queda debajo del gráfico y la ficha");
  assert.doesNotMatch(
    view.slice(Math.max(0, tableIndex - 400), tableIndex),
    /\bcol-span-(?:[1-9]|1[01])\b/,
    "la tabla no se reparte en una columna parcial",
  );
  assert.doesNotMatch(
    view,
    /national-results-chart|NationalResultsChart|NationalResultsBarChart/,
    "no monta el gráfico de barras",
  );
});

// Audit 3: only the table keeps the "Resultados nacionales" title; the removed
// bar chart no longer adds a second chart heading.
test("election detail: unique 'Resultados nacionales' without the bar chart", () => {
  const page = read("app/elecciones/[id]/page.tsx");
  assert.equal(
    (page.match(/Resultados nacionales/g) ?? []).length,
    1,
    "un único «Resultados nacionales» en la ficha",
  );
  assert.match(page, /Resultados nacionales/, "el h2 de la tabla conserva el título");
  assert.doesNotMatch(
    page,
    /Votos por candidatura|NationalResultsBarChart|NationalResultsChart/,
    "la ficha ya no titula ni monta el gráfico de barras",
  );
});

// Audit 4: when the election name is null the index already falls back to the
// type, so the type badge must be conditional (or removed) to avoid repeating it.
test("elecciones page: no duplicated type badge when electionName is null", () => {
  const page = read("app/elecciones/page.tsx");
  const badgeIndex = page.search(/<Badge\b/);
  if (badgeIndex !== -1) {
    const before = page.slice(Math.max(0, badgeIndex - 300), badgeIndex);
    const guarded =
      /\belectionName\b[\s\S]{0,160}(?:&&|(?<!\?)\?(?!\?)|!==?\s*(?:null|undefined))/.test(
        before,
      ) || /Boolean\s*\(\s*[\w.]*electionName\s*\)/.test(before);
    assert.ok(
      guarded,
      "el badge de tipo solo se pinta cuando hay un nombre propio",
    );
  }
});

// Audit 5 + 9: the home table keeps only seat-holding candidatures through
// splitSeatlessParties (selectVoteBarParties duplicated it and is gone), and the
// "Última elección" eyebrow moves into the subtitle instead of sitting in a
// badge above the h1.
test("home page: seat-only results and no 'Última elección' eyebrow", () => {
  const page = read("app/page.tsx");
  assert.match(page, /@\/lib\/hemicycle\.ts/, "importa la geometría de hemicycle");
  assert.match(page, /\bsplitSeatlessParties\b/, "usa splitSeatlessParties");
  assert.match(
    page,
    /\bsplitSeatlessParties\s*\(\s*standings\s*\)/,
    "aplica splitSeatlessParties a los resultados",
  );
  assert.match(page, /\bwithSeats\b/, "pinta las candidaturas con escaño");
  assert.doesNotMatch(
    page,
    /\bselectVoteBarParties\b/,
    "la portada no usa la selección por escaños duplicada",
  );
  assert.doesNotMatch(
    read("lib/hemicycle.ts"),
    /\bselectVoteBarParties\b/,
    "lib/hemicycle.ts ya no exporta selectVoteBarParties",
  );
  assert.doesNotMatch(
    page,
    /<Badge\b[^>]*>\s*Última elección/,
    "«Última elección» ya no es un badge sobre el h1",
  );
  const eyebrowIndex = page.indexOf("Última elección");
  assert.ok(eyebrowIndex !== -1, "«Última elección» pasa al subtítulo, no se borra");
  assert.ok(
    eyebrowIndex > page.indexOf("</h1>"),
    "«Última elección» aparece después del h1 (subtítulo)",
  );
});

// Audit 7: the sidebar subtitle duplicated the footer at 2.12:1 contrast; the
// `text-sidebar-foreground/60` (or any opacity variant) must not come back.
test("app-shell: sidebar subtitle has no 60% opacity contrast", () => {
  const shell = read("components/app-shell.tsx");
  assert.doesNotMatch(
    shell,
    /text-sidebar-foreground\/\d+/,
    "sin opacidad sobre sidebar-foreground (contraste insuficiente)",
  );
});

// Audit 11: the 404 micro-label with uppercase + tracking-widest is forbidden.
test("not-found page: no uppercase tracking-widest micro-label", () => {
  const notFound = read("app/not-found.tsx");
  assert.doesNotMatch(notFound, /\buppercase\b/, "sin micro-label en mayúsculas");
  assert.doesNotMatch(notFound, /\btracking-widest\b/, "sin tracking-widest");
});

// Audit 10: cards separate by tone, not by a resting shadow.
test("card: no resting shadow", () => {
  const card = read("components/ui/card.tsx");
  assert.doesNotMatch(card, /\bshadow-sm\b/, "la tarjeta no lleva sombra en reposo");
});

// Audit 10: use the viewport-stable svh unit and name the button transition.
test("app-shell and button: svh viewport and named transitions", () => {
  const shell = read("components/app-shell.tsx");
  assert.doesNotMatch(shell, /\bmin-h-screen\b/, "sin min-h-screen");
  assert.match(shell, /\bmin-h-svh\b/, "usa min-h-svh");

  const button = read("components/ui/button.tsx");
  assert.doesNotMatch(button, /\btransition-all\b/, "sin transition-all");
  assert.match(
    button,
    /\btransition-(?:colors|opacity|transform|\[[^\]]+\])/,
    "transición de propiedades nombradas",
  );
});

// Audit 13: every table header cell declares scope="col" (the spacer may be
// removed or scoped too; the count must match the rendered TableHead usages).
test("tables: every table header declares scope='col'", () => {
  for (const file of [
    "app/elecciones/page.tsx",
    "components/results-table.tsx",
    "components/territory-list.tsx",
  ]) {
    const source = read(file);
    const heads = (source.match(/<TableHead\b/g) ?? []).length;
    const scopes = (source.match(/scope=["']col["']/g) ?? []).length;
    assert.ok(heads > 0, `${file} tiene cabeceras de tabla`);
    assert.equal(scopes, heads, `${file}: todas las th declaran scope="col"`);
  }
});

// Audit 14: the mobile drawer trigger is a real 44x44 target.
test("site-nav: the 'Abrir menú' trigger is at least 44x44", () => {
  const nav = read("components/site-nav.tsx");
  const trigger = /<SheetTrigger\b[\s\S]*?<\/SheetTrigger>/.exec(nav)?.[0] ?? "";
  assert.match(trigger, /Abrir menú/, "el disparador del menú móvil");
  const fortyFour =
    /\bsize-11\b/.test(trigger) ||
    (/\bh-11\b/.test(trigger) && /\bw-11\b/.test(trigger));
  assert.ok(fortyFour, "objetivo táctil ≥44×44 (size-11 o h-11 w-11)");
});

// Audit 6 (R8): the circles' dashed majority guide must be painted after the
// seat dots so it is visible on top of them; badge, counter and legend stay.
test("seat-chart: the circles majority guide paints above the seat dots", () => {
  const path = "components/seat-chart.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const chart = read(path);
  const dots = chart.search(/layout\.dots\.map/);
  const line = chart.search(/<line\b/);
  assert.ok(dots !== -1, "dibuja los puntos de escaño");
  assert.ok(line !== -1, "dibuja la guía de mayoría");
  assert.ok(
    line > dots,
    "la guía se renderiza después (encima) del arco de puntos",
  );
  assert.match(chart, /Mayoría absoluta/, "conserva el badge de mayoría");
  assert.match(chart, /["']escaños["']/, "conserva el contador central");
});

// ---------------------------------------------------------------------------
// Reviewer follow-up (progress/review_web_elections.md §"Observaciones
// menores"): the four non-blocking observations the user asked to close.
// ---------------------------------------------------------------------------

// Audit 4 (R5, R9): ScopeHeader renders the h1 from `title`, so the type is
// shown once; no badge sits above the h1, and the breadcrumb is announced.
test("scope-header: h1 from title, breadcrumb nav and no badge above the h1", () => {
  const path = "components/scope-header.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const header = read(path);

  assert.match(header, /<h1\b/, "declara el h1");
  assert.match(header, /\{title\}/, "el h1 usa el título recibido");
  const h1Index = header.indexOf("<h1");
  const badgeIndex = header.indexOf("<Badge");
  assert.ok(h1Index !== -1, "existe el h1");
  assert.ok(
    badgeIndex === -1 || badgeIndex > h1Index,
    "no hay badge de tipo sobre el h1",
  );

  assert.match(header, /<nav\b[^>]*aria-label=["']Ruta de navegación["']/);
  assert.match(header, /<ol\b/, "el breadcrumb usa una lista ordenada");
  assert.match(header, /aria-current=["']page["']/, "marca el ámbito actual");
  assert.match(header, /breadcrumbs\??\s*:/, "acepta breadcrumbs opcionales");
  assert.match(header, /ChevronRight|aria-hidden/, "separadores decorativos");
  assert.match(header, /backHref\??\s*:/, "acepta el botón de vuelta opcional");
  assert.match(header, /backLabel\??\s*:/, "etiqueta del botón de vuelta");
  assert.match(header, /\{subtitle\}/, "renderiza el subtítulo");
  assert.match(header, /\bbadges\b/, "renderiza la fila de badges");
  assert.match(header, /tabular-nums/, "cifras con tabular-nums");
  assert.doesNotMatch(header, /["']use client["']/, "es un Server Component");
  assert.doesNotMatch(header, /["']use server["']/, "no define Server Actions");
  assert.doesNotMatch(header, SQL_PATTERN, "no contiene SQL");
  assert.doesNotMatch(header, PG_IMPORT, "no importa pg");
});

// Audit 6 (R8): the circles guide is drawn outside the dots map (so it reads as
// a threshold, not a seam) and labels the computed threshold, never 176.
test("seat-chart: the circles guide sits outside the dots and labels its threshold", () => {
  const path = "components/seat-chart.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const chart = read(path);
  const dotsStart = chart.indexOf("layout.dots.map");
  const lineStart = chart.indexOf("<line", dotsStart);
  assert.ok(dotsStart !== -1, "dibuja los puntos de escaño");
  assert.ok(lineStart !== -1, "dibuja la guía de mayoría tras los puntos");
  const dotsEnd = chart.indexOf("))}", dotsStart);
  assert.ok(dotsEnd !== -1, "cierra el mapa de círculos");
  assert.ok(
    lineStart > dotsEnd,
    "la guía queda fuera del mapa de círculos",
  );
  assert.match(
    chart.slice(lineStart),
    /\bmajorityThreshold\b/,
    "rotula el umbral calculado junto a la guía",
  );
  assert.doesNotMatch(
    chart,
    /(?<![\w.])176(?![\w.])/,
    "no hardcodea 176 (usa el umbral calculado)",
  );
});

// Audit 5 (R14): the results table keeps seat holders visible and folds the
// remaining candidatures into a native accessible disclosure with the count.
test("results-table: seatless candidatures fold into 'Otras candidaturas'", () => {
  const path = "components/results-table.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const table = read(path);
  assert.match(
    table,
    /\bsplitSeatlessParties\b/,
    "separa candidaturas con y sin escaño",
  );
  assert.match(table, /\bwithSeats\b/, "pinta siempre las que tienen escaño");
  assert.match(table, /\bseatless\b/, "agrupa las que no tienen escaño");

  const details = table.indexOf("<details");
  assert.ok(details !== -1, "usa un desplegable nativo <details>");
  assert.match(table, /<summary\b/, "el desplegable declara <summary>");
  const withSeatsRows = table.indexOf("withSeats.map");
  assert.ok(
    withSeatsRows !== -1 && withSeatsRows < details,
    "las filas con escaño quedan fuera y antes del desplegable",
  );

  const summary = /<summary\b[\s\S]*?<\/summary>/.exec(table)?.[0] ?? "";
  assert.match(
    summary,
    /Otras candidaturas/,
    "el resumen se titula «Otras candidaturas»",
  );
  assert.match(
    summary,
    /\.length/,
    "el resumen indica cuántas candidaturas agrupa",
  );
  assert.ok(
    table.indexOf("seatless.map") > details,
    "las filas sin escaño viven dentro del desplegable",
  );
});

// R14: the results tables keep the full standings and their seat grouping, and
// the removed bar chart selector no longer exists anywhere.
test("results tables keep every candidature and the detail page has no bar chart", () => {
  const table = read("components/results-table.tsx");
  assert.match(
    table,
    /\bsplitSeatlessParties\b/,
    "la tabla sigue agrupando por escaños",
  );
  assert.doesNotMatch(
    read("lib/hemicycle.ts"),
    /\bselectNationalBarParties\b/,
    "lib/hemicycle.ts ya no exporta selectNationalBarParties",
  );
  assert.doesNotMatch(
    read("app/elecciones/[id]/page.tsx"),
    /national-results-chart|NationalResultsBarChart|NationalResultsChart/,
    "el detalle no monta el gráfico de barras",
  );
  assert.match(
    read("app/page.tsx"),
    /\bsplitSeatlessParties\s*\(\s*standings\s*\)/,
    "la portada mantiene la agrupación por escaños para su tabla",
  );
});

// R7: every index row is clickable across its whole surface. Exactly one
// `/elecciones/${…}` link lives in the `elections.map`; its `<Link>` stretches
// over the `relative` `<TableRow>` with `after:absolute after:inset-0` (or
// explicit `absolute inset-0`). The trailing arrow is no longer a second link:
// it is a decorative `aria-hidden` icon. The row offers hover and focus
// feedback so the stretched target is discoverable.
test("elecciones page: each row is one stretched link with hover and focus feedback", () => {
  const page = read("app/elecciones/page.tsx");
  const mapStart = page.indexOf("elections.map(");
  assert.ok(mapStart !== -1, "renderiza las filas con elections.map");
  const mapEnd = page.indexOf("</TableBody>", mapStart);
  assert.ok(mapEnd !== -1, "el mapa de filas vive dentro del TableBody");
  const rows = page.slice(mapStart, mapEnd);

  assert.equal(
    (rows.match(/\/elecciones\/\$\{/g) ?? []).length,
    1,
    "un único href /elecciones/${…} por fila (no dos enlaces)",
  );
  assert.equal(
    (rows.match(/<Link\b/g) ?? []).length,
    1,
    "un único <Link> por fila",
  );

  const linkTag = /<Link\b[^>]*>/.exec(rows)?.[0] ?? "";
  assert.ok(linkTag, "la fila contiene el <Link>");
  const stretched =
    (/after:absolute/.test(linkTag) && /after:inset-0/.test(linkTag)) ||
    (/(?:^|["'\s])absolute(?:["'\s]|$)/.test(linkTag) &&
      /(?:^|["'\s])inset-0(?:["'\s]|$)/.test(linkTag));
  assert.ok(
    stretched,
    "el <Link> se estira sobre la fila (after:absolute after:inset-0)",
  );

  const rowTag = /<TableRow\b[^>]*>/.exec(rows)?.[0] ?? "";
  assert.ok(rowTag, "la fila declara un <TableRow>");
  assert.match(rowTag, /\brelative\b/, "el <TableRow> es el contenedor relative");

  assert.doesNotMatch(
    rows,
    /aria-label=[^>]*Ver/,
    "la flecha final ya no es un enlace «Ver …»",
  );
  assert.match(rows, /<ArrowRight\b/, "la flecha final se conserva como icono");
  assert.match(rows, /aria-hidden/, "la flecha es decorativa (aria-hidden)");

  assert.match(rowTag, /hover:/, "la fila responde al hover");
  assert.match(
    rows,
    /focus-(?:within|visible)/,
    "la fila o el enlace dan feedback de foco",
  );
});

// Observation 5 (R18, R24): shared DTOs live in lib/; no lib/ module may
// import from the BFF tree (app/api/), which would invert the dependency.
test("lib modules never import from app/api", () => {
  const libFiles = filesUnder("lib").filter((path) => /\.(ts|tsx)$/.test(path));
  assert.ok(libFiles.length > 0, "lib/ tiene módulos");

  const importSpecifier =
    /(?:from\s*|import\s*\(\s*|import\s+)["']([^"']+)["']/g;
  for (const file of libFiles) {
    const source = read(file);
    for (const match of source.matchAll(importSpecifier)) {
      assert.doesNotMatch(
        match[1],
        /(?:^|\/)app\/api(?:\/|$)/,
        `${file} importa ${match[1]} de app/api`,
      );
    }
  }
});

// Ponytail trim (R18, R24): shared DTOs have a single home in lib/dto.ts — no
// BFF module re-exports them — and the two dynamic handlers share one
// `loadElectionContext` helper instead of duplicating parseElectionId,
// parseSeatMethod and getElectionById twice.
test("BFF: DTOs are not re-exported and detail/series share loadElectionContext", () => {
  const gold = read("app/api/_lib/gold.ts");
  assert.doesNotMatch(
    gold,
    /export\s+type\s*\{[^}]*\bNational(?:Result|Seat)\b/,
    "gold.ts ya no re-exporta NationalResult/NationalSeat",
  );

  const elections = read("app/api/_lib/elections.ts");
  for (const dto of [
    "TurnoutBreakdownDto",
    "ElectionSummaryDto",
    "NationalPartyStandingDto",
  ]) {
    assert.doesNotMatch(
      elections,
      new RegExp(`export\\s+type\\s*\\{[^}]*\\b${dto}\\b`),
      `elections.ts ya no re-exporta ${dto}`,
    );
  }

  assert.match(
    elections,
    /(?:function|const)\s+loadElectionContext\b/,
    "declara el helper común loadElectionContext",
  );
  const calls = (source: string, name: string) =>
    (source.match(new RegExp(`\\b${name}\\s*\\(`, "g")) ?? []).length;
  for (const repeated of [
    "parseElectionId",
    "parseSeatMethod",
    "getElectionById",
  ]) {
    assert.equal(
      calls(elections, repeated),
      1,
      `el helper concentra ${repeated} (no se duplica en los dos handlers)`,
    );
  }
  assert.ok(
    calls(elections, "loadElectionContext") >= 2,
    "handleGetElectionDetail y handleGetElectionSeries llaman a loadElectionContext",
  );
});

// ---------------------------------------------------------------------------
// Feature 24 T1 amendment (2026-12-04) — shared components for the three scopes.
// ---------------------------------------------------------------------------

// R2, R3, R5, R6, R12: TerritoryList is the reusable Server Component that
// renders the linked CCAA/province list with shadcn Table, scoped headers,
// stretched row links and an empty state.
test("territory-list: Server Component table with linked rows, scoped headers and empty state", () => {
  const path = "components/territory-list.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const source = read(path);

  assert.doesNotMatch(source, /["']use client["']/, "es un Server Component");
  assert.doesNotMatch(source, /["']use server["']/, "no define Server Actions");
  assert.match(source, /@\/components\/ui\/table/, "usa el Table de shadcn/ui");
  for (const primitive of [
    "Table",
    "TableHeader",
    "TableBody",
    "TableRow",
    "TableHead",
    "TableCell",
  ]) {
    assert.match(source, new RegExp(`\\b${primitive}\\b`), `usa ${primitive}`);
  }

  const heads = (source.match(/<TableHead\b/g) ?? []).length;
  const scopes = (source.match(/scope=["']col["']/g) ?? []).length;
  assert.ok(heads > 0, "la tabla declara cabeceras");
  assert.equal(scopes, heads, 'todas las cabeceras declaran scope="col"');

  assert.match(source, /\btitle\b/, "recibe el título de la sección");
  assert.match(source, /\bdescription\b/, "recibe la descripción");
  assert.match(source, /\bareaColumnLabel\b/, "etiqueta la columna del ámbito");
  assert.match(source, /\bhrefForArea\b/, "recibe el constructor de enlaces");
  assert.match(source, /<Link\b/, "las filas son enlaces");
  assert.match(source, /after:absolute/, "el enlace se estira sobre la fila");
  assert.match(source, /after:inset-0/, "el enlace cubre toda la celda/fila");
  assert.match(source, /<ArrowRight\b/, "muestra la flecha final");
  assert.match(source, /aria-hidden/, "la flecha es decorativa");
  assert.match(source, /\bgetLeadingStanding\b/, "muestra la fuerza más votada");
  assert.match(source, /formatInteger/, "formatea los votos en es-ES");
  assert.match(source, /formatPercent/, "formatea el porcentaje con fallback —");
  assert.match(source, /Escaños/i, "muestra la columna de escaños");
  assert.match(source, /\bemptyMessage\b/, "recibe el mensaje de estado vacío");
  assert.match(
    source,
    /\.length\s*===?\s*0|!\s*[\w.]+\.length|["']empty["']/,
    "renderiza un estado vacío sin filas",
  );

  assert.doesNotMatch(source, SQL_PATTERN, "no contiene SQL");
  assert.doesNotMatch(source, PG_IMPORT, "no importa pg");
  assert.doesNotMatch(source, /\bNEXT_PUBLIC_DATABASE_URL\b/, "no expone la URL");
});

// R12, R17: the pure territory logic and the shared DTOs live in lib/, never as
// client modules and never importing the BFF tree.
test("lib/territory.ts and lib/dto.ts stay outside the BFF and the client", () => {
  for (const path of ["lib/territory.ts", "lib/dto.ts"]) {
    assert.ok(existsSync(join(root, path)), `falta ${path}`);
    const source = read(path);
    assert.doesNotMatch(source, /["']use client["']/, `${path} no puede ser cliente`);
    assert.doesNotMatch(source, /["']use server["']/, `${path} no define Server Actions`);
    assert.doesNotMatch(
      source,
      /(?:from\s*|import\s*\(\s*|import\s+)["'][^"']*app\/api(?:\/|["'])/,
      `${path} no puede importar app/api/`,
    );
    assert.doesNotMatch(source, SQL_PATTERN, `${path} contiene SQL`);
    assert.doesNotMatch(source, PG_IMPORT, `${path} importa pg`);
    assert.doesNotMatch(
      source,
      /\bNEXT_PUBLIC_DATABASE_URL\b/,
      `${path} expone la URL`,
    );
  }
});

// R9, R17: dropping the donut radial line leaves the orphan helpers unused, so
// lib/hemicycle.ts removes them and keeps only the shared territory mode and
// the national hemicycle guide.
test("lib/hemicycle.ts drops the orphan donut guide helpers", () => {
  const path = "lib/hemicycle.ts";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const source = read(path);

  for (const orphan of [
    "DONUT_VIEWBOX",
    "DonutMajorityGuide",
    "computeDonutMajorityAngle",
    "computeDonutMajorityGuide",
  ]) {
    assert.doesNotMatch(
      source,
      new RegExp(`\\b${orphan}\\b`),
      `retira ${orphan}`,
    );
  }
  assert.match(source, /\bselectTerritorySeatChartMode\b/);
  assert.match(source, /\bcomputeMajorityThreshold\b/);
  assert.match(source, /\bcomputeMajorityGuide\b/);
});

// ---------------------------------------------------------------------------
// Feature 24 amendment (2026-12-04) — legacy components and shared table/home.
// ---------------------------------------------------------------------------

// R8, R9, R10, R17: SeatChart accepts optional title/emptyMessage and uses a
// zero padding angle when a single party holds the only seat (Ceuta/Melilla).
test("seat-chart: optional title/emptyMessage and single-party-safe paddingAngle", () => {
  const path = "components/seat-chart.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const chart = read(path);

  assert.match(chart, /title\??\s*:\s*string/, "acepta title opcional");
  assert.match(
    chart,
    /emptyMessage\??\s*:\s*string/,
    "acepta emptyMessage opcional",
  );
  assert.match(chart, /title\s*=\s*["'][^"']+["']/, "title por defecto");
  assert.match(chart, /emptyMessage\s*=\s*["'][^"']+["']/, "emptyMessage por defecto");
  assert.match(chart, /\{title\}/, "pinta el title recibido");
  assert.match(chart, /\{emptyMessage\}/, "pinta el emptyMessage recibido");
  assert.match(
    chart,
    /paddingAngle=\{\s*donutData\.length\s*>\s*1\s*\?\s*2\s*:\s*0\s*\}/,
    "paddingAngle seguro con un único partido",
  );
});

// R5, R10, R17: ResultsTable accepts an optional emptyMessage for the national,
// community and province reuse.
test("results-table: accepts an optional emptyMessage", () => {
  const path = "components/results-table.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const table = read(path);

  assert.match(
    table,
    /emptyMessage\??\s*:\s*string/,
    "acepta emptyMessage opcional",
  );
  assert.match(
    table,
    /emptyMessage\s*=\s*["'][^"']+["']/,
    "emptyMessage por defecto",
  );
  assert.match(table, /\{emptyMessage\}/, "pinta el emptyMessage recibido");
});

// R17: the replaced components are deleted, not kept as passive wrappers.
test("legacy components are gone: seat-hemicycle, national-results-table and territory-breakdown", () => {
  for (const path of [
    "components/seat-hemicycle.tsx",
    "components/national-results-table.tsx",
    "components/territory-breakdown.tsx",
  ]) {
    assert.equal(existsSync(join(root, path)), false, `${path} debe eliminarse`);
  }
});

// R2, R5: the home page mounts the shared ResultsTable, not the removed
// NationalResultsTable.
test("home page: mounts the shared ResultsTable", () => {
  const page = read("app/page.tsx");
  assert.match(page, /@\/components\/results-table/, "importa ResultsTable");
  assert.match(page, /<ResultsTable\b/, "monta ResultsTable");
  assert.doesNotMatch(
    page,
    /@\/components\/national-results-table|NationalResultsTable/,
    "no usa el componente retirado",
  );
});

// ---------------------------------------------------------------------------
// Feature 24 T3 amendment (2026-12-04) — independent CCAA and province pages
// with linked breadcrumbs, INE validation and 404 before touching the database.
// ---------------------------------------------------------------------------

// R4, R5, R7, R9, R10, R17: /elecciones/[id]/ccaa/[code] is a dynamic Server
// Component that validates the election id and the community INE code before
// querying, 404s on missing election/community and composes the shared fiche
// with the full donut and the linked «Provincias de …» list.
test("community page: force-dynamic Server Component with INE validation, 404 and donut fiche", () => {
  const path = "app/elecciones/[id]/ccaa/[code]/page.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const page = read(path);

  assert.match(
    page,
    /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/,
    "declara force-dynamic",
  );
  assert.doesNotMatch(page, /["']use client["']/, "es un Server Component");
  assert.doesNotMatch(page, /<main\b/, "vive dentro del <main> de AppShell");
  assert.doesNotMatch(page, /["']use server["']/, "no declara Server Actions");
  assert.match(
    page,
    /await\s+[\w.]*params\b/,
    "espera los params asíncronos de Next 16",
  );

  assert.match(page, /next\/navigation/, "importa notFound de next/navigation");
  assert.match(page, /\bparseElectionId\b/, "valida el id con parseElectionId");
  assert.match(
    page,
    /\bparseCommunityIneCode\b/,
    "valida el código con parseCommunityIneCode",
  );
  assert.doesNotMatch(
    page,
    /\bparseProvinceIneCode\b/,
    "la CCAA no usa el validador provincial",
  );
  assert.match(page, /\bnotFound\s*\(/, "invoca notFound() para responder 404");
  assert.ok(
    page.indexOf("parseElectionId") < page.indexOf("getElectionById"),
    "valida el id antes de consultar la BD",
  );
  assert.ok(
    page.indexOf("parseCommunityIneCode") < page.indexOf("getElectionById"),
    "valida el código INE antes de consultar la BD",
  );
  assert.ok(
    page.indexOf("notFound(") < page.indexOf("getElectionById"),
    "responde 404 por entradas inválidas antes de consultar la BD",
  );
  assert.ok(
    page.lastIndexOf("notFound(") > page.indexOf("getCommunityResults("),
    "responde 404 si la CCAA no tiene resultados en la elección",
  );

  for (const service of [
    "getElectionById",
    "getCommunityResults",
    "getCommunitySeats",
    "getCommunityTurnout",
    "getProvinceResultsByCommunity",
    "getProvinceSeatsByCommunity",
  ]) {
    assert.match(page, new RegExp(`\\b${service}\\b`), `consulta ${service}`);
  }

  assert.match(
    page,
    /@\/components\/election-scope-view/,
    "importa ElectionScopeView",
  );
  assert.match(page, /<ElectionScopeView\b/, "monta la ficha compartida");
  assert.match(
    page,
    /seatChartVariant=["']donut["']/,
    "la CCAA usa el donut completo de 360°",
  );
  assert.match(page, /@\/components\/territory-list/, "importa TerritoryList");
  assert.match(page, /<TerritoryList\b/, "monta el listado de provincias");
  assert.match(page, /Provincias de/, "titula «Provincias de <CCAA>»");
  assert.match(
    page,
    /\bbuildProvinceHref\s*\(/,
    "enlaza cada provincia con buildProvinceHref",
  );
  assert.match(page, /\bhrefForArea\b/, "delega el enlace en TerritoryList");

  assert.match(page, /@\/lib\/territory\.ts/, "usa la lógica territorial");
  assert.match(
    page,
    /(?:groupCommunityStandings|findSelectedArea)/,
    "selecciona el área de la comunidad",
  );
  assert.match(page, /\bgroupProvinceStandings\b/, "agrupa las provincias");
  assert.match(
    page,
    /\bbuildTurnoutSummaryMetrics\s*\(/,
    "usa el helper compartido de las 8 métricas",
  );
  assert.match(
    page,
    /Participación/,
    "muestra el badge de participación de la CCAA",
  );
  assert.doesNotMatch(
    page,
    /\bbuild(?:Community|Province)SummaryMetrics\b/,
    "sin los builders de resumen retirados",
  );
  assert.match(page, /\bsummaryMetrics\b/, "pasa las métricas a la ficha");
  assert.match(page, /\bbreadcrumbs\b/, "pasa los breadcrumbs enlazados");
  assert.match(
    page,
    /["']\/elecciones["']/,
    "el breadcrumb enlaza a /elecciones",
  );
  assert.match(
    page,
    /\/elecciones\/\$\{electionId\}/,
    "el breadcrumb enlaza a la elección",
  );
  assert.match(
    page,
    /\bformatElectionBreadcrumbLabel\b/,
    "etiqueta la elección con el helper de breadcrumbs",
  );
  assert.doesNotMatch(page, /\?ccaa=/, "sin el parámetro retirado");
  assert.doesNotMatch(
    page,
    /@\/components\/(?:seat-hemicycle|national-results-table|territory-breakdown)/,
    "no importa los componentes retirados",
  );
});

// R6, R7, R9, R10, R17: /elecciones/[id]/provincia/[code] is a dynamic Server
// Component that validates the election id and the province INE code before
// querying, 404s on missing election/province, composes the shared fiche with
// the full donut and links the breadcrumb and back button to its community.
test("province page: force-dynamic Server Component with INE validation, 404, breadcrumbs and donut", () => {
  const path = "app/elecciones/[id]/provincia/[code]/page.tsx";
  assert.ok(existsSync(join(root, path)), `falta ${path}`);
  const page = read(path);

  assert.match(
    page,
    /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/,
    "declara force-dynamic",
  );
  assert.doesNotMatch(page, /["']use client["']/, "es un Server Component");
  assert.doesNotMatch(page, /<main\b/, "vive dentro del <main> de AppShell");
  assert.doesNotMatch(page, /["']use server["']/, "no declara Server Actions");
  assert.match(
    page,
    /await\s+[\w.]*params\b/,
    "espera los params asíncronos de Next 16",
  );

  assert.match(page, /next\/navigation/, "importa notFound de next/navigation");
  assert.match(page, /\bparseElectionId\b/, "valida el id con parseElectionId");
  assert.match(
    page,
    /\bparseProvinceIneCode\b/,
    "valida el código con parseProvinceIneCode",
  );
  assert.doesNotMatch(
    page,
    /\bparseCommunityIneCode\b/,
    "la provincia no usa el validador de CCAA",
  );
  assert.match(page, /\bnotFound\s*\(/, "invoca notFound() para responder 404");
  assert.ok(
    page.indexOf("parseElectionId") < page.indexOf("getElectionById"),
    "valida el id antes de consultar la BD",
  );
  assert.ok(
    page.indexOf("parseProvinceIneCode") < page.indexOf("getElectionById"),
    "valida el código INE antes de consultar la BD",
  );
  assert.ok(
    page.indexOf("notFound(") < page.indexOf("getElectionById"),
    "responde 404 por entradas inválidas antes de consultar la BD",
  );
  assert.ok(
    page.lastIndexOf("notFound(") > page.indexOf("getProvinceResultsByCode("),
    "responde 404 si la provincia no tiene resultados en la elección",
  );

  for (const service of [
    "getElectionById",
    "getProvinceResultsByCode",
    "getProvinceSeatsByCode",
    "getProvinceTurnout",
  ]) {
    assert.match(page, new RegExp(`\\b${service}\\b`), `consulta ${service}`);
  }
  assert.doesNotMatch(
    page,
    /\bgetProvince(?:Results|Seats)ByCommunity\b/,
    "la provincia no consulta por comunidad",
  );

  assert.match(
    page,
    /@\/components\/election-scope-view/,
    "importa ElectionScopeView",
  );
  assert.match(page, /<ElectionScopeView\b/, "monta la ficha compartida");
  assert.match(
    page,
    /seatChartVariant=["']donut["']/,
    "la provincia usa el donut completo de 360°",
  );

  assert.match(page, /@\/lib\/territory\.ts/, "usa la lógica territorial");
  assert.match(page, /\bgroupProvinceStandings\b/, "agrupa los resultados");
  assert.match(
    page,
    /(?:findSelectedArea|\.find\s*\()/,
    "selecciona el área de la provincia",
  );
  assert.match(
    page,
    /\bbuildTurnoutSummaryMetrics\s*\(/,
    "usa el helper compartido de las 8 métricas",
  );
  assert.match(
    page,
    /Participación/,
    "muestra el badge de participación de la provincia",
  );
  assert.doesNotMatch(
    page,
    /\bbuild(?:Community|Province)SummaryMetrics\b/,
    "sin los builders de resumen retirados",
  );
  assert.match(page, /\bsummaryMetrics\b/, "pasa las métricas a la ficha");
  assert.match(page, /\bcommunityIneCode\b/, "lee el código de su CCAA");
  assert.match(page, /\bbuildCommunityHref\s*\(/, "enlaza a su CCAA");
  assert.match(page, /\bbreadcrumbs\b/, "pasa los breadcrumbs enlazados");
  assert.match(
    page,
    /["']\/elecciones["']/,
    "el breadcrumb enlaza a /elecciones",
  );
  assert.match(
    page,
    /\/elecciones\/\$\{electionId\}/,
    "el breadcrumb enlaza a la elección",
  );
  assert.match(
    page,
    /\bformatElectionBreadcrumbLabel\b/,
    "etiqueta la elección con el helper de breadcrumbs",
  );
  assert.match(page, /\bbackHref\s*:/, "ofrece el enlace de vuelta a la CCAA");
  assert.match(page, /\bbackLabel\s*:/, "etiqueta el botón de vuelta");
  assert.match(page, /Volver a/i, "el botón vuelve a la comunidad");
  assert.doesNotMatch(page, /\?ccaa=/, "sin el parámetro retirado");
  assert.doesNotMatch(
    page,
    /@\/components\/(?:seat-hemicycle|national-results-table|territory-breakdown)/,
    "no importa los componentes retirados",
  );
});

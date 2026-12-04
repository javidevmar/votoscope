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
  // T7: the approved design fixes exactly these five BFF handlers; any extra
  // or missing route fails the inventory.
  const approvedRoutes = [
    "app/api/gold/elections/[id]/route.ts",
    "app/api/gold/elections/[id]/series/route.ts",
    "app/api/gold/elections/route.ts",
    "app/api/gold/latest-election/route.ts",
    "app/api/gold/national-results/route.ts",
  ];
  assert.deepEqual(
    routes,
    approvedRoutes,
    "inventario exacto de los cinco Route Handlers de app/api/gold",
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

// R9, R10, R16, R18: /elecciones/[id] is a dynamic Server Component that
// validates the id, reads summary + national results + D'Hondt seats through
// the BFF service and renders the Stitch detail card with its three
// visualizations, or answers notFound().
test("election detail page: force-dynamic Server Component over the BFF services", () => {
  const page = read("app/elecciones/[id]/page.tsx");
  assert.match(page, /@\/app\/api\/_lib\/gold\.ts/, "usa el servicio del BFF");
  for (const service of [
    "getElectionById",
    "getNationalResults",
    "getNationalSeats",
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
  for (const field of [
    "census",
    "voters",
    "turnoutPct",
    "abstention",
    "validVotes",
    "candidatureVotes",
    "blankVotes",
    "nullVotes",
  ]) {
    assert.match(page, new RegExp(`\\b${field}\\b`), `renderiza ${field}`);
  }
  assert.match(page, /tabular-nums/, "cifras con tabular-nums");

  assert.match(page, /@\/components\/seat-hemicycle/, "importa SeatHemicycle");
  assert.match(page, /<SeatHemicycle\b/, "monta SeatHemicycle");
  assert.match(
    page,
    /@\/components\/national-results-chart/,
    "importa NationalResultsBarChart",
  );
  assert.match(page, /<NationalResultsBarChart\b/, "monta el gráfico de barras");
  assert.match(
    page,
    /@\/components\/national-results-table/,
    "importa NationalResultsTable",
  );
  assert.match(page, /<NationalResultsTable\b/, "monta la tabla nacional");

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

// R11, R12, R13, R18: the hemicycle switches on the pure geometry helpers:
// SVG <circle> arcs for >= 25 seats, a recharts half-donut (180° -> 0°) inside
// ChartContainer for 1..24, and an informative empty state for 0.
test("seat-hemicycle: circles for >= 25, half-donut below and an empty state", () => {
  const hemicycle = read("components/seat-hemicycle.tsx");
  assert.match(hemicycle, /["']use client["']/, "es un Client Component");
  assert.match(hemicycle, /\bbuildHemicycleDots\b/, "usa buildHemicycleDots");
  assert.match(hemicycle, /\bselectSeatChartMode\b/, "usa selectSeatChartMode");
  assert.match(hemicycle, /<circle\b/, "dibuja elementos <circle> SVG");
  assert.match(hemicycle, /\bcomputeMajorityGuide\b/, "calcula la guía de mayoría");
  assert.match(hemicycle, /<line\b/, "dibuja la línea de mayoría");
  assert.match(hemicycle, /strokeDasharray/, "la línea de mayoría es discontinua");
  assert.match(hemicycle, /Mayoría absoluta/, "conserva el badge de mayoría");
  assert.match(hemicycle, /["']escaños["']/, "conserva el contador total central");
  assert.match(hemicycle, /@\/components\/ui\/chart/, "usa ChartContainer");
  assert.match(hemicycle, /\bChartContainer\b/, "envuelve el gráfico");
  assert.match(hemicycle, /\bPieChart\b/, "dibuja el half-donut con PieChart");
  assert.match(hemicycle, /startAngle=\{180\}/, "el half-donut empieza en 180°");
  assert.match(hemicycle, /endAngle=\{0\}/, "el half-donut termina en 0°");
  assert.match(hemicycle, /["']empty["']/, "estado vacío para 0 escaños");
  assert.doesNotMatch(hemicycle, SQL_PATTERN, "no contiene SQL");
  assert.doesNotMatch(hemicycle, PG_IMPORT, "no importa pg");
  assert.doesNotMatch(hemicycle, /\bNEXT_PUBLIC_DATABASE_URL\b/, "no expone la URL");
  assert.doesNotMatch(hemicycle, /["']use server["']/, "no define Server Actions");
});

// R14, R18: the national results bar chart is a recharts BarChart inside the
// shadcn ChartContainer with its own empty state.
test("national-results-chart: BarChart inside ChartContainer with an empty state", () => {
  const chart = read("components/national-results-chart.tsx");
  assert.match(chart, /["']use client["']/, "es un Client Component");
  assert.match(chart, /@\/components\/ui\/chart/, "usa ChartContainer");
  assert.match(chart, /\bChartContainer\b/, "envuelve el gráfico");
  assert.match(chart, /from\s+["']recharts["']/, "usa recharts");
  assert.match(chart, /\bBarChart\b/, "dibuja el gráfico de barras");
  assert.match(chart, /layout=["']vertical["']/, "barras horizontales (vertical)");
  assert.match(
    chart,
    /\.length\s*===?\s*0|!\s*[\w.]+\.length|["']empty["']/,
    "estado vacío sin filas",
  );
  assert.doesNotMatch(chart, SQL_PATTERN, "no contiene SQL");
  assert.doesNotMatch(chart, PG_IMPORT, "no importa pg");
  assert.doesNotMatch(chart, /\bNEXT_PUBLIC_DATABASE_URL\b/, "no expone la URL");
  assert.doesNotMatch(chart, /["']use server["']/, "no define Server Actions");
  assert.match(
    chart,
    /\bselectNationalBarParties\b/,
    "filtra las barras por el umbral nacional del 3 %",
  );
  assert.match(
    chart,
    /\bselectNationalBarParties\s*\(\s*standings\s*\)/,
    "aplica el filtro >3 % a los resultados recibidos",
  );
  assert.doesNotMatch(
    chart,
    /\bselectVoteBarParties\b/,
    "el gráfico no usa la selección por escaños",
  );

  assert.match(
    chart,
    /\bcomputeVoteBarDomainMax\b/,
    "calcula el máximo del eje a partir de los porcentajes",
  );
  const xAxisTag = /<XAxis\b[^>]*>/.exec(chart)?.[0] ?? "";
  assert.ok(xAxisTag, "el gráfico declara un <XAxis>");
  assert.match(xAxisTag, /type=["']number["']/, "el eje X es numérico");
  assert.match(
    xAxisTag,
    /domain=\{\[\s*0\s*,\s*computeVoteBarDomainMax\s*\(/,
    "el eje X va de 0 a computeVoteBarDomainMax(...) (0-50 % y +10 por encima)",
  );

  const barStart = chart.indexOf("<Bar");
  const barEnd = chart.indexOf("</Bar>", barStart);
  assert.ok(barStart !== -1 && barEnd !== -1, "el gráfico declara un <Bar>…</Bar>");
  const barBlock = chart.slice(barStart, barEnd);
  const barTag = /<Bar\b[^>]*>/.exec(barBlock)?.[0] ?? "";
  assert.ok(barTag, "el gráfico declara un <Bar>");
  assert.match(barTag, /dataKey=["']pct["']/, "la barra mide el porcentaje");
  assert.match(barTag, /barSize=\{32\}/, "conserva el grosor de barra");
  assert.match(
    barTag,
    /isAnimationActive=\{false\}/,
    "conserva las barras sin animación",
  );

  const labelListTag = /<LabelList\b[^>]*>/.exec(barBlock)?.[0] ?? "";
  assert.ok(labelListTag, "el <Bar> incluye un <LabelList>");
  assert.match(labelListTag, /dataKey=["']pct["']/, "el rótulo usa el porcentaje");
  assert.match(
    labelListTag,
    /position=["']right["']/,
    "el porcentaje se ve al final de la barra",
  );
  assert.match(
    labelListTag,
    /\bformatPercent\b/,
    "formatea el rótulo con formatPercent (es-ES)",
  );
});

// R14: the tooltip shows the vote count in es-ES with a "votos" suffix
// ("8.161.117 votos"), never the raw/unformatted value glued to the name.
test("national-results-chart: tooltip formats votes in es-ES with a 'votos' suffix", () => {
  const chart = read("components/national-results-chart.tsx");
  assert.match(
    chart,
    /import\s*\{[^}]*\bformatInteger\b[^}]*\}\s*from\s*["']@\/lib\/format\.ts["']/,
    "importa formatInteger de @/lib/format.ts",
  );

  const tooltipContent = /<ChartTooltipContent\b[^>]*>/.exec(chart)?.[0] ?? "";
  assert.ok(tooltipContent, "el tooltip usa ChartTooltipContent");
  assert.match(tooltipContent, /\bformatter=/, "el tooltip define un formatter");
  assert.match(
    tooltipContent,
    /\bformatInteger\s*\(/,
    "el formatter llama a formatInteger (miles con punto, es-ES)",
  );
  assert.match(
    tooltipContent,
    /\bvotos\b/i,
    "el formatter añade el literal «votos» tras la cifra",
  );
});

// R14, R15, R18: the national results table uses the shadcn Table, keeps the
// em-dash fallback for missing/zero values and renders an empty state.
test("national-results-table: shadcn Table, em-dash fallback and empty state", () => {
  const table = read("components/national-results-table.tsx");
  assert.match(table, /@\/components\/ui\/table/, "usa el Table de shadcn/ui");
  assert.match(table, /\bTable\b/, "renderiza Table");
  assert.match(table, /—/, 'fallback "—" para escaños/porcentajes nulos');
  assert.match(table, /PARTY_FALLBACK_COLOR|#94a3b8/, "color de partido con fallback");
  assert.match(table, /partyColor/, "usa partyColor de gold");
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

// R14: the table's mini bars use the same adaptive 0-50% scale as the chart.
// The domain is computed from the complete standings and each bar width comes
// from `computeVoteBarWidthPct`, never from `pct` drawn against 100.
test("national-results-table: mini bars use the adaptive 0-50% scale", () => {
  const table = read("components/national-results-table.tsx");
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

// R18: every file added by the detail slice lives outside app/api/ and keeps
// the BFF boundary clean.
test("BFF boundary: detail page, components and 404 stay outside the data layer", () => {
  for (const file of [
    "app/elecciones/[id]/page.tsx",
    "app/not-found.tsx",
    "components/seat-hemicycle.tsx",
    "components/national-results-chart.tsx",
    "components/national-results-table.tsx",
  ]) {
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

  const table = read("components/national-results-table.tsx");
  const votosHead =
    /<TableHead\b[^>]*>\s*Votos\s*<\/TableHead>/.exec(table)?.[0] ?? "";
  assert.match(votosHead, /\bhidden\b/, "la columna Votos se oculta en móvil");
  assert.match(votosHead, /\bsm:table-cell\b/, "la columna Votos reaparece desde sm");

  const pctBar =
    /<span\b[^>]*\bh-1\.5\b[^>]*>/.exec(table)?.[0] ?? "";
  assert.match(pctBar, /\bhidden\b/, "la mini-barra de % se oculta en móvil");
  assert.match(pctBar, /\bsm:/, "la mini-barra de % reaparece desde sm");
});

// Audit 2: two KPI columns on mobile and no second block repeating the same
// Census/Voters/Abstention values (a single abstention-only block is allowed).
test("election detail: 2-column KPI grid and no duplicated turnout block", () => {
  const page = read("app/elecciones/[id]/page.tsx");
  assert.match(
    page,
    /(?:^|["'\s])grid-cols-2(?:["'\s])/,
    "la rejilla de métricas es 2 columnas en móvil",
  );
  for (const label of ["Censo", "Votantes"]) {
    const count = (page.match(new RegExp(label, "g")) ?? []).length;
    assert.equal(count, 1, `«${label}» no se repite en un segundo bloque`);
  }
});

// Audit 3: one "Resultados nacionales" (the table h2) and the chart card,
// including its empty state, is titled "Votos por candidatura".
test("election detail: unique 'Resultados nacionales' and a 'Votos por candidatura' chart", () => {
  const page = read("app/elecciones/[id]/page.tsx");
  const chart = read("components/national-results-chart.tsx");
  const combined = `${page}\n${chart}`;
  assert.equal(
    (combined.match(/Resultados nacionales/g) ?? []).length,
    1,
    "un único «Resultados nacionales» en la ficha",
  );
  assert.match(page, /Resultados nacionales/, "el h2 de la tabla conserva el título");
  assert.doesNotMatch(chart, /Resultados nacionales/, "el gráfico no repite el título");
  assert.equal(
    (chart.match(/Votos por candidatura/g) ?? []).length,
    2,
    "el gráfico y su estado vacío se titulan «Votos por candidatura»",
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
    "components/national-results-table.tsx",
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

// Audit 6 (R11): the dashed majority guide must be painted after the seat dots
// so it is visible on top of them; badge, counter and legend stay.
test("seat-hemicycle: the majority guide paints above the seat dots", () => {
  const hemicycle = read("components/seat-hemicycle.tsx");
  const dots = hemicycle.search(/layout\.dots\.map/);
  const line = hemicycle.search(/<line\b/);
  assert.ok(dots !== -1, "dibuja los puntos de escaño");
  assert.ok(line !== -1, "dibuja la guía de mayoría");
  assert.ok(
    line > dots,
    "la guía se renderiza después (encima) del arco de puntos",
  );
  assert.match(hemicycle, /Mayoría absoluta/, "conserva el badge de mayoría");
  assert.match(hemicycle, /["']escaños["']/, "conserva el contador central");
});

// ---------------------------------------------------------------------------
// Reviewer follow-up (progress/review_web_elections.md §"Observaciones
// menores"): the four non-blocking observations the user asked to close.
// ---------------------------------------------------------------------------

// Audit 4 (R7, R9): the detail header shows the type once. No type badge above
// the h1 — the h1 already falls back to the type — and the subtitle only
// prefixes the type when a proper electionName exists.
test("election detail: the type is shown once (no badge above the h1)", () => {
  const page = read("app/elecciones/[id]/page.tsx");
  const header = /<header\b[\s\S]*?<\/header>/.exec(page)?.[0] ?? "";
  assert.ok(header, "la ficha declara una cabecera");

  const h1 = /<h1\b[\s\S]*?<\/h1>/.exec(header)?.[0] ?? "";
  assert.ok(h1, "la cabecera declara el h1");
  assert.match(
    h1,
    /\belectionName\b/,
    "el h1 usa el nombre de la elección (con fallback al tipo)",
  );
  const beforeH1 = header.slice(0, header.indexOf(h1));
  assert.doesNotMatch(
    beforeH1,
    /<Badge\b/,
    "no hay badge de tipo sobre el h1",
  );

  const subtitle =
    /<h1\b[\s\S]*?<\/h1>\s*(<p\b[\s\S]*?<\/p>)/.exec(header)?.[1] ?? "";
  assert.ok(subtitle, "el subtítulo sigue al h1");
  assert.match(
    subtitle,
    /\bformatDate\s*\(/,
    "el subtítulo muestra la fecha",
  );
  if (/\bformatElectionType\b/.test(subtitle)) {
    assert.match(
      subtitle,
      /\belectionName\b/,
      "el tipo del subtítulo solo aparece cuando hay un nombre propio",
    );
  }
});

// Audit 6 (R11): the majority guide is drawn outside the circles map (so it
// reads as a threshold, not a seam) and shows the computed number (176 for
// 350 seats), never a hardcoded one.
test("seat-hemicycle: the majority guide sits outside the dots and labels its threshold", () => {
  const hemicycle = read("components/seat-hemicycle.tsx");
  const dotsStart = hemicycle.indexOf("layout.dots.map");
  const lineStart = hemicycle.indexOf("<line");
  assert.ok(dotsStart !== -1, "dibuja los puntos de escaño");
  assert.ok(lineStart !== -1, "dibuja la guía de mayoría");
  const dotsEnd = hemicycle.indexOf("))}", dotsStart);
  assert.ok(dotsEnd !== -1, "cierra el mapa de círculos");
  assert.ok(
    lineStart > dotsEnd,
    "la guía queda fuera del mapa de círculos",
  );
  assert.match(
    hemicycle.slice(lineStart),
    /\bmajorityThreshold\b/,
    "rotula el umbral calculado junto a la guía",
  );
  assert.doesNotMatch(
    hemicycle,
    /(?<![\w.])176(?![\w.])/,
    "no hardcodea 176 (usa el umbral calculado)",
  );
});

// Audit 5 (R14): the detail table keeps seat holders visible and folds the
// remaining candidatures into a native accessible disclosure with the count.
test("national-results-table: seatless candidatures fold into 'Otras candidaturas'", () => {
  const table = read("components/national-results-table.tsx");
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

// R14: the >3% filter belongs to the bar chart only. Both result tables (home
// and detail) keep the full standings and their seat grouping untouched.
test("national results tables ignore the >3% bar filter", () => {
  const table = read("components/national-results-table.tsx");
  assert.match(
    table,
    /\bsplitSeatlessParties\b/,
    "la tabla sigue agrupando por escaños",
  );
  assert.doesNotMatch(
    table,
    /\bselectNationalBarParties\b|\bselectVoteBarParties\b/,
    "la tabla no aplica el filtro de barras ni la selección por escaños",
  );

  for (const pagePath of ["app/page.tsx", "app/elecciones/[id]/page.tsx"]) {
    assert.doesNotMatch(
      read(pagePath),
      /\bselectNationalBarParties\b/,
      `${pagePath} no filtra la tabla por el umbral del 3 %`,
    );
  }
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

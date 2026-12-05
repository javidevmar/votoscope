import { getElections } from "@/app/api/_lib/gold.ts";
import { IndexTable } from "@/components/index-table.tsx";
import { ScopeHeader } from "@/components/scope-header.tsx";
import {
  formatDate,
  formatElectionType,
  formatPercent,
} from "@/lib/format.ts";

export const dynamic = "force-dynamic";

export default async function ElectionsPage() {
  const elections = await getElections();

  return (
    <div className="space-y-8">
      <ScopeHeader
        title="Elecciones"
        subtitle="Resultados de todas las elecciones cargadas."
      />

      <IndexTable
        primaryColumnLabel="Elección"
        columns={[
          {
            id: "date",
            label: "Fecha",
            hideBelow: "sm",
            muted: true,
            nowrap: true,
          },
          { id: "turnout", label: "Participación", align: "right" },
        ]}
        rows={elections.map((election) => ({
          key: election.electionId,
          href: `/elecciones/${election.electionId}`,
          ariaLabel: `Resultados de ${
            election.electionName ?? formatElectionType(election.electionType)
          }`,
          title:
            election.electionName ??
            formatElectionType(election.electionType),
          mobileMeta: formatDate(election.electionDate),
          badge: election.electionName
            ? formatElectionType(election.electionType)
            : null,
          cells: {
            date: formatDate(election.electionDate),
            turnout: formatPercent(election.turnoutPct),
          },
        }))}
        emptyDescription="Todavía no hay elecciones cargadas en el esquema gold."
      />
    </div>
  );
}

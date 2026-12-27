import { CalculationTeammate, Elements, TeammatesCompact } from "../../components";
import {
  RATE_FIELDS,
  RATE_LABELS,
  StatsFilters,
  getClearsLink,
  plural,
  statsFiltersToApiParams,
} from "./statsFilters";
import { RateBar, RelativeTime, SortHeader, StatsNote, StatsState, Times } from "./StatsParts";
import React, { useState } from "react";
import { TeamStats, TeamsResponse } from "./statsTypes";

import { Link } from "react-router-dom";
import { useStygianStats } from "./useStygianStats";

const PAGE_SIZE = 20;

// less is better: these start from the lowest
const ASCENDING = ["bestTime", "relativeTime", "cost", "limitedCost"];

const toTeammate = (character: TeamStats["characters"][number]): CalculationTeammate => ({
  character: {
    name: character.name,
    icon: character.icon || undefined,
    element: character.element as Elements,
    rarity: character.rarity === 4 ? "4" : character.rarity === 5 ? "5" : undefined,
  },
});

type TeamsViewProps = {
  filters: StatsFilters & { bossId: string };
  latestCycleId?: number;
};

export const TeamsView: React.FC<TeamsViewProps> = ({ filters, latestCycleId }) => {
  const { rate } = filters;
  const [sort, setSort] = useState({ field: "rate", order: -1 });
  // the rate column follows the shown rate, the most clears are the highest appearance rate
  const sortField = sort.field === "rate" ? (rate === "use" ? "useRate" : "clears") : sort.field;

  // other filters or another sort start over from the first page
  const query = { ...statsFiltersToApiParams(filters), sort: sortField, order: sort.order };
  const queryKey = JSON.stringify(query);
  const [paging, setPaging] = useState({ queryKey, page: 1 });
  const page = paging.queryKey === queryKey ? paging.page : 1;

  const { response, isLoading, isError } = useStygianStats<TeamsResponse>("teams", {
    ...query,
    page,
    size: PAGE_SIZE,
  });

  const cycle = filters.scheduleId === "all" ? undefined : (filters.scheduleId ?? latestCycleId);
  const teams = response?.data || [];
  const totalRows = response?.totalRows || 0;
  const firstRow = (page - 1) * PAGE_SIZE;

  const onSort = (field: string) =>
    setSort({
      field,
      order: field === sort.field ? -sort.order : ASCENDING.includes(field) ? 1 : -1,
    });

  return (
    <StatsState
      isLoading={isLoading}
      isError={isError}
      isEmpty={!teams.length}
      hasData={!!response}
    >
      {response?.sample && (
        <>
          <StatsNote rate={rate} subject="the team" sample={response.sample} />
          <div className="custom-table-wrapper">
            <div className="table-overflow-wrapper">
              <table className="custom-table sc-stats-table" cellSpacing={0}>
                <thead>
                  <tr>
                    <th className="sc-index">#</th>
                    <th>Team</th>
                    <SortHeader field="rate" sort={sort} onSort={onSort}>
                      {RATE_LABELS[rate]}
                    </SortHeader>
                    <th>Clears</th>
                    <SortHeader
                      field="bestTime"
                      sort={sort}
                      onSort={onSort}
                      title="Median and best time, sorted by the best"
                    >
                      Time
                    </SortHeader>
                    <SortHeader
                      field="relativeTime"
                      sort={sort}
                      onSort={onSort}
                      title="Clear time compared to the median of the same fight (cycle, boss and difficulty)"
                    >
                      Vs. median
                    </SortHeader>
                    <SortHeader field="cost" sort={sort} onSort={onSort} title="Median cost">
                      Cost
                    </SortHeader>
                    <SortHeader
                      field="limitedCost"
                      sort={sort}
                      onSort={onSort}
                      title="Median cost of limited 5-stars only"
                    >
                      Limited
                    </SortHeader>
                  </tr>
                </thead>
                <tbody>
                  {teams.map((team, i) => (
                    <tr key={team.teamKey}>
                      <td className="sc-index">{firstRow + i + 1}</td>
                      <td>
                        <TeammatesCompact
                          teammates={team.characters.map(toTeammate)}
                          scale={1.25}
                        />
                      </td>
                      <td>
                        <RateBar
                          rate={team[RATE_FIELDS[rate]]}
                          title={
                            rate === "use"
                              ? `Owners of the whole team had ${plural(team.ownerRuns, "run")}`
                              : `Used in ${team.clears} of ${plural(response.sample.runs, "run")}`
                          }
                        />
                      </td>
                      <td>
                        <Link
                          className="sc-clears-link"
                          title="Show the clears"
                          onClick={() => window.scrollTo(0, 0)}
                          to={getClearsLink(
                            filters,
                            cycle,
                            team.characters.map((c) => c.key),
                          )}
                        >
                          {team.clears}
                        </Link>
                      </td>
                      <td>
                        <Times times={team.times} showBest />
                      </td>
                      <td>
                        <RelativeTime value={team.relativeTime} clears={team.clears} />
                      </td>
                      <td>{team.medianCost ?? "-"}</td>
                      <td>{team.medianLimitedCost ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {totalRows > PAGE_SIZE && (
            <div className="sh-chips sc-pager">
              <button disabled={page === 1} onClick={() => setPaging({ queryKey, page: page - 1 })}>
                Previous
              </button>
              <span>
                {firstRow + 1}–{Math.min(firstRow + PAGE_SIZE, totalRows)} of {totalRows} teams
              </span>
              <button
                disabled={firstRow + PAGE_SIZE >= totalRows}
                onClick={() => setPaging({ queryKey, page: page + 1 })}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </StatsState>
  );
};

import { CalculationTeammate, Elements, Pagination, TeammatesCompact } from "../../components";
import {
  RATE_FIELDS,
  RATE_LABELS,
  StatsFilters,
  getClearsLink,
  plural,
  statsFiltersToApiParams,
} from "./statsFilters";
import {
  RateBar,
  RelativeTime,
  SortCell,
  SortHeader,
  StatsNote,
  StatsState,
  Times,
} from "./StatsParts";
import React, { useState } from "react";
import { TeamStats, TeamsResponse } from "./statsTypes";

import { BIGGER_TEAM_SCALE, useTeamView } from "./useTeamView";
import { BossIcon } from "../StygianHistoryPage/StygianHistoryParts";
import { Link } from "react-router-dom";
import { cssJoin } from "../../utils/helpers";
import { useStygianStats } from "./useStygianStats";
import { useStygianTranslate } from "../StygianHistoryPage/useStygianTranslate";

const PAGE_SIZE = 20;
const COLUMN_COUNT = 8;
const MAX_BOSS_ICONS = 3; // the others are in the title of "+2"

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

const TeamBosses: React.FC<{ bosses: TeamStats["bosses"] }> = ({ bosses }) => {
  const { translate } = useStygianTranslate();
  const titleOf = ({ name, clears }: TeamStats["bosses"][number]) =>
    `${translate(name)}: ${plural(clears, "clear")}`;
  const rest = bosses.slice(MAX_BOSS_ICONS);

  return (
    <span className="sc-team-bosses">
      {bosses.slice(0, MAX_BOSS_ICONS).map((boss) => (
        <span key={boss.bossId} title={titleOf(boss)}>
          <BossIcon boss={boss} className="table-icon" />
          {boss.clears}
        </span>
      ))}
      {!!rest.length && <small title={rest.map(titleOf).join("\n")}>+{rest.length}</small>}
    </span>
  );
};

type TeamsViewProps = {
  filters: StatsFilters;
  latestCycleId?: number;
};

export const TeamsView: React.FC<TeamsViewProps> = ({ filters, latestCycleId }) => {
  const { rate } = filters;
  const isSingleBoss = !!filters.bossId;
  const isBigger = useTeamView() === "bigger";
  const [sort, setSort] = useState({ field: "rate", order: -1 });
  // times of different bosses can't be compared, their column is only there for a single one
  const sortedBy = sort.field === "bestTime" && !isSingleBoss ? { field: "rate", order: -1 } : sort;
  // the rate column follows the shown rate, the most runs are the highest appearance rate
  const sortField =
    sortedBy.field === "rate" ? (rate === "use" ? "useRate" : "runs") : sortedBy.field;

  // other filters or another sort start over from the first page
  const query = { ...statsFiltersToApiParams(filters), sort: sortField, order: sortedBy.order };
  const queryKey = JSON.stringify(query);
  const [paging, setPaging] = useState({ queryKey, page: 1 });
  const page = paging.queryKey === queryKey ? paging.page : 1;

  const { response, isLoading, isError } = useStygianStats<TeamsResponse>("teams", {
    ...query,
    page,
    size: PAGE_SIZE,
  });

  const cycle = filters.scheduleId ?? latestCycleId;
  const teams = response?.data || [];
  const totalRows = response?.totalRows || 0;
  const firstRow = (page - 1) * PAGE_SIZE;
  // blank rows keep the last page as tall as the others, same as in CustomTable
  const fillerRowCount = totalRows < PAGE_SIZE ? 0 : Math.max(0, PAGE_SIZE - teams.length);

  const onSort = (field: string) =>
    setSort({
      field,
      order: field === sortedBy.field ? -sortedBy.order : ASCENDING.includes(field) ? 1 : -1,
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
          <StatsNote sample={response.sample} />
          <div className="custom-table-wrapper">
            <div className="table-overflow-wrapper">
              <table
                className={cssJoin([
                  "custom-table sc-stats-table",
                  isBigger ? "with-bigger-teams" : "",
                ])}
                cellSpacing={0}
              >
                <thead>
                  <tr>
                    <th className="sc-index">#</th>
                    <th style={{ width: 200 }}>Team</th>
                    <SortHeader field="rate" sort={sortedBy} onSort={onSort}>
                      {RATE_LABELS[rate]}
                    </SortHeader>
                    <th>Clears</th>
                    {isSingleBoss ? (
                      <SortHeader
                        field="bestTime"
                        sort={sortedBy}
                        onSort={onSort}
                        title="Median and best time, sorted by the best"
                      >
                        Time
                      </SortHeader>
                    ) : (
                      <th title="Clears of each boss">Bosses</th>
                    )}
                    <SortHeader
                      field="relativeTime"
                      sort={sortedBy}
                      onSort={onSort}
                      title="Clear time compared to the median of the same fight (cycle, boss and difficulty)"
                    >
                      Vs. median
                    </SortHeader>
                    <SortHeader field="cost" sort={sortedBy} onSort={onSort} title="Median cost">
                      Cost
                    </SortHeader>
                    <SortHeader
                      field="limitedCost"
                      sort={sortedBy}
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
                          scale={isBigger ? BIGGER_TEAM_SCALE : 1}
                        />
                      </td>
                      <SortCell field="rate" sort={sortedBy}>
                        <RateBar
                          rate={team[RATE_FIELDS[rate]]}
                          title={
                            rate === "use"
                              ? `Owners of the whole team had ${plural(team.ownerRuns, "run")}`
                              : `Used in ${team.runs} of ${plural(response.sample.runs, "run")}`
                          }
                        />
                      </SortCell>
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
                      <SortCell field="bestTime" sort={sortedBy}>
                        {isSingleBoss ? (
                          <Times times={team.times} showBest />
                        ) : (
                          <TeamBosses bosses={team.bosses} />
                        )}
                      </SortCell>
                      <SortCell field="relativeTime" sort={sortedBy}>
                        <RelativeTime value={team.relativeTime} clears={team.clears} />
                      </SortCell>
                      <SortCell field="cost" sort={sortedBy}>
                        {team.medianCost ?? "-"}
                      </SortCell>
                      <SortCell field="limitedCost" sort={sortedBy}>
                        {team.medianLimitedCost ?? "-"}
                      </SortCell>
                    </tr>
                  ))}
                  {Array.from({ length: fillerRowCount }, (_, i) => (
                    <tr key={`filler-${i}`} style={{ pointerEvents: "none" }}>
                      <td colSpan={COLUMN_COUNT} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              pageSize={PAGE_SIZE}
              pageNumber={page}
              totalRows={totalRows}
              rows={teams}
              onPageChange={(newPage) => setPaging({ queryKey, page: newPage })}
            />
          </div>
        </>
      )}
    </StatsState>
  );
};

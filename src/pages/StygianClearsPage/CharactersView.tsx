import {
  CharacterName,
  RateBar,
  RelativeTime,
  SortCell,
  SortHeader,
  StatsNote,
  StatsState,
  Times,
} from "./StatsParts";
import { CharacterStats, CharactersResponse } from "./statsTypes";
import {
  CharactersLayout,
  RATE_FIELDS,
  RATE_LABELS,
  StatsFilters,
  formatRate,
  plural,
  statsFiltersToApiParams,
} from "./statsFilters";
import React, { useMemo, useState } from "react";
import { applyModalBodyStyle, getRelativeCoords } from "../../utils/helpers";

import { BossIcon } from "../StygianHistoryPage/StygianHistoryParts";
import { CharacterStatsModal } from "./CharacterStatsModal";
import { CharacterTierList } from "./CharacterTierList";
import { ConstellationSplit } from "./ConstellationSplit";
import { SegmentedSwitch } from "../../components/SegmentedSwitch";
import { StygianBossesData } from "../StygianHistoryPage/types";
import { clickOnEnterOrSpace } from "../../utils/keyboard";
import { getStartedCycles } from "./clearsFilters";
import { useStygianStats } from "./useStygianStats";
import { useStygianTranslate } from "../StygianHistoryPage/useStygianTranslate";

// a column per boss up to the three of a cycle, the others are in the character's modal
const MAX_BOSS_COLUMNS = 3;

// 0 to 1, compared to the character's highest rate among the bosses
const getBossShare = (
  character: CharacterStats,
  rateField: "appearanceRate" | "useRate",
  rate: number,
) => rate && rate / Math.max(...character.bosses.map((b) => b[rateField] ?? 0));

const LAYOUTS: { value: CharactersLayout; label: string }[] = [
  { value: "table", label: "Table" },
  { value: "tiers", label: "Tier List" },
];

type CharactersViewProps = {
  filters: StatsFilters;
  bosses: StygianBossesData;
  onViewChange: (view: CharactersLayout) => void;
};

export const CharactersView: React.FC<CharactersViewProps> = ({
  filters,
  bosses,
  onViewChange,
}) => {
  const { rate, view } = filters;
  const rateField = RATE_FIELDS[rate];
  const { translate } = useStygianTranslate();
  const { response, isLoading, isError } = useStygianStats<CharactersResponse>(
    "stats/characters",
    statsFiltersToApiParams(filters),
  );
  const [openedKey, setOpenedKey] = useState<string>();
  const [sort, setSort] = useState({ field: "rate", order: -1 });

  const data = response?.data;
  const opened =
    data?.traveler?.characterKey === openedKey
      ? data?.traveler
      : data?.characters.find((c) => c.characterKey === openedKey);

  const bossColumns = useMemo(() => {
    if (!data || data.bosses.length < 2 || data.bosses.length > MAX_BOSS_COLUMNS) return [];
    const cycles = getStartedCycles(bosses);
    const { stage } = cycles.find(({ id }) => id === filters.scheduleId) ?? cycles[0];
    const position = (bossId: string) => stage.solo.indexOf(bossId);
    return [...data.bosses].sort((a, b) => position(a.bossId) - position(b.bossId));
  }, [data, bosses, filters.scheduleId]);
  const isSingleBoss = data?.bosses.length === 1;

  // a boss column can be gone after a filter change
  const sortedBy =
    sort.field.startsWith("boss:") && !bossColumns.some((b) => sort.field === `boss:${b.bossId}`)
      ? { field: "rate", order: -1 }
      : sort;

  const rows = useMemo(() => {
    const valueOf = (c: CharacterStats): number | null | undefined => {
      const { field } = sortedBy;
      if (field.startsWith("boss:")) {
        return c.bosses.find((b) => field === `boss:${b.bossId}`)?.[rateField];
      }
      if (field === "rate") return c[rateField];
      return c[field as "runs" | "avgConstellation" | "relativeTime"];
    };
    // characters without a value go last in both directions
    return [...(data?.characters || [])].sort((a, b) => {
      const [x, y] = [valueOf(a) ?? null, valueOf(b) ?? null];
      if (x === null || y === null) return +(x === null) - +(y === null) || b.runs - a.runs;
      return (x - y) * sortedBy.order || b.runs - a.runs;
    });
  }, [data, sortedBy.field, sortedBy.order, rateField]);

  // less is better for times only
  const onSort = (field: string) =>
    setSort({
      field,
      order: field === sortedBy.field ? -sortedBy.order : field === "relativeTime" ? 1 : -1,
    });

  const openCharacter = (event: React.MouseEvent<HTMLElement>, characterKey: string) => {
    setOpenedKey(characterKey);
    applyModalBodyStyle(getRelativeCoords(event));
  };

  return (
    <StatsState
      isLoading={isLoading}
      isError={isError}
      isEmpty={!data?.characters.length}
      hasData={!!data}
    >
      {data && (
        <>
          <div className="sc-stats-head">
            <SegmentedSwitch label="View" options={LAYOUTS} value={view} onChange={onViewChange} />
            <StatsNote sample={data.sample} />
          </div>
          {view === "tiers" ? (
            <CharacterTierList data={data} rate={rate} onOpen={openCharacter} />
          ) : (
            <div className="custom-table-wrapper">
              <div className="table-overflow-wrapper">
                <table className="custom-table sc-stats-table" cellSpacing={0}>
                  <thead>
                    <tr>
                      <th className="sc-index">#</th>
                      <th className="sc-sticky">Character</th>
                      <SortHeader field="rate" sort={sortedBy} onSort={onSort}>
                        {RATE_LABELS[rate]}
                      </SortHeader>
                      <SortHeader field="runs" sort={sortedBy} onSort={onSort}>
                        Runs
                      </SortHeader>
                      {bossColumns.map((boss) => (
                        <SortHeader
                          key={boss.bossId}
                          field={`boss:${boss.bossId}`}
                          sort={sortedBy}
                          onSort={onSort}
                          title={`${RATE_LABELS[rate]} against ${translate(boss.name)}`}
                          className="sc-boss-column"
                        >
                          <BossIcon
                            boss={boss}
                            className="table-icon"
                            title={`${RATE_LABELS[rate]} against ${translate(boss.name)}`}
                          />
                        </SortHeader>
                      ))}
                      <SortHeader
                        field="avgConstellation"
                        sort={sortedBy}
                        onSort={onSort}
                        title="Average constellation, and the share of each one"
                      >
                        Constellations
                      </SortHeader>
                      {isSingleBoss && <th>Median time</th>}
                      <SortHeader
                        field="relativeTime"
                        sort={sortedBy}
                        onSort={onSort}
                        title="Clear time compared to the median of the same fight (cycle, boss and difficulty)"
                      >
                        Vs. median
                      </SortHeader>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((c, i) => (
                      <tr
                        key={c.characterKey}
                        className="pointer"
                        tabIndex={0}
                        aria-haspopup="dialog"
                        onKeyDown={clickOnEnterOrSpace}
                        onClick={(event) => openCharacter(event, c.characterKey)}
                      >
                        <td className="sc-index">{i + 1}</td>
                        <td className="sc-sticky">
                          <CharacterName character={c} iconSize={25} />
                        </td>
                        <SortCell field="rate" sort={sortedBy}>
                          <RateBar
                            rate={c[rateField]}
                            title={
                              rate === "use"
                                ? `Owners had ${plural(c.ownerRuns, "run")}`
                                : `Used in ${c.runs} of ${data.sample.runs} runs`
                            }
                          />
                        </SortCell>
                        <SortCell field="runs" sort={sortedBy}>
                          {c.runs}
                        </SortCell>
                        {bossColumns.map(({ bossId }) => {
                          const boss = c.bosses.find((b) => b.bossId === bossId);
                          const rawRate = boss?.[rateField];

                          // @maybe: rates that would show as 0.0% count as none?
                          // const bossRate = formatRate(rawRate) === "0.0%" ? null : rawRate;

                          return (
                            <SortCell
                              key={bossId}
                              field={`boss:${bossId}`}
                              sort={sortedBy}
                              title={plural(boss?.clears || 0, "clear")}
                            >
                              <span
                                className="sc-boss-rate"
                                style={
                                  {
                                    "--share": getBossShare(c, rateField, rawRate ?? 0),
                                  } as React.CSSProperties
                                }
                              >
                                {formatRate(rawRate)}
                              </span>
                            </SortCell>
                          );
                        })}
                        <SortCell field="avgConstellation" sort={sortedBy}>
                          <ConstellationSplit character={c} />
                        </SortCell>
                        {isSingleBoss && (
                          <td>
                            <Times times={c.bosses[0]?.times || []} />
                          </td>
                        )}
                        <SortCell field="relativeTime" sort={sortedBy}>
                          <RelativeTime value={c.relativeTime} clears={c.clears} />
                        </SortCell>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {opened && (
            <CharacterStatsModal
              character={opened}
              data={data}
              filters={filters}
              latestCycleId={getStartedCycles(bosses)[0]?.id}
              onClose={() => setOpenedKey(undefined)}
            />
          )}
        </>
      )}
    </StatsState>
  );
};

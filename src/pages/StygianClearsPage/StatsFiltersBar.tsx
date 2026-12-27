import { RATE_LABELS, RateMode, StatsFilters, getStartedCycles } from "./statsFilters";
import React, { useMemo } from "react";

import { BossIcon } from "../StygianHistoryPage/StygianHistoryParts";
import { CostRanges } from "./ClearsFiltersBar";
import { DIFFICULTY_NAMES } from "../StygianHistoryPage/stygianHistoryUtils";
import { StygianBossesData } from "../StygianHistoryPage/types";
import { cssJoin } from "../../utils/helpers";
import { useStygianTranslate } from "../StygianHistoryPage/useStygianTranslate";

const RATES: RateMode[] = ["appearance", "use"];

type StatsFiltersBarProps = {
  filters: StatsFilters;
  bosses: StygianBossesData;
  hasCycle?: boolean; // trends are always of all cycles
  hasAllBosses?: boolean; // teams are of one boss
  onChange: (filters: Partial<StatsFilters>) => void;
};

export const StatsFiltersBar: React.FC<StatsFiltersBarProps> = ({
  filters,
  bosses,
  hasCycle = true,
  hasAllBosses = true,
  onChange,
}) => {
  const { difficulty, scheduleId, bossId, rate } = filters;
  const { translate } = useStygianTranslate();

  const cycles = useMemo(() => getStartedCycles(bosses), [bosses]);
  const stage = (cycles.find(({ id }) => id === scheduleId) ?? cycles[0])?.stage;
  const isAllCycles = !hasCycle || scheduleId === "all";

  const bossOptions = useMemo(
    () =>
      Object.entries(bosses.bosses)
        .map(([id, boss]) => ({ id, name: translate(boss.name) }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [bosses, translate],
  );

  return (
    <div className="sc-filters">
      <div className="sc-filters-row">
        {hasCycle && (
          <label>
            <span>Cycle</span>
            <select
              value={scheduleId ?? cycles[0]?.id}
              onChange={({ target: { value } }) => {
                const next = value === "all" ? "all" : +value;
                const nextStage = cycles.find(({ id }) => id === next)?.stage;
                const keepBoss = !nextStage || nextStage.solo.includes(bossId || "");
                onChange({
                  scheduleId: next === cycles[0]?.id ? undefined : next,
                  bossId: keepBoss ? bossId : undefined,
                });
              }}
            >
              {cycles.map(({ id, stage: { version, start } }) => (
                <option key={id} value={id}>
                  {version} · {start.slice(0, 4)}/{+start.slice(5, 7)}
                </option>
              ))}
              <option value="all">All cycles</option>
            </select>
          </label>
        )}

        <label>
          <span>Difficulty</span>
          <select
            value={difficulty ?? ""}
            onChange={(event) => onChange({ difficulty: event.target.value || undefined })}
          >
            <option value="">Dire + Fearless</option>
            {[6, 5, 4, 3, 2, 1].map((d) => (
              <option key={d} value={d}>
                {DIFFICULTY_NAMES[d]}
              </option>
            ))}
            <option value="all">All difficulties</option>
          </select>
        </label>

        {isAllCycles && (
          <label>
            <span>Boss</span>
            <select
              value={bossId ?? ""}
              onChange={(event) => onChange({ bossId: event.target.value || undefined })}
            >
              {hasAllBosses && <option value="">All bosses</option>}
              {bossOptions.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {!isAllCycles && stage && (
        <div className="sc-boss-picker">
          {hasAllBosses && (
            <button
              className={cssJoin(["is-all", bossId ? "" : "active"])}
              aria-pressed={!bossId}
              onClick={() => onChange({ bossId: undefined })}
            >
              All bosses
            </button>
          )}
          {stage.solo.map(
            (id) =>
              id && (
                <button
                  key={id}
                  className={cssJoin([id === bossId ? "active" : ""])}
                  aria-pressed={id === bossId}
                  onClick={() => onChange({ bossId: id })}
                >
                  <BossIcon boss={bosses.bosses[id]} />
                  <span>{translate(bosses.bosses[id]?.name || id)}</span>
                </button>
              ),
          )}
        </div>
      )}

      <CostRanges filters={filters} onChange={onChange} />

      <div className="sc-filters-row">
        <div className="sh-chips sc-rates">
          <span>Show</span>
          {RATES.map((mode) => (
            <button
              key={mode}
              className={cssJoin([mode === rate ? "active" : ""])}
              aria-pressed={mode === rate}
              onClick={() => onChange({ rate: mode })}
            >
              {RATE_LABELS[mode]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

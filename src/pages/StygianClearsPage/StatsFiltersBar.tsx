import { RATE_LABELS, RateMode, StatsFilters } from "./statsFilters";
import React, { useMemo } from "react";
import { cycleOption, getDifficultyOptions } from "./selectOptions";

import { BossFilter } from "./BossFilter";
import { CostRanges, MaxLimitedConstellation } from "./ClearsFiltersBar";
import { FilterSelect } from "./FilterSelect";
import { SegmentedSwitch } from "../../components/SegmentedSwitch";
import { TeamViewToggle } from "./TeamViewToggle";
import { StygianBossesData } from "../StygianHistoryPage/types";
import { getStartedCycles } from "./clearsFilters";
import { useStygianTranslate } from "../StygianHistoryPage/useStygianTranslate";

const RATES: RateMode[] = ["use", "appearance"];

const getRateHint = (rate: RateMode, isTeams?: boolean) => {
  const share = `Share of runs that used the ${isTeams ? "team" : "character"}`;
  if (rate === "appearance") return `${share}.`;
  return `${share}, among players who owned ${isTeams ? "all of its characters" : "them"} at the time.`;
};

type StatsFiltersBarProps = {
  filters: StatsFilters;
  bosses: StygianBossesData;
  hasCycle?: boolean; // trends are always of all cycles
  isTeams?: boolean; // rates of teams instead of characters
  onChange: (filters: Partial<StatsFilters>) => void;
};

export const StatsFiltersBar: React.FC<StatsFiltersBarProps> = ({
  filters,
  bosses,
  hasCycle = true,
  isTeams,
  onChange,
}) => {
  const { difficulty, scheduleId, bossId, rate } = filters;
  const { translate } = useStygianTranslate();

  const cycles = useMemo(() => getStartedCycles(bosses), [bosses]);
  const stage = (cycles.find(({ id }) => id === scheduleId) ?? cycles[0])?.stage;
  const isAllCycles = !hasCycle || scheduleId === "all";

  const difficultyOptions = useMemo(() => getDifficultyOptions(translate), [translate]);

  const cycleOptions = useMemo(
    () => [
      { value: "all", label: "All cycles" },
      ...cycles.map(({ id, stage: cycleStage }) => cycleOption(id, cycleStage)),
    ],
    [cycles],
  );

  return (
    <div className="sc-filters sc-filters-panel">
      <div className="sc-fields">
        <div className="sc-field-group sc-selects">
          {hasCycle && (
            <FilterSelect
              label="Cycle"
              options={cycleOptions}
              value={`${scheduleId ?? cycles[0]?.id}`}
              onChange={(value) => {
                const next = value === "all" ? "all" : +value;
                const nextStage = cycles.find(({ id }) => id === next)?.stage;
                const keepBoss = !nextStage || nextStage.solo.includes(bossId || "");
                onChange({
                  scheduleId: next === cycles[0]?.id ? undefined : next,
                  bossId: keepBoss ? bossId : undefined,
                });
              }}
            />
          )}
          <FilterSelect
            label="Difficulty"
            options={difficultyOptions}
            value={difficulty ?? ""}
            onChange={(value) => onChange({ difficulty: value || undefined })}
          />
        </div>

        <div className="sc-field-group sc-costs">
          <CostRanges filters={filters} onChange={onChange} />
          {isTeams && (
            <MaxLimitedConstellation value={filters.maxLimitedConstellation} onChange={onChange} />
          )}
        </div>

        <div className="sc-field-group sc-switches sc-rates">
          <SegmentedSwitch
            label="Show"
            options={RATES.map((mode) => ({ value: mode, label: RATE_LABELS[mode] }))}
            value={rate}
            onChange={(mode) => onChange({ rate: mode })}
          />
          <p className="sc-rate-hint">{getRateHint(rate, isTeams)}</p>
          {isTeams && <TeamViewToggle biggerTitle="Bigger character icons" />}
        </div>
      </div>

      <BossFilter
        bosses={bosses}
        stageBosses={isAllCycles ? undefined : stage?.solo}
        bossId={bossId}
        onChange={(next) => onChange({ bossId: next })}
      />
    </div>
  );
};

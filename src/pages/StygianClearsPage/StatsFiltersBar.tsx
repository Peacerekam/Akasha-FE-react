import { BossIcon, DifficultyBadge } from "../StygianHistoryPage/StygianHistoryParts";
import { RATE_LABELS, RateMode, StatsFilters, getStartedCycles } from "./statsFilters";
import React, { useMemo } from "react";
import { bossOption, cycleOption, difficultyOption } from "./selectOptions";

import { CostRanges } from "./ClearsFiltersBar";
import { DIFFICULTY_NAMES } from "../StygianHistoryPage/stygianHistoryUtils";
import { FilterSelect } from "./FilterSelect";
import { SegmentedSwitch } from "../../components/SegmentedSwitch";
import { StygianBossesData } from "../StygianHistoryPage/types";
import { useStygianTranslate } from "../StygianHistoryPage/useStygianTranslate";

const RATES: RateMode[] = ["appearance", "use"];

type StatsFiltersBarProps = {
  filters: StatsFilters;
  bosses: StygianBossesData;
  hasCycle?: boolean; // trends are always of all cycles
  onChange: (filters: Partial<StatsFilters>) => void;
};

export const StatsFiltersBar: React.FC<StatsFiltersBarProps> = ({
  filters,
  bosses,
  hasCycle = true,
  onChange,
}) => {
  const { difficulty, scheduleId, bossId, rate } = filters;
  const { translate } = useStygianTranslate();

  const cycles = useMemo(() => getStartedCycles(bosses), [bosses]);
  const stage = (cycles.find(({ id }) => id === scheduleId) ?? cycles[0])?.stage;
  const isAllCycles = !hasCycle || scheduleId === "all";

  const difficultyOptions = useMemo(
    () => [
      { value: "all", label: "All difficulties" },
      {
        value: "",
        label: `${translate(DIFFICULTY_NAMES[6])} + ${translate(DIFFICULTY_NAMES[5])}`,
        icon: (
          <>
            <DifficultyBadge difficulty={6} />
            <DifficultyBadge difficulty={5} />
          </>
        ),
      },
      ...[6, 5, 4, 3, 2, 1].map((d) => difficultyOption(d, translate)),
    ],
    [translate],
  );

  const cycleOptions = useMemo(
    () => [
      { value: "all", label: "All cycles" },
      ...cycles.map(({ id, stage: cycleStage }) => cycleOption(id, cycleStage)),
    ],
    [cycles],
  );

  const bossOptions = useMemo(
    () => [
      { value: "", label: "All bosses" },
      ...Object.entries(bosses.bosses)
        .map(([id, boss]) => bossOption(id, translate(boss.name), boss))
        .sort((a, b) => a.label.localeCompare(b.label)),
    ],
    [bosses, translate],
  );

  return (
    <div className="sc-filters sc-filters-panel">
      <div className="sc-filters-row">
        {hasCycle && (
          <FilterSelect
            label="Cycle"
            className="sc-cycle-select"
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
          className="sc-difficulty-select"
          options={difficultyOptions}
          value={difficulty ?? ""}
          onChange={(value) => onChange({ difficulty: value || undefined })}
        />

        {isAllCycles && (
          <FilterSelect
            label="Boss"
            className="sc-boss-select"
            options={bossOptions}
            value={bossId ?? ""}
            isSearchable
            onChange={(value) => onChange({ bossId: value || undefined })}
          />
        )}

        <CostRanges filters={filters} onChange={onChange} />
      </div>

      {!isAllCycles && stage && (
        <SegmentedSwitch
          className="sc-boss-switch"
          label="Boss"
          options={[
            { value: "", label: "All bosses" },
            ...stage.solo.flatMap((id) =>
              id
                ? [
                    {
                      value: id,
                      label: (
                        <>
                          <BossIcon boss={bosses.bosses[id]} />
                          <span>{translate(bosses.bosses[id]?.name || id)}</span>
                        </>
                      ),
                    },
                  ]
                : [],
            ),
          ]}
          value={bossId ?? ""}
          onChange={(value) => onChange({ bossId: value || undefined })}
        />
      )}

      <div className="sc-filters-row">
        <div className="sc-field sc-rates">
          <span>Show</span>
          <SegmentedSwitch
            label="Show"
            options={RATES.map((mode) => ({ value: mode, label: RATE_LABELS[mode] }))}
            value={rate}
            onChange={(mode) => onChange({ rate: mode })}
          />
        </div>
      </div>
    </div>
  );
};

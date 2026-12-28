import { ClearTimes, CyclesTable, DifficultyTable, SelectProps } from "./DistributionParts";
import { DIRE, formatCount, profilesText } from "./distribution";
import React, { useContext, useMemo } from "react";

import { DifficultyBadge } from "../StygianHistoryPage/StygianHistoryParts";
import { DistributionData } from "./statsTypes";
import { FilterSelect } from "./FilterSelect";
import { SettingsContext } from "../../context/SettingsProvider/SettingsProvider";
import { StatsFilters } from "./statsFilters";
import { StatsState } from "./StatsParts";
import { StygianBossesData } from "../StygianHistoryPage/types";
import { cycleOption } from "./selectOptions";
import { useDistribution } from "./useDistribution";
import { useOwnClears } from "./useOwnClears";

// the user's clears in the chosen cycle, a click shows the times of their difficulty
const OwnClears: React.FC<Omit<SelectProps, "difficulty">> = ({ cycle, ownClears, onSelect }) => {
  const { getTopRanking } = useContext(SettingsContext);
  return (
    <div className="sc-own-clears">
      {ownClears
        .filter(({ scheduleId }) => scheduleId === cycle.scheduleId)
        .map(({ uid, name, color, difficulty, seconds, stygianRanking, stygianOutOf }) => (
          <button key={uid} onClick={() => onSelect(difficulty)}>
            <b style={{ color }}>{name}</b>
            <DifficultyBadge difficulty={difficulty} totalTime={seconds} />
            {seconds}s
            {typeof stygianRanking === "number" && !!stygianOutOf && (
              <span title={`${formatCount(stygianRanking)} / ${formatCount(stygianOutOf)}`}>
                top {getTopRanking(stygianRanking, stygianOutOf)}%
              </span>
            )}
          </button>
        ))}
    </div>
  );
};

type DifficultyViewProps = {
  filters: StatsFilters;
  bosses: StygianBossesData;
  latestCycleId?: number; // what no scheduleId in the URL stands for
  onChange: (filters: Partial<StatsFilters>) => void;
};

const Distribution: React.FC<DifficultyViewProps & { data: DistributionData }> = ({
  data: { cycles, binSize },
  filters,
  bosses,
  latestCycleId,
  onChange,
}) => {
  // the latest cycle may not have a leaderboard yet
  const cycle =
    cycles.find(({ scheduleId }) => scheduleId === filters.scheduleId) ?? cycles[cycles.length - 1];
  const difficulty = Number(filters.difficulty) || DIRE; // "all" too
  const ownClears = useOwnClears();

  const cycleOptions = useMemo(
    () =>
      [...cycles]
        .reverse()
        .flatMap(({ scheduleId }) =>
          bosses.stages[scheduleId] ? [cycleOption(scheduleId, bosses.stages[scheduleId])] : [],
        ),
    [cycles, bosses],
  );

  const toCycleFilter = (scheduleId: number) => ({
    scheduleId: scheduleId === latestCycleId ? undefined : scheduleId,
    // a boss of another cycle would be dropped anyway
    bossId: scheduleId === cycle.scheduleId ? filters.bossId : undefined,
  });
  const select = (nextDifficulty: number, scheduleId = cycle.scheduleId) =>
    onChange({ difficulty: `${nextDifficulty}`, ...toCycleFilter(scheduleId) });
  const selection = { cycle, difficulty, ownClears, onSelect: select };

  return (
    <>
      <div className="sc-filters sc-filters-panel sc-difficulty-filters">
        <FilterSelect
          label="Cycle"
          options={cycleOptions}
          value={`${cycle.scheduleId}`}
          onChange={(value) => onChange(toCycleFilter(+value))}
        />
        <p className="sc-rate-hint">
          Best clears of {profilesText(cycle.profiles)} on the leaderboard.
        </p>
        <OwnClears cycle={cycle} ownClears={ownClears} onSelect={select} />
      </div>
      <div className="sc-difficulty">
        <DifficultyTable {...selection} />
        <ClearTimes {...selection} binSize={binSize} />
      </div>
      <CyclesTable cycles={cycles} {...selection} />
    </>
  );
};

export const DifficultyView: React.FC<DifficultyViewProps> = (props) => {
  const { data, isLoading, isError } = useDistribution();

  return (
    <StatsState
      isLoading={isLoading}
      isError={isError}
      isEmpty={!data?.cycles.length}
      hasData={!!data}
    >
      {!!data?.cycles.length && <Distribution {...props} data={data} />}
    </StatsState>
  );
};

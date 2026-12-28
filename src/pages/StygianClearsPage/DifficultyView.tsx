import {
  DistributionCycle,
  DistributionDifficulty,
  DistributionResponse,
  DistributionData,
  ProfileClear,
} from "./statsTypes";
import { FAST_DIRE_TIME, getStygianMedal } from "../../utils/stygianMedal";
import React, { Suspense, lazy, useContext, useEffect, useMemo, useRef } from "react";
import { RateBar, StatsState } from "./StatsParts";
import { StatsFilters, formatRate } from "./statsFilters";
import { clickOnEnterOrSpace, moveBetweenCells } from "../../utils/keyboard";

import { DIFFICULTY_NAMES } from "../StygianHistoryPage/stygianHistoryUtils";
import { DifficultyBadge } from "../StygianHistoryPage/StygianHistoryParts";
import { FilterSelect } from "./FilterSelect";
import { SessionDataContext } from "../../context/SessionData/SessionDataContext";
import { SettingsContext } from "../../context/SettingsProvider/SettingsProvider";
import { StygianBossesData } from "../StygianHistoryPage/types";
import type { TimesBin } from "./TimesChart";
import { cssJoin, uidsToQuery } from "../../utils/helpers";
import { cycleOption } from "./selectOptions";
import { useStygianStats } from "./useStygianStats";
import { useStygianTranslate } from "../StygianHistoryPage/useStygianTranslate";

const TimesChart = lazy(() => import("./TimesChart").then((m) => ({ default: m.TimesChart })));

const DIRE = 6;
const NO_PARAMS = {};

const formatCount = (count: number) => count.toLocaleString();
const profilesText = (count: number) => `${formatCount(count)} profile${count === 1 ? "" : "s"}`;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

// a clear of one of the user's bound accounts
type OwnClear = ProfileClear & { name: string; color: string; picture?: string };

// by account, distinct with color blindness too. The same as the selection for a single one
const OWN_COLORS = ["orange", "#a99bff", "#ff6fb5"];
const OTHER_OWN_COLOR = "#e8eff0";

// "You", or the nicknames when several accounts have clears
const useOwnClears = () => {
  const { boundAccounts } = useContext(SessionDataContext);
  const uids = uidsToQuery(boundAccounts.map(({ uid }) => uid));
  const { response } = useStygianStats<{ data: ProfileClear[] }>(
    "stats/distribution/profiles",
    uids ? { uids } : undefined,
  );

  return useMemo(() => {
    // in the order of the accounts; after logging out the last response is still there
    const accounts = boundAccounts
      .map((account) => ({
        account,
        clears: (response?.data || []).filter(({ uid }) => uid === `${account.uid}`),
      }))
      .filter(({ clears }) => clears.length);

    return accounts.flatMap(({ account, clears }, i) => {
      const { uid, playerInfo, profilePictureLink } = account;
      const name: string = accounts.length === 1 ? "You" : playerInfo?.nickname || `${uid}`;
      const color = OWN_COLORS[i] ?? OTHER_OWN_COLOR;
      const picture: string | undefined = profilePictureLink || undefined;
      return clears.map((clear): OwnClear => ({ ...clear, name, color, picture }));
    });
  }, [boundAccounts, response]);
};

const clearsText = (clears: OwnClear[]) =>
  clears.map(({ name, seconds }) => `${name}: ${seconds}s`).join(", ");

// Menacing and higher end at 360s, the times of the others can be longer than the chart
const getChartEnd = (difficulty: number) => (difficulty >= 4 ? 360 : 600);

// profiles with a better clear than any on this difficulty
const countHigher = (cycle: DistributionCycle, difficulty: number) =>
  sum(cycle.difficulties.filter((d) => d.difficulty > difficulty).map((d) => d.profiles));

const toChartBins = (
  cycle: DistributionCycle,
  { difficulty, bins }: DistributionDifficulty,
  binSize: number,
  ownClears: OwnClear[], // on this difficulty
): TimesBin[] => {
  let reached = countHigher(cycle, difficulty);
  const end = getChartEnd(difficulty);
  const length = Math.max(end / binSize, bins.length);
  return Array.from({ length }, (_, i) => {
    const profiles = bins[i] ?? 0;
    const from = i * binSize;
    const to = from + binSize;
    reached += profiles;
    const isOpen = from >= end;
    const own = ownClears.filter(({ seconds }) => seconds > from && (isOpen || seconds <= to));
    return {
      from,
      to,
      profiles,
      label: isOpen ? `Over ${end}s` : `${from + 1}-${to}s`,
      details: [
        profilesText(profiles),
        `Top ${formatRate(reached / cycle.profiles)} of the cycle`,
        ...own.map((clear) => clearsText([clear])),
      ],
      isOpen,
      isFast: getStygianMedal(difficulty, to) !== difficulty,
    };
  });
};

type SelectProps = {
  cycle: DistributionCycle;
  difficulty: number;
  ownClears: OwnClear[]; // in all cycles
  onSelect: (difficulty: number, scheduleId?: number) => void;
};

const DifficultyTable: React.FC<SelectProps> = ({
  cycle,
  difficulty: selected,
  ownClears,
  onSelect,
}) => {
  const { translate } = useStygianTranslate();
  return (
    <table className="sc-difficulty-table">
      <thead>
        <tr>
          <th>Difficulty</th>
          <th>Share</th>
          <th title="Share of profiles that cleared this difficulty or a higher one">Top</th>
          <th title="Median clear time">Median</th>
        </tr>
      </thead>
      <tbody>
        {cycle.difficulties.map(({ difficulty, profiles, medianTime }) => {
          const own = ownClears.filter(
            (c) => c.scheduleId === cycle.scheduleId && c.difficulty === difficulty,
          );
          return (
            <tr
              key={difficulty}
              className={cssJoin([difficulty === selected ? "active" : ""])}
              onClick={() => onSelect(difficulty)}
            >
              <th scope="row">
                {/* its click goes to the row */}
                <button aria-pressed={difficulty === selected}>
                  <DifficultyBadge difficulty={difficulty} />
                  {translate(DIFFICULTY_NAMES[difficulty])}
                  {own.map((clear) => (
                    <span
                      key={clear.uid}
                      className={clear.name === "You" ? "sc-own-tag" : "sc-own-dot"}
                      style={{ background: clear.color }}
                      title={clearsText([clear])}
                    >
                      {clear.name === "You" && "You"}
                    </span>
                  ))}
                </button>
              </th>
              <td className="share">
                <RateBar rate={profiles / cycle.profiles} title={profilesText(profiles)} />
              </td>
              <td>
                {profiles
                  ? formatRate((countHigher(cycle, difficulty) + profiles) / cycle.profiles)
                  : "-"}
              </td>
              <td>{medianTime === null ? "-" : `${medianTime}s`}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

type ClearTimesProps = Omit<SelectProps, "onSelect"> & { binSize: number };

const ClearTimes: React.FC<ClearTimesProps> = ({ cycle, difficulty, ownClears, binSize }) => {
  const { translate } = useStygianTranslate();
  const row = cycle.difficulties.find((d) => d.difficulty === difficulty);
  const own = useMemo(
    () => ownClears.filter((c) => c.scheduleId === cycle.scheduleId && c.difficulty === difficulty),
    [ownClears, cycle, difficulty],
  );
  const bins = useMemo(
    () => (row ? toChartBins(cycle, row, binSize, own) : []),
    [cycle, row, binSize, own],
  );
  const marks = useMemo(() => {
    const end = bins[bins.length - 1]?.to ?? 0;
    return own.map((clear) => ({
      position: Math.min(clear.seconds, end),
      label: `${clear.name} ${clear.seconds}s`,
      color: clear.color,
      picture: clear.picture,
    }));
  }, [own, bins]);
  const name = translate(DIFFICULTY_NAMES[difficulty]);
  const fast = sum(bins.filter(({ isFast }) => isFast).map(({ profiles }) => profiles));

  return (
    <div className="sc-times-panel">
      <h3>
        {name} clear times in {cycle.version}
      </h3>
      {row?.profiles ? (
        <>
          <p className="sc-times-summary">
            <span>
              Median <b>{row.medianTime}s</b>
            </span>
            <span>
              Fastest 10% <b>{row.top10Time}s or less</b>
            </span>
            {difficulty === DIRE && (
              <span className="fast">
                <DifficultyBadge difficulty={DIRE} totalTime={FAST_DIRE_TIME} />
                {FAST_DIRE_TIME}s or less <b>{formatRate(fast / row.profiles)}</b>
              </span>
            )}
          </p>
          <Suspense fallback={<div className="sc-chart" />}>
            <TimesChart
              bins={bins}
              marks={marks}
              label={[
                `${name} clear times of ${profilesText(row.profiles)}, median ${row.medianTime}s`,
                ...own.map((clear) => clearsText([clear])),
              ].join(", ")}
            />
          </Suspense>
        </>
      ) : (
        <p className="sh-empty">Nobody cleared it in this cycle.</p>
      )}
    </div>
  );
};

// share of every difficulty in each cycle, a click shows its times above
const CyclesTable: React.FC<SelectProps & { cycles: DistributionCycle[] }> = ({
  cycles,
  cycle: selected,
  difficulty: selectedDifficulty,
  ownClears,
  onSelect,
}) => {
  const { translate } = useStygianTranslate();
  const difficulties = selected.difficulties.map(({ difficulty }) => difficulty);

  // opens at the selected cycle, the newest ones are on the right
  const tableRef = useRef<HTMLDivElement>(null);
  const selectedHeaderRef = useRef<HTMLTableCellElement>(null);
  useEffect(() => {
    const table = tableRef.current;
    const header = selectedHeaderRef.current;
    if (table && header) table.scrollLeft = header.offsetLeft - table.clientWidth / 2;
  }, []);

  // Tab goes to the selected cell (or the first one), arrow keys to the others
  const isFilled = (row: number, cycle: DistributionCycle) => !!cycle.difficulties[row].profiles;
  const selectedRow = difficulties.indexOf(selectedDifficulty);
  const focusRow = isFilled(selectedRow, selected)
    ? selectedRow
    : difficulties.findIndex((_, row) => isFilled(row, selected));

  return (
    <div className="sh-table-wrap" ref={tableRef}>
      <table
        className="sc-trends-table sc-cycles-table"
        role="grid"
        aria-label="Share of each difficulty by cycle"
        onKeyDown={moveBetweenCells}
      >
        <thead>
          <tr>
            <th className="corner">Share by cycle</th>
            {cycles.map((cycle) => (
              <th key={cycle.scheduleId} ref={cycle === selected ? selectedHeaderRef : undefined}>
                {cycle.version}
                <small>{formatCount(cycle.profiles)}</small>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {difficulties.map((difficulty, row) => (
            <tr key={difficulty}>
              <th className="name" scope="row">
                <span className="sc-difficulty-name">
                  <DifficultyBadge difficulty={difficulty} />
                  {translate(DIFFICULTY_NAMES[difficulty])}
                </span>
              </th>
              {cycles.map((cycle) => {
                const { profiles, medianTime } = cycle.difficulties[row];
                const own = ownClears.filter(
                  (c) => c.scheduleId === cycle.scheduleId && c.difficulty === difficulty,
                );
                if (!profiles) return <td key={cycle.scheduleId} />;
                const isSelected = cycle === selected && difficulty === selectedDifficulty;
                const rate = profiles / cycle.profiles;
                return (
                  <td
                    key={cycle.scheduleId}
                    className={cssJoin(["filled", isSelected ? "active" : ""])}
                    style={{ "--rate": rate } as React.CSSProperties}
                    title={[
                      `${profilesText(profiles)}, median ${medianTime}s`,
                      ...own.map((clear) => clearsText([clear])),
                    ].join("\n")}
                    aria-selected={isSelected}
                    tabIndex={cycle === selected && row === focusRow ? 0 : -1}
                    onClick={() => onSelect(difficulty, cycle.scheduleId)}
                    onKeyDown={clickOnEnterOrSpace}
                  >
                    {formatRate(rate)}
                    {own.map(({ uid, color }, i) => (
                      <i key={uid} style={{ background: color, right: i * 11 }} />
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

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
  // every cycle and difficulty at once
  const { response, isLoading, isError } = useStygianStats<DistributionResponse>(
    "stats/distribution",
    NO_PARAMS,
  );
  const data = response?.data;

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

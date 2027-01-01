import {
  DIRE,
  OwnClear,
  clearsText,
  countHigher,
  formatCount,
  profilesText,
  sum,
  toChartBins,
} from "./distribution";
import React, { Suspense, lazy, useEffect, useMemo, useRef } from "react";
import { clickOnEnterOrSpace, moveBetweenCells } from "../../utils/keyboard";

import { DIFFICULTY_NAMES } from "../StygianHistoryPage/stygianHistoryUtils";
import { DifficultyBadge } from "../StygianHistoryPage/StygianHistoryParts";
import { DistributionCycle } from "./statsTypes";
import { FAST_DIRE_TIME } from "../../utils/stygianMedal";
import { Link } from "react-router-dom";
import { RateBar } from "./StatsParts";
import { cssJoin } from "../../utils/helpers";
import { formatRate } from "./statsFilters";
import { setProfileMarkers, useMarkedClears, useProfileMarkers } from "./useProfileMarkers";
import { useStygianTranslate } from "../StygianHistoryPage/useStygianTranslate";

const TimesChart = lazy(() => import("./TimesChart").then((m) => ({ default: m.TimesChart })));

export type SelectProps = {
  cycle: DistributionCycle;
  difficulty: number;
  ownClears: OwnClear[]; // in all cycles
  onSelect: (difficulty: number, scheduleId?: number) => void;
};

export const DifficultyTable: React.FC<SelectProps> = ({
  cycle,
  difficulty: selected,
  ownClears,
  onSelect,
}) => {
  const { translate } = useStygianTranslate();
  const markedClears = useMarkedClears(ownClears);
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
          const own = markedClears.filter(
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

const MarkersCheckbox: React.FC = () => (
  <label title="Your bound accounts and favourited profiles">
    <input
      type="checkbox"
      checked={useProfileMarkers()}
      onChange={(event) => setProfileMarkers(event.target.checked)}
    />
    Profile markers
  </label>
);

type ClearTimesProps = Omit<SelectProps, "onSelect"> & { binSize: number };

export const ClearTimes: React.FC<ClearTimesProps> = ({
  cycle,
  difficulty,
  ownClears,
  binSize,
}) => {
  const { translate } = useStygianTranslate();
  const markedClears = useMarkedClears(ownClears);
  const row = cycle.difficulties.find((d) => d.difficulty === difficulty);
  const own = useMemo(
    () =>
      markedClears.filter((c) => c.scheduleId === cycle.scheduleId && c.difficulty === difficulty),
    [markedClears, cycle, difficulty],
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
      shortLabel: `${clear.seconds}s`,
      color: clear.color,
      picture: clear.picture,
    }));
  }, [own, bins]);
  const name = translate(DIFFICULTY_NAMES[difficulty]);
  const fast = sum(bins.filter(({ isFast }) => isFast).map(({ profiles }) => profiles));

  return (
    <div className="sc-times-panel">
      <header>
        <h3>
          {name} clear times in {cycle.version}
        </h3>
        {!!ownClears.length && <MarkersCheckbox />}
      </header>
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
        <p className="sh-empty">
          {cycle.profiles ? "Nobody cleared it in this cycle." : "No statistics of this cycle yet."}
        </p>
      )}
    </div>
  );
};

type CyclesTableProps = SelectProps & {
  cycles: DistributionCycle[];
  getCycleLink?: (cycle: DistributionCycle) => string; // makes the versions links
};

// share of every difficulty in each cycle, a click selects both
export const CyclesTable: React.FC<CyclesTableProps> = ({
  cycles,
  cycle: selected,
  difficulty: selectedDifficulty,
  ownClears,
  onSelect,
  getCycleLink,
}) => {
  const { translate } = useStygianTranslate();
  const markedClears = useMarkedClears(ownClears);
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
                {getCycleLink ? (
                  <Link
                    to={getCycleLink(cycle)}
                    aria-current={cycle === selected ? "page" : undefined}
                  >
                    {cycle.version}
                    <small>{formatCount(cycle.profiles)}</small>
                  </Link>
                ) : (
                  <>
                    {cycle.version}
                    <small>{formatCount(cycle.profiles)}</small>
                  </>
                )}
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
                const own = markedClears.filter(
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

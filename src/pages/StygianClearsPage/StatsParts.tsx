import { DIFFICULTY_NAMES, getTravelerElement } from "../StygianHistoryPage/stygianHistoryUtils";
import { DifficultyBadge, MiniCharacter } from "../StygianHistoryPage/StygianHistoryParts";
import { RateMode, formatRate, plural } from "./statsFilters";
import { StatsSample, StatsTime } from "./statsTypes";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React from "react";
import { Spinner } from "../../components";
import { clickOnEnterOrSpace } from "../../utils/keyboard";
import { cssJoin } from "../../utils/helpers";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import { useStygianTranslate } from "../StygianHistoryPage/useStygianTranslate";

type CharacterNameProps = {
  character: { characterKey: string; name: string; icon: string | null };
};

export const CharacterName: React.FC<CharacterNameProps> = ({
  character: { characterKey, name, icon },
}) => {
  const { characterName, translate } = useStygianTranslate();
  const character = { key: characterKey, name, icon };
  const element = getTravelerElement(character);
  return (
    <span className="sc-character">
      <MiniCharacter character={character} size={28} />
      <span>
        {characterName(character)}
        {element && ` (${translate(element)})`}
      </span>
    </span>
  );
};

export const RateBar: React.FC<{ rate: number | null; title?: string }> = ({ rate, title }) => (
  <span className="sc-rate" title={title}>
    <span className="sc-rate-track">
      {!!rate && <i style={{ width: `${Math.min(1, rate) * 100}%` }} />}
    </span>
    <span className="sc-rate-value">{formatRate(rate)}</span>
  </span>
);

// "-12%": cleared 12% faster than the median of the same fight
export const RelativeTime: React.FC<{ value: number | null; clears: number }> = ({
  value,
  clears,
}) => {
  if (value === null) return <span>-</span>;
  const percent = Math.round((value - 1) * 100);
  const direction = percent < 0 ? "faster than" : percent > 0 ? "slower than" : "same as";
  return (
    <span
      className={cssJoin(["sh-delta", percent < 0 ? "up" : percent > 0 ? "dn" : "eq"])}
      title={`${percent ? `${Math.abs(percent)}% ` : ""}${direction} the median clear of the same fight (${plural(clears, "clear")})`}
    >
      {percent < 0 ? "−" : percent > 0 ? "+" : ""}
      {Math.abs(percent)}%
    </span>
  );
};

// median (and best) time on each difficulty
export const Times: React.FC<{ times: StatsTime[]; showBest?: boolean }> = ({
  times,
  showBest,
}) => (
  <span className="sc-times">
    {times.map(({ difficulty, medianTime, bestTime, clears }) => (
      <span
        key={difficulty}
        title={`${DIFFICULTY_NAMES[difficulty]}: median ${medianTime}s, best ${bestTime}s (${plural(clears, "clear")})`}
      >
        <DifficultyBadge difficulty={difficulty} />
        {medianTime}s{showBest && clears > 1 && <small>best {bestTime}s</small>}
      </span>
    ))}
  </span>
);

type SortHeaderProps = {
  field: string;
  sort: { field: string; order: number };
  onSort: (field: string) => void;
  title?: string;
  className?: string;
  children: React.ReactNode;
};

export const SortHeader: React.FC<SortHeaderProps> = ({
  field,
  sort,
  onSort,
  title,
  className,
  children,
}) => {
  const isSorted = sort.field === field;
  return (
    <th
      className={cssJoin(["sortable-column", isSorted ? "highlight-cell" : "", className || ""])}
      title={title}
      tabIndex={0}
      aria-sort={isSorted ? (sort.order === -1 ? "descending" : "ascending") : undefined}
      onClick={() => onSort(field)}
      onKeyDown={clickOnEnterOrSpace}
    >
      <span className="header-wrapper">
        {children}
        {isSorted && (
          <FontAwesomeIcon
            className={cssJoin(["sort-direction-icon", sort.order === 1 ? "rotate-180deg" : ""])}
            icon={faChevronDown}
            size="1x"
          />
        )}
      </span>
    </th>
  );
};

type StatsNoteProps = {
  rate: RateMode;
  subject: string; // "the character", "the team"
  sample: Pick<StatsSample, "runs" | "ownershipRuns"> & { players?: number };
};

export const StatsNote: React.FC<StatsNoteProps> = ({ rate, subject, sample }) => {
  const { runs, players, ownershipRuns } = sample;
  return (
    <p className="sh-note sc-stats-note">
      <span>
        {rate === "appearance"
          ? `Share of runs that used ${subject}.`
          : `Share of runs that used ${subject}, among players who owned ${subject === "the team" ? "all of its characters" : "them"} at the time. Known for ${ownershipRuns} of ${runs} runs, the rest have no character list in the upload.`}
      </span>
      <b>
        {plural(runs, "run")}
        {players !== undefined && ` · ${plural(players, "player")}`}
      </b>
    </p>
  );
};

type StatsStateProps = {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean; // nothing for these filters
  hasData: boolean;
  children: React.ReactNode;
};

// the previous statistics stay (dimmed) while new ones load
export const StatsState: React.FC<StatsStateProps> = ({
  isLoading,
  isError,
  isEmpty,
  hasData,
  children,
}) => {
  if (isError) return <p className="sh-empty">Could not load the statistics, try again later.</p>;
  if (!hasData) {
    return (
      <div className="sh-loading">
        <Spinner />
      </div>
    );
  }
  return (
    <div className={cssJoin(["sc-stats", isLoading ? "is-loading" : ""])} aria-busy={isLoading}>
      {isEmpty ? <p className="sh-empty">No clears uploaded for these filters yet.</p> : children}
    </div>
  );
};

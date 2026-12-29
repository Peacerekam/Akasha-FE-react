import {
  BATTLE_TIME_LIMIT,
  getPlayerCharacters,
  getSeasonMonth,
  getVersion,
  versionPillClass,
} from "./stygianHistoryUtils";
import { BossIcon, DifficultyBadge, MiniCharacter } from "./StygianHistoryParts";
import React, { useContext } from "react";
import { StygianBattle, StygianBattleComparison, StygianBossesData, StygianRun } from "./types";

import { GetRunSearch, RunLink } from "./RunLink";
import { Link } from "react-router-dom";
import { SettingsContext } from "../../context/SettingsProvider/SettingsProvider";
import { Spinner } from "../../components/Spinner";
import { filtersToSearch } from "../StygianClearsPage/clearsFilters";
import { formatRate } from "../StygianClearsPage/statsFilters";
import { scrollToTopOnClick } from "../../utils/scrollToTop";
import { useStygianCompare } from "./useStygianCompare";
import { useStygianTranslate } from "./useStygianTranslate";

// with fewer clears of the fight only plain counts are shown, no percentages or median
const MIN_CLEARS = 20;
// with fewer clears of the team its rank is not shown
const MIN_TEAM_CLEARS = 5;

const timeToPercent = (time: number) => `${Math.min(100, (time / BATTLE_TIME_LIMIT) * 100)}%`;

const Rank: React.FC<{ comparison: StygianBattleComparison }> = ({ comparison }) => {
  const { getTopRanking } = useContext(SettingsContext);
  const { faster, outOf } = comparison;
  const rank = faster + 1;
  if (outOf < 2) return <span>-</span>;
  if (outOf < MIN_CLEARS) {
    return (
      <span>
        {rank} / {outOf}
      </span>
    );
  }
  return <span title={`${rank} / ${outOf}`}>Top {getTopRanking(rank, outOf)}%</span>;
};

const TeamUsage: React.FC<{ battle: StygianBattle; comparison: StygianBattleComparison }> = ({
  battle,
  comparison,
}) => {
  const { outOf, teamClears, teamFaster } = comparison;
  if (teamClears < 2) return <span>No one else used this team</span>;

  const search = filtersToSearch({
    mode: "solo",
    difficulty: `${battle.difficulty}`,
    scheduleId: battle.scheduleId,
    bossId: battle.bossId || undefined,
    characters: battle.characterKeys.map((key) => ({ key })),
  });
  const count = `${teamClears} of ${outOf}`;

  return (
    <span>
      Team used by{" "}
      <Link
        to={`/stygian?${search}`}
        title={`${count} clears, click to show them`}
        onClick={(event) => {
          event.stopPropagation(); // the row opens the run
          scrollToTopOnClick(event);
        }}
      >
        {outOf < MIN_CLEARS ? count : formatRate(teamClears / outOf)}
      </Link>
      {teamClears >= MIN_TEAM_CLEARS && (
        <>
          {" "}
          <span className="sh-compare-team-rank" title="Rank among the clears with this team">
            · {teamFaster + 1} / {teamClears} with it
          </span>
        </>
      )}
    </span>
  );
};

const BattleRow: React.FC<{
  battle: StygianBattle;
  comparison?: StygianBattleComparison;
  runSearch: string;
}> = ({ battle, comparison, runSearch }) => {
  const { bossName } = useStygianTranslate();
  const hasMedian = !!comparison && comparison.outOf >= MIN_CLEARS;

  return (
    <RunLink className="sh-compare-row clickable" search={runSearch}>
      <div className="sh-boss small" title={bossName(battle) || undefined}>
        <BossIcon boss={battle.boss} />
      </div>
      <div>
        <div className="sh-bar">
          <i style={{ width: timeToPercent(battle.battleTime) }} />
          {hasMedian && (
            <b
              className="sh-compare-median"
              style={{ left: timeToPercent(comparison.medianTime) }}
              title={`Median: ${comparison.medianTime}s`}
            />
          )}
          <span>{battle.battleTime}s</span>
        </div>
        <div className="sh-compare-info">
          <span className="sh-mini-team">
            {getPlayerCharacters(battle).map((character) => (
              <MiniCharacter key={character.key} character={character} size={28} />
            ))}
          </span>
          {comparison && (
            <span className="sh-compare-text">
              {hasMedian && <span>Median {comparison.medianTime}s</span>}
              {comparison.outOf < 2 ? (
                <span>No other clears yet</span>
              ) : (
                // It has its own link. One directly inside of the row's link is
                // invalid; the <object>, which only shows its content, separates them
                <object>
                  <TeamUsage battle={battle} comparison={comparison} />
                </object>
              )}
            </span>
          )}
        </div>
      </div>
      <div className="sh-compare-rank">{comparison ? <Rank comparison={comparison} /> : "-"}</div>
    </RunLink>
  );
};

type CompareViewProps = {
  uid?: string;
  runs: StygianRun[]; // solo runs, newest first
  bosses?: StygianBossesData;
  refreshKey?: unknown; // a new value loads the comparison again (after an upload)
  getRunSearch: GetRunSearch;
};

// Each solo battle next to every other uploaded clear of the same fight
export const CompareView: React.FC<CompareViewProps> = ({
  uid,
  runs,
  bosses,
  refreshKey,
  getRunSearch,
}) => {
  const { comparisons, error } = useStygianCompare(uid, refreshKey);

  if (!comparisons) {
    if (error) return <p className="sh-empty">{error}</p>;
    return (
      <div className="sh-loading">
        <Spinner />
      </div>
    );
  }

  return (
    <>
      {/* <p className="sh-note">
        Compared with every uploaded clear of the same boss, cycle and difficulty. The white line is
        the median time.
      </p> */}
      <div className="sh-rematches">
        {runs.map((run) => {
          const version = getVersion(bosses, run);
          return (
            <section className="sh-rematch sh-compare" key={run.scheduleId}>
              <header>
                <h4>
                  {getSeasonMonth(bosses, run)}
                  {version && <span className={versionPillClass(version)}>{version}</span>}
                </h4>
                <div className="sh-rematch-summary">
                  <DifficultyBadge difficulty={run.difficulty} totalTime={run.totalTime} />
                  {run.totalTime}s
                </div>
              </header>
              {run.battles.map((battle) => (
                <BattleRow
                  key={battle.battlefield}
                  battle={battle}
                  comparison={battle._id ? comparisons[battle._id] : undefined}
                  runSearch={getRunSearch(run)}
                />
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
};

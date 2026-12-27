import {
  BATTLEFIELD_COLORS,
  BATTLE_TIME_LIMIT,
  BossClears,
  CharacterUsage,
  DIFFICULTY_NAMES,
  PairsData,
  chronological,
  compareVersions,
  getBossClears,
  getCharacterUsage,
  getLatestConstellations,
  getPairs,
  getPlayerCharacters,
  getRarity,
  getRematches,
  getSeasonMonth,
  getTravelerElement,
  getVersion,
  isObtainedByCycle,
  naturalBreaks,
  pairKey,
} from "./stygianHistoryUtils";
import {
  BossIcon,
  ConstellationBadge,
  DifficultyBadge,
  MiniCharacter,
  StygianModal,
} from "./StygianHistoryParts";
import React, { useMemo, useState } from "react";
import { StygianBattle, StygianBossesData, StygianRun } from "./types";
import { applyModalBodyStyle, getRelativeCoords, splitStygianEnemyName } from "../../utils/helpers";

import { STAT_KEYS } from "../../components/StatIcon";
import { clickOnEnterOrSpace, moveBetweenCells } from "../../utils/keyboard";
import { cssJoin } from "../../utils/helpers";
import { useStygianTranslate } from "./useStygianTranslate";
import { useTierSettings } from "./useTierSettings";

type StatsViewProps = {
  runs: StygianRun[]; // solo runs
  bosses?: StygianBossesData;
  releaseVersions?: Record<string, string | null>; // character key -> "6.7"
  obtainedDates?: Record<string, string>; // character key -> ISO date
  onGoToRun: (run: StygianRun) => void;
};

const seasonLabel = (bosses: StygianBossesData | undefined, run: StygianRun) => {
  const version = getVersion(bosses, run);
  // return `${getSeasonMonth(bosses, run)}${version ? ` · ${version}` : ""}`;
  return `${version}${version ? ` · ${getSeasonMonth(bosses, run)}` : ""}`;
};

const TeamMinis: React.FC<{ battle: StygianBattle }> = ({ battle }) => (
  <span className="sh-mini-team">
    {getPlayerCharacters(battle).map((c) => (
      <MiniCharacter key={c.key} character={c} size={28} />
    ))}
  </span>
);

const ModalBossIcon: React.FC<{ battle: StygianBattle }> = ({ battle }) => {
  const { bossName } = useStygianTranslate();
  return battle.boss ? (
    <span className="sh-uses-boss" title={bossName(battle) || undefined}>
      <BossIcon boss={battle.boss} />
    </span>
  ) : null;
};

// ------------------------------------------------------------------
// Difficulty filter of the tier lists
// ------------------------------------------------------------------

const useDifficultyFilter = (runs: StygianRun[]) => {
  // difficulties toggled off; anything not listed here is included, so
  // difficulties that show up later (new upload) default to "on"
  const [hidden, setHidden] = useState<Set<number>>(() => new Set());
  const counts = useMemo(() => {
    const counts = new Map<number, number>();
    runs.forEach((r) => counts.set(r.difficulty, (counts.get(r.difficulty) || 0) + 1));
    return counts;
  }, [runs]);
  const filteredRuns = useMemo(() => runs.filter((r) => !hidden.has(r.difficulty)), [runs, hidden]);
  const toggle = (difficulty: number) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(difficulty)) next.delete(difficulty);
      else next.add(difficulty);
      return next;
    });
  return { hidden, counts, filteredRuns, toggle };
};

const DifficultyChips: React.FC<{
  filter: ReturnType<typeof useDifficultyFilter>;
}> = ({ filter: { hidden, counts, toggle } }) => (
  <div className="sh-chips sh-difficulty-chips">
    <span className="label-for-toggles">Difficulties:</span>
    {[6, 5, 4, 3, 2, 1].map((d) => {
      const count = counts.get(d) || 0;
      const available = count > 0;
      return (
        <button
          key={d}
          className={cssJoin([available && !hidden.has(d) ? "active" : ""])}
          disabled={!available}
          title={available ? undefined : "No records at this difficulty"}
          onClick={() => toggle(d)}
        >
          <DifficultyBadge difficulty={d} />
          {DIFFICULTY_NAMES[d]} {count > 0 ? `(${count})` : ""}
        </button>
      );
    })}
  </div>
);

// ------------------------------------------------------------------
// Tier list: in how many rotations each character was used
// ------------------------------------------------------------------

// Bottom (1 rotation) -> top (most rotations): muted grays warming up
// through cool blues and violets into pink, orange and bright gold.
const TIER_COLOR_STOPS: [number, number, number][] = [
  [0xc8, 0xc8, 0xc8], // gray
  [0xb4, 0xbe, 0xcc], // blue-gray
  [0x8f, 0xc4, 0xf2], // sky blue
  [0xa8, 0x9c, 0xff], // periwinkle
  [0xd8, 0x8c, 0xf8], // violet
  [0xff, 0x8a, 0xc8], // pink
  [0xff, 0xa8, 0x70], // orange
  [0xff, 0xd8, 0x4a], // gold
];

const getTierColor = (n: number, max: number) => {
  const t = max > 1 ? (n - 1) / (max - 1) : 1;
  const pos = t * (TIER_COLOR_STOPS.length - 1);
  const i = Math.min(Math.floor(pos), TIER_COLOR_STOPS.length - 2);
  const f = pos - i;
  const [a, b] = [TIER_COLOR_STOPS[i], TIER_COLOR_STOPS[i + 1]];
  const mix = (k: number) => Math.round(a[k] + (b[k] - a[k]) * f);
  const base = `rgb(${mix(0)}, ${mix(1)}, ${mix(2)})`;
  // a soft sheen that grows stronger toward the top tiers
  const sheen = `rgba(255, 255, 255, ${(0.55 * t).toFixed(2)})`;
  return `linear-gradient(135deg, ${sheen} 0%, transparent 55%), ${base}`;
};

// "% since release" and "% since obtained" rows: 100%, then 90%+ down to 10%+, then <10%
const PERCENT_ROWS = 11;
const percentRow = (share: number) => (share >= 1 ? 10 : Math.floor(share * 10));
const percentLabel = (row: number) => (row === 10 ? "100%" : row === 0 ? "<10%" : `${row * 10}%`);

type RankedUsage = CharacterUsage & {
  used: number; // cycles used in
  possible: number; // cycles since release, or since obtained
  share: number; // used / possible
  release?: string;
  obtainedAt?: string; // only when ranked by it
};

// tells the Traveler's tiles apart, they share one portrait
const TravelerElement: React.FC<{ character: RankedUsage["character"] }> = ({ character }) => {
  const element = getTravelerElement(character);
  if (!element || !STAT_KEYS[element]) return null;
  return <img className="sh-tier-element" src={STAT_KEYS[element]} alt={element} />;
};

type Tier = { id: number; label: string; color: string; items: RankedUsage[] };
// a row of the character modal: a battle, or a cycle counted for Eminence only
type UseEntry = { run: StygianRun; battle?: StygianBattle };

export const TierView: React.FC<StatsViewProps> = ({
  runs,
  bosses,
  releaseVersions,
  obtainedDates,
  onGoToRun,
}) => {
  const [opened, setOpened] = useState<RankedUsage>();
  const {
    mode: selectedMode,
    withEminence,
    showConstellations,
    updateSettings,
  } = useTierSettings();
  // older exports have no dates, nor do those of an Irminsul started after logging in
  const hasObtainedDates = Object.keys(obtainedDates || {}).length > 0;
  const mode = selectedMode === "obtained" && !hasObtainedDates ? "release" : selectedMode;
  const { characterName, bossName: getBossName } = useStygianTranslate();
  const difficultyFilter = useDifficultyFilter(runs);
  const { filteredRuns } = difficultyFilter;

  // runs uploaded before Eminence was exported have none
  const hasEminence = useMemo(() => runs.some((r) => r.eminence?.length), [runs]);
  const includeEminence = withEminence && hasEminence;

  const usage = useMemo(
    () => Object.values(getCharacterUsage(filteredRuns, includeEminence)),
    [filteredRuns, includeEminence],
  );

  // from all runs, so the difficulty filter doesn't change them
  const constellations = useMemo(() => getLatestConstellations(runs), [runs]);

  // version each character came out in; characters newer than the backend's
  // game data count from the first cycle they show up in (any run, any list)
  const releaseOf = useMemo(() => {
    const firstSeen: Record<string, string> = {};
    for (const run of runs) {
      const version = getVersion(bosses, run);
      if (!version) continue;
      const keys = [
        ...run.battles.flatMap((b) => getPlayerCharacters(b).map((c) => c.key)),
        ...(run.eminence || []).map((c) => c.key),
      ];
      for (const key of keys) {
        if (!firstSeen[key] || compareVersions(version, firstSeen[key]) < 0) {
          firstSeen[key] = version;
        }
      }
    }
    return (key: string) => releaseVersions?.[key] || firstSeen[key];
  }, [runs, bosses, releaseVersions]);

  const ranked = useMemo(
    () =>
      usage.map((u): RankedUsage => {
        const used = u.seasons.size;
        const release = releaseOf(u.character.key);
        // characters without a date count from their release
        const obtainedAt = mode === "obtained" ? obtainedDates?.[u.character.key] : undefined;
        // a cycle missing from the boss data is newer than every release
        const available = filteredRuns.filter((r) => {
          if (obtainedAt) return isObtainedByCycle(bosses, r, obtainedAt);
          const version = getVersion(bosses, r);
          return !release || !version || compareVersions(version, release) >= 0;
        }).length;
        const possible = Math.max(used, available);
        return {
          ...u,
          used,
          possible,
          share: possible ? used / possible : 0,
          release,
          obtainedAt,
        };
      }),
    [usage, filteredRuns, bosses, releaseOf, mode, obtainedDates],
  );

  const latest = (u: CharacterUsage) => Math.max(...Array.from(u.seasons.keys()));
  const byRarity = (a: RankedUsage, b: RankedUsage) =>
    getRarity(b.character) - getRarity(a.character) ||
    latest(b) - latest(a) ||
    a.character.key.localeCompare(b.character.key);

  const tiers: Tier[] = [];
  if (mode === "count") {
    const max = Math.max(0, ...ranked.map((u) => u.used));
    for (let n = max; n >= 1; n--) {
      tiers.push({
        id: n,
        label: `${n}`,
        color: getTierColor(n, max),
        items: ranked.filter((u) => u.used === n).sort(byRarity),
      });
    }
  } else {
    // from 100% down to the lowest row that has anyone
    const lowest = Math.min(PERCENT_ROWS, ...ranked.map((u) => percentRow(u.share)));
    for (let row = PERCENT_ROWS - 1; row >= lowest; row--) {
      tiers.push({
        id: row,
        label: percentLabel(row),
        color: getTierColor(row + 1, PERCENT_ROWS),
        items: ranked
          .filter((u) => percentRow(u.share) === row)
          .sort((a, b) => b.share - a.share || b.used - a.used || byRarity(a, b)),
      });
    }
  }

  const percent = (u: RankedUsage) => Math.round(u.share * 100);
  const sinceWhen = (u: RankedUsage) => {
    if (u.obtainedAt) return `since obtained on ${u.obtainedAt.slice(0, 10)}`;
    return u.release ? `since its release in ${u.release}` : "since release";
  };
  const tileTitle = (u: RankedUsage) =>
    mode === "count"
      ? `${characterName(u.character)} · ${u.used} rotation${u.used > 1 ? "s" : ""}`
      : `${characterName(u.character)} · ${u.used} of ${u.possible} cycles ${sinceWhen(u)} (${percent(u)}%)`;

  return (
    <>
      {/* <div className="sh-view-header">
        <span>
          Tier List ·{" "}
          {mode === "count" ? "cycles used" : "share of cycles since release"} (solo)
        </span>
        <span>{filteredRuns.length} cycles</span>
      </div> */}
      <p className="sh-note">
        {mode === "count"
          ? "Each character counts once per cycle, whichever battlefield they were on."
          : `Cycles each character was used in, out of your cycles since the version ${
              mode === "obtained" ? "you got them in" : "they came out in"
            }.`}
      </p>
      {/* side by side in the share image (share.scss) */}
      <div className="sh-tier-chip-rows">
        <div className="sh-chips sh-tier-options">
          <span className="label-for-toggles">Rank by:</span>
          <button
            className={cssJoin([mode === "count" ? "active" : ""])}
            onClick={() => updateSettings({ mode: "count" })}
          >
            Total used
          </button>
          <button
            className={cssJoin([mode === "release" ? "active" : ""])}
            onClick={() => updateSettings({ mode: "release" })}
          >
            % since release
          </button>
          <button
            className={cssJoin([mode === "obtained" ? "active" : ""])}
            disabled={!hasObtainedDates}
            title={
              hasObtainedDates
                ? "Counts from when each character was added to the account, e.g. on a banner rerun"
                : "No obtained dates: upload a newer Irminsul export, with Irminsul started before logging in"
            }
            onClick={() => updateSettings({ mode: "obtained" })}
          >
            % since obtained
          </button>
          <button
            className={cssJoin([
              "sh-toggle",
              "sh-constellations-toggle",
              showConstellations ? "active" : "",
            ])}
            aria-pressed={showConstellations}
            title="Constellation of each character in the latest cycle they were used in"
            onClick={() => updateSettings({ showConstellations: !showConstellations })}
          >
            <span className="sh-toggle-track" />
            Show Constellations
          </button>
          <button
            className={cssJoin(["sh-toggle", includeEminence ? "active" : ""])}
            aria-pressed={includeEminence}
            disabled={!hasEminence}
            title={
              hasEminence
                ? "Also count characters granted Eminence: everyone you cleared Dire with in that cycle, in any run"
                : "No Eminence data: upload a newer Irminsul export to get it"
            }
            onClick={() => updateSettings({ withEminence: !withEminence })}
          >
            <span className="sh-toggle-track" />
            Include Eminence
          </button>
        </div>
        <DifficultyChips filter={difficultyFilter} />
      </div>
      <div className="sh-tier sh-character-tier">
        {tiers.map(({ id, label, color, items }) => (
          <div className="sh-tier-row" key={id}>
            <div className="sh-tier-label" style={{ background: color }}>
              {label}
            </div>
            <div className="sh-tier-items">
              {items.map((u) => (
                <button
                  key={u.character.key}
                  className={cssJoin(["sh-tier-tile", getRarity(u.character) === 4 ? "r4" : ""])}
                  title={tileTitle(u)}
                  onClick={(event) => {
                    setOpened(u);
                    const offsets = getRelativeCoords(event);
                    applyModalBodyStyle(offsets);
                  }}
                >
                  <MiniCharacter character={u.character} />
                  <TravelerElement character={u.character} />
                  {showConstellations && (
                    <ConstellationBadge constellation={constellations[u.character.key]} />
                  )}
                  {mode !== "count" && (
                    <span className="sh-tier-share">
                      {u.used}/{u.possible}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
        {!tiers.length && (
          <p className="sh-muted sh-empty">
            {runs.length ? "No solo records for selected difficulties." : "No solo records."}
          </p>
        )}
      </div>

      {opened && (
        <StygianModal
          onClose={() => setOpened(undefined)}
          title={
            <span className="sh-modal-title">
              <MiniCharacter character={opened.character} size={44} />
              <span>
                {characterName(opened.character)}
                <span className="sh-muted sh-modal-subtitle">
                  {mode === "count"
                    ? `Used in ${opened.used} of ${filteredRuns.length} solo rotations`
                    : `Used in ${opened.used} of ${opened.possible} cycles ${sinceWhen(opened)} (${percent(opened)}%)`}
                </span>
              </span>
            </span>
          }
        >
          <div className="sh-uses">
            {Array.from(opened.seasons.values())
              .sort((a, b) => b.run.scheduleId - a.run.scheduleId)
              .flatMap(({ run, battlefields }): UseEntry[] => {
                // counted only because of Eminence
                if (!battlefields.length) return [{ run }];
                return battlefields
                  .map((bf) => run.battles.find((b) => b.battlefield === bf))
                  .filter((b): b is StygianBattle => !!b)
                  .map((battle) => ({ run, battle }));
              })
              .map(({ run, battle }) => {
                const goToRun = () => {
                  setOpened(undefined);
                  onGoToRun(run);
                };

                if (!battle) {
                  return (
                    <div
                      key={`${run.scheduleId}-eminence`}
                      className="clickable"
                      role="button"
                      tabIndex={0}
                      onClick={goToRun}
                      onKeyDown={clickOnEnterOrSpace}
                    >
                      <span className="sh-uses-main">
                        <DifficultyBadge difficulty={6} />
                        <span className="sh-uses-boss sh-uses-eminence">E</span>
                        <span>
                          {seasonLabel(bosses, run)}
                          <span className="sh-muted sh-block">
                            Eminence · Dire clear outside the best run
                          </span>
                        </span>
                      </span>
                    </div>
                  );
                }

                const bossName = getBossName(battle);
                return (
                  <div
                    key={`${run.scheduleId}-${battle.battlefield}`}
                    className="clickable"
                    role="button"
                    tabIndex={0}
                    onClick={goToRun}
                    onKeyDown={clickOnEnterOrSpace}
                  >
                    <span className="sh-uses-main">
                      <DifficultyBadge difficulty={run.difficulty} totalTime={run.totalTime} />
                      <ModalBossIcon battle={battle} />
                      <span>
                        {seasonLabel(bosses, run)} · {battle.battleTime}s
                        <span className="sh-muted sh-block">
                          {/* {translate("Battlefield")} {battle.battlefield} */}
                          {/* {bossName ? ` · ${bossName}` : ""} */}
                          {bossName ? `${bossName}` : ""}
                        </span>
                      </span>
                    </span>
                    <TeamMinis battle={battle} />
                  </div>
                );
              })}
          </div>
        </StygianModal>
      )}
    </>
  );
};

// ------------------------------------------------------------------
// Boss tiers: bosses by the best time they were cleared in, tiers cut
// where the player's own times are furthest apart
// ------------------------------------------------------------------

const TIER_LETTERS = ["S+", "S", "A", "B", "C", "D", "E", "F"];
const bestTime = (c: BossClears) => c.best.battle.battleTime;

type BossTier = {
  id: number;
  label: string;
  range: string;
  color: string;
  items: BossClears[];
};

export const BossTierView: React.FC<StatsViewProps> = ({ runs, bosses, onGoToRun }) => {
  const [opened, setOpened] = useState<BossClears>();
  const { bossName: getBossName } = useStygianTranslate();
  const difficultyFilter = useDifficultyFilter(runs);
  const { filteredRuns } = difficultyFilter;

  const clears = useMemo(() => getBossClears(filteredRuns), [filteredRuns]);
  // a medal on each tile only when the best clears aren't all of one difficulty
  const mixedDifficulties = new Set(clears.map((c) => c.best.run.difficulty)).size > 1;

  const tiers = useMemo((): BossTier[] => {
    // at most one tier per two bosses (but two tiers for two bosses)
    const maxima = naturalBreaks(
      clears.map(bestTime),
      Math.min(TIER_LETTERS.length, Math.max(2, Math.ceil(clears.length / 2))),
    );
    return maxima.map((max, i) => {
      const items = clears
        .filter((c) => bestTime(c) <= max && (i === 0 || bestTime(c) > maxima[i - 1]))
        .sort(
          (a, b) =>
            bestTime(a) - bestTime(b) ||
            b.best.run.difficulty - a.best.run.difficulty ||
            b.best.run.scheduleId - a.best.run.scheduleId,
        );
      const min = bestTime(items[0]);
      return {
        id: i,
        label: TIER_LETTERS[i],
        range: min === max ? `${max}s` : `${min}–${max}s`,
        color: getTierColor(maxima.length - i, maxima.length),
        items,
      };
    });
  }, [clears]);

  const tileTitle = ({ best: { run, battle } }: BossClears) =>
    [
      getBossName(battle),
      `${battle.battleTime}s`,
      DIFFICULTY_NAMES[run.difficulty],
      seasonLabel(bosses, run),
    ]
      .filter(Boolean)
      .join(" · ");

  const openedName = opened && getBossName(opened.best.battle);

  return (
    <>
      <p className="sh-note">
        Each boss by its fastest clear on the highest difficulty you fought it on.
      </p>
      <div className="sh-tier-chip-rows">
        <DifficultyChips filter={difficultyFilter} />
      </div>
      <div className="sh-tier sh-boss-tier">
        {tiers.map(({ id, label, range, color, items }) => (
          <div className="sh-tier-row" key={id}>
            <div className="sh-tier-label" style={{ background: color }}>
              <span>
                {label}
                <small>{range}</small>
              </span>
            </div>
            <div className="sh-tier-items">
              {items.map((c) => (
                <button
                  key={c.bossId}
                  className="sh-tier-tile"
                  title={tileTitle(c)}
                  onClick={(event) => {
                    setOpened(c);
                    const offsets = getRelativeCoords(event);
                    applyModalBodyStyle(offsets);
                  }}
                >
                  <BossIcon boss={c.boss} />
                  {mixedDifficulties && (
                    <span className="sh-tier-medal">
                      <DifficultyBadge difficulty={c.best.run.difficulty} />
                    </span>
                  )}
                  <span className="sh-tier-share">{bestTime(c)}s</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        {!tiers.length && (
          <p className="sh-muted sh-empty">
            {runs.length ? "No solo records for selected difficulties." : "No solo records."}
          </p>
        )}
      </div>

      {opened && (
        <StygianModal
          onClose={() => setOpened(undefined)}
          title={
            <span className="sh-modal-title">
              <span className="sh-uses-boss">
                <BossIcon boss={opened.boss} />
              </span>
              <span>
                {openedName || "?"}
                <span className="sh-muted sh-modal-subtitle">
                  Best {bestTime(opened)}s on {DIFFICULTY_NAMES[opened.best.run.difficulty]} ·{" "}
                  {opened.fights.length} clear
                  {opened.fights.length > 1 ? "s" : ""}
                </span>
              </span>
            </span>
          }
        >
          <div className="sh-uses">
            {opened.fights.map(({ run, battle }) => (
              <div
                key={`${run.scheduleId}-${battle.battlefield}`}
                className="clickable"
                role="button"
                tabIndex={0}
                onKeyDown={clickOnEnterOrSpace}
                onClick={() => {
                  setOpened(undefined);
                  onGoToRun(run);
                }}
              >
                <span className="sh-uses-main">
                  <DifficultyBadge difficulty={run.difficulty} totalTime={run.totalTime} />
                  <span>
                    {battle.battleTime}s
                    <span className="sh-muted sh-block">{seasonLabel(bosses, run)}</span>
                  </span>
                </span>
                <TeamMinis battle={battle} />
              </div>
            ))}
          </div>
        </StygianModal>
      )}
    </>
  );
};

// ------------------------------------------------------------------
// Rematches: same boss, same difficulty, different rotation
// ------------------------------------------------------------------

export const RematchView: React.FC<StatsViewProps> = ({ runs, bosses, onGoToRun }) => {
  const groups = useMemo(() => getRematches(runs), [runs]);
  const { translate, language } = useStygianTranslate();

  // let faster = 0;
  // let slower = 0;
  // for (const group of groups) {
  //   const first = group.fights[0].battle.battleTime;
  //   const last = group.fights[group.fights.length - 1].battle.battleTime;
  //   if (last < first) faster++;
  //   else if (last > first) slower++;
  // }

  return (
    <>
      {/* <div className="sh-view-header">
        <span>Rematches · same boss, different version (solo)</span>
        <span>{groups.length} bosses</span>
      </div> */}
      {/* <p className="sh-note">
        {faster} faster on the latest attempt than the first, {slower} slower. Bars are
        battle time out of the {BATTLE_TIME_LIMIT}s limit; gold is the best attempt.
        Change is against the previous attempt. Click a row to open that cycle.
      </p> */}
      <div className="sh-rematches">
        {groups.map((group) => {
          const times = group.fights.map((f) => f.battle.battleTime);
          const best = Math.min(...times);
          const diff = times[times.length - 1] - times[0];
          // "Boss: Epithet" -> name on top, epithet below, as in the stygian tables
          const [baseName, nameCont] = splitStygianEnemyName(
            translate(group.boss.levelName || group.boss.name),
            language,
          );

          return (
            <section className="sh-rematch" key={`${group.bossId}:${group.difficulty}`}>
              <header>
                <div className="sh-boss small">
                  <BossIcon boss={group.boss} />
                </div>
                <h4 className={group.difficulty === 6 ? "dire" : ""}>
                  <b>{baseName}</b>
                  {nameCont && <span className="sh-boss-subname">{nameCont}</span>}
                </h4>
                <div className="sh-rematch-summary">
                  <DifficultyBadge difficulty={group.difficulty} />
                  <br />
                  {group.fights.length} attempts
                  <br />
                  {diff === 0 ? "same time" : `${diff < 0 ? "" : "+"}${diff}s first → latest`}
                </div>
              </header>
              {group.fights.map(({ run, battle }, i) => {
                const prev = i > 0 ? group.fights[i - 1].battle.battleTime : null;
                const delta = prev === null ? null : battle.battleTime - prev;
                const deltaClass = delta === null || delta === 0 ? "eq" : delta < 0 ? "up" : "dn";

                return (
                  <div
                    className="sh-rematch-row clickable"
                    key={`${run.scheduleId}-${battle.battlefield}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => onGoToRun(run)}
                    onKeyDown={clickOnEnterOrSpace}
                  >
                    <div className="sh-when">
                      <b>v{getVersion(bosses, run) || "?"}</b>
                      {getSeasonMonth(bosses, run)}
                      {/*  · BF{battle.battlefield} */}
                    </div>
                    <div>
                      <div className="sh-bar">
                        <i
                          className={battle.battleTime === best ? "best" : ""}
                          style={{
                            width: `${Math.min(100, (battle.battleTime / BATTLE_TIME_LIMIT) * 100)}%`,
                          }}
                        />
                        <span>{battle.battleTime}s</span>
                      </div>
                      <TeamMinis battle={battle} />
                    </div>
                    <div className={`sh-delta ${deltaClass}`}>
                      {delta === null
                        ? "first"
                        : delta === 0
                          ? "±0s"
                          : `${delta < 0 ? "−" : "+"}${Math.abs(delta)}s`}
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
        {!groups.length && (
          <p className="sh-muted sh-empty">No boss appears in more than one rotation yet.</p>
        )}
      </div>
    </>
  );
};

// ------------------------------------------------------------------
// Heatmap: characters x rotations, cell = battlefield
// ------------------------------------------------------------------

export const HeatmapView: React.FC<StatsViewProps> = ({ runs, bosses, onGoToRun }) => {
  const seasons = useMemo(() => chronological(runs), [runs]);
  const { translate, characterName, bossName: getBossName } = useStygianTranslate();

  const rows = useMemo(() => {
    const byKey: Record<
      string,
      {
        character: StygianBattle["teams"][number]["characters"][number];
        cells: Record<number, { battle: StygianBattle; isTop: boolean }>;
        count: number;
      }
    > = {};

    seasons.forEach((run, si) => {
      for (const battle of run.battles) {
        const top = [battle.strongestSingleStrike?.character, battle.highestTotalDamage?.character];
        for (const character of getPlayerCharacters(battle)) {
          if (!byKey[character.key]) byKey[character.key] = { character, cells: {}, count: 0 };
          const row = byKey[character.key];
          if (!row.cells[si]) row.count++;
          row.cells[si] = { battle, isTop: top.includes(character.key) };
        }
      }
    });

    const lastSeason = (cells: Record<number, unknown>) =>
      Math.max(...Object.keys(cells).map(Number));

    return Object.values(byKey).sort(
      (a, b) =>
        b.count - a.count ||
        lastSeason(b.cells) - lastSeason(a.cells) ||
        a.character.key.localeCompare(b.character.key),
    );
  }, [seasons]);

  return (
    <>
      {/* <div className="sh-view-header">
        <span>Heatmap · characters by rotation (solo)</span>
        <span>
          {rows.length} characters · {seasons.length} cycles
        </span>
      </div> */}
      {/* <div className="sh-legend">
        {[1, 2, 3].map((bf) => (
          <span key={bf}>
            <i style={{ background: BATTLEFIELD_COLORS[bf] }} />
            {translate("Battlefield")} {bf}
          </span>
        ))}
        <span>Icon: the boss they fought</span>
        <span>★ strongest strike or highest total damage in that battle</span>
        <span>Click a cell to open that rotation.</span>
      </div> */}
      <div className="sh-table-wrap">
        <table className="sh-heatmap" role="grid" onKeyDown={moveBetweenCells}>
          <thead>
            <tr>
              <th className="corner" />
              {seasons.map((run) => (
                <th key={run.scheduleId}>
                  v{getVersion(bosses, run) || "?"}
                  <small>{getSeasonMonth(bosses, run)}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={row.character.key}>
                <td className="name">
                  <div>
                    <MiniCharacter character={row.character} size={30} />
                    {characterName(row.character)}
                    <em>{row.count}</em>
                  </div>
                </td>
                {seasons.map((run, si) => {
                  const cell = row.cells[si];
                  if (!cell) return <td key={si} className="cell empty" />;
                  const { battle, isTop } = cell;
                  const bossName = getBossName(battle);
                  return (
                    <td
                      key={si}
                      className="cell filled"
                      style={{
                        background: BATTLEFIELD_COLORS[battle.battlefield] || "#999",
                      }}
                      title={`${characterName(row.character)} · v${getVersion(bosses, run) || "?"} · ${translate("Battlefield")} ${battle.battlefield}${bossName ? ` · ${bossName}` : ""}`}
                      // Tab goes to the first cell, arrow keys to the others
                      tabIndex={
                        ri === 0 && !seasons.some((_, i) => i < si && row.cells[i]) ? 0 : -1
                      }
                      onClick={() => onGoToRun(run)}
                      onKeyDown={clickOnEnterOrSpace}
                    >
                      <div className="sh-cell-boss">
                        {battle.boss ? <BossIcon boss={battle.boss} /> : battle.battlefield}
                      </div>
                      {isTop && <sup>★</sup>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

// ------------------------------------------------------------------
// Pairs: in how many rotations two characters shared a team
// ------------------------------------------------------------------

export const PairsView: React.FC<StatsViewProps> = ({ runs, bosses, onGoToRun }) => {
  const [minUses, setMinUses] = useState(2);
  const [openedPair, setOpenedPair] = useState<string>();
  const { characterName, bossName: getBossName } = useStygianTranslate();
  const data: PairsData = useMemo(() => getPairs(runs), [runs]);
  const { used, pairs } = data;
  const characterOf = (key: string) => used[key]?.character ?? { key };
  const nameOf = (key: string) => characterName(characterOf(key));

  const characters = Object.values(used)
    .filter((u) => u.count >= minUses)
    .sort((a, b) => b.count - a.count || a.character.key.localeCompare(b.character.key));
  const max = Math.max(1, ...Object.values(pairs).map((p) => p.length));
  const top = Object.entries(pairs)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .slice(0, 12);

  // Tab goes to the first filled cell, arrow keys to the others
  type Used = (typeof characters)[number];
  const isPair = (a: Used, b: Used) =>
    a !== b && !!pairs[pairKey(a.character.key, b.character.key)];
  const firstRow = characters.find((a) => characters.some((b) => isPair(a, b)));
  const firstColumn = firstRow && characters.find((b) => isPair(firstRow, b));

  const cell = (a: Used, b: Used) => {
    if (a.character.key === b.character.key) {
      return (
        <td
          key={b.character.key}
          className="pair self"
          title={`${nameOf(a.character.key)}: ${a.count} cycles`}
        >
          {a.count}
        </td>
      );
    }
    const key = pairKey(a.character.key, b.character.key);
    const n = pairs[key]?.length || 0;
    if (!n) return <td key={b.character.key} className="pair" />;

    const k = n / max;
    const background = `rgba(${Math.round(66 + 189 * k)},${Math.round(106 + 105 * k)},${Math.round(116 - 39 * k)},${0.35 + 0.65 * k})`;
    return (
      <td
        key={b.character.key}
        className="pair filled"
        style={{ background, color: k > 0.5 ? "#101414" : "#fff" }}
        title={`${nameOf(a.character.key)} + ${nameOf(b.character.key)}: ${n} rotation${n > 1 ? "s" : ""} together`}
        tabIndex={a === firstRow && b === firstColumn ? 0 : -1}
        onKeyDown={clickOnEnterOrSpace}
        onClick={(event) => {
          setOpenedPair(key);
          const offsets = getRelativeCoords(event);
          applyModalBodyStyle(offsets);
        }}
      >
        {n}
      </td>
    );
  };

  const opened = openedPair ? openedPair.split("|") : null;
  const openedFights = openedPair ? pairs[openedPair] || [] : [];

  return (
    <>
      {/* <div className="sh-view-header">
        <span>Pairs · cycles two characters shared a team (solo)</span>
        <span>{characters.length} characters</span>
      </div> */}
      {top.length > 0 && (
        <aside className="sh-top-pairs">
          <h4>Most common pairs</h4>
          <div className="sh-top-pairs-grid">
            {top.map(([key, fights]) => {
              const [a, b] = key.split("|");
              return (
                <button
                  key={key}
                  onClick={(event) => {
                    setOpenedPair(key);
                    const offsets = getRelativeCoords(event);
                    applyModalBodyStyle(offsets);
                  }}
                >
                  <span className="sh-two">
                    <MiniCharacter character={characterOf(a)} size={30} />
                    <MiniCharacter character={characterOf(b)} size={30} />
                  </span>
                  <span>
                    {nameOf(a)} + {nameOf(b)}
                  </span>
                  <b>{fights.length}</b>
                </button>
              );
            })}
          </div>
        </aside>
      )}
      <div className="sh-chips">
        Show characters used in at least
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            className={cssJoin([n === minUses ? "active" : ""])}
            onClick={() => setMinUses(n)}
          >
            {n}
          </button>
        ))}
        rotation(s).
      </div>
      <div className="sh-table-wrap">
        <table className="sh-pairs" role="grid" onKeyDown={moveBetweenCells}>
          <thead>
            <tr>
              <th className="corner" />
              {characters.map((u) => (
                <th key={u.character.key} title={nameOf(u.character.key)}>
                  <MiniCharacter character={u.character} size={32} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {characters.map((a) => (
              <tr key={a.character.key}>
                <td className="name">
                  <div>
                    <MiniCharacter character={a.character} size={28} />
                    {nameOf(a.character.key)}
                  </div>
                </td>
                {characters.map((b) => cell(a, b))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {opened && (
        <StygianModal
          onClose={() => setOpenedPair(undefined)}
          title={
            <span className="sh-modal-title">
              {opened.map((key) => (
                <MiniCharacter key={key} character={characterOf(key)} size={44} />
              ))}
              <span>
                {nameOf(opened[0])} + {nameOf(opened[1])}
                <span className="sh-muted sh-modal-subtitle">
                  Same team in {openedFights.length} solo rotation
                  {openedFights.length > 1 ? "s" : ""}
                </span>
              </span>
            </span>
          }
        >
          <div className="sh-uses">
            {[...openedFights].reverse().map(({ run, battle }) => {
              const bossName = getBossName(battle);
              return (
                <div
                  key={`${run.scheduleId}-${battle.battlefield}`}
                  className="clickable"
                  role="button"
                  tabIndex={0}
                  onKeyDown={clickOnEnterOrSpace}
                  onClick={() => {
                    setOpenedPair(undefined);
                    onGoToRun(run);
                  }}
                >
                  <span className="sh-uses-main">
                    <DifficultyBadge difficulty={run.difficulty} totalTime={run.totalTime} />
                    <ModalBossIcon battle={battle} />
                    <span>
                      {seasonLabel(bosses, run)} · {battle.battleTime}s
                      {bossName && <span className="sh-muted sh-block">{bossName}</span>}
                    </span>
                  </span>
                  <TeamMinis battle={battle} />
                </div>
              );
            })}
          </div>
        </StygianModal>
      )}
    </>
  );
};

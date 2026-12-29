import {
  BossIcon,
  CharacterIcon,
  CharacterWeapon,
  ConstellationBadge,
  DifficultyBadge,
  MiniCharacter,
} from "./StygianHistoryParts";
import { useStygianTranslate } from "./useStygianTranslate";
import {
  ELEMENT_COLORS,
  findBattleCharacter,
  getActiveSets,
  getGearStatus,
  getSeasonMonth,
  getVersion,
  versionPillClass,
} from "./stygianHistoryUtils";
import {
  OpenedCharacter,
  StygianBattle,
  StygianBossesData,
  StygianCharacter,
  StygianDamageStat,
  StygianMode,
  StygianRun,
} from "./types";
import { RankBadge, RankModeToggle } from "./stygianRanks";
import React, { useContext, useEffect, useRef } from "react";
import {
  applyModalBodyStyle,
  artifactIdFromIcon,
  cssJoin,
  getRelativeCoords,
  toShortThousands,
} from "../../utils/helpers";

import { GetRunSearch } from "./RunLink";
import { Link } from "react-router-dom";
import { AssetFallback } from "../../components/AssetFallback";
import { WeaponIconsContext } from "./WeaponIconsContext";
import { STAT_KEYS } from "../../components/StatIcon";
import { SettingsContext } from "../../context/SettingsProvider/SettingsProvider";

// top % leaderboard rank of the clear; solo runs only (co-op runs have no rank)
const RunRankBadge: React.FC<{ run: StygianRun; label?: string }> = ({ run, label }) => {
  const { getTopRanking } = useContext(SettingsContext);
  const { stygianRanking: ranking, stygianOutOf: outOf } = run;
  if (typeof ranking !== "number" || !ranking || !outOf) return null;

  const top = getTopRanking(ranking, outOf);
  return (
    <span
      className={cssJoin(["sh-run-rank", top <= 1 ? "is-top1" : ""])}
      title={`${ranking} / ${outOf}`}
    >
      {label ? `${label} ` : ""}
      {top || "?"}%
    </span>
  );
};

const RunRankNumBadge: React.FC<{ run: StygianRun; label?: string }> = ({ run, label }) => {
  const { getTopRanking } = useContext(SettingsContext);
  const { stygianRanking: ranking, stygianOutOf: outOf } = run;
  if (typeof ranking !== "number" || !ranking || !outOf) return null;

  const top = getTopRanking(ranking, outOf);
  return (
    <span
      className={cssJoin(["sh-run-rank", "sh-run-rank-num", top <= 1 ? "is-top1" : ""])}
      title={`${ranking} / ${outOf}`}
    >
      {label ? `${label} ` : ""}
      {`${run.stygianRanking} / ${toShortThousands(run.stygianOutOf || 0)}`}
    </span>
  );
};

// active artifact set effects, shown in the bottom right of the portrait
const ArtifactSetBadges: React.FC<{ character: StygianCharacter }> = ({ character }) => {
  const { language } = useStygianTranslate();
  // with artifacts missing, a 2-pc could really be a 4-pc (or a different 2-pc
  // combo), so only a 4-pc, which a missing piece doesn't change, is shown
  const isIncomplete = (character.artifacts?.length || 0) < 5;
  const sets = getActiveSets(character).filter((set) => !isIncomplete || set.pieces === 4);
  if (!sets.length) return null;

  return (
    <div className="sh-card-sets">
      {sets.map((set) => (
        <span
          key={set.setKey}
          className="sh-card-set"
          title="" // keeps the card's own title from covering the tooltip
          data-gi-type="artifact"
          data-gi-id={artifactIdFromIcon(set.icon ?? undefined)}
          data-gi-index={0} // 0 = Flower
          data-gi-lang={language}
        >
          {set.icon ? (
            <AssetFallback alt={set.setName} src={set.icon} isArtifact />
          ) : (
            <span className="sh-card-set-fallback" />
          )}
          <span className="sh-card-set-pieces">{set.pieces}</span>
        </span>
      ))}
    </div>
  );
};

type CharacterTileProps = {
  character: StygianCharacter;
  battleId?: string; // solo only
  mode: StygianMode;
  onOpen: (character: StygianCharacter) => void;
};

const CharacterTile: React.FC<CharacterTileProps> = ({ character, battleId, mode, onOpen }) => {
  const isSolo = mode === "solo";
  const { translate, characterName } = useStygianTranslate();
  const name = characterName(character);
  const { artifactsCount, hasWeapon, isComplete } = getGearStatus(character);
  const showWeapon = useContext(WeaponIconsContext) !== null && isSolo;

  const content = (
    <>
      <div className="sh-card-img">
        <CharacterIcon character={character} />
        {isSolo && <span className="sh-card-show-build">Show card</span>}
      </div>
      {STAT_KEYS[character.element] ? (
        <img
          className="sh-card-element"
          src={STAT_KEYS[character.element]}
          alt={character.element}
          title={character.element}
        />
      ) : (
        <span
          className="sh-card-element fallback"
          style={{ background: ELEMENT_COLORS[character.element] || "#888" }}
          title={character.element}
        />
      )}
      <ConstellationBadge constellation={character.constellation} />
      {isSolo && <RankBadge character={character} battleId={battleId} />}
      {isSolo && <ArtifactSetBadges character={character} />}
      {isSolo && !isComplete && (
        <span
          className="sh-card-warn"
          title={`Incomplete gear: ${hasWeapon ? "weapon matched" : "no weapon"}, ${artifactsCount}/5 artifacts`}
        >
          {hasWeapon ? "" : "W✗ "}
          {artifactsCount}/5
        </span>
      )}
      <div className="sh-card-lv">
        {translate("Lv.")} {character.level}
      </div>
      {showWeapon && <CharacterWeapon weapon={character.weapon} />}
    </>
  );

  const className = cssJoin([
    "sh-card",
    character.rarity === 4 ? "r4" : "",
    showWeapon ? "with-weapon" : "",
  ]);

  // co-op records have no gear, so there is nothing to open
  if (!isSolo) {
    return (
      <div className={className} title={name}>
        {content}
      </div>
    );
  }

  return (
    <button
      className={cssJoin([className, "clickable", character.md5 ? "has-build" : ""])}
      title={name}
      onClick={(event) => {
        onOpen(character);
        const offsets = getRelativeCoords(event);
        applyModalBodyStyle(offsets);
      }}
    >
      {content}
    </button>
  );
};

// 16160888 -> "16.2M", for the narrowest layout (see style.scss)
const formatCompact = (value: number, language: string) => {
  const options: Intl.NumberFormatOptions = {
    notation: "compact",
    maximumSignificantDigits: 3,
  };
  try {
    return new Intl.NumberFormat(language, options).format(value);
  } catch {
    return new Intl.NumberFormat("en", options).format(value);
  }
};

const DamageStat: React.FC<{
  label: string;
  stat: StygianDamageStat;
  battle: StygianBattle;
}> = ({ label, stat, battle }) => {
  const { language } = useStygianTranslate();
  const character = findBattleCharacter(battle, stat?.avatarId);
  const value = stat?.value;
  return (
    <div>
      <MiniCharacter
        className={character?.sideIcon ? "side" : undefined}
        character={character ?? { key: stat?.character || "?" }}
        icon={character?.sideIcon || character?.icon}
      />
      <b>{label}</b>
      <i title={typeof value === "number" ? String(value) : undefined}>
        <span className="sh-stat-full">{value}</span>
        {typeof value === "number" && (
          <span className="sh-stat-compact">{formatCompact(value, language)}</span>
        )}
      </i>
    </div>
  );
};

export const BattleSection: React.FC<{
  battle: StygianBattle;
  playerName?: string;
  onOpenCharacter: (opened: OpenedCharacter) => void;
}> = ({ battle, playerName, onOpenCharacter }) => {
  const { translate, bossName: getBossName } = useStygianTranslate();
  const bossName = getBossName(battle);
  const isCoop = battle.mode === "coop";
  const teams = isCoop
    ? [...battle.teams].sort((a, b) => Number(!!b.isPlayer) - Number(!!a.isPlayer))
    : battle.teams;

  return (
    <section className={cssJoin(["sh-battlefield", isCoop ? "coop" : "solo"])}>
      <h3 className={battle.difficulty >= 6 ? "dire" : ""}>
        <span>
          {translate("Battlefield")} {battle.battlefield}
          {bossName ? `: ${bossName}` : ""}
        </span>
        <span className="sh-battle-time">
          {translate("Battle Time")}: {battle.battleTime}s
        </span>
      </h3>
      <div className="sh-battle-row">
        <div className="sh-boss" title={bossName || "Boss not mapped yet"}>
          <BossIcon boss={battle.boss} />
          {battle.boss?.monsterLevel && (
            <span className="sh-boss-lv">
              {translate("Lv.")} {battle.boss.monsterLevel}
            </span>
          )}
        </div>
        <div className="sh-teams">
          {teams.map((team, i) => (
            <div
              className="sh-team"
              key={i}
              // one column per character in the narrow layout
              style={{ "--team-size": team.characters.length } as React.CSSProperties}
            >
              {isCoop && (
                <div className="sh-team-who">
                  {team.isPlayer === undefined
                    ? `Player ${i + 1}` // lists across players have no "player" side
                    : team.isPlayer
                      ? playerName || "Player"
                      : "Partner"}
                </div>
              )}
              {team.characters.map((character) => (
                <CharacterTile
                  key={character.key}
                  character={character}
                  battleId={battle._id}
                  mode={battle.mode}
                  onOpen={(c) => onOpenCharacter({ character: c, battleId: battle._id })}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="sh-damage-stats">
          <DamageStat
            label={translate("Strongest Single Strike")}
            stat={battle.strongestSingleStrike}
            battle={battle}
          />
          <DamageStat
            label={translate("Highest Total Damage Dealt")}
            stat={battle.highestTotalDamage}
            battle={battle}
          />
        </div>
      </div>
      {/* {!isCoop && battle.buildSource !== "snapshot" && (
        <div className="sh-build-source">
          Builds: <span className={`sh-tag ${battle.buildSource}`}>{battle.buildSource}</span>{" "}
          {ATTRIBUTION_INFO[battle.buildSource]}
          {battle.buildSource !== "none" ? " (for at least one item)" : ""}
        </div>
      )} */}
    </section>
  );
};

type RunsViewProps = {
  runs: StygianRun[];
  mode: StygianMode;
  bosses?: StygianBossesData;
  playerName?: string;
  selectedIndex: number;
  getRunSearch: GetRunSearch;
  onOpenCharacter: (opened: OpenedCharacter) => void;
};

export const RunsView: React.FC<RunsViewProps> = ({
  runs,
  mode,
  bosses,
  playerName,
  selectedIndex,
  getRunSearch,
  onOpenCharacter,
}) => {
  const { translate } = useStygianTranslate();
  const listRef = useRef<HTMLElement>(null);

  // on narrow screens the list is a sideways strip: keep the selected season
  // in view (scrolling only the strip, not the page)
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>(".sh-run-item.active");
    if (!list || !active || list.scrollWidth <= list.clientWidth) return;
    const listRect = list.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    list.scrollTo({
      left:
        list.scrollLeft + activeRect.left - listRect.left - (listRect.width - activeRect.width) / 2,
      behavior: "smooth",
    });
  }, [runs, selectedIndex]);

  if (!runs.length) {
    return <p className="sh-muted sh-empty">No {mode === "solo" ? "solo" : "co-op"} records.</p>;
  }

  const run = runs[selectedIndex] || runs[0];
  const version = getVersion(bosses, run);
  const modeLabel = mode === "solo" ? "Solo" : "Co-Op";

  return (
    <div className={`sh-runs mode-${mode}`}>
      <nav className="sh-run-list" ref={listRef}>
        {runs.map((r, i) => {
          const v = getVersion(bosses, r);
          return (
            <Link
              key={`${r.scheduleId}-${i}`}
              className={cssJoin(["sh-run-item", r === run ? "active" : ""])}
              aria-current={r === run ? "page" : undefined}
              to={{ search: getRunSearch(r) }}
            >
              <div className="sh-run-month">
                {getSeasonMonth(bosses, r)}
                {v && <span className={versionPillClass(v)}>{v}</span>}
              </div>
              <div className="sh-run-time">
                <DifficultyBadge difficulty={r.difficulty} totalTime={r.totalTime} />
                {r.totalTime}s
                <RunRankBadge run={r} />
              </div>
              {/* {r.stygianOutOf && <div className="sh-run-rank-wrapper">
                <span className="sh-run-rank">
                  {toShortThousands(+(r.stygianRanking || 0))} / {toShortThousands(+(r.stygianOutOf || 0))}
                </span>
                <RunRankBadge run={r} />
              </div>} */}
            </Link>
          );
        })}
      </nav>
      <div className="sh-run-detail">
        <div className="sh-run-header">
          <span>
            {translate("Stygian Onslaught")}
            {version ? ` · Version ${version}` : ""}
            <span className="sh-run-mode-wide"> · {modeLabel}</span>
          </span>
          <span>
            {getSeasonMonth(bosses, run)}
            <span className="sh-run-mode-narrow"> · {modeLabel}</span>
          </span>
        </div>
        <div className="sh-best">
          <span>{translate("Best Record")}</span>
          <span className="sh-best-record">
            <RunRankNumBadge run={run} />
            <RunRankBadge run={run} label={"top"} />
            <DifficultyBadge difficulty={run.difficulty} totalTime={run.totalTime} />
            {run.totalTime}s
          </span>
        </div>
        {run.battles.map((battle) => (
          <BattleSection
            key={battle.battlefield}
            battle={battle}
            playerName={playerName}
            onOpenCharacter={onOpenCharacter}
          />
        ))}
        {mode === "solo" && <RankModeToggle />}
      </div>
    </div>
  );
};

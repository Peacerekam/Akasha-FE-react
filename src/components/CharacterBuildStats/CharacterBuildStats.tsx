import "./style.scss";

import {
  FETCH_BUILD_STATS_URL,
  FETCH_TOP_BUILD_STATS_URL,
  artifactIdFromIcon,
  cssJoin,
} from "../../utils/helpers";
import React, { useContext, useEffect, useState } from "react";
import { StatShare, useBuildStats } from "./useBuildStats";
import { faChevronDown, faCircle, faLock } from "@fortawesome/free-solid-svg-icons";

import { AssetFallback } from "../AssetFallback";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { SegmentedSwitch } from "../SegmentedSwitch";
import { Spinner } from "../Spinner";
import { StatIcon } from "../StatIcon";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";

const CONSTELLATIONS = [0, 1, 2, 3, 4, 5, 6];
const MAX_ROWS = CONSTELLATIONS.length; // every list is as long as the constellations

// of the table filters, the other ones don't change the statistics
const SUPPORTED_FILTERS = ["constellation", "weapon.name", "artifactSets_4"];
// these can't make the statistics differ: the character, and several builds per UID (they
// always count)
const IGNORED_FILTERS = ["name", "all"];

const formatBuilds = (count: number) => `${count.toLocaleString()} build${count === 1 ? "" : "s"}`;

type StatsRow = {
  key: React.Key;
  label: React.ReactNode;
  title?: string;
  tooltip?: Record<string, string | number>; // Enka tooltip, replaces the title
  share: number;
  builds: number;
  isFiltered?: boolean; // the table is filtered by it
};

type StatsListProps = { title: string; rows: StatsRow[]; className?: string };

const StatsList: React.FC<StatsListProps> = ({ title, rows, className }) => (
  <section className={className}>
    <h4>{title}</h4>
    <ul>
      {rows.map(({ key, label, title, tooltip, share, builds, isFiltered }) => (
        <li key={key}>
          <span
            className={cssJoin(["build-stats-label", isFiltered ? "is-filtered" : ""])}
            title={tooltip ? undefined : title}
            {...tooltip}
          >
            {label}
          </span>
          <span className="build-stats-bar" title={formatBuilds(builds)}>
            {share > 0 && <i style={{ width: `${share * 100}%` }} />}
          </span>
          <span className="build-stats-share">{(share * 100).toFixed(1)}%</span>
        </li>
      ))}
    </ul>
  </section>
);

type BuildsScope = "all" | "top1";

const SCOPES: { value: BuildsScope; label: string; title: string }[] = [
  { value: "all", label: "All", title: "Every build of this character" },
  { value: "top1", label: "Top 1%", title: "The top 1% of this leaderboard, updated once a day" },
];
// for this tab, the page mounts again when switching to a sub-category
const SCOPE_KEY = "build-stats-scope";

// [text, field, value] of each filter that can make the statistics differ
const parseFilter = (filter: string) =>
  Array.from(filter.matchAll(/\[([^\]]+)\]([^[]+)/g)).filter(
    ([, field]) => !IGNORED_FILTERS.includes(field),
  );

type CharacterBuildStatsProps = {
  character: string; // an id or an English name
  filter?: string; // of CustomTable: "[name]Arlecchino[constellation]6"
  // adds a switch to the top 1% of this leaderboard
  leaderboard?: {
    calculationId: string;
    variant?: string;
    filter?: string; // the filter with the sub-category's, undefined while that one is loading
    topFilter?: string; // only the sub-category's, the table filters don't apply to the top builds
  };
  // called once the statistics have loaded, null: no namecard or they failed to load
  onNamecard?: (character: string, namecard: string | null) => void;
};

// Constellations, weapons, artifact sets and main stats of a character's builds
export const CharacterBuildStats: React.FC<CharacterBuildStatsProps> = ({
  character,
  filter = "",
  leaderboard,
  onNamecard,
}) => {
  const [scope, setScope] = useState<BuildsScope>(() =>
    sessionStorage.getItem(SCOPE_KEY) === "all" ? "all" : "top1",
  );
  const isTop = !!leaderboard && scope === "top1";

  const allFilter = leaderboard ? leaderboard.filter : filter; // of all builds
  const filters = parseFilter((isTop ? leaderboard.topFilter : allFilter) ?? "");
  const supported = filters.filter(([, field]) => SUPPORTED_FILTERS.includes(field));
  const supportedFilter = supported.map(([text]) => text).join("");
  const isFilteredBy = (field: string, value: string) =>
    supported.some(([, f, v]) => f === field && v === value);

  // only on phones, where everything below the constellations is collapsed at first
  const [isExpanded, setIsExpanded] = useState(false);
  const { translate, language } = useContext(TranslationContext);
  const { stats, isError } = useBuildStats(
    isTop
      ? `${FETCH_TOP_BUILD_STATS_URL}${leaderboard.calculationId}`
      : allFilter === undefined
        ? undefined
        : `${FETCH_BUILD_STATS_URL}${encodeURIComponent(character)}`,
    isTop
      ? { variant: leaderboard.variant || "" }
      : supportedFilter
        ? { filter: supportedFilter }
        : ({} as Record<string, string>),
  );

  useEffect(() => {
    if (stats !== undefined || isError) onNamecard?.(character, stats?.namecard ?? null);
  }, [stats, isError, character, onNamecard]);

  const classNames = ["character-build-stats block-highlight", isExpanded ? "is-expanded" : ""];

  const scopeSwitch = leaderboard && (
    <SegmentedSwitch
      className="build-stats-scope"
      label="Builds"
      options={SCOPES}
      value={scope}
      onChange={(next) => {
        setScope(next);
        sessionStorage.setItem(SCOPE_KEY, next);
      }}
    />
  );

  if (isError || stats === null) {
    return (
      <div className={cssJoin(classNames)}>
        {scopeSwitch}
        <p className="build-stats-message">
          {isError
            ? "Could not load the character statistics, try again later."
            : "No top 1% statistics for this leaderboard yet, they are updated once a day."}
        </p>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className={cssJoin([...classNames, "is-loading"])} aria-busy>
        {scopeSwitch}
        <div className="build-stats-spinner">
          <Spinner />
        </div>
      </div>
    );
  }

  // without the sub-category, that one does apply to the top builds
  const isTableFiltered = parseFilter(filter).length > 0;
  const note = isTop
    ? isTableFiltered && "the table filters don't apply here"
    : supported.length < filters.length &&
      "only the constellation, weapon and 4-piece set filters apply here";

  // undefined without an id, e.g. for weapons the backend doesn't know yet
  const toTooltip = (type: string, id: string | number | null | undefined, rest: object) =>
    id ? { "data-gi-type": type, "data-gi-id": id, "data-gi-lang": language, ...rest } : undefined;

  const toRows = (rows: typeof stats.weapons, isArtifact: boolean): StatsRow[] =>
    rows.slice(0, MAX_ROWS).map(({ key, name, icon, weaponId, share, builds, topCombination }) => {
      const label = name ? translate(name) : "2-pc + 2-pc";
      return {
        key,
        title: topCombination
          ? `Most used: ${topCombination.sets.map((set) => translate(set.name)).join(" + ")} (${formatBuilds(topCombination.builds)})`
          : label,
        tooltip: isArtifact
          ? toTooltip("artifact", artifactIdFromIcon(icon || ""), { "data-gi-index": 0 }) // Flower
          : toTooltip("weapon", weaponId, { "data-gi-level": 90, "data-gi-index": 1 }), // R1
        label: (
          <>
            {icon ? (
              <AssetFallback className="table-icon" src={icon} alt="" isArtifact={isArtifact} />
            ) : (
              <span className="table-icon build-stats-set-pair">
                {topCombination?.sets.map((set) => (
                  <AssetFallback key={set.key} src={set.icon || undefined} alt="" isArtifact />
                ))}
              </span>
            )}
            <span>{label}</span>
          </>
        ),
        share,
        builds,
        isFiltered: isFilteredBy(isArtifact ? "artifactSets_4" : "weapon.name", key),
      };
    });

  const toMainStatRows = (rows: StatShare[]): StatsRow[] =>
    rows.map(({ key, share, builds }) => ({
      key,
      title: translate(key),
      label: (
        <>
          <StatIcon name={key} />
          <span>{translate(key)}</span>
        </>
      ),
      share,
      builds,
    }));

  const { sands, goblet, circlet } = stats.mainStats;

  return (
    <div className={cssJoin(classNames)}>
      {scopeSwitch}
      <header>
        <AssetFallback src={stats.icon} alt="" />
        <div>
          <h3>{translate(stats.name)}</h3>
          {formatBuilds(stats.builds)}
          {stats.avgConstellation !== null && ` · average constellation ${stats.avgConstellation}`}
          {note && <span className="build-stats-note"> · {note}</span>}
        </div>
      </header>
      <div className="build-stats-lists">
        <StatsList
          title="Constellations"
          rows={CONSTELLATIONS.map((constellation) => {
            const row = stats.constellations.find((c) => c.constellation === constellation);
            return {
              key: constellation,
              label: (
                <>
                  {stats.constellationIcons &&
                    (constellation > 0 ? (
                      <AssetFallback
                        className="table-icon"
                        src={stats.constellationIcons[constellation - 1]}
                        alt=""
                      />
                    ) : (
                      // C0 has no image, the cards have this one on locked constellations
                      <span className="table-icon build-stats-locked">
                        {/* <FontAwesomeIcon icon={faCircle} /> */}
                        {/* ••• */}
                        ×
                      </span>
                    ))}
                  <span>{`C${constellation}`}</span>
                </>
              ),
              tooltip:
                constellation > 0 && stats.element !== "None"
                  ? toTooltip("constellation", stats.characterId, {
                      "data-gi-index": constellation,
                      "data-gi-args": "enhanced", // as on the cards of level 70+
                    })
                  : undefined,
              share: row?.share ?? 0,
              builds: row?.builds ?? 0,
              isFiltered: isFilteredBy("constellation", `${constellation}`),
            };
          })}
        />
        <StatsList title="Weapons" rows={toRows(stats.weapons, false)} />
        <StatsList title="Artifact sets" rows={toRows(stats.artifactSets, true)} />
        <StatsList className="build-stats-main" title="Sands" rows={toMainStatRows(sands)} />
        <StatsList className="build-stats-main" title="Goblet" rows={toMainStatRows(goblet)} />
        <StatsList className="build-stats-main" title="Circlet" rows={toMainStatRows(circlet)} />
      </div>
      <button
        type="button"
        className="build-stats-toggle"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((prev) => !prev)}
      >
        {isExpanded ? "Hide" : "Show"} weapons and artifacts
        <FontAwesomeIcon
          className={cssJoin(["chevron-down-icon", isExpanded ? "rotate-180deg" : ""])}
          icon={faChevronDown}
          size="1x"
        />
      </button>
    </div>
  );
};

import { BIGGER_TEAM_SCALE, useTeamView } from "./useTeamView";
import { BossIcon, CharacterWeapon } from "../StygianHistoryPage/StygianHistoryParts";
import {
  CalculationTeammate,
  CustomTable,
  Elements,
  LastUpdated,
  RegionBadge,
  RowIndex,
  StygianRankText,
  TeammatesCompact,
} from "../../components";
import {
  ClearsFilters,
  filtersToApiParams,
  filtersToSearch,
  getStartedCycles,
  parseFilters,
  sanitizeFilters,
} from "./clearsFilters";
import {
  FETCH_CHARACTER_FILTERS_URL,
  FETCH_STYGIAN_CLEARS_URL,
  cssJoin,
  getStygianEnemyPrefix,
  splitStygianEnemyName,
} from "../../utils/helpers";
import { Link, useSearchParams } from "react-router-dom";
import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  StygianBattle,
  StygianBossesData,
  StygianCharacter,
  StygianMode,
} from "../StygianHistoryPage/types";
import {
  getBossName,
  getSeasonMonth,
  getVersion,
  versionPillClass,
} from "../StygianHistoryPage/stygianHistoryUtils";

import { ClearsFiltersBar } from "./ClearsFiltersBar";
import { TableColumn } from "../../types/TableColumn";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
import { WeaponIconsContext } from "../StygianHistoryPage/WeaponIconsContext";
import axios from "axios";

// a row of /clears, co-op rows have no _id (it contains the players' uids)
type ClearRow = StygianBattle & {
  _id?: string;
  index: number | string;
  playerUids?: number[];
  runTotalTime: number | null; // the whole run's time, all 3 battles
  // see the Cost column, missing on battles not backfilled yet
  cost?: number;
  limitedCost?: number;
  costIncomplete?: boolean; // a weapon is missing from the upload
  runCost: number | null; // the whole run's, all 3 battles
  runLimitedCost: number | null;
  // the sort field's value plus a random offset, Pagination pages with it
  // (null on battles uploaded before the offsets)
  sortValue: number | null;
  // the player's owner object (as on /api/builds), solo only, co-op has none
  owner?: {
    nickname: string | null;
    adventureRank: number | null;
    region: string;
    profilePicture?: any;
  } | null;
};

// /clears only has GOOD keys for weapons and artifact sets (no icons), so the
// teammates show without the weapon/set overlays (see BiggerTeam for weapons)
const toTeammate = (character: StygianCharacter): CalculationTeammate => ({
  character: {
    name: character.name || character.key,
    icon: character.icon || undefined,
    element: character.element as Elements,
    rarity: character.rarity === 4 ? "4" : character.rarity === 5 ? "5" : undefined,
    constellation: character.constellation as 0 | 1 | 2 | 3 | 4 | 5 | 6,
  },
});

// same look as the teams on /leaderboards, co-op shows both players' pairs
const TeamCell: React.FC<{ battle: StygianBattle }> = ({ battle }) => {
  const isBigger = useTeamView() === "bigger";
  return (
    <div className="sc-team">
      {battle.teams.map((team, i) =>
        isBigger ? (
          <BiggerTeam key={i} characters={team.characters} hasGear={battle.mode === "solo"} />
        ) : (
          <TeammatesCompact key={i} teammates={team.characters.map(toTeammate)} scale={1} />
        ),
      )}
    </div>
  );
};

// larger icons with the weapons below them, co-op records have no gear
const BiggerTeam: React.FC<{ characters: StygianCharacter[]; hasGear: boolean }> = ({
  characters,
  hasGear,
}) => (
  <div className="sc-bigger-team">
    {characters.map((character) => (
      <div key={character.key}>
        <TeammatesCompact teammates={[toTeammate(character)]} scale={BIGGER_TEAM_SCALE} />
        {hasGear && <CharacterWeapon weapon={character.weapon} />}
      </div>
    ))}
  </div>
);

// same look as the stygian table on /leaderboards: small icon, the
// "Battle-Hardened"-like prefix small and grey above the base name
const BossCell: React.FC<{ battle: StygianBattle }> = ({ battle }) => {
  const { translate, language } = useContext(TranslationContext);
  const name = getBossName(battle); // levelName, e.g. "Wavebinder: Stormfang"
  const title = `Battlefield ${battle.battlefield}`;

  if (!name) {
    return (
      <span className="sh-muted" title={title}>
        Unknown boss
      </span>
    );
  }

  const translatedName = translate(name);
  let baseName = splitStygianEnemyName(translatedName, language)[0];
  const { hasPrefix, prefix } = getStygianEnemyPrefix(translatedName, language);
  if (hasPrefix) baseName = baseName.split(" ").slice(1).join(" ");

  return (
    <span className="table-icon-text-pair sc-boss" title={`${title}: ${translatedName}`}>
      <BossIcon boss={battle.boss} className="table-icon" />
      <span>
        {hasPrefix && <div className="sc-boss-prefix">{prefix}</div>}
        <span className={cssJoin(["sc-boss-name", hasPrefix ? "has-prefix" : ""])}>{baseName}</span>
      </span>
    </span>
  );
};

// a battle's cost and limited cost (two lines, like the Crit Ratio column),
// "?" when a weapon is missing from the upload (they may be higher)
const CostCell: React.FC<{ row: ClearRow }> = ({ row }) => {
  const {
    cost,
    limitedCost,
    // runCost,
    // runLimitedCost,
    costIncomplete,
  } = row;
  if (cost === undefined && limitedCost === undefined) {
    return <span className="sh-muted">-</span>;
  }

  // const title = [
  //   runCost !== null ? `Whole run cost: ${runCost}` : "",
  //   runLimitedCost !== null ? `Whole run limited cost: ${runLimitedCost}` : "",
  //   costIncomplete
  //     ? "Some weapons are missing from the upload, the cost may be higher"
  //     : "",
  // ]
  //   .filter(Boolean)
  //   .join("\n");

  const title = [
    cost !== null ? `Cost: ${cost}` : "",
    limitedCost !== null ? `Limited cost: ${limitedCost}` : "",
    costIncomplete ? "Some weapons are missing from the upload, the cost may be higher" : "",
  ]
    .filter(Boolean)
    .join("\n");

  const incompleteMark = costIncomplete && (
    <span className="sc-cost-incomplete">?</span>
    // <span className="sc-cost-incomplete">❔</span>
    // <span className="sc-cost-incomplete">❓</span>
  );

  const alwaysShowLimitedCost = true;

  // @TODO: if sorting by limitedCost, then highlight limitedCost
  // @TODO: if sorting by regular cost, then highlight regular cost

  return (
    <div className="sc-cost" title={title || undefined}>
      <span className="sc-cost-regular">
        {cost ?? "-"}
        {incompleteMark}
      </span>
      <span className="sc-cost-limited">
        {alwaysShowLimitedCost || cost !== limitedCost ? (
          <>
            {"• "}
            {limitedCost ?? "-"}
            {incompleteMark}
          </>
        ) : null}
      </span>
    </div>
  );
};

// sortable columns map to the sort fields of /clears
const getColumns = (
  bosses: StygianBossesData | undefined,
  mode: StygianMode,
): TableColumn<ClearRow>[] => [
  {
    name: "#",
    width: "0px",
    cell: (row) => <RowIndex index={row.index} />,
  },
  {
    name: "Nickname",
    width: "180px",
    // co-op rows have no uids to sort by
    // sortable: mode === "solo",
    // sortField: mode === "solo" ? "playerUids" : undefined,
    cell: (row) => {
      const uid = row.playerUids?.[0];
      if (row.mode !== "solo" || !uid) {
        // const link = `/stygian/u/${uid}?tab=coop&season=${row.scheduleId}`
        return (
          <span className="sh-muted" title="Co-op partners are not shown">
            Co-Op
          </span>
        );
      }
      // same look as the Owner column on /builds, the uid when there's no account
      const nickname = row.owner?.nickname;
      return (
        <Link
          className="row-link-element"
          title={nickname ? `${nickname} - ${uid}` : `${uid}`}
          to={`/stygian/u/${uid}?season=${row.scheduleId}`}
          onClick={(event) => event.stopPropagation()} // don't expand the row
        >
          {row.owner?.region && <RegionBadge region={row.owner.region} />}
          {nickname || uid}
        </Link>
      );
    },
  },
  {
    name: "Team",
    cell: (row) => <TeamCell battle={row} />,
  },
  {
    name: "Boss",
    cell: (row) => <BossCell battle={row} />,
  },
  {
    name: "Time",
    sortable: true,
    sortField: "battleTime",
    // same display as the Stygian column of /profiles, the fast Dire medal goes
    // by the whole run's time (none when it's unknown)
    cell: (row) => (
      <StygianRankText
        row={{
          ...row,
          stygianIndex: row.difficulty,
          stygianSeconds: row.battleTime,
        }}
        medalSeconds={row.runTotalTime ?? Infinity}
      />
    ),
  },
  {
    name: "Cost • Limited",
    sortable: true,
    sortFields: ["cost", "limitedCost"],
    cell: (row) => <CostCell row={row} />,
  },
  // @TODO: maybe handle Builds column later, not now though
  // {
  //   name: "Builds",
  //   cell: (row) =>
  //     row.mode === "solo" ? (
  //       <span
  //         className={`sh-tag ${row.buildSource}`}
  //         title={ATTRIBUTION_INFO[row.buildSource]}
  //       >
  //         {row.buildSource}
  //       </span>
  //     ) : null,
  // },
  {
    name: "Cycle",
    sortable: true,
    sortField: "scheduleId",
    cell: (row) => {
      const version = getVersion(bosses, row);
      return (
        <div className="sc-rotation">
          {version && <span className={versionPillClass(version)}>{version}</span>}
          <span>{getSeasonMonth(bosses, row)}</span>
        </div>
      );
    },
  },
  {
    name: "Cleared at",
    sortable: true,
    sortField: "clearedAt",
    cell: (row) => {
      const toTimestamp = +new Date(row.clearedAt);
      return <LastUpdated lastProfileUpdate={toTimestamp} format="rawText" />;
    },
  },
];

// bosses are only missing when they could not be loaded
export const ClearsView: React.FC<{ bosses?: StygianBossesData }> = ({ bosses }) => {
  const [characterKeys, setCharacterKeys] = useState<string[]>([]);
  const [characterNames, setCharacterNames] = useState<Record<string, string>>({});
  const [characterIcons, setCharacterIcons] = useState<Record<string, string>>({});
  const [weaponIcons, setWeaponIcons] = useState<Record<string, string>>({});
  const teamView = useTeamView();

  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(
    () => sanitizeFilters(parseFilters(searchParams), bosses),
    [searchParams, bosses],
  );
  const apiFilters = useMemo(
    () => filtersToApiParams(filters, getStartedCycles(bosses)[0]?.id),
    [filters, bosses],
  );
  const columns = useMemo(() => getColumns(bosses, filters.mode), [bosses, filters.mode]);

  // drop rotations/bosses that don't exist from the URL once boss data is known
  useEffect(() => {
    if (!bosses) return;
    const clean = filtersToSearch(filters).toString();
    if (clean !== filtersToSearch(parseFilters(searchParams)).toString()) {
      setSearchParams(filtersToSearch(filters), { replace: true });
    }
  }, [bosses]);

  // -- just show all the characters without doing any special endpoints maybe?
  // characters seen in this mode/difficulty, for the picker
  useEffect(() => {
    const controller = new AbortController();
    axios
      .get("/api/stygianHistory/characters", {
        signal: controller.signal,
        params: { mode: apiFilters.mode, difficulty: apiFilters.difficulty },
      })
      .then((response) => {
        const rows: { characterKey: string; name?: string }[] = response.data?.data || [];
        const names: Record<string, string> = {};
        for (const row of rows) names[row.characterKey] = row.name || row.characterKey;
        setCharacterNames(names);
        setCharacterKeys(Object.keys(names).sort((a, b) => names[a].localeCompare(names[b])));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [apiFilters.mode, apiFilters.difficulty]);

  // the endpoint above and /clears have no icons of characters and weapons, the
  // filters of the builds page do
  useEffect(() => {
    const controller = new AbortController();
    axios
      .get(FETCH_CHARACTER_FILTERS_URL, { signal: controller.signal })
      .then((response) => {
        const groups: {
          fieldKey: string;
          options: { name: string; icon?: string }[];
        }[] = response.data?.data || [];
        const getIcons = (key: string) => {
          const icons: Record<string, string> = {};
          for (const { fieldKey, options } of groups) {
            if (fieldKey !== key) continue;
            for (const { name, icon } of options) if (icon) icons[name] = icon;
          }
          return icons;
        };
        setCharacterIcons(getIcons("name"));
        setWeaponIcons(getIcons("weapon.name"));
      })
      .catch(() => {}); // only names then
    return () => controller.abort();
  }, []);

  const updateFilters = (changes: Partial<ClearsFilters>) => {
    setSearchParams(filtersToSearch({ ...filters, ...changes }), {
      replace: true,
    });
  };

  return (
    <>
      <ClearsFiltersBar
        filters={filters}
        bosses={bosses}
        characterKeys={characterKeys}
        characterNames={characterNames}
        characterIcons={characterIcons}
        onChange={updateFilters}
        onReset={() => setSearchParams(new URLSearchParams({ tab: "clears" }), { replace: true })}
      />

      {/* for the Team column and the expanded rows */}
      <WeaponIconsContext.Provider value={teamView === "bigger" ? weaponIcons : null}>
        <CustomTable
          // new filters start over from the first page
          key={JSON.stringify(apiFilters)}
          fetchURL={FETCH_STYGIAN_CLEARS_URL}
          fetchParams={apiFilters}
          columns={columns}
          defaultSort="clearedAt"
          expandableRows
          projectParamsToPath
        />
      </WeaponIconsContext.Provider>
    </>
  );
};

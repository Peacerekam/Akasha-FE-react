import "../StygianHistoryPage/style.scss";
import "./style.scss";

import {
  CalculationTeammate,
  CustomTable,
  Elements,
  LastUpdated,
  RegionBadge,
  RowIndex,
  StygianRankText,
  StylizedContentBlock,
  TeammatesCompact,
} from "../../components";
import {
  ClearsFilters,
  filtersToApiParams,
  filtersToSearch,
  parseFilters,
  sanitizeFilters,
} from "./clearsFilters";
import {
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
  fetchStygianBosses,
  getBossName,
  getSeasonMonth,
  getVersion,
  versionPillClass,
} from "../StygianHistoryPage/stygianHistoryUtils";

import { BossIcon } from "../StygianHistoryPage/StygianHistoryParts";
import { ClearsFiltersBar } from "./ClearsFiltersBar";
import DomainBackground from "../../assets/images/Grand_Narukami_Shrine_Concept_Art.webp";
import { TableColumn } from "../../types/TableColumn";
import { TitleContext } from "../../context/TitleProvider/TitleProviderContext";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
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
// teammates show without the weapon/set overlays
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
const TeamCell: React.FC<{ battle: StygianBattle }> = ({ battle }) => (
  <div className="sc-team">
    {battle.teams.map((team, i) => (
      <TeammatesCompact key={i} teammates={team.characters.map(toTeammate)} scale={1} />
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

export const StygianClearsPage: React.FC = () => {
  const [bosses, setBosses] = useState<StygianBossesData>();
  const [characterKeys, setCharacterKeys] = useState<string[]>([]);
  const [characterNames, setCharacterNames] = useState<Record<string, string>>({});

  const [searchParams, setSearchParams] = useSearchParams();
  const { setTitle } = useContext(TitleContext);
  const { translate } = useContext(TranslationContext);

  const filters = useMemo(
    () => sanitizeFilters(parseFilters(searchParams), bosses),
    [searchParams, bosses],
  );
  const apiFilters = useMemo(() => filtersToApiParams(filters), [filters]);
  const columns = useMemo(() => getColumns(bosses, filters.mode), [bosses, filters.mode]);

  useEffect(() => {
    fetchStygianBosses().then(setBosses);
  }, []);

  useEffect(() => {
    setTimeout(() => {
      setTitle(`${translate("Stygian Onslaught")} clears | Akasha System`);
    }, 0);
  }, [translate]);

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
        params: { mode: filters.mode, difficulty: filters.difficulty },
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
  }, [filters.mode, filters.difficulty]);

  const updateFilters = (changes: Partial<ClearsFilters>) => {
    setSearchParams(filtersToSearch({ ...filters, ...changes }), {
      replace: true,
    });
  };

  return (
    <div className="flex">
      <div
        className="content-block w-100 stygian-history-page stygian-clears-page"
        id="content-container"
      >
        <StylizedContentBlock overrideImage={DomainBackground} />
        <div className="page-description-wrapper block-highlight">
          <header className="sh-header">
            <h1>{translate("Stygian Onslaught")} clears</h1>
          </header>
          <p className="sh-muted sc-intro">
            Experimental page, you can upload your Stygian data here.
          </p>
          <p className="sh-muted sc-intro">
            todo: fix styling here todo: fix styling here todo: fix styling here todo: fix styling
            here todo: fix styling here todo: fix styling here todo: fix styling here todo: fix
            styling here todo: fix styling here todo: fix styling here todo: fix styling here todo:
            fix styling here todo: fix styling here todo: fix styling here todo: fix styling here
            todo: fix styling here todo: fix styling here todo: fix styling here
          </p>
        </div>

        <div className="relative sh-inner">
          <ClearsFiltersBar
            filters={filters}
            bosses={bosses}
            characterKeys={characterKeys}
            characterNames={characterNames}
            onChange={updateFilters}
            onReset={() => setSearchParams(new URLSearchParams(), { replace: true })}
          />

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
        </div>
      </div>
    </div>
  );
};

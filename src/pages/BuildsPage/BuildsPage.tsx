import {
  AdsComponentManager,
  AssetFallback,
  CharacterBuildStats,
  CritRatio,
  CustomTable,
  DisplaySets,
  HelpBox,
  RegionBadge,
  ReplaceRowDataOnHover,
  RowIndex,
  Spinner,
  StatIcon,
  StylizedContentBlock,
  WeaponMiniDisplay,
} from "../../components";
import {
  FETCH_BUILDS_URL,
  FETCH_CHARACTER_FILTERS_URL,
  FETCH_NEWEST_CHARACTER_URL,
  cssJoin,
  getGenderFromIcon,
  getRelevantCharacterStats,
  isEntryNew,
  normalizeText,
  timeAgo,
} from "../../utils/helpers";
import { Link, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import DomainBackground from "../../assets/images/Concept_Art_Liyue_Harbor.webp";
import { HoverElementContext } from "../../context/HoverElement/HoverElementContext";
import { TableColumn } from "../../types/TableColumn";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
import axios from "axios";

export type BuildsColumns = {
  _id: string;
  uid: string;
  name: string;
  icon: string;
  totalCritValue: number;
  nickname: string;
  constellation: number;
  [key: string]: any;
};

const BUILDS_PAGE_WARNING = (
  <div>
    <div>
      This table does <b>NOT</b> show leaderboards or rankings!
    </div>
    <div>
      Character rankings can be seen only on the <b>leaderboard pages</b> found{" "}
      <Link to={"/leaderboards"}>here</Link>.
    </div>
    <div>Click anywhere around this message to uncover the builds table.</div>
  </div>
);

// names of the characters the table is filtered by, CustomTable keeps its filters in the URL:
// ?filter=[name]Arlecchino[constellation]6
const getFilteredCharacters = (filter: string) =>
  Array.from(new Set(Array.from(filter.matchAll(/\[name\]([^[]+)/g), ([, name]) => name)));

export const BuildsPage: React.FC = () => {
  const { hoverElement } = useContext(HoverElementContext);
  const { translate } = useContext(TranslationContext);
  const navigate = useNavigate();
  const { search, key: locationKey } = useLocation();
  const navigationType = useNavigationType();
  const filter = new URLSearchParams(search).get("filter") || "";
  const characters = getFilteredCharacters(filter);

  // by character, null: has none
  const [namecards, setNamecards] = useState<Record<string, string | null>>({});
  const handleNamecard = useCallback(
    (character: string, namecard: string | null) =>
      // keeps a known one when the statistics fail to load with another filter
      setNamecards((prev) => ({ ...prev, [character]: namecard ?? prev[character] ?? null })),
    [],
  );

  // the first character's namecard, undefined until it's known
  const namecard = characters.length > 0 ? namecards[characters[0]] : null;
  const backgroundImage = namecard
    ? `${axios.defaults.baseURL}/public/genshin_namecards/1280/${namecard}.jpg`
    : DomainBackground;

  // Opened without any filters: starts with the newest character. Removing the filters replaces
  // the URL (in CustomTable), so that still shows every character.
  const needsDefaultFilter = navigationType !== "REPLACE" && !search;

  // CustomTable only reads the URL when it mounts: a new one after a link, back or forward
  const tableKey = useRef(locationKey);
  if (navigationType !== "REPLACE") tableKey.current = locationKey;

  useEffect(() => {
    if (!needsDefaultFilter) return;
    const controller = new AbortController();
    axios
      .get(FETCH_NEWEST_CHARACTER_URL, { signal: controller.signal })
      .then(({ data }) => data.data?.name)
      .catch(() => undefined)
      .then((name) => {
        if (controller.signal.aborted) return;
        navigate(name ? `?filter=[name]${name}` : "", { replace: true });
      });
    return () => controller.abort();
  }, [needsDefaultFilter]);

  const BUILDS_COLUMNS: TableColumn<BuildsColumns>[] = useMemo(
    () => [
      {
        name: "#",
        width: "0px",
        cell: (row) => {
          return <RowIndex index={row.index} />;
        },
      },
      {
        name: "Owner",
        sortField: "owner.nickname",
        width: "180px",
        sortable: false,
        cell: (row) => {
          if (!row.owner?.adventureRank) return <></>;
          const isEnkaProfile = isNaN(+row.uid);

          const updatedAtLabel =
            (row?.lastBuildUpdate || 0) < 1000
              ? row.owner?.nickname
              : `${row.owner?.nickname} - ${timeAgo(row?.lastBuildUpdate)}`;

          const isNew = isEntryNew(row?.lastBuildUpdate);

          return (
            <a
              title={updatedAtLabel}
              className={cssJoin(["row-link-element", isEnkaProfile ? "enka-profile" : ""])}
              onClick={(event) => {
                event.preventDefault();
                navigate(`/profile/${row.uid}?build=${row.md5}`);
              }}
              href={`/profile/${row.uid}?build=${row.md5}`}
            >
              {/* <ARBadge adventureRank={row.owner.adventureRank} /> */}
              <RegionBadge region={row.owner.region} />
              {isNew && <div className="new-lb-badge mr-3" />}
              {row.owner.nickname}
            </a>
          );
        },
      },
      {
        name: "Name",
        sortable: false,
        sortField: "name",
        cell: (row) => {
          // const constellation = row.constellation ?? 0;
          const gender = getGenderFromIcon(row.icon);
          const characterName = translate(row.name, gender);

          return (
            <div className="table-icon-text-pair">
              <AssetFallback alt="" className="table-icon" src={row.icon} title={row?.name} />
              {/* <div className="table-icon-text-pair relative">
                <img src={row.icon} className="table-icon" title={row?.name} />
                <span className="bottom-right-absolute">
                  {`C${constellation}`}
                </span>
              </div> */}
              {row.type !== "current" ? (
                <ReplaceRowDataOnHover data={characterName} onHoverData={row.type} />
              ) : (
                characterName
              )}
            </div>
          );
        },
      },
      {
        // name: adProvider === "playwire" ? "" : "Constellation",
        name: "",
        sortable: false,
        sortField: "constellation",
        cell: (row) => {
          const constellation = row.constellation ?? 0;
          return (
            <div className="c-badge-wrapper">
              <div className={`c-badge c-${constellation}-badge`}>C{constellation}</div>
            </div>
          );
        },
      },
      {
        // name: adProvider === "playwire" ? "" : "Weapon",
        name: "",
        // grow: 0,
        width: "60px",
        sortable: false,
        sortField: "weapon.name",
        cell: (row) => {
          const refinement = (row.weapon.weaponInfo?.refinementLevel?.value ?? 0) + 1;

          return <WeaponMiniDisplay icon={row.weapon.icon} refinement={refinement} />;
        },
      },
      {
        name: "Sets",
        width: "80px",
        sortable: false,
        // sortField: "artifactSetsFlat",
        cell: (row) => {
          return <DisplaySets artifactSets={row.artifactSets} />;
        },
      },
      {
        name: "Crit Ratio",
        sortable: true,
        sortFields: ["critValue", "stats.critRate.value", "stats.critDamage.value"],
        cell: (row) => {
          return <CritRatio row={row} overrideCV={row.critValue} />;
        },
      },
      ...[0, 1, 2, 3].map((i) => ({
        name: <span className="weak-filler-line" />,
        sortable: true,
        // sortFields: allSubstatsInOrder.map((key) => `stats.${key}.value`),
        sortFields: [
          "stats.maxHp.value",
          "stats.atk.value",
          "stats.def.value",
          "stats.elementalMastery.value",
          "stats.energyRecharge.value",
          "stats.hydroDamageBonus.value",
          "stats.geoDamageBonus.value",
          "stats.pyroDamageBonus.value",
          "stats.cryoDamageBonus.value",
          "stats.electroDamageBonus.value",
          "stats.anemoDamageBonus.value",
          "stats.dendroDamageBonus.value",
          "stats.physicalDamageBonus.value",
          "stats.healingBonus.value",
        ],
        colSpan: i === 0 ? 4 : 0,
        width: "70px",
        // getDynamicTdClassName: (row: any) => {
        //   const reordered = getSubstatsInOrder(row);
        //   const key = reordered?.[i];
        //   if (!key) return "";
        //   return normalizeText(key);
        // },
        cell: (row: any) => {
          const relevantStats = getRelevantCharacterStats(row);

          const _stat = relevantStats?.[i];
          if (!_stat) return <></>;

          const isPercent = _stat.name.includes("Bonus") || _stat.name === "Energy Recharge";

          let _value = _stat.value !== null ? +_stat.value : _stat.value;

          if (["Healing Bonus", "Energy Recharge"].includes(_stat.name)) {
            _value *= 100;
          }

          _value = _value?.toFixed(isPercent ? 1 : 0);

          if (_value === "-0" || _value === "-0.0") {
            _value = "0";
          }

          return (
            <div
              key={normalizeText(_stat.name)}
              className={`character-stat flex nowrap ${normalizeText(_stat.name.replace("%", ""))}`}
            >
              <span className="mr-3">
                <StatIcon name={_stat.name.replace("%", "")} />
              </span>
              {_value}
              {isPercent ? "%" : ""}
              {/* {_stat.name} */}
            </div>
          );
        },
      })),
      // {
      //   name: "Max HP",
      //   // selector: (row) => row.stats.maxHp.value.toFixed(0),
      //   sortable: true,
      //   sortField: "stats.maxHp.value",
      //   cell: (row) => {
      //     return (
      //       <div className="flex gap-3 nowrap">
      //         <StatIcon name="HP" />
      //         {row.stats.maxHp.value.toFixed(0)}
      //       </div>
      //     );
      //   },
      // },
      // {
      //   name: "ATK",
      //   // selector: (row) => row.stats.atk.value.toFixed(0),
      //   sortable: true,
      //   sortField: "stats.atk.value",
      //   cell: (row) => {
      //     return (
      //       <div className="flex gap-3 nowrap">
      //         <StatIcon name="ATK" />
      //         {row.stats.atk.value.toFixed(0)}
      //       </div>
      //     );
      //   },
      // },
      // {
      //   name: "DEF",
      //   // selector: (row) => row.stats.def.value.toFixed(0),
      //   sortable: true,
      //   sortField: "stats.def.value",
      //   cell: (row) => {
      //     return (
      //       <div className="flex gap-3 nowrap">
      //         <StatIcon name="DEF" />
      //         {row.stats.def.value.toFixed(0)}
      //       </div>
      //     );
      //   },
      // },
      // {
      //   name: "EM",
      //   // selector: (row) => row.stats.elementalMastery.value.toFixed(0),
      //   sortable: true,
      //   sortField: "stats.elementalMastery.value",
      //   cell: (row) => {
      //     return (
      //       <div className="flex gap-3 nowrap">
      //         <StatIcon name="Elemental Mastery" />
      //         {+row.stats.elementalMastery.value.toFixed(0) || 0}
      //       </div>
      //     );
      //   },
      // },
      // {
      //   name: "ER%",
      //   // selector: (row) =>
      //   //   `${(row.stats.energyRecharge.value * 100).toFixed(1)}%`,
      //   sortable: true,
      //   sortField: "stats.energyRecharge.value",
      //   cell: (row) => {
      //     return (
      //       <div className="flex gap-3 nowrap">
      //         <StatIcon name="Energy Recharge" />
      //         {(row.stats.energyRecharge.value * 100).toFixed(1)}%
      //         {/* {(row.stats.energyRecharge.value * 100).toFixed(1)}% */}
      //       </div>
      //     );
      //   },
      // },
    ],
    [translate],
  );

  if (needsDefaultFilter) {
    return (
      <div className="page-loading">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="flex">
      {hoverElement}
      <div className="content-block w-100" id="content-container">
        {/* <NotificationBar /> */}
        <StylizedContentBlock
          key={backgroundImage} // fades in again when it changes
          revealCondition={namecard !== undefined}
          overrideImage={backgroundImage}
        />
        {characters.length > 0 ? (
          characters.map((name) => (
            <CharacterBuildStats
              key={name}
              character={name}
              filter={filter}
              onNamecard={handleNamecard}
            />
          ))
        ) : (
          <div className="flex-special-container">
            <HelpBox page="builds" />
            <AdsComponentManager adType="Video" />
          </div>
        )}
        {/* <AdsComponentManager
          adType="LeaderboardBTF"
          dataAdSlot="6204085735"
          hybrid="mobile"
          hideOnDesktop
        /> */}
        <CustomTable
          key={tableKey.current}
          fetchURL={FETCH_BUILDS_URL}
          filtersURL={FETCH_CHARACTER_FILTERS_URL}
          columns={BUILDS_COLUMNS}
          defaultSort="critValue"
          expandableRows
          projectParamsToPath
          warningMessage={BUILDS_PAGE_WARNING}
        />
      </div>
    </div>
  );
};

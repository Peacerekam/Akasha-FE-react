import "../StygianHistoryPage/style.scss";
import "./style.scss";

import { Link, useLocation, useSearchParams } from "react-router-dom";
import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  STYGIAN_TABS,
  StatsFilters,
  StygianTab,
  parseStatsFilters,
  parseTab,
  statsFiltersToSearch,
  switchTab,
} from "./statsFilters";
import { Spinner, StylizedContentBlock } from "../../components";

import { CharactersView } from "./CharactersView";
import { ClearsView } from "./ClearsView";
// import DomainBackground from "../../assets/images/stygian_bg_1.png";
import { DifficultyView } from "./DifficultyView";
import DomainBackground from "../../assets/images/Grand_Narukami_Shrine_Concept_Art.webp";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { StatsFiltersBar } from "./StatsFiltersBar";
import { StygianBossesData } from "../StygianHistoryPage/types";
import { TeamsView } from "./TeamsView";
import { TitleContext } from "../../context/TitleProvider/TitleProviderContext";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
import { TrendsView } from "./TrendsView";
import { UploadHint } from "./UploadHint";
import { cssJoin } from "../../utils/helpers";
import { fetchStygianBosses } from "../StygianHistoryPage/stygianHistoryUtils";
import { getStartedCycles } from "./clearsFilters";

const StatsTab: React.FC<{ tab: StygianTab; bosses: StygianBossesData }> = ({ tab, bosses }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseStatsFilters(searchParams, bosses), [searchParams, bosses]);

  const updateFilters = (changes: Partial<StatsFilters>) =>
    setSearchParams(statsFiltersToSearch(tab, { ...filters, ...changes }), { replace: true });

  const latestCycleId = getStartedCycles(bosses)[0]?.id;

  // has no teams, bosses or costs to filter by
  if (tab === "difficulty") {
    return (
      <DifficultyView
        filters={filters}
        bosses={bosses}
        latestCycleId={latestCycleId}
        onChange={updateFilters}
      />
    );
  }

  return (
    <>
      <StatsFiltersBar
        filters={filters}
        bosses={bosses}
        hasCycle={tab !== "trends"}
        isTeams={tab === "teams"}
        onChange={updateFilters}
      />
      {tab === "characters" && (
        <CharactersView
          filters={filters}
          bosses={bosses}
          onViewChange={(view) => updateFilters({ view })}
        />
      )}
      {tab === "trends" && <TrendsView filters={filters} />}
      {tab === "teams" && <TeamsView filters={filters} latestCycleId={latestCycleId} />}
    </>
  );
};

export const StygianClearsPage: React.FC = () => {
  const [bosses, setBosses] = useState<StygianBossesData>();
  const [hasBossesError, setHasBossesError] = useState(false);
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { setTitle } = useContext(TitleContext);
  const { translate } = useContext(TranslationContext);
  const tab = parseTab(searchParams);

  useEffect(() => {
    fetchStygianBosses().then((data) => {
      setBosses(data);
      setHasBossesError(!data);
    });
  }, []);

  useEffect(() => {
    setTimeout(() => {
      setTitle(`${translate("Stygian Onslaught")} | Akasha System`);
    }, 0);
  }, [translate]);

  const content = (() => {
    // the latest cycle is the default one, clears of all cycles are shown if it isn't known
    if (tab === "clears" && (bosses || hasBossesError)) return <ClearsView bosses={bosses} />;
    if (bosses) return <StatsTab tab={tab} bosses={bosses} />;
    if (hasBossesError) {
      return <p className="sh-empty">Could not load the statistics, try again later.</p>;
    }
    return (
      <div className="sh-loading">
        <Spinner />
      </div>
    );
  })();

  return (
    <div className="flex">
      <div
        className="content-block w-100 stygian-history-page stygian-clears-page"
        id="content-container"
      >
        <StylizedContentBlock overrideImage={DomainBackground} />
        <div className="flex-special-container">
          <div className="relative page-description-wrapper block-highlight">
            <h1 className="help-box-header">{translate("Stygian Onslaught")} Clears Database</h1>
            <div className="help-box-p">
              This page is work in progress. <UploadHint />
            </div>
          </div>
        </div>

        <div className="relative sh-inner">
          <nav className="sc-tabs">
            {STYGIAN_TABS.map(({ value, label, icon }) => (
              <Link
                key={value}
                className={cssJoin([value === tab ? "active" : ""])}
                aria-current={value === tab ? "page" : undefined}
                to={{
                  search:
                    value === tab
                      ? location.search
                      : switchTab(searchParams, tab, value).toString(),
                }}
              >
                <FontAwesomeIcon icon={icon} />
                {label}
              </Link>
            ))}
          </nav>
          {content}
        </div>
      </div>
    </div>
  );
};

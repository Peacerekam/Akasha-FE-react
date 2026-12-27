import "../StygianHistoryPage/style.scss";
import "./style.scss";

import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  STYGIAN_TABS,
  StatsFilters,
  StygianTab,
  getStartedCycles,
  parseStatsFilters,
  parseTab,
  statsFiltersToSearch,
  switchTab,
} from "./statsFilters";
import { Spinner, StylizedContentBlock } from "../../components";

import { CharactersView } from "./CharactersView";
import { ClearsView } from "./ClearsView";
import DomainBackground from "../../assets/images/Grand_Narukami_Shrine_Concept_Art.webp";
import { StatsFiltersBar } from "./StatsFiltersBar";
import { StygianBossesData } from "../StygianHistoryPage/types";
import { TeamsView } from "./TeamsView";
import { TitleContext } from "../../context/TitleProvider/TitleProviderContext";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
import { TrendsView } from "./TrendsView";
import { cssJoin } from "../../utils/helpers";
import { fetchStygianBosses } from "../StygianHistoryPage/stygianHistoryUtils";
import { useSearchParams } from "react-router-dom";

const StatsTab: React.FC<{ tab: StygianTab; bosses: StygianBossesData }> = ({ tab, bosses }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const parsed = useMemo(() => parseStatsFilters(searchParams, bosses), [searchParams, bosses]);
  const latestCycle = getStartedCycles(bosses)[0];

  // teams are always of one boss: the first of the cycle until one is picked
  const filters = useMemo((): StatsFilters => {
    if (tab !== "teams" || parsed.bossId) return parsed;
    const cycleId = typeof parsed.scheduleId === "number" ? parsed.scheduleId : latestCycle?.id;
    return { ...parsed, bossId: bosses.stages[cycleId]?.solo.find((id) => id) ?? undefined };
  }, [tab, parsed, bosses]);

  const updateFilters = (changes: Partial<StatsFilters>) =>
    setSearchParams(statsFiltersToSearch(tab, { ...parsed, ...changes }), { replace: true });

  return (
    <>
      <StatsFiltersBar
        filters={filters}
        bosses={bosses}
        hasCycle={tab !== "trends"}
        hasAllBosses={tab !== "teams"}
        onChange={updateFilters}
      />
      {tab === "characters" && <CharactersView filters={filters} bosses={bosses} />}
      {tab === "trends" && <TrendsView filters={filters} />}
      {tab === "teams" && filters.bossId && (
        <TeamsView
          filters={{ ...filters, bossId: filters.bossId }}
          latestCycleId={latestCycle?.id}
        />
      )}
    </>
  );
};

export const StygianClearsPage: React.FC = () => {
  const [bosses, setBosses] = useState<StygianBossesData>();
  const [hasBossesError, setHasBossesError] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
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
    if (tab === "clears") return <ClearsView bosses={bosses} />;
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
        <div className="page-description-wrapper block-highlight">
          <header className="sh-header">
            <h1>{translate("Stygian Onslaught")}</h1>
          </header>
          <p className="sh-muted sc-intro">
            Experimental page, you can upload your Stygian data here.
          </p>
        </div>

        <div className="relative sh-inner">
          <div className="sh-tabs sc-tabs">
            {STYGIAN_TABS.map(({ tab: t, label }) => (
              <button
                key={t}
                className={cssJoin([t === tab ? "active" : ""])}
                aria-pressed={t === tab}
                onClick={() => {
                  if (t !== tab) setSearchParams(switchTab(searchParams, tab, t));
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {content}
        </div>
      </div>
    </div>
  );
};

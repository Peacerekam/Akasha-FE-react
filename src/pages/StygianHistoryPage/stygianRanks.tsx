// Top % rank badges of the character tiles on Stygian battles.
//
// One request per player (/api/getCalculationsForUser/:uid?characterIds&md5s)
// returns both what a tile can show, so switching modes needs no new request:
// - builds: the rank of each build listed in md5s (the build the character had equipped)
// - data: the best rank per character, the same as the profile page shows

import React, { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { StygianBattle, StygianCharacter } from "./types";

import { SettingsContext } from "../../context/SettingsProvider/SettingsProvider";
import axios from "axios";
import { cssJoin } from "../../utils/helpers";
import { useStygianTranslate } from "./StygianHistoryParts";

export type RankMode = "hide" | "equipped" | "best";

const RANK_MODES: { mode: RankMode; label: string; title: string }[] = [
  { mode: "hide", label: "Hide", title: "Hide top % ranks" },
  { mode: "equipped", label: "Equipped", title: "Top % rank of the build used in the fight" },
  { mode: "best", label: "Best", title: "Best top % rank of the character" },
];

// a calculation result as getCalculationsForUser returns it (calculations.fit)
export type BuildRank = {
  md5: string;
  calculationId: string;
  name: string;
  short: string;
  variant?: { name: string; displayName: string };
  weapon: { name: string; icon: string; refinement?: number };
  ranking: number | string; // can be "~123" for approximate ranks
  outOf: number;
};

type RanksData = {
  builds: Record<string, BuildRank>; // by md5
  best: Record<number, BuildRank>; // by characterId (= avatarId)
};

// ------------------------------------------------------------------
// Mode, shared by every tile and toggle and kept in localStorage
// ------------------------------------------------------------------

const LS_KEY = "stygianRankMode";

const readStoredMode = (): RankMode => {
  const stored = localStorage.getItem(LS_KEY);
  return RANK_MODES.some(({ mode }) => mode === stored) ? (stored as RankMode) : "equipped";
};

let currentMode = readStoredMode();
const listeners = new Set<() => void>();

const setRankMode = (mode: RankMode) => {
  currentMode = mode;
  localStorage.setItem(LS_KEY, mode);
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useRankMode = () => useSyncExternalStore(subscribe, () => currentMode);

// ------------------------------------------------------------------
// Which rank a tile shows
// ------------------------------------------------------------------

// The build whose rank "equipped" shows. Only characters matched to a saved
// build (md5) have one for now; a closest build can be returned here later.
const getEquippedBuildMd5 = (character: StygianCharacter): string | undefined => character.md5;

const toRankNumber = (ranking: number | string) => +`${ranking}`.replace(/\D+/g, "");

const getTop = (rank: BuildRank) => toRankNumber(rank.ranking) / rank.outOf;

const getCharacterRank = (character: StygianCharacter, mode: RankMode, data?: RanksData) => {
  if (!data || mode === "hide") return null;
  if (mode === "best") return data.best[character.avatarId] ?? null;

  const md5 = getEquippedBuildMd5(character);
  return md5 ? data.builds[md5] ?? null : null;
};

// getCalculationsForUser's data has one entry per character, plus one more
// when its best rank is on a niche leaderboard: keep the better of the two
const getBestRanks = (rows: any[]) => {
  const best: Record<number, BuildRank> = {};
  for (const row of rows) {
    const fit: BuildRank | undefined = row?.calculations?.fit;
    if (!fit?.outOf || !toRankNumber(fit.ranking)) continue;
    const current = best[row.characterId];
    if (!current || getTop(fit) < getTop(current)) best[row.characterId] = fit;
  }
  return best;
};

// ------------------------------------------------------------------
// Provider: fetches the ranks of one player's characters in these battles
// ------------------------------------------------------------------

type RanksContextValue = { mode: RankMode; data?: RanksData };

const StygianRanksContext = createContext<RanksContextValue | null>(null);

type StygianRanksProviderProps = {
  uid?: string | number;
  // solo battles of this uid only: co-op teams can be someone else's characters
  battles: StygianBattle[];
  children: React.ReactNode;
};

export const StygianRanksProvider: React.FC<StygianRanksProviderProps> = ({
  uid,
  battles,
  children,
}) => {
  const mode = useRankMode();
  const [result, setResult] = useState<{ key: string; data: RanksData }>();

  const { characterIds, md5s } = useMemo(() => {
    const ids = new Set<number>();
    const builds = new Set<string>();
    for (const battle of battles) {
      if (battle.mode !== "solo") continue;
      for (const team of battle.teams) {
        for (const character of team.characters) {
          ids.add(character.avatarId);
          const md5 = getEquippedBuildMd5(character);
          if (md5) builds.add(md5);
        }
      }
    }
    return {
      characterIds: Array.from(ids).sort().join(","),
      md5s: Array.from(builds).sort().join(","),
    };
  }, [battles]);

  const requestKey = `${uid}|${characterIds}|${md5s}`;
  const isEnabled = mode !== "hide" && !!uid && !!characterIds;
  const hasResult = result?.key === requestKey;

  useEffect(() => {
    if (!isEnabled || hasResult) return;

    const controller = new AbortController();
    axios
      .get(`/api/getCalculationsForUser/${encodeURIComponent(`${uid}`)}`, {
        params: { characterIds, ...(md5s ? { md5s } : {}) },
        signal: controller.signal,
      })
      .then((response) => {
        const { data, builds } = response.data;
        setResult({
          key: requestKey,
          data: { builds: builds || {}, best: getBestRanks(data || []) },
        });
      })
      .catch(() => {}); // no badges then
    return () => controller.abort();
  }, [isEnabled, hasResult, requestKey, uid, characterIds, md5s]);

  const value = useMemo(
    () => ({ mode, data: hasResult ? result?.data : undefined }),
    [mode, hasResult, result]
  );

  return <StygianRanksContext.Provider value={value}>{children}</StygianRanksContext.Provider>;
};

// ------------------------------------------------------------------
// UI
// ------------------------------------------------------------------

// Badge in the corner of a character tile; nothing outside a StygianRanksProvider
export const RankBadge: React.FC<{ character: StygianCharacter }> = ({ character }) => {
  const context = useContext(StygianRanksContext);
  const { getTopRanking } = useContext(SettingsContext);

  const rank = context ? getCharacterRank(character, context.mode, context.data) : null;
  const ranking = rank ? toRankNumber(rank.ranking) : 0;
  if (!rank || !ranking || !rank.outOf) return null;

  const top = getTopRanking(ranking, rank.outOf);
  const calcName = rank.variant?.displayName ? `${rank.name} (${rank.variant.displayName})` : rank.name;
  const weapon = rank.weapon?.name ? `${rank.weapon.name} R${rank.weapon.refinement || 1}` : "";
  const title = [
    context?.mode === "best" ? "Best rank" : "Equipped build rank",
    calcName,
    weapon,
    `${ranking} / ${rank.outOf}`,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <span
      className={cssJoin(["sh-card-rank", top <= 1 ? "is-top1" : top <= 10 ? "is-top10" : ""])}
      title={title}
    >
      top {top || "?"}%
    </span>
  );
};

export const RankModeToggle: React.FC = () => {
  const mode = useRankMode();
  const { translate } = useStygianTranslate();

  return (
    <div className="sh-chips sh-rank-toggle">
      Top % ranks:
      {RANK_MODES.map((option) => (
        <button
          key={option.mode}
          className={cssJoin([option.mode === mode ? "active" : ""])}
          title={translate(option.title)}
          onClick={() => setRankMode(option.mode)}
        >
          {translate(option.label)}
        </button>
      ))}
    </div>
  );
};

// Top % ranks of the builds of Stygian battle characters: the badges of the
// character tiles, and the closest saved build the character modal shows.
//
// Saved builds: one request per player (/api/getCalculationsForUser/:uid?characterIds=)
// for both modes, so switching between them does not request it again:
// - builds: the rank of every build of these characters, by md5 (hidden builds
//   only for the logged in owner)
// - data: the best rank per character, the same as the profile page shows
//
// Gear from the battles: /api/stygianHistory/ranks/:uid, the rank it would get
// ("equipped" mode only)

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { StygianBattle, StygianCharacter } from "./types";

import { SegmentedSwitch } from "../../components/SegmentedSwitch";
import { SettingsContext } from "../../context/SettingsProvider/SettingsProvider";
import axios from "axios";
import { cssJoin, optsHeadersSessionID } from "../../utils/helpers";
import { useStygianTranslate } from "./useStygianTranslate";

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
  characterId: number; // builds entries only
  buildWeaponKey: string; // builds entries only: GOOD key of the build's weapon
  isHidden?: boolean; // builds entries only
};

// by "battleId|avatarId", only builds with all 5 artifacts
type BattleRanks = Record<string, Omit<BuildRank, "md5">>;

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

const toRankNumber = (ranking: number | string) => +`${ranking}`.replace(/\D+/g, "");

const getTop = (rank: BuildRank) => toRankNumber(rank.ranking) / rank.outOf;

// "equipped" is the gear the character had in the battle, or else the saved build
// it was matched to (md5)
const getCharacterRank = (
  character: StygianCharacter,
  battleId: string | undefined,
  { mode, data, battleRanks }: RanksContextValue,
) => {
  if (mode === "hide") return null;
  if (mode === "best") return data?.best[character.avatarId] ?? null;

  const battleRank = battleRanks?.[`${battleId}|${character.avatarId}`];
  const savedRank = character.md5 ? data?.builds[character.md5] : undefined;
  return battleRank ?? savedRank ?? null;
};

// The public saved build closest to a character that has none matched (no md5):
// the best ranked one with the same weapon, else the best ranked one.
export const pickClosestBuild = (
  character: StygianCharacter,
  builds: Record<string, BuildRank>,
) => {
  const ranked = Object.values(builds).filter(
    (build) =>
      !build.isHidden &&
      build.characterId === character.avatarId &&
      build.outOf &&
      toRankNumber(build.ranking),
  );
  const sameWeapon = ranked.filter((build) => build.buildWeaponKey === character.weapon?.key);
  const candidates = sameWeapon.length ? sameWeapon : ranked;
  if (!candidates.length) return null;

  const build = candidates.reduce((best, b) => (getTop(b) < getTop(best) ? b : best));
  return { build, isSameWeapon: sameWeapon.length > 0 };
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

const fetchRanks = async (
  uid: string | number,
  characterIds: string, // comma separated
  signal: AbortSignal,
): Promise<RanksData> => {
  const response = await axios.get(`/api/getCalculationsForUser/${encodeURIComponent(`${uid}`)}`, {
    params: { characterIds },
    signal,
    ...optsHeadersSessionID(),
  });
  const { data, builds } = response.data;
  return { builds: builds || {}, best: getBestRanks(data || []) };
};

const fetchBattleRanks = async (
  uid: string | number,
  signal: AbortSignal,
): Promise<BattleRanks> => {
  const response = await axios.get(`/api/stygianHistory/ranks/${encodeURIComponent(`${uid}`)}`, {
    signal,
    ...optsHeadersSessionID(),
  });
  return response.data.data || {};
};

// closest saved build of one character (pickClosestBuild):
// undefined = loading, null = none
export const useClosestBuild = (character: StygianCharacter, uid?: string | number) => {
  const [closest, setClosest] = useState<ReturnType<typeof pickClosestBuild>>();

  useEffect(() => {
    if (!uid) {
      setClosest(null);
      return;
    }
    setClosest(undefined);
    const controller = new AbortController();
    fetchRanks(uid, `${character.avatarId}`, controller.signal)
      .then((data) => setClosest(pickClosestBuild(character, data.builds)))
      .catch(() => {
        if (!controller.signal.aborted) setClosest(null);
      });
    return () => controller.abort();
  }, [uid, character]);

  return closest;
};

// ------------------------------------------------------------------
// Provider: fetches the ranks of one player's characters in these battles
// ------------------------------------------------------------------

type RanksContextValue = { mode: RankMode; data?: RanksData; battleRanks?: BattleRanks };

const StygianRanksContext = createContext<RanksContextValue | null>(null);

type StygianRanksProviderProps = {
  uid?: string | number;
  // solo battles of this uid only: co-op teams can be someone else's characters
  battles: StygianBattle[];
  // a new value loads the ranks of the battles again (after an upload)
  refreshKey?: unknown;
  children: React.ReactNode;
};

export const StygianRanksProvider: React.FC<StygianRanksProviderProps> = ({
  uid,
  battles,
  refreshKey,
  children,
}) => {
  const mode = useRankMode();
  const [result, setResult] = useState<{ key: string; data: RanksData }>();
  const [battleResult, setBattleResult] = useState<{
    uid: string | number;
    refreshKey: unknown;
    ranks: BattleRanks;
  }>();

  const characterIds = useMemo(() => {
    const ids = new Set<number>();
    for (const battle of battles) {
      if (battle.mode !== "solo") continue;
      for (const team of battle.teams) {
        for (const character of team.characters) ids.add(character.avatarId);
      }
    }
    return Array.from(ids).sort().join(",");
  }, [battles]);

  const requestKey = `${uid}|${characterIds}`;
  const isEnabled = mode !== "hide" && !!uid && !!characterIds;
  const hasResult = result?.key === requestKey;

  useEffect(() => {
    if (!isEnabled || hasResult) return;

    const controller = new AbortController();
    fetchRanks(uid!, characterIds, controller.signal)
      .then((data) => setResult({ key: requestKey, data }))
      .catch(() => {}); // no badges then
    return () => controller.abort();
  }, [isEnabled, hasResult, requestKey, uid, characterIds]);

  const needsBattleRanks = isEnabled && mode === "equipped";
  // the previous ranks stay visible while they load again
  const hasBattleRanks = battleResult?.uid === uid;
  const isBattleRanksFresh = hasBattleRanks && battleResult?.refreshKey === refreshKey;

  useEffect(() => {
    if (!needsBattleRanks || isBattleRanksFresh) return;

    const controller = new AbortController();
    fetchBattleRanks(uid!, controller.signal)
      .then((ranks) => setBattleResult({ uid: uid!, refreshKey, ranks }))
      .catch(() => {}); // only saved builds have badges then
    return () => controller.abort();
  }, [needsBattleRanks, isBattleRanksFresh, uid, refreshKey]);

  const value = useMemo(
    () => ({
      mode,
      data: hasResult ? result?.data : undefined,
      battleRanks: hasBattleRanks ? battleResult?.ranks : undefined,
    }),
    [mode, hasResult, result, hasBattleRanks, battleResult],
  );

  return <StygianRanksContext.Provider value={value}>{children}</StygianRanksContext.Provider>;
};

// ------------------------------------------------------------------
// UI
// ------------------------------------------------------------------

// Badge in the corner of a character tile; nothing outside a StygianRanksProvider
export const RankBadge: React.FC<{ character: StygianCharacter; battleId?: string }> = ({
  character,
  battleId,
}) => {
  const context = useContext(StygianRanksContext);
  const { getTopRanking } = useContext(SettingsContext);

  const rank = context ? getCharacterRank(character, battleId, context) : null;
  const ranking = rank ? toRankNumber(rank.ranking) : 0;
  if (!rank || !ranking || !rank.outOf) return null;

  const top = getTopRanking(ranking, rank.outOf);
  const calcName = rank.variant?.displayName
    ? `${rank.name} (${rank.variant.displayName})`
    : rank.name;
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
      {/* top {top || "?"}% */}
      {top || "?"}%
    </span>
  );
};

export const RankModeToggle: React.FC<{ label?: string }> = ({ label = "Build top % ranks:" }) => {
  const mode = useRankMode();
  const { translate } = useStygianTranslate();

  return (
    <div className="sh-rank-toggle">
      <span>{label}</span>
      <SegmentedSwitch
        label="Build top % ranks"
        options={RANK_MODES.map((option) => ({
          value: option.mode,
          label: translate(option.label),
          title: translate(option.title),
        }))}
        value={mode}
        onChange={setRankMode}
      />
    </div>
  );
};

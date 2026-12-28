import { StygianBossesData, StygianMode } from "../StygianHistoryPage/types";

export const MAX_CHARACTERS = 4; // in a battle, co-op teams included
export const MAX_EXCLUDED_CHARACTERS = 10; // the backend's limit

export type CharacterFilter = {
  key: string;
  min?: number; // constellation range, both unset = any
  max?: number;
};

export type ClearsFilters = {
  mode: StygianMode;
  difficulty?: string; // "6", "all"; unset = Dire and Fearless
  scheduleId?: number | "all"; // unset = the latest cycle
  bossId?: string;
  characters: CharacterFilter[];
  excludedCharacters?: CharacterFilter[]; // with a constellation range only those are excluded
  // cost ranges (multiples of 0.5), unset = no limit
  minCost?: number;
  maxCost?: number;
  minLimitedCost?: number;
  maxLimitedCost?: number;
  maxLimitedConstellation?: number; // of every limited 5-star in the team, 0 to 5
};

export const COST_FIELDS = ["minCost", "maxCost", "minLimitedCost", "maxLimitedCost"] as const;

export type CostField = (typeof COST_FIELDS)[number];

// the backend's format, "2" or "2.5"
export const COST_REGEX = /^\d{1,3}(\.\d)?$/;

// C6 would be the same as no limit
export const parseMaxLimitedConstellation = (search: URLSearchParams) => {
  const value = search.get("maxLimitedConstellation") || "";
  return /^[0-5]$/.test(value) ? +value : undefined;
};

export const DIFFICULTY_REGEX = /^([1-6]|all)$/;

// cycles that have started, newest first
export const getStartedCycles = (bosses?: StygianBossesData) =>
  Object.entries(bosses?.stages || {})
    .filter(([, stage]) => Date.parse(`${stage.start.replace(" ", "T")}Z`) <= Date.now())
    .map(([id, stage]) => ({ id: +id, stage }))
    .sort((a, b) => b.id - a.id);

// boss ids by their last appearance: latest cycle first, then by battlefield
export const getRecentBossIds = (bosses?: StygianBossesData) => {
  const ids = getStartedCycles(bosses).flatMap(({ stage }) => [...stage.solo, ...stage.coop]);
  return Array.from(new Set(ids.filter((id): id is string => !!id)));
};

const CHARACTER_REGEX = /^([A-Za-z][A-Za-z0-9]{0,63})(?::([0-6])(?:-([0-6]))?)?$/;

// "Furina,Neuvillette:0-2,Escoffier:6", invalid or duplicate entries are dropped
export const parseCharacters = (value: string | null, limit: number): CharacterFilter[] => {
  const result: CharacterFilter[] = [];
  for (const part of (value || "").split(",")) {
    const match = part.trim().match(CHARACTER_REGEX);
    if (!match) continue;
    const [, key, min, max] = match;
    if (result.some((c) => c.key === key)) continue;
    const from = min === undefined ? undefined : +min;
    const to = max === undefined ? from : +max;
    result.push({
      key,
      min: from === undefined || to === undefined ? undefined : Math.min(from, to),
      max: from === undefined || to === undefined ? undefined : Math.max(from, to),
    });
  }
  return result.slice(0, limit);
};

export const stringifyCharacter = ({ key, min, max }: CharacterFilter) => {
  if (min === undefined || max === undefined) return key;
  return min === max ? `${key}:${min}` : `${key}:${min}-${max}`;
};

export const stringifyCharacters = (characters: CharacterFilter[]) =>
  characters.map(stringifyCharacter).join(",");

export const parseFilters = (search: URLSearchParams): ClearsFilters => {
  const mode: StygianMode = search.get("mode") === "coop" ? "coop" : "solo";
  const difficulty = search.get("difficulty") || "";
  const scheduleId = search.get("scheduleId") || "";

  const filters: ClearsFilters = {
    mode,
    difficulty: DIFFICULTY_REGEX.test(difficulty) ? difficulty : undefined,
    scheduleId:
      scheduleId === "all" ? "all" : /^\d{1,9}$/.test(scheduleId) ? +scheduleId : undefined,
    bossId: search.get("bossId") || undefined,
    characters: parseCharacters(search.get("characters"), MAX_CHARACTERS),
    excludedCharacters: parseCharacters(search.get("excludedCharacters"), MAX_EXCLUDED_CHARACTERS),
    maxLimitedConstellation: parseMaxLimitedConstellation(search),
  };
  for (const field of COST_FIELDS) {
    const value = search.get(field) || "";
    if (COST_REGEX.test(value)) filters[field] = +value;
  }
  return filters;
};

// only non-default values go to the URL
export const filtersToSearch = (filters: ClearsFilters) => {
  const search = new URLSearchParams({ tab: "clears" });
  if (filters.mode !== "solo") search.set("mode", filters.mode);
  if (filters.difficulty) search.set("difficulty", filters.difficulty);
  if (filters.scheduleId) search.set("scheduleId", `${filters.scheduleId}`);
  if (filters.bossId) search.set("bossId", filters.bossId);
  if (filters.characters.length) {
    search.set("characters", stringifyCharacters(filters.characters));
  }
  if (filters.excludedCharacters?.length) {
    search.set("excludedCharacters", stringifyCharacters(filters.excludedCharacters));
  }
  for (const field of COST_FIELDS) {
    if (filters[field] !== undefined) search.set(field, `${filters[field]}`);
  }
  if (filters.maxLimitedConstellation !== undefined) {
    search.set("maxLimitedConstellation", `${filters.maxLimitedConstellation}`);
  }
  return search;
};

// The backend silently ignores unknown rotations and bosses, which would show
// unfiltered results: drop them here instead (once the boss data is known).
export const sanitizeFilters = (
  filters: ClearsFilters,
  bosses?: StygianBossesData,
): ClearsFilters => {
  if (!bosses) return filters;
  const cycles = getStartedCycles(bosses);
  const cycle = cycles.find(({ id }) => id === filters.scheduleId);
  const scheduleId = filters.scheduleId === "all" ? "all" : cycle?.id;
  const stage = scheduleId === "all" ? undefined : (cycle ?? cycles[0])?.stage;
  const bossInStage = !stage || stage[filters.mode]?.includes(filters.bossId || "");
  const bossId =
    filters.bossId && bosses.bosses?.[filters.bossId] && bossInStage ? filters.bossId : undefined;
  return { ...filters, scheduleId, bossId };
};

// Pagination (p, fromId, page, li) is sent separately, see ClearsView.
// /clears has no defaults of its own: without a difficulty or cycle it returns all of them
export const filtersToApiParams = (filters: ClearsFilters, latestCycleId?: number) => ({
  mode: filters.mode,
  difficulty: filters.difficulty === "all" ? undefined : (filters.difficulty ?? "5,6"),
  scheduleId: filters.scheduleId === "all" ? undefined : (filters.scheduleId ?? latestCycleId),
  bossId: filters.bossId,
  characters: stringifyCharacters(filters.characters) || undefined,
  excludedCharacters: stringifyCharacters(filters.excludedCharacters ?? []) || undefined,
  minCost: filters.minCost,
  maxCost: filters.maxCost,
  minLimitedCost: filters.minLimitedCost,
  maxLimitedCost: filters.maxLimitedCost,
  maxLimitedConstellation: filters.maxLimitedConstellation,
});

import { StygianBossesData, StygianMode } from "../StygianHistoryPage/types";

export const MAX_CHARACTERS = 8; // backend limit of the characters filter

export type CharacterFilter = {
  key: string;
  min?: number; // constellation range, both unset = any
  max?: number;
};

export type ClearsFilters = {
  mode: StygianMode;
  difficulty?: number; // unset = all difficulties
  scheduleId?: number;
  bossId?: string;
  characters: CharacterFilter[];
  // cost ranges (multiples of 0.5), unset = no limit
  minCost?: number;
  maxCost?: number;
  minLimitedCost?: number;
  maxLimitedCost?: number;
};

export const COST_FIELDS = [
  "minCost",
  "maxCost",
  "minLimitedCost",
  "maxLimitedCost",
] as const;

export type CostField = (typeof COST_FIELDS)[number];

// the backend's format, "2" or "2.5"
export const COST_REGEX = /^\d{1,3}(\.\d)?$/;

const CHARACTER_REGEX = /^([A-Za-z][A-Za-z0-9]{0,63})(?::([0-6])(?:-([0-6]))?)?$/;

// "Furina,Neuvillette:0-2,Escoffier:6", invalid or duplicate entries are dropped
export const parseCharacters = (value: string | null): CharacterFilter[] => {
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
  return result.slice(0, MAX_CHARACTERS);
};

export const stringifyCharacter = ({ key, min, max }: CharacterFilter) => {
  if (min === undefined || max === undefined) return key;
  return min === max ? `${key}:${min}` : `${key}:${min}-${max}`;
};

export const stringifyCharacters = (characters: CharacterFilter[]) =>
  characters.map(stringifyCharacter).join(",");

export const parseFilters = (search: URLSearchParams): ClearsFilters => {
  const mode: StygianMode = search.get("mode") === "coop" ? "coop" : "solo";
  const difficultyParam = search.get("difficulty") || "";
  const difficulty = /^[1-6]$/.test(difficultyParam)
    ? +difficultyParam
    : undefined;
  const scheduleIdParam = search.get("scheduleId") || "";

  const filters: ClearsFilters = {
    mode,
    difficulty,
    scheduleId: /^\d{1,9}$/.test(scheduleIdParam) ? +scheduleIdParam : undefined,
    bossId: search.get("bossId") || undefined,
    characters: parseCharacters(search.get("characters")),
  };
  for (const field of COST_FIELDS) {
    const value = search.get(field) || "";
    if (COST_REGEX.test(value)) filters[field] = +value;
  }
  return filters;
};

// only non-default values go to the URL, so the plain /stygian stays clean
export const filtersToSearch = (filters: ClearsFilters) => {
  const search = new URLSearchParams();
  if (filters.mode !== "solo") search.set("mode", filters.mode);
  if (filters.difficulty) search.set("difficulty", `${filters.difficulty}`);
  if (filters.scheduleId) search.set("scheduleId", `${filters.scheduleId}`);
  if (filters.bossId) search.set("bossId", filters.bossId);
  if (filters.characters.length) {
    search.set("characters", stringifyCharacters(filters.characters));
  }
  for (const field of COST_FIELDS) {
    if (filters[field] !== undefined) search.set(field, `${filters[field]}`);
  }
  return search;
};

// The backend silently ignores unknown rotations and bosses, which would show
// unfiltered results: drop them here instead (once the boss data is known).
export const sanitizeFilters = (
  filters: ClearsFilters,
  bosses?: StygianBossesData
): ClearsFilters => {
  if (!bosses) return filters;
  const stage = filters.scheduleId ? bosses.stages?.[filters.scheduleId] : undefined;
  const scheduleId = stage ? filters.scheduleId : undefined;
  const bossInStage = !stage || stage[filters.mode]?.includes(filters.bossId || "");
  const bossId =
    filters.bossId && bosses.bosses?.[filters.bossId] && bossInStage
      ? filters.bossId
      : undefined;
  return { ...filters, scheduleId, bossId };
};

// pagination (p, fromId, page, li) is sent separately, see StygianClearsPage
export const filtersToApiParams = (filters: ClearsFilters) => ({
  mode: filters.mode,
  difficulty: filters.difficulty,
  scheduleId: filters.scheduleId,
  bossId: filters.bossId,
  characters: stringifyCharacters(filters.characters) || undefined,
  minCost: filters.minCost,
  maxCost: filters.maxCost,
  minLimitedCost: filters.minLimitedCost,
  maxLimitedCost: filters.maxLimitedCost,
});

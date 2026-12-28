import {
  COST_FIELDS,
  COST_REGEX,
  CostField,
  DIFFICULTY_REGEX,
  filtersToSearch,
  getStartedCycles,
  parseMaxLimitedConstellation,
} from "./clearsFilters";
import { faChartLine, faStopwatch, faUser, faUsers } from "@fortawesome/free-solid-svg-icons";

import { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { StygianBossesData } from "../StygianHistoryPage/types";
import { crossedSwordsIcon } from "./crossedSwordsIcon";

export type StygianTab = "characters" | "teams" | "trends" | "difficulty" | "clears";

export const STYGIAN_TABS: { value: StygianTab; label: string; icon: IconDefinition }[] = [
  { value: "characters", label: "Characters", icon: faUser },
  { value: "trends", label: "Trends", icon: faChartLine },
  { value: "teams", label: "Teams", icon: faUsers },
  { value: "difficulty", label: "Difficulty", icon: faStopwatch },
  { value: "clears", label: "Clears", icon: crossedSwordsIcon },
];

export type RateMode = "appearance" | "use";

export const RATE_FIELDS = { appearance: "appearanceRate", use: "useRate" } as const;

export const RATE_LABELS: Record<RateMode, string> = {
  appearance: "Appearance rate",
  use: "Use rate",
};

// how the characters are shown
export type CharactersLayout = "table" | "tiers";

export type StatsFilters = {
  difficulty?: string; // "6", "all"; unset = Dire and Fearless
  scheduleId?: number | "all"; // unset = the latest cycle
  bossId?: string;
  rate: RateMode;
  view: CharactersLayout;
  maxLimitedConstellation?: number; // only on the teams tab
} & Partial<Record<CostField, number>>;

export const parseTab = (search: URLSearchParams): StygianTab =>
  STYGIAN_TABS.find(({ value }) => value === search.get("tab"))?.value ?? "characters";

// cycles and bosses that don't exist are dropped, as is a boss of another cycle
export const parseStatsFilters = (
  search: URLSearchParams,
  bosses: StygianBossesData,
): StatsFilters => {
  const difficulty = search.get("difficulty") || "";
  const cycles = getStartedCycles(bosses);
  const cycleParam = search.get("scheduleId");
  const cycle = cycles.find(({ id }) => `${id}` === cycleParam);
  const scheduleId = cycleParam === "all" ? "all" : cycle?.id;

  const bossId = search.get("bossId") || "";
  const stage = scheduleId === "all" ? undefined : (cycle ?? cycles[0])?.stage;
  // trends are always of all cycles
  const isKnownBoss =
    stage && parseTab(search) !== "trends" ? stage.solo.includes(bossId) : !!bosses.bosses[bossId];

  const filters: StatsFilters = {
    difficulty: DIFFICULTY_REGEX.test(difficulty) ? difficulty : undefined,
    scheduleId,
    bossId: isKnownBoss ? bossId : undefined,
    rate: search.get("rate") === "use" ? "use" : "appearance",
    view: search.get("view") === "tiers" ? "tiers" : "table",
    maxLimitedConstellation:
      parseTab(search) === "teams" ? parseMaxLimitedConstellation(search) : undefined,
  };
  for (const field of COST_FIELDS) {
    const value = search.get(field) || "";
    if (COST_REGEX.test(value)) filters[field] = +value;
  }
  return filters;
};

// only non-default values go to the URL
export const statsFiltersToSearch = (tab: StygianTab, filters: StatsFilters) => {
  const search = new URLSearchParams();
  if (tab !== "characters") search.set("tab", tab);
  if (filters.difficulty) search.set("difficulty", filters.difficulty);
  if (filters.scheduleId) search.set("scheduleId", `${filters.scheduleId}`);
  if (filters.bossId) search.set("bossId", filters.bossId);
  if (filters.rate !== "appearance") search.set("rate", filters.rate);
  if (filters.view !== "table") search.set("view", filters.view);
  for (const field of COST_FIELDS) {
    if (filters[field] !== undefined) search.set(field, `${filters[field]}`);
  }
  if (filters.maxLimitedConstellation !== undefined) {
    search.set("maxLimitedConstellation", `${filters.maxLimitedConstellation}`);
  }
  return search;
};

export const statsFiltersToApiParams = (filters: StatsFilters) => {
  const { rate, view, ...params } = filters;
  return params;
};

// the filters both kinds of tabs have stay when switching between them
export const switchTab = (search: URLSearchParams, from: StygianTab, to: StygianTab) => {
  const next = new URLSearchParams(search);
  if (from === "clears") {
    const shared = [
      "difficulty",
      "scheduleId",
      "bossId",
      "maxLimitedConstellation",
      ...COST_FIELDS,
    ];
    for (const key of Array.from(search.keys())) if (!shared.includes(key)) next.delete(key);
  }
  if (to === "clears") {
    next.delete("rate");
    next.delete("view");
  }
  if (to !== "clears" && to !== "teams") next.delete("maxLimitedConstellation");
  if (to === "characters") next.delete("tab");
  else next.set("tab", to);
  return next;
};

// link to the clears behind a number, the given cycle is the one the statistics are of
export const getClearsLink = (
  filters: StatsFilters,
  scheduleId: StatsFilters["scheduleId"],
  characters: string[],
  bossId = filters.bossId,
) => {
  const search = filtersToSearch({
    mode: "solo",
    difficulty: filters.difficulty,
    scheduleId,
    bossId,
    characters: characters.map((key) => ({ key })),
    minCost: filters.minCost,
    maxCost: filters.maxCost,
    minLimitedCost: filters.minLimitedCost,
    maxLimitedCost: filters.maxLimitedCost,
    maxLimitedConstellation: filters.maxLimitedConstellation,
  });
  return `/stygian?${search}`;
};

export const formatRate = (rate: number | null | undefined, digits = 1) =>
  rate === null || rate === undefined ? "-" : `${(rate * 100).toFixed(digits)}%`;

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

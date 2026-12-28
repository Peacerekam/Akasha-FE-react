// Response types of /api/stygianHistory/stats/characters, /stats/trends and /teams

export type StatsSample = {
  runs: number;
  clears: number;
  players: number;
  ownershipRuns: number; // runs of players whose upload lists their characters
};

// highest difficulty first
export type StatsTime = {
  difficulty: number;
  clears: number;
  bestTime: number;
  medianTime: number;
};

export type StatsBoss = {
  bossId: string;
  name: string;
  icon: string;
  monsterIcon?: string | null;
};

type StatsRates = {
  appearanceRate: number;
  useRate: number | null; // null: no known owners
};

export type StatsCharacterInfo = {
  characterKey: string;
  avatarId: number;
  element: string;
  name: string;
  icon: string | null;
  rarity: number | null;
};

// clear time / median time of the same fight (cycle, battlefield, difficulty)
type RelativeTime = number | null;

export type CharacterStats = StatsCharacterInfo &
  StatsRates & {
    runs: number;
    ownerRuns: number;
    ownRate: number | null;
    clears: number;
    relativeTime: RelativeTime;
    bosses: (StatsRates & { bossId: string; clears: number; times: StatsTime[] })[];
    avgConstellation: number;
    constellations: {
      constellation: number;
      runs: number;
      relativeTime: RelativeTime;
      times: StatsTime[];
    }[];
    weaponClears: number;
    weapons: { key: string; clears: number; share: number; name: string; icon: string | null }[];
  };

export type CharactersResponse = {
  data: {
    sample: StatsSample;
    bosses: (StatsBoss & { clears: number; times: StatsTime[] })[];
    characters: CharacterStats[];
    // both are missing in responses of an older backend
    traveler?: CharacterStats | null; // all elements as one character, null: not used
    unused?: StatsCharacterInfo[]; // released characters without a run
  };
};

export type TrendsCharacter = StatsCharacterInfo & {
  totalRuns: number;
  // a value per cycle
  runs: number[];
  appearanceRate: (number | null)[]; // null before the character's release
  useRate: (number | null)[];
};

export type TrendsCycle = Omit<StatsSample, "clears"> & {
  scheduleId: number;
  version: string | null;
  start: string | null;
};

export type TrendsResponse = {
  data: { cycles: TrendsCycle[]; characters: TrendsCharacter[] };
};

export type TeamStats = StatsRates & {
  teamKey: string;
  characters: {
    key: string;
    name: string;
    icon: string | null;
    element: string;
    rarity: number | null;
  }[];
  runs: number;
  clears: number;
  ownerRuns: number;
  relativeTime: RelativeTime;
  times: StatsTime[];
  bosses: (StatsBoss & { clears: number })[]; // most clears first
  medianCost: number | null;
  medianLimitedCost: number | null;
};

export type TeamsResponse = {
  data: TeamStats[];
  boss: StatsBoss | null;
  sample: StatsSample;
  times: StatsTime[];
  totalRows: number;
};

// Response types of /api/stygianHistory/player/:uid and /api/stygianHistory/bosses

export type StygianMode = "solo" | "coop";
// matched and guessed: gear Irminsul could not attribute, placed by Akasha
export type GearAttribution = "snapshot" | "equipped" | "deduced" | "matched" | "guessed";
export type BuildSource = GearAttribution | "none";

export type StygianSubstat = {
  key: string;
  name: string; // English stat name, added by the player endpoint
  value: number;
  initialValue?: number;
};

export type StygianArtifact = {
  setKey: string;
  setName: string; // English, added by the player endpoint
  setIcon?: string | null; // enka URL of the set's icon, added by the player endpoint; null if unknown
  slotKey: string;
  level: number;
  rarity: number;
  mainStatKey: string;
  mainStatName: string; // English, added by the player endpoint
  substats: StygianSubstat[];
  totalRolls: number;
  astralMark: boolean;
  elixirCrafted: boolean;
  unactivatedSubstats: StygianSubstat[];
  attribution?: GearAttribution;
};

export type StygianWeapon = {
  key: string;
  name: string; // English, added by the player endpoint
  weaponId?: number | null; // for the tooltip, added like the name
  level: number;
  ascension: number;
  refinement: number;
  rarity: number;
  attribution?: GearAttribution;
};

export type StygianCharacter = {
  key: string;
  name: string; // English, added by the player endpoint
  avatarId: number;
  level: number;
  constellation: number;
  element: string;
  costumeId?: number;
  ascension?: number; // current rotation only
  talent?: { auto: number; skill: number; burst: number }; // current rotation only
  weapon: StygianWeapon | null;
  artifacts: StygianArtifact[];
  icon: string | null; // added by the player endpoint
  sideIcon?: string | null; // added by the player endpoint, side profile (UI_AvatarIcon_Side_*)
  rarity: number | null; // added by the player endpoint
  md5?: string; // the matching saved build (/api/builds?uid&md5), when one was found
};

export type StygianTeam = {
  uid?: number; // solo only
  isPlayer?: boolean; // co-op only
  characters: StygianCharacter[];
};

export type StygianDamageStat = {
  character: string;
  avatarId: number;
  value: number;
};

export type StygianBattleBoss = {
  bossId: string;
  name: string;
  icon: string; // leyline challenge image
  monsterIcon: string | null; // UI_MonsterIcon_*, null for bosses newer than the game data
  levelName: string | null;
  monsterLevel: number | null;
} | null;

export type StygianBattle = {
  _id?: string; // solo only
  mode: StygianMode;
  scheduleId: number;
  difficulty: number;
  battlefield: number;
  bossId: string | null;
  boss: StygianBattleBoss;
  battleTime: number;
  clearedAt: string;
  characterKeys: string[];
  teamKey: string;
  buildSource: BuildSource;
  strongestSingleStrike: StygianDamageStat;
  highestTotalDamage: StygianDamageStat;
  teams: StygianTeam[];
};

// A character granted "Eminence" in a cycle: cleared that cycle's Dire with,
// in any run, not only the best one
export type StygianEminenceCharacter = Pick<
  StygianCharacter,
  "key" | "name" | "avatarId" | "icon" | "rarity"
> & { sideIcon?: string | null };

export type StygianRun = {
  runId?: string; // solo only
  mode: StygianMode;
  scheduleId: number;
  difficulty: number;
  totalTime: number;
  clearedAt: string;
  battles: StygianBattle[];
  eminence?: StygianEminenceCharacter[]; // solo only, missing in older uploads
  // solo only: leaderboard rank of the clear in its version ("-" when unranked)
  stygianRanking?: number | string;
  stygianOutOf?: number | null;
};

export type StygianPlayerData = {
  uid: number;
  isHidden: boolean; // only the owner gets the data then
  solo: StygianRun[];
  coop: StygianRun[];
  // character key -> game version it came out in ("6.7"), for every character of
  // the solo runs; null for characters newer than the backend's game data
  releaseVersions?: Record<string, string | null>;
  // character key -> ISO date the player got the character on, for the characters
  // of the solo runs; empty when no uploaded export has the dates
  obtainedDates?: Record<string, string>;
};

export type StygianStage = {
  version: string;
  start: string;
  end: string;
  solo: (string | null)[];
  coop: (string | null)[];
  difficulties: {
    monsterLevel: number;
    battlefields: { levelName: string; icon: string }[];
  }[];
};

export type StygianBossesData = {
  bosses: Record<string, { name: string; icon: string; monsterIcon?: string }>;
  stages: Record<string, StygianStage>;
};

// A character opened in CharacterBuildModal, with the battle it fought in
export type OpenedCharacter = {
  character: StygianCharacter;
  battleId?: string; // solo battles only
};

// Response of /api/stygianHistory/compare/:uid, by battle _id: a solo battle among the
// clears of the same cycle, battlefield and difficulty, the player's own one included
export type StygianBattleComparison = {
  faster: number; // clears with a lower time
  outOf: number;
  medianTime: number;
  teamClears: number; // clears with the same 4 characters
  teamFaster: number;
};

export type StygianComparisons = Record<string, StygianBattleComparison>;

// Response of /api/stygianHistory/gear/:battleId/:avatarId: the character's
// gear in the format of the build pages (artifacts as /api/artifacts/:uid/:md5)
export type StygianGearWeapon = {
  key: string;
  name: string;
  weaponId: number | null;
  icon: string | null;
  rarity: number;
  level: number;
  ascension: number;
  refinement: number;
  baseAttack: number | null;
  mainstat: { name: string; value: number } | null; // name is a FIGHT_PROP_*
  attribution?: GearAttribution;
};

// Response of /api/stygianHistory/card/:battleId/:avatarId: what the character card shows
// besides the artifacts, computed for a build that is not saved in the database
export type StygianCard = {
  nickname: string | null;
  version: string | null; // of the battle's Stygian Onslaught, "7.0"
  ascension: number;
  stats: Record<string, { value: number }>;
  // no levels when they are not known
  talentsLevelMap: Record<string, { level?: number; rawLevel?: number; boosted: boolean }>;
  weapon: StygianGearWeapon; // a level 1 Dull Blade when isWeaponUnknown
  isWeaponUnknown: boolean;
  calculations: any; // these two as in /api/leaderboards/:uid/:md5
  chartsData: any;
};

export type StygianGear = {
  weapon: StygianGearWeapon | null;
  artifacts: any[];
  // gear of the battle Irminsul could not attribute that fits this character's
  // empty slots (weapons: only when the weapon is missing, and only ones the
  // character can wield; artifacts: only of the slots that are empty); sent
  // only when a slot is empty
  unassignedGear?: { weapons: StygianGearWeapon[]; artifacts: any[] };
};

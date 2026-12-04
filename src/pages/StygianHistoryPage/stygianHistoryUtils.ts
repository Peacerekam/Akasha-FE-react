import axios from "axios";
import {
  StygianBattle,
  StygianBattleBoss,
  StygianBossesData,
  StygianCharacter,
  StygianRun,
} from "./types";

export const DIFFICULTY_NAMES = [
  "",
  "Normal",
  "Advancing",
  "Hard",
  "Menacing",
  "Fearless",
  "Dire",
];

export const BATTLE_TIME_LIMIT = 120; // seconds

export const ELEMENT_COLORS: Record<string, string> = {
  Pyro: "#ff7a45",
  Hydro: "#3fa7ff",
  Electro: "#b67cff",
  Cryo: "#9fe7ff",
  Anemo: "#5fe0c0",
  Geo: "#f2c14e",
  Dendro: "#8fd14f",
};

export const BATTLEFIELD_COLORS = ["", "#ffb36b", "#7fd6ff", "#c79bff"];

export const ARTIFACT_SLOTS = ["flower", "plume", "sands", "goblet", "circlet"];

export const ATTRIBUTION_INFO: Record<string, string> = {
  snapshot: "Exact build at clear time",
  equipped: "Right item, but with today's stats",
  deduced: "Inferred by elimination, least reliable",
  none: "No gear recorded",
};

export const formatStatValue = (key: string, value?: number) => {
  if (value === undefined || value === null) return "";
  return key.endsWith("_") ? `${value.toFixed(1)}%` : `${Math.round(value)}`;
};

// boss data does not change between rotations, keep it for the session
let bossesRequest: Promise<StygianBossesData | undefined> | undefined;

export const fetchStygianBosses = () => {
  if (!bossesRequest) {
    bossesRequest = axios
      .get("/api/stygianHistory/bosses")
      .then((response) => response.data?.data as StygianBossesData | undefined)
      .catch(() => {
        bossesRequest = undefined; // retry on the next call
        return undefined;
      });
  }
  return bossesRequest;
};

// ------------------------------------------------------------------
// Rotations
// ------------------------------------------------------------------

// a run or a single battle, both carry the rotation and clear date
type Rotation = Pick<StygianRun, "scheduleId" | "clearedAt">;

export const getVersion = (bosses: StygianBossesData | undefined, run: Rotation) =>
  bosses?.stages?.[run.scheduleId]?.version;

// "6.2" -> "sh-version sh-version-s2": each major series (5.x, 6.x, 7.x...) gets its own pill color
const VERSION_SERIES_COLORS = 4;
export const versionPillClass = (version?: string) => {
  const major = parseInt(version || "", 10);
  if (isNaN(major)) return "sh-version";
  return `sh-version sh-version-s${major % VERSION_SERIES_COLORS}`;
};

// "2026-09-22 10:00:00" -> "2026/9", falls back to the clear date
export const getSeasonMonth = (
  bosses: StygianBossesData | undefined,
  run: Rotation
) => {
  const date = bosses?.stages?.[run.scheduleId]?.start || run.clearedAt || "";
  const match = date.match(/^(\d{4})-(\d{2})/);
  return match ? `${match[1]}/${+match[2]}` : "?";
};

export const getBossName = (battle: StygianBattle) =>
  battle.boss?.levelName || battle.boss?.name || null;

// ------------------------------------------------------------------
// Boss icons: monsterIcon (UI_MonsterIcon_*) is served by yatta. Bosses
// newer than the game data only have the leyline icon, served by lunaris
// as UI_Img_LeyLineChallenge_* (some stages list a UI_MonsterIcon_* name
// there, lunaris has those under the LeyLineChallenge prefix).
// ------------------------------------------------------------------

const YATTA_MONSTER = "https://gi.yatta.moe/assets/UI/monster/";
const LUNARIS_LEYLINE = "https://api.lunaris.moe/data/assets/leyline/";
const LEYLINE_PREFIX = "UI_Img_LeyLineChallenge_";
const MONSTER_PREFIX = "UI_MonsterIcon_";

export const getBossIconUrls = (boss?: {
  icon?: string | null;
  monsterIcon?: string | null;
} | null) => {
  const urls: string[] = [];
  if (boss?.monsterIcon) urls.push(`${YATTA_MONSTER}${boss.monsterIcon}.png`);

  const icon = boss?.icon;
  if (icon?.startsWith(MONSTER_PREFIX)) {
    urls.push(`${LUNARIS_LEYLINE}${LEYLINE_PREFIX}${icon.slice(MONSTER_PREFIX.length)}.png`);
    if (!boss?.monsterIcon) urls.push(`${YATTA_MONSTER}${icon}.png`);
  } else if (icon) {
    urls.push(`${LUNARIS_LEYLINE}${icon}.png`);
  }

  return urls;
};

// ------------------------------------------------------------------
// Teams
// ------------------------------------------------------------------

// the page owner's characters: the whole team in solo, the marked team in co-op
export const getPlayerCharacters = (battle: StygianBattle) =>
  battle.teams
    .filter((team) => battle.mode === "solo" || team.isPlayer)
    .flatMap((team) => team.characters);

// icon of a damage stat's character, taken from the battle's teams
export const findBattleCharacter = (battle: StygianBattle, avatarId?: number) =>
  battle.teams
    .flatMap((team) => team.characters)
    .find((character) => character.avatarId === avatarId);

export const getGearStatus = (character: StygianCharacter) => {
  const artifactsCount = character.artifacts?.length || 0;
  const hasWeapon = !!character.weapon;
  return {
    artifactsCount,
    hasWeapon,
    isComplete: hasWeapon && artifactsCount >= 5,
  };
};

// ------------------------------------------------------------------
// Aggregations over solo runs, oldest rotation first
// ------------------------------------------------------------------

export const chronological = (runs: StygianRun[]) =>
  [...runs].sort((a, b) => a.scheduleId - b.scheduleId);

export type CharacterUsage = {
  character: StygianCharacter;
  seasons: Map<number, { run: StygianRun; battlefields: number[] }>;
};

// in how many rotations each character was used, whichever battlefield
export const getCharacterUsage = (runs: StygianRun[]) => {
  const usage: Record<string, CharacterUsage> = {};

  for (const run of runs) {
    for (const battle of run.battles) {
      for (const character of getPlayerCharacters(battle)) {
        if (!usage[character.key]) {
          usage[character.key] = { character, seasons: new Map() };
        }
        const entry = usage[character.key];
        if (!entry.seasons.has(run.scheduleId)) {
          entry.seasons.set(run.scheduleId, { run, battlefields: [] });
        }
        entry.seasons.get(run.scheduleId)!.battlefields.push(battle.battlefield);
      }
    }
  }

  return usage;
};

export type RematchFight = { run: StygianRun; battle: StygianBattle };
export type RematchGroup = {
  bossId: string;
  difficulty: number;
  boss: NonNullable<StygianBattleBoss>; // from the latest fight
  fights: RematchFight[];
};

// same boss fought in more than one rotation, at the same difficulty
export const getRematches = (runs: StygianRun[]) => {
  const groups: Record<string, RematchGroup> = {};

  for (const run of chronological(runs)) {
    for (const battle of run.battles) {
      if (!battle.bossId || !battle.boss) continue;
      const groupKey = `${battle.bossId}:${run.difficulty}`;
      if (!groups[groupKey]) {
        groups[groupKey] = {
          bossId: battle.bossId,
          difficulty: run.difficulty,
          boss: battle.boss,
          fights: [],
        };
      }
      groups[groupKey].boss = battle.boss;
      groups[groupKey].fights.push({ run, battle });
    }
  }

  const last = (group: RematchGroup) => group.fights[group.fights.length - 1];

  return Object.values(groups)
    .filter((group) => group.fights.length > 1)
    .sort((a, b) => last(b).run.scheduleId - last(a).run.scheduleId);
};

export type PairsData = {
  used: Record<string, { character: StygianCharacter; count: number }>;
  pairs: Record<string, RematchFight[]>; // "A|B" sorted
};

export const pairKey = (a: string, b: string) => [a, b].sort().join("|");

// how often two characters were in the same team
export const getPairs = (runs: StygianRun[]): PairsData => {
  const used: PairsData["used"] = {};
  const pairs: PairsData["pairs"] = {};

  for (const run of chronological(runs)) {
    for (const battle of run.battles) {
      const team = getPlayerCharacters(battle);
      for (const character of team) {
        if (!used[character.key]) used[character.key] = { character, count: 0 };
        used[character.key].count++;
      }
      for (let i = 0; i < team.length; i++) {
        for (let j = i + 1; j < team.length; j++) {
          const key = pairKey(team[i].key, team[j].key);
          if (!pairs[key]) pairs[key] = [];
          pairs[key].push({ run, battle });
        }
      }
    }
  }

  return { used, pairs };
};

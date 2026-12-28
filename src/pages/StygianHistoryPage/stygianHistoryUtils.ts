import {
  StygianBattle,
  StygianBattleBoss,
  StygianBossesData,
  StygianCharacter,
  StygianEminenceCharacter,
  StygianRun,
} from "./types";

import axios from "axios";

export const DIFFICULTY_NAMES = ["", "Normal", "Advancing", "Hard", "Menacing", "Fearless", "Dire"];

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

export const ATTRIBUTION_INFO: Record<string, string> = {
  snapshot: "Exact build at clear time",
  equipped: "Right item, but with today's stats",
  deduced: "Inferred by elimination",
  matched: "Placed by Akasha based on the player's other gear",
  guessed: "Placed by Akasha to complete a 4-piece set, least reliable",
  none: "No gear recorded",
};

// Colors of the tier lists, bottom -> top: muted grays warming up
// through cool blues and violets into pink, orange and bright gold.
const TIER_COLOR_STOPS: [number, number, number][] = [
  [0xc8, 0xc8, 0xc8], // gray
  [0xb4, 0xbe, 0xcc], // blue-gray
  [0x8f, 0xc4, 0xf2], // sky blue
  [0xa8, 0x9c, 0xff], // periwinkle
  [0xd8, 0x8c, 0xf8], // violet
  [0xff, 0x8a, 0xc8], // pink
  [0xff, 0xa8, 0x70], // orange
  [0xff, 0xd8, 0x4a], // gold
];

export const getTierColor = (n: number, max: number) => {
  const t = max > 1 ? (n - 1) / (max - 1) : 1;
  const pos = t * (TIER_COLOR_STOPS.length - 1);
  const i = Math.min(Math.floor(pos), TIER_COLOR_STOPS.length - 2);
  const f = pos - i;
  const [a, b] = [TIER_COLOR_STOPS[i], TIER_COLOR_STOPS[i + 1]];
  const mix = (k: number) => Math.round(a[k] + (b[k] - a[k]) * f);
  const base = `rgb(${mix(0)}, ${mix(1)}, ${mix(2)})`;
  // a soft sheen that grows stronger toward the top tiers
  const sheen = `rgba(255, 255, 255, ${(0.55 * t).toFixed(2)})`;
  return `linear-gradient(135deg, ${sheen} 0%, transparent 55%), ${base}`;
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

// "6.10" > "6.9" > "6.2" - I don't think we will ever get to x.10 but who knows lol
export const compareVersions = (a: string, b: string) => {
  const [aMajor = 0, aMinor = 0] = a.split(".").map(Number);
  const [bMajor = 0, bMinor = 0] = b.split(".").map(Number);
  return aMajor - bMajor || aMinor - bMinor;
};

// a new version comes out 7 days before its cycle starts
const VERSION_LEAD_MS = 7 * 24 * 60 * 60 * 1000;

// Whether a character obtained on that date counts for the run's cycle: they were
// obtained during its version or earlier, so getting them on release gives the same
// cycles as the release version does. Midnight UTC falls into the update maintenance.
export const isObtainedByCycle = (
  bosses: StygianBossesData | undefined,
  run: Rotation,
  obtainedAt: string,
) => {
  const end = bosses?.stages?.[run.scheduleId]?.end;
  if (!end) return true; // newer than the boss data
  const nextVersion = Date.parse(`${end.slice(0, 10)}T00:00:00Z`) - VERSION_LEAD_MS;
  return Date.parse(obtainedAt) < nextVersion;
};

// "6.2" -> "sh-version sh-version-s2": each major series (5.x, 6.x, 7.x...) gets its own pill color
const VERSION_SERIES_COLORS = 4;
export const versionPillClass = (version?: string) => {
  const major = parseInt(version || "", 10);
  if (isNaN(major)) return "sh-version";
  return `sh-version sh-version-s${major % VERSION_SERIES_COLORS}`;
};

// "2026-09-22 10:00:00" -> "2026/9", falls back to the clear date
export const getSeasonMonth = (bosses: StygianBossesData | undefined, run: Rotation) => {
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

export const getBossIconUrls = (
  boss?: {
    icon?: string | null;
    monsterIcon?: string | null;
  } | null,
) => {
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

export type ActiveArtifactSet = {
  setKey: string;
  setName: string;
  icon: string | null;
  pieces: 2 | 4; // the set effect that is active
};

// set effects the character has active (4-pc, or up to two 2-pc), 4-pc first
export const getActiveSets = (character: StygianCharacter): ActiveArtifactSet[] => {
  const sets: Record<string, ActiveArtifactSet & { count: number }> = {};
  for (const artifact of character.artifacts || []) {
    const set = (sets[artifact.setKey] ??= {
      setKey: artifact.setKey,
      setName: artifact.setName,
      icon: artifact.setIcon ?? null,
      pieces: 2,
      count: 0,
    });
    set.count++;
  }
  return Object.values(sets)
    .filter((set) => set.count >= 2)
    .map(({ count, ...set }): ActiveArtifactSet => ({ ...set, pieces: count >= 4 ? 4 : 2 }))
    .sort((a, b) => b.pieces - a.pieces || a.setName.localeCompare(b.setName));
};

// ------------------------------------------------------------------
// Aggregations over solo runs, oldest rotation first
// ------------------------------------------------------------------

export const chronological = (runs: StygianRun[]) =>
  [...runs].sort((a, b) => a.scheduleId - b.scheduleId);

export type CharacterUsage = {
  character: StygianCharacter | StygianEminenceCharacter;
  // battlefields the character fought on in the run; empty when the cycle only
  // counts because of Eminence (a Dire clear outside the best run)
  seasons: Map<number, { run: StygianRun; battlefields: number[] }>;
};

// the Traveler has a key per element ("TravelerCryo"), each one its own entry
// in the usage; "Traveler" when Irminsul did not say which element
const TRAVELER_KEY = /^Traveler([A-Z][a-z]+)?$/;

export const getTravelerElement = (character: Pick<StygianCharacter, "key">) =>
  character.key.match(TRAVELER_KEY)?.[1];

// the game data has no rarity for the Traveler, who is a 5-star
export const getRarity = (character: Pick<StygianCharacter, "key" | "rarity">) =>
  TRAVELER_KEY.test(character.key) ? 5 : character.rarity || 0;

// in how many rotations each character was used, whichever battlefield;
// with includeEminence, also the rotations they got Eminence in
export const getCharacterUsage = (runs: StygianRun[], includeEminence = false) => {
  const usage: Record<string, CharacterUsage> = {};

  const getSeason = (character: CharacterUsage["character"], run: StygianRun) => {
    if (!usage[character.key]) {
      usage[character.key] = { character, seasons: new Map() };
    }
    const entry = usage[character.key];
    if (!entry.seasons.has(run.scheduleId)) {
      entry.seasons.set(run.scheduleId, { run, battlefields: [] });
    }
    return entry.seasons.get(run.scheduleId)!;
  };

  for (const run of runs) {
    for (const battle of run.battles) {
      for (const character of getPlayerCharacters(battle)) {
        getSeason(character, run).battlefields.push(battle.battlefield);
      }
    }
  }

  // after the teams, so a character that fought anywhere keeps that version
  // (with its costume) as the one shown
  if (includeEminence) {
    for (const run of runs) {
      for (const character of run.eminence || []) getSeason(character, run);
    }
  }

  return usage;
};

// each character's constellation in the newest run they fought in; characters
// only known from Eminence have none (it is not part of that data)
export const getLatestConstellations = (runs: StygianRun[]) => {
  const constellations: Record<string, number> = {};
  for (const run of chronological(runs)) {
    for (const character of run.battles.flatMap(getPlayerCharacters)) {
      constellations[character.key] = character.constellation;
    }
  }
  return constellations;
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

// ------------------------------------------------------------------
// Boss tiers: bosses by the best time they were cleared in
// ------------------------------------------------------------------

export type BossClears = {
  bossId: string;
  boss: NonNullable<StygianBattleBoss>; // from the latest fight
  // highest difficulty first, then fastest, then newest
  fights: RematchFight[];
  best: RematchFight; // fights[0]: a fast clear on a lower difficulty doesn't beat a harder one
};

export const getBossClears = (runs: StygianRun[]): BossClears[] => {
  const groups: Record<string, Omit<BossClears, "best">> = {};

  for (const run of chronological(runs)) {
    for (const battle of run.battles) {
      if (!battle.bossId || !battle.boss || !(battle.battleTime > 0)) continue;
      const group = (groups[battle.bossId] ??= {
        bossId: battle.bossId,
        boss: battle.boss,
        fights: [],
      });
      group.boss = battle.boss;
      group.fights.push({ run, battle });
    }
  }

  return Object.values(groups).map((group) => {
    const fights = [...group.fights].sort(
      (a, b) =>
        b.run.difficulty - a.run.difficulty ||
        a.battle.battleTime - b.battle.battleTime ||
        b.run.scheduleId - a.run.scheduleId,
    );
    return { ...group, fights, best: fights[0] };
  });
};

// Jenks natural breaks: splits the values into the classes that keep each
// class as tight as possible (least squared deviation from the class means).
// Uses the fewest classes whose goodness of variance fit reaches minFit, at
// most maxClasses. Equal values always share a class.
// Returns the largest value of each class, ascending.
export const naturalBreaks = (values: number[], maxClasses: number, minFit = 0.99) => {
  const weights = new Map<number, number>();
  values.forEach((v) => weights.set(v, (weights.get(v) || 0) + 1));
  const xs = Array.from(weights.keys()).sort((a, b) => a - b);
  const n = xs.length;
  const classes = Math.max(1, Math.min(maxClasses, n));
  if (n <= 1) return xs;

  // prefix sums of weight, weight * x and weight * x^2
  const W = [0];
  const S = [0];
  const Q = [0];
  xs.forEach((x, i) => {
    const w = weights.get(x)!;
    W.push(W[i] + w);
    S.push(S[i] + w * x);
    Q.push(Q[i] + w * x * x);
  });
  // squared deviation of xs[i..j) from their mean
  const cost = (i: number, j: number) => {
    const s = S[j] - S[i];
    return Q[j] - Q[i] - (s * s) / (W[j] - W[i]);
  };
  const total = cost(0, n);

  // best[k][j]: least cost of xs[0..j) in k classes; cut[k][j]: where the last one starts
  const best: number[][] = [[], Array.from({ length: n + 1 }, (_, j) => (j ? cost(0, j) : 0))];
  const cut: number[][] = [[], new Array(n + 1).fill(0)];
  let k = 1;
  while (k < classes && 1 - best[k][n] / total < minFit) {
    k++;
    best[k] = new Array(n + 1).fill(Infinity);
    cut[k] = new Array(n + 1).fill(0);
    for (let j = k; j <= n; j++) {
      for (let i = k - 1; i < j; i++) {
        const c = best[k - 1][i] + cost(i, j);
        if (c < best[k][j]) {
          best[k][j] = c;
          cut[k][j] = i;
        }
      }
    }
  }

  const maxima: number[] = [];
  for (let j = n; k >= 1; k--) {
    maxima.unshift(xs[j - 1]);
    j = cut[k][j];
  }
  return maxima;
};

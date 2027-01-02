import { REAL_SUBSTAT_VALUES, STAT_NAMES, getSubstatEfficiency, roundToFixed } from "./substats";
import { getDefaultRvFilters, getOverrideRvFilters } from "../components/RollList/defaultFilters";

import { IHash } from "../types/IHash";
import { getStatsFromRow } from "./rowStats";

export const PATREON_URL = "https://www.patreon.com/mimee";
// export const DISCORD_URL = "https://discord.gg/akasha";
export const DISCORD_URL = "https://discord.gg/jNM9HpaW2p";
export const LOOTBAR_URL =
  "https://lootbar.gg/shop/akasha?utm_source=Affiliate&utm_medium=Affiliate&utm_campaign=akasha&aff_short=akasha";

export const FETCH_ARTIFACTS_URL = `/api/artifacts`;
export const FETCH_BUILDS_URL = `/api/builds/`;
export const FETCH_BUILD_STATS_URL = `/api/builds/stats/`;
export const FETCH_TOP_BUILD_STATS_URL = `/api/charts/topBuildStats/`;
export const FETCH_NEWEST_CHARACTER_URL = `/api/builds/newestCharacter`;
export const FETCH_ACCOUNTS_URL = `/api/accounts`;
export const FETCH_LEADERBOARDS_URL = `/api/leaderboards`;
export const FETCH_STYGIAN_LB_URL = `/api/leaderboards/stygian`;
// newest first, cursor pagination over clearedAt (p=lt|<clearedAt>), expanded
// rows show the whole battle (ExpandedRowStygianClear in CustomTable)
export const FETCH_STYGIAN_CLEARS_URL = "/api/stygianHistory/clears";
export const FETCH_CATEGORIES_URL = `/api/leaderboards/categories`;
export const FETCH_CATEGORIES_URL_V2 = `/api/v2/leaderboards/categories`;
export const FETCH_SEARCH_USERS_URL = "/api/search/user/";
export const FETCH_COLLECTION_SIZE_URL = "/api/getCollectionSize/";

export const FETCH_LEADERBOARD_FILTERS_URL = `/api/filters/leaderboards/`;
export const FETCH_CHARACTER_FILTERS_URL = `/api/filters/characters/`;
export const FETCH_ACCOUNTS_FILTERS_URL = `/api/filters/accounts/`;
export const FETCH_ARTIFACT_FILTERS_URL = `/api/filters/artifacts/`;
export const FETCH_CATEGORIES_FILTERS_URL = `/api/filters/categories/`;
export const FETCH_STYGIANLB_FILTERS_URL = `/api/filters/stygianLb/`;

export const normalizeText = (test: string) => {
  const regex = /[^A-Za-z0-9%]/g;
  return test.replace(regex, "").replace(/%/g, "_").toLowerCase();
};

export const _getEncodeURIComponents = (input: IHash): IHash => {
  return Object.keys(input).reduce((accumulator, key) => {
    accumulator[`_${key}`] = encodeURIComponent(input[key]);
    return accumulator;
  }, {} as IHash);
};

export const getSessionIdFromCookie = () => {
  if (!document.cookie) return "";
  const toParam = new URLSearchParams(document.cookie.replace(/; /g, "&"));
  const cookie = Object.fromEntries(toParam);
  return cookie.akasha_session_id;

  // old:
  // return document.cookie?.split("connect.sid=s%3A")?.[1]?.split(".")?.[0] ?? "";
};

export const optsHeadersSessionID = () => {
  return {
    headers: {
      Authorization: `Bearer ${getSessionIdFromCookie()}`,
    },
  };
  // return {
  //   params: {
  //     sessionID: getSessionIdFromCookie(),
  //   },
  // };
};

export const ascensionToLevel = (
  ascension = 0,
  type: "weapon" | "character",
  levelFallback?: number,
) => {
  if (levelFallback) {
    // this partially fixes my screw-up on the backend where promoteLevel is defaulted to a wrong value
    if (type === "weapon" && levelFallback <= 20) return 20;

    // handle lv 95 and lv 100 ascension
    if (type === "character" && levelFallback > 90) return levelFallback;
  }

  return (
    {
      0: 20,
      1: 40,
      2: 50,
      3: 60,
      4: 70,
      5: 80,
      6: 90,
      7: 95, // doesnt exist?
      8: 100, // doesnt exist?
    }[ascension] ?? 20
  );
};

const dummyArtifact = {
  name: null,
  setName: null,
  stars: null,
  mainStatKey: null,
  mainStatValue: null,
  equipType: null,
  level: null,
  critValue: null,
  icon: null,
  substats: {},
  substatsIdList: [],
  _id: null,
};

export const equipTypeOrder = [
  "EQUIP_BRACER", // flower
  "EQUIP_NECKLACE", // feather
  "EQUIP_SHOES", // sands
  "EQUIP_RING", // cup
  "EQUIP_DRESS", // circlet
];

export const getArtifactsInOrder = (artifacts: { equipType: string }[], fillEmpty?: boolean) => {
  if (!artifacts) return [];

  const reordered: any[] = [];

  const artifactsMapped = Object.values(artifacts).reduce((acc: any, val: any) => {
    acc[val.equipType] = val;
    return acc;
  }, {});

  equipTypeOrder.forEach((key) => {
    const desiredArtifact = artifactsMapped[key];

    if (desiredArtifact) {
      reordered.push(desiredArtifact);
    } else if (fillEmpty) {
      reordered.push({
        ...dummyArtifact,
        _id: Math.random(),
      });
    }
  });

  return reordered;
};

export const allSubstatsInOrder = [
  "Crit RATE",
  "Crit DMG",
  "ATK%",
  "HP%",
  "DEF%",
  "Elemental Mastery",
  "Energy Recharge",
  "Flat ATK",
  "Flat HP",
  "Flat DEF",
];

export const getSubstatsInOrder = (
  artifactData: { substats: any[] } & any,
  // unshiftKey?: string
) => {
  const reordered: any[] = [];
  const arr = [...allSubstatsInOrder];

  // cool feature but wont work in my case
  // if (unshiftKey) {
  //   const index = arr.indexOf(unshiftKey);
  //   if (index > -1) {
  //     arr.splice(index, 1);
  //     arr.unshift(unshiftKey);
  //   }
  // }

  arr.forEach((key) => {
    if (!artifactData.substats[key]) return;
    reordered.push(key);
  });

  return reordered;
};

export const getCharacterCvColor = (cv: number) => {
  const _cv = cv + 0.05;
  if (_cv >= 300) return "rainbow";
  if (_cv >= 260) return "cyan";
  if (_cv >= 240) return "rgb(255, 217, 0)";
  if (_cv >= 220) return "orange";
  if (_cv >= 200) return "rgb(194, 102, 255)";
  if (_cv >= 180) return "rgb(102, 163, 255)";
  return "gray";
};

export const getArtifactCvColor = (artifact?: any) => {
  if (!artifact.critValue) return "gray";
  let cv = artifact.critValue;

  const isCritCirclet =
    artifact?.equipType === "EQUIP_DRESS" && artifact?.mainStatKey.startsWith("Crit");

  if (isCritCirclet) cv += 7.77;

  if (roundToFixed(cv, 1) >= 54.4) return "rainbow";

  const _cv = cv + 0.05;
  if (_cv >= 50) return "cyan";
  if (_cv >= 45) return "rgb(255, 217, 0)";
  if (_cv >= 35) return "orange";
  if (_cv >= 25) return "rgb(194, 102, 255)";
  if (_cv >= 15) return "rgb(102, 163, 255)";
  return "gray";
};

export const getArtifactCvClassName = (artifact?: any) => {
  if (!artifact.critValue) return "poo-artifact";
  let cv = artifact.critValue;

  const isCritCirclet =
    artifact?.equipType === "EQUIP_DRESS" && artifact?.mainStatKey.startsWith("Crit");

  if (isCritCirclet) cv += 7.77;

  if (roundToFixed(cv, 1) >= 54.4) return "wtf-artifact";

  const _cv = cv + 0.05;
  if (_cv >= 50) return "unicorn-artifact";
  if (_cv >= 45) return "upper-diamond-artifact";
  if (_cv >= 35) return "diamond-artifact";
  if (_cv >= 25) return "good-artifact";
  if (_cv >= 15) return "ok-artifact";
  return "poo-artifact";
};

export const getArtifactRvClassName = (
  characterName: string,
  artifact: any,
  overrideFilter?: string[],
) => {
  const summedArtifactRolls = getSummedArtifactRolls(artifact);
  const characterRvStats = overrideFilter || getDefaultRvFilters(characterName);

  let _RV = characterRvStats.reduce((accumulator, key) => {
    const _rv = summedArtifactRolls[key]?.rv || 0;
    return (accumulator += _rv);
  }, 0);

  // const isCritCirclet =
  //   artifact?.equipType === "EQUIP_DRESS" &&
  //   artifact?.mainStatKey.startsWith("Crit");

  // if (isCritCirclet) _RV += 100;

  if (_RV >= 900) return "wtf-artifact";
  if (_RV >= 750) return "unicorn-artifact";
  if (_RV >= 650) return "upper-diamond-artifact";
  if (_RV >= 550) return "diamond-artifact";
  if (_RV >= 450) return "good-artifact";
  if (_RV >= 350) return "ok-artifact";
  return "poo-artifact";
};

export const getRainbowTextStyle = () => {
  const style = {} as React.CSSProperties;
  // style.background =
  //   "linear-gradient(124deg, orange, red)";

  // style.WebkitBackgroundClip = "text";
  // style.WebkitTextFillColor = "transparent";
  // style.WebkitTextFillColor = "rgba(255, 155, 155, 0.4)";
  // style.backgroundSize = "1800% 1800%";
  // style.animation = "gradientMove 3s linear infinite";
  // style.animation = "gradientMove 3s ease infinite";
  style.fontWeight = 600;
  style.letterSpacing = "1px";
  style.filter = "drop-shadow(0 0 2px black)";
  style.color = "red";
  style.animation = "filterGlowRed 2s ease infinite";
  return style;
};

export const getInGameSubstatValue = (value: number, key: string) => {
  const offset = 0.000001;
  const corrected = value + offset;
  const fractionDigits = isPercent(key) ? 1 : 0;
  return corrected.toFixed(fractionDigits);
};

export const isPercent = (key: string) => {
  if (!key) return false;
  return (
    ["HP%", "ATK%", "DEF%", "Energy Recharge", "Crit RATE", "Crit DMG"].includes(key) ||
    key.includes("Bonus")
    //|| key.endsWith('%')
  );
};

export const getSubstatPercentageEfficiency = (key: string, value: number) => {
  const maxValue =
    {
      critdmg: 46.8,
      critrate: 23.4,
      hp_: 34.8,
      atk_: 34.8,
      def_: 43.8,
      flathp: 1794,
      flatatk: 114,
      flatdef: 138,
      elementalmastery: 138,
      energyrecharge: 39,
    }[key] || 1000;

  const subEff = value / maxValue;
  return Math.min(0.99, Math.max(0.2, subEff * 2.5)).toFixed(2);
};

export const arrayPushOrSplice = (prev: any[], element: any) => {
  const arr = [...prev];
  const index = arr.indexOf(element);
  if (index > -1) {
    arr.splice(index, 1);
  } else {
    arr.push(element);
  }
  return arr;
};

export const filtersQueryToArray = (value: string) => {
  // example input value:
  // [name]Aloy[weapon.name]Apprentice's Notes[constellation]2[setName]Crimson Witch of Flames
  const filters: any[] = [];
  const _tmp = value.split("[").slice(1);
  _tmp.forEach((str) => {
    const _vals = str.split("]");
    const key = _vals[0];
    const value = isNaN(+_vals[1]) ? _vals[1] : +_vals[1];
    if (key === undefined || value === undefined) return;

    filters.push({
      name: key,
      value: value,
    });
  });
  return filters;
};

export const uidsToQuery = (uids: (string | number)[]) => {
  // example output:
  // [uid]123124[uid]32323232[uid]see[uid]algoinde
  // each uid once: Akasha and Stygian tabs of a player share it
  const unique = new Set<string>();

  uids.forEach((uid) => {
    if (!uid) return;
    uid = "" + uid;
    if (uid.startsWith("@")) uid = uid.slice(1);
    unique.add(uid.toLowerCase());
  });

  return Array.from(unique, (uid) => `[uid]${uid}`).join("");
};

export const abortSignalCatcher = async (cb: any, onError?: any) => {
  return new Promise(async (resolve, reject) => {
    try {
      await cb();
    } catch (err) {
      const _err = err as any;
      const ERR_CANCELED = _err?.name === "CanceledError" || _err?.code === "ERR_CANCELED";

      if (ERR_CANCELED) return;
      if (onError) await onError(_err);
    }
    resolve(true);
  });
};

export const toShortThousands = (n: number) => {
  if (n > 999_499) {
    const millions = n / 1_000_000;

    // e.g.  1m  or  1.2m
    const rounded = roundToFixed(millions, 2);

    return `${rounded}m`;
  }

  if (n > 9_999) {
    const thousands = n / 1000;

    // if above 100k then dont show decimals ( e.g. 107k )
    if (thousands > 99) {
      return `${Math.round(thousands)}k`;
    }

    // if below 100k then show one decimal ( e.g. 56.6k )
    const rounded = roundToFixed(thousands, 1);

    return `${rounded}k`;
  }
  return n;
};

export const iconUrlToNamecardUrl = (url: string, ext = "png") => {
  const iDontFuckingEven = url.includes("Yae") ? 1 : "";

  return url
    .replace("UI_AvatarIcon", "UI_NameCardPic")
    .replace("Momoka", "Kirara") // her icon has a different name than her namecard
    .replace(`.${ext}`, `${iDontFuckingEven}_P.${ext}`);
};

export const ENKA_ASSETS = "https://enka.network/ui/";
export const AMBR_ASSETS = "https://gi.yatta.moe/assets/UI/";

export const toEnkaUrl = (
  assetName?: string,
  aprilFools?: boolean,
  fallback?: boolean,
  namecard?: boolean,
) => {
  if (!assetName) return "";
  if (fallback) {
    return `${AMBR_ASSETS}${namecard ? "namecard/" : ""}${assetName}.png`;
  }

  const prefix = aprilFools ? "a/" : "";
  return `${ENKA_ASSETS}/${prefix}${assetName}.png`;
};

export const shadeColor = (color: string, percent: number) => {
  let R = parseInt(color.substring(1, 3), 16);
  let G = parseInt(color.substring(3, 5), 16);
  let B = parseInt(color.substring(5, 7), 16);

  R = (R * (100 + percent)) / 100;
  G = (G * (100 + percent)) / 100;
  B = (B * (100 + percent)) / 100;

  R = R < 255 ? R : 255;
  G = G < 255 ? G : 255;
  B = B < 255 ? B : 255;

  R = Math.round(R);
  G = Math.round(G);
  B = Math.round(B);

  const RR = R.toString(16).length === 1 ? "0" + R.toString(16) : R.toString(16);
  const GG = G.toString(16).length === 1 ? "0" + G.toString(16) : G.toString(16);
  const BB = B.toString(16).length === 1 ? "0" + B.toString(16) : B.toString(16);

  return "#" + RR + GG + BB;
};

export const getGenderFromIcon = (icon?: string) => {
  if (!icon) return undefined;

  const gender = icon.includes("PlayerGirl") ? "F" : icon.includes("PlayerBoy") ? "M" : undefined;

  return gender;
};

export const delay = async (ms: number) =>
  new Promise((resolve, reject) => setTimeout(resolve, ms));

export const getCharacterStatsInOrder = (stats: { name: string; value: number }[]) => {
  const reordered: any[] = [];
  const damageBonusStat = stats.find((x) => x.name.endsWith("DMG Bonus"));

  // elemental damage first
  if (damageBonusStat) {
    reordered.push(damageBonusStat);
  } else {
    // reordered.push({
    //   name: "x",
    //   value: null,
    // });
  }

  const customOrder = ["HP", "ATK", "DEF", "Healing Bonus", "Elemental Mastery", "Energy Recharge"];

  customOrder.forEach((key) => {
    Object.values(stats).forEach((stat) => {
      if (stat.name !== key) return;
      reordered.push(stat);
    });
  });

  return reordered;
};

export const getRelevantMainStats = (row: any) => {
  const relevantMainStats = [];

  // first pass, check by artifact main stats
  for (const artifactSlot of Object.keys(row.artifactObjects)) {
    const mainStatKey: string = row.artifactObjects[artifactSlot].mainStatKey;
    if (mainStatKey.includes("Crit") || mainStatKey.includes("DMG Bonus")) continue;

    const keyValue =
      {
        "HP%": "maxHp",
        "DEF%": "def",
        "ATK%": "atk",
        "Healing Bonus": "healingBonus",
        "Elemental Mastery": "elementalMastery",
        "Energy Recharge": "energyRecharge",
      }[mainStatKey] || "";

    relevantMainStats.push({
      name: mainStatKey.replace("%", ""),
      value: row.stats[keyValue]?.value,
    });
  }
  return relevantMainStats;
};

export const getRelevantDmgBonuses = (row: any) => {
  const stats: any = getStatsFromRow(row);

  const { pyroDMG, hydroDMG, cryoDMG, dendroDMG, electroDMG, anemoDMG, geoDMG, physicalDMG } =
    stats;

  const dmgStats: any[] = [
    {
      name: "Pyro DMG Bonus",
      value: pyroDMG,
    },
    {
      name: "Electro DMG Bonus",
      value: electroDMG,
    },
    {
      name: "Cryo DMG Bonus",
      value: cryoDMG,
    },
    {
      name: "Geo DMG Bonus",
      value: geoDMG,
    },
    {
      name: "Dendro DMG Bonus",
      value: dendroDMG,
    },
    {
      name: "Anemo DMG Bonus",
      value: anemoDMG,
    },
    {
      name: "Hydro DMG Bonus",
      value: hydroDMG,
    },
    {
      name: "Physical DMG Bonus",
      value: physicalDMG,
    },
  ];

  const chElement = row.characterMetadata?.element;

  const sorted = dmgStats
    .sort((a, b) => {
      const numA = +(a.value || 0);
      const numB = +(b.value || 0);

      // prioritize character's element on TIE.
      if (numA === numB && chElement && a.name.includes(chElement)) {
        return -1;
      }

      return numA > numB ? -1 : 1;
    })
    .slice(0, 5);

  const lowestDmg = sorted.length > 1 ? +sorted[sorted.length - 1].value : 0;
  const allLowestDmgs = sorted.filter(
    (a) => +a.value === lowestDmg && +a.value !== 0 && !isNaN(a.value),
  );

  if (allLowestDmgs.length === sorted.length && lowestDmg !== 0) {
    if (chElement) {
      const chElementDmg = sorted.find((a) => a.name.includes(chElement));
      return [chElementDmg];
    }
  }

  const relevantDamageTypes = sorted.filter(
    (a: any) => +a.value !== lowestDmg && +a.value !== 0 && !isNaN(a.value),
  );

  return relevantDamageTypes;
};

export const getRelevantEmErHb = (row: any) => {
  const relevantExtraStats = [];

  const hbThreshold = 0.2495; // 25% Healing Bonus -> // @TODO: change to 15% because thats 2pc set bonus?
  const emThreshold = 74.95; // 75 EM ~~ around 4 EM subs or set effect.
  const erThreshold = 1.0495; // higher than 105% ?

  if (row.stats.healingBonus?.value >= hbThreshold) {
    relevantExtraStats.push({
      name: "Healing Bonus",
      value: row.stats.healingBonus.value,
    });
  }
  if (row.stats.elementalMastery?.value >= emThreshold) {
    relevantExtraStats.push({
      name: "Elemental Mastery",
      value: row.stats.elementalMastery.value,
    });
  }
  if (row.stats.energyRecharge?.value >= erThreshold) {
    relevantExtraStats.push({
      name: "Energy Recharge",
      value: row.stats.energyRecharge.value,
    });
  }

  return relevantExtraStats;
};

// export const getRelevantHpOrAtkOrDef = (row: any) => {
//   const relevantExtraStats = [];

//   const hpThreshold = 21000;
//   const atkThreshold = 1100;
//   const defThreshold = 1350;

//   if (row.stats.maxHp?.value >= hpThreshold) {
//     relevantExtraStats.push({
//       name: "HP",
//       value: row.stats.maxHp.value,
//     });
//   } else if (row.stats.atk?.value >= atkThreshold) {
//     relevantExtraStats.push({
//       name: "ATK",
//       value: row.stats.atk.value,
//     });
//   } else if (row.stats.def?.value >= defThreshold) {
//     relevantExtraStats.push({
//       name: "DEF",
//       value: row.stats.def.value,
//     });
//   }

//   return relevantExtraStats;
// };

export const getRelevantStatFromRvFilter = (row: any, calcId?: string | number) => {
  const rvOverride = getOverrideRvFilters(calcId);
  const rvFilter = rvOverride || getDefaultRvFilters(row.name);
  const formattedRvFilter = rvFilter
    .filter((x) => !(x.startsWith("Crit") || x.startsWith("Flat"))) // no crits, no flats
    .map((x) => x.replace("%", "")); // format properly

  const relevantExtraStats = [];

  for (const filter of formattedRvFilter) {
    const statKey = {
      ATK: "atk",
      DEF: "def",
      HP: "maxHp",
      "Energy Recharge": "energyRecharge",
      "Elemental Mastery": "elementalMastery",
    }[filter];

    if (!statKey) continue;

    relevantExtraStats.push({
      name: filter,
      value: row.stats[statKey].value,
    });
  }

  return relevantExtraStats;
};

export const fillUpToFourStats = (stats: any[], row: any) => {
  while (stats.length < 4) {
    const hasER = stats.findIndex((x: any) => x.name.includes("Energy Recharge"));
    if (hasER === -1) {
      stats.push({
        name: "Energy Recharge",
        value: row.stats.energyRecharge?.value,
      });
      continue;
    }

    const hasHP = stats.findIndex((x: any) => x.name.includes("HP"));
    if (hasHP === -1) {
      stats.push({
        name: "HP",
        value: row.stats.maxHp?.value,
      });
      continue;
    }

    const hasATK = stats.findIndex((x: any) => x.name.includes("ATK"));
    if (hasATK === -1) {
      stats.push({
        name: "ATK",
        value: row.stats.atk?.value,
      });
      continue;
    }

    const hasDEF = stats.findIndex((x: any) => x.name.includes("DEF"));
    if (hasDEF === -1) {
      stats.push({
        name: "DEF",
        value: row.stats.def?.value,
      });
      continue;
    }

    const hasEM = stats.findIndex((x: any) => x.name.includes("Elemental Mastery"));
    if (hasEM === -1) {
      stats.push({
        name: "Elemental Mastery",
        value: row.stats.elementalMastery?.value,
      });
      continue;
    }

    // to be safe
    stats.push({
      name: "x",
      value: null,
    });
  }
  return stats;
};

export const getRelevantCharacterStats = (row: any, calcId?: string | number) => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [mainDmgBonus, ...otherDmgBonuses] = getRelevantDmgBonuses(row);

  const prepStats = [
    mainDmgBonus, // only get 1st?
    ...getRelevantMainStats(row),
    ...getRelevantStatFromRvFilter(row, calcId),
    ...getRelevantEmErHb(row),
    // ...getRelevantHpOrAtkOrDef(row),
    // get relevant from substats ?? (hp?)
    // ...otherDmgBonuses,
  ].filter((x) => x);

  // remove dupes part 1
  const _noDupesObj = prepStats.reduce((acc, val) => {
    acc[val.name] = val.value;
    return acc;
  }, {});

  // remove dupes part 2
  let relevantStats = Object.keys(_noDupesObj).reduce((acc: any, key: any) => {
    acc.push({
      name: key,
      value: _noDupesObj[key],
    });
    return acc;
  }, []);

  // fill remaining columns if needed
  relevantStats = fillUpToFourStats(relevantStats, row);

  // reorder stats
  relevantStats = getCharacterStatsInOrder(relevantStats);

  return relevantStats;
};

export const domainRedirect = () => {
  const currentHref = window.location.href;

  // let _from = "!@#$%!@#$";
  let _from = "mimee.ovh";

  switch (currentHref) {
    case "peacerekam.github.io":
      _from = "peacerekam.github.io";
      break;
    case "148.113.178.222":
      _from = "148.113.178.222";
      break;
    case "135.181.136.213":
      _from = "135.181.136.213";
      break;
  }

  if (currentHref.includes(_from) || currentHref.startsWith("www.")) {
    // startsWith ?? includes ??
    const _to = "akasha.cv";
    // const _to = "ns5032948.ip-148-113-178.net";

    const newHref = currentHref
      .replace("www.", "")
      .replace(_from, _to) // change domain
      .replace("/#/", "/"); // HashRouter to BrowserRouter
    window.location.href = newHref;
  }
};

export const getSummedArtifactRolls = (artifact: any) => {
  const counted: {
    [statName: string]: {
      count: number;
      sum: number;
      rv: number;
      // rvList: {
      //   name: string;
      //   value: number;
      // }[];
    };
  } = {};
  for (const id of artifact.substatsIdList) {
    const { value, type } = REAL_SUBSTAT_VALUES[id];
    const statName = STAT_NAMES[type];
    const _rv = getSubstatEfficiency(value, statName);
    // const _rvEntry = {
    //   name: "statName",
    //   value: _rv,
    // };

    counted[statName] = {
      count: (counted[statName]?.count ?? 0) + 1,
      sum: (counted[statName]?.sum ?? 0) + value,
      rv: (counted[statName]?.rv ?? 0) + _rv,
      // rvList: [...(counted[statName]?.rvList ?? []), _rvEntry],
    };
  }
  return counted;
};

function getFormattedDate(date: any, prefomattedDate?: string, hideYear?: boolean) {
  const MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const day = date.getDate();
  const month = MONTH_NAMES[date.getMonth()];
  const year = date.getFullYear();
  const hours = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, "0");

  if (prefomattedDate) {
    // Today at 10:20
    // Yesterday at 10:20
    return `${prefomattedDate} at ${hours}:${minutes}`;
  }

  if (hideYear) {
    // 10. January at 10:20
    return `${day} ${month} at ${hours}:${minutes}`;
  }

  // 10. January 2017. at 10:20
  return `${day} ${month} ${year}. at ${hours}:${minutes}`;
}

// --- Main function
export const timeAgo = (dateParam: any) => {
  if (!dateParam) {
    return "";
  }

  const date = typeof dateParam === "object" ? dateParam : new Date(dateParam);
  const DAY_IN_MS = 86400000; // 24 * 60 * 60 * 1000
  const today = new Date();
  const yesterday = new Date(+today - DAY_IN_MS);
  const seconds = Math.round((+today - date) / 1000);
  const minutes = Math.round(seconds / 60);
  const isToday = today.toDateString() === date.toDateString();
  const isYesterday = yesterday.toDateString() === date.toDateString();
  const isThisYear = today.getFullYear() === date.getFullYear();

  if (seconds < 5) {
    return "now";
  } else if (seconds < 60) {
    return `${seconds} seconds ago`;
  } else if (seconds < 90) {
    return "about a minute ago";
  } else if (minutes < 60) {
    return `${minutes} minutes ago`;
  } else if (isToday) {
    return getFormattedDate(date, "Today"); // Today at 10:20
  } else if (isYesterday) {
    return getFormattedDate(date, "Yesterday"); // Yesterday at 10:20
  } else if (isThisYear) {
    return getFormattedDate(date, undefined, true); // 10. January at 10:20
  }

  return getFormattedDate(date); // 10. January 2017. at 10:20
};

// bad practice hurr durr
// (Array.prototype as any).cssJoin = function () {
//   return this.filter((name: any) => name).join(" ");
// };

export const cssJoin = (classes: Record<string, any> | string[]) => {
  const isArray = Array.isArray(classes);
  if (isArray) return classes.filter((name) => name).join(" ");

  return Object.keys(classes)
    .filter((name) => classes[name])
    .join(" ");
};

export const isEntryNew = (lastUpdate?: number) => {
  if (!lastUpdate) return false;

  const now = new Date().getTime();
  const minutesSince = lastUpdate ? (now - lastUpdate) / 1000 / 60 : null;

  const isNew = !!minutesSince && minutesSince < 30;
  return isNew;
};

// Position of a click relative to the center of the screen. Call it before any
// `await`: React clears event.currentTarget once the handler returns.
export const getRelativeCoords = (event: React.MouseEvent<HTMLElement>) => {
  const { innerWidth, innerHeight } = window;
  let { clientX, clientY } = event;

  // a click made with the keyboard has no pointer position (it reports 0, 0 and
  // detail 0), use the center of the clicked element instead
  if (event.detail === 0) {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    clientX = left + width / 2;
    clientY = top + height / 2;
  }

  const offsetX = clientX - innerWidth / 2;
  const offsetY = clientY - innerHeight / 2;
  return { offsetY, offsetX };
};

export const applyModalBodyStyle = ({ offsetX, offsetY }: any) => {
  const _body = document.querySelector("body");
  if (!_body) return; // lol

  _body.style.setProperty("--modal-offset-x", `${offsetX}px`);
  _body.style.setProperty("--modal-offset-y", `${offsetY}px`);
  _body?.classList.add("overflow-hidden");

  // const _tableWrapper = document.querySelectorAll(".custom-table-wrapper");
  // _tableWrapper.forEach((el: any, index) => {
  //   el.style = `z-index: -${index}`;
  // });
};

export const revertModalBodyStyle = () => {
  const _body = document.querySelector("body");
  if (!_body) return; // lol

  _body?.classList.remove("overflow-hidden");

  // const _tableWrapper = document.querySelectorAll(".custom-table-wrapper");
  // _tableWrapper.forEach((el: any, index) => {
  //   el.style = ``;
  // });
};

export const clearFiltersFromLS = () => {
  const lsKeyFilters = "table-filters";
  localStorage.setItem(lsKeyFilters, "{}");
};

export const getIsValidNumericUID = (uid: string) => {
  // len < 9      -> false
  // len > 10     -> false
  // val === NaN  -> false

  const asString = "" + uid;
  const asNumber = +uid;

  // (uid?.length === 9 || uid?.length === 10) && !isNaN(uid)
  return [9, 10].includes(asString?.length) && !isNaN(asNumber);
};

export const uidToRegion = (uid: string) => {
  const isValidUID = getIsValidNumericUID(uid);
  if (!isValidUID) return "";

  // ignore first digit (currently ASIA accounts - 1_8xx_xxx_xxx)
  const asString = "" + uid;
  const relevantDigits = asString.slice(-9);
  const regionNum = +relevantDigits[0];

  //            1     2     3        5     6     7       8     9
  return ["", "CN", "CN", "CN", "", "B", "NA", "EU", "ASIA", "TW"][regionNum];
};

export const supportsHEVCAlpha = () => {
  const navigator = window.navigator;
  const ua = navigator.userAgent.toLowerCase();
  const hasMediaCapabilities = !!(
    navigator.mediaCapabilities && navigator.mediaCapabilities.decodingInfo
  );
  const isSafari =
    ua.indexOf("safari") !== -1 && !(ua.indexOf("chrome") !== -1) && ua.indexOf("version/") !== -1;
  return isSafari && hasMediaCapabilities;
};

export const artifactIdFromIcon = (icon?: string) => {
  if (!icon) return "";

  // e.g. https://enka.network/ui/UI_RelicIcon_15019_4.png
  if (icon.includes("enka.network")) {
    const chunks = icon.split("/");
    return chunks?.[chunks.length - 1]?.split("_")?.[2] || "";
  }

  // e.g. UI_RelicIcon_15019_4
  return icon.split("_")?.[2] || "";
};

export const monthDayYear_shortNumNum: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  year: "numeric",
};

export const splitStygianEnemyName = (name: string, language: string) => {
  const separator =
    {
      it: " - ", // IT has inconsistent separators (both '-' and ':')
      // pt: "-", // PT mostly uses ':', one monster uses '-' instead
      de: "–",
      es: "-",
      ja: "・",
      ko: "·",
      th: " - ",
      "zh-CN": "·",
      "zh-TW": "·",
    }[language] || ":";

  return name.split(separator);
};

// @TODO: redo this entire function later
export const getStygianEnemyPrefix = (name: string, language: string) => {
  const separator = {
    // es: { fn: "endsWith", text: "aguerrid" },
    // fr: { fn: "endsWith", text: "vétéran" },
    // it: { fn: "endsWith", text: "agguerrit" },
    // pt: { fn: "endsWith", text: "Veterano" },
    en: { fn: "startsWith", text: "Battle-" },
    de: { fn: "startsWith", text: "Altgediente" },
    ko: { fn: "startsWith", text: "노련한" },
    ru: { fn: "startsWith", text: "Бывал" },
    // ja: { fn: "startsWith", text: "百戦錬磨の" },
    // tr: { fn: "startsWith", text: "Savaş Uzmanı" },
    // "zh-CN": { fn: "startsWith", text: "历经百战的" },
    // "zh-TW": { fn: "startsWith", text: "歷經百戰的" },
  }[language];

  if (!separator) {
    return { hasPrefix: false, prefix: null, name };
  }

  const hasPrefix =
    separator.fn === "startsWith" ? name.startsWith(separator.text) : name.includes(separator.text);

  let _split = name.split(" ");

  // if (hasPrefix) {
  //   // if (["ja", "ko", "zh-CN", "zh-TW"].includes(language)) {
  //   //   // ...
  //   //   // ...
  //   // }
  //   name = `${_split.slice(1).join(" ")}`;
  // }

  return { hasPrefix, prefix: _split[0], name };
};

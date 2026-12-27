// options of the filters' selects, with their icons

import { BossIcon, DifficultyBadge } from "../StygianHistoryPage/StygianHistoryParts";
import { DIFFICULTY_NAMES, versionPillClass } from "../StygianHistoryPage/stygianHistoryUtils";

import { SelectOption } from "./FilterSelect";
import { StygianBossesData } from "../StygianHistoryPage/types";

type Translate = (text: string) => string;

export const difficultyOption = (difficulty: number, translate: Translate): SelectOption => ({
  value: `${difficulty}`,
  label: translate(DIFFICULTY_NAMES[difficulty]),
  icon: <DifficultyBadge difficulty={difficulty} />,
});

type Stage = StygianBossesData["stages"][number];

// "7.3" as the pill of the tables, and "2026/12"
export const cycleOption = (id: number, { version, start }: Stage): SelectOption => {
  const [, year, month] = (start || "").match(/^(\d{4})-(\d{2})/) || [];
  const season = year ? `${year}/${+month}` : "";
  return {
    value: `${id}`,
    label: `${version} · ${season}`,
    icon: <span className={versionPillClass(version)}>{version}</span>,
    text: season,
  };
};

export const bossOption = (
  id: string,
  label: string,
  boss?: StygianBossesData["bosses"][string],
): SelectOption => ({ value: id, label, icon: <BossIcon boss={boss} /> });

// no constellation filter
export const ANY_CONSTELLATION_OPTION: SelectOption = {
  value: "",
  label: "Any constellation",
  icon: (
    <span className="c-badge-wrapper">
      <span className="c-badge sc-any-badge">C#</span>
    </span>
  ),
  text: "",
};

export const constellationOption = (constellation: number): SelectOption => ({
  value: `${constellation}`,
  label: `C${constellation}`,
  icon: (
    <span className="c-badge-wrapper">
      <span className={`c-badge c-${constellation}-badge`}>C{constellation}</span>
    </span>
  ),
  text: "",
});

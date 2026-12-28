// Helpers of the views of /stats/distribution: the difficulty tab and the Stygian leaderboards

import { DistributionCycle, DistributionDifficulty, ProfileClear } from "./statsTypes";

import type { TimesBin } from "./TimesChart";
import { formatRate } from "./statsFilters";
import { getStygianMedal } from "../../utils/stygianMedal";

export const DIRE = 6;

// a clear of one of the user's bound accounts or favourited tabs
export type OwnClear = ProfileClear & {
  name: string;
  color: string;
  picture?: string;
  isBound: boolean;
};

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
export const formatCount = (count: number) => count.toLocaleString();
export const profilesText = (count: number) =>
  `${formatCount(count)} profile${count === 1 ? "" : "s"}`;

export const clearsText = (clears: OwnClear[]) =>
  clears.map(({ name, seconds }) => `${name}: ${seconds}s`).join(", ");

// Menacing and higher end at 360s, the times of the others can be longer than the chart
const getChartEnd = (difficulty: number) => (difficulty >= 4 ? 360 : 600);

// profiles with a better clear than any on this difficulty
export const countHigher = (cycle: DistributionCycle, difficulty: number) =>
  sum(cycle.difficulties.filter((d) => d.difficulty > difficulty).map((d) => d.profiles));

export const toChartBins = (
  cycle: DistributionCycle,
  { difficulty, bins }: DistributionDifficulty,
  binSize: number,
  ownClears: OwnClear[], // on this difficulty
): TimesBin[] => {
  let reached = countHigher(cycle, difficulty);
  const end = getChartEnd(difficulty);
  const length = Math.max(end / binSize, bins.length);
  return Array.from({ length }, (_, i) => {
    const profiles = bins[i] ?? 0;
    const from = i * binSize;
    const to = from + binSize;
    reached += profiles;
    const isOpen = from >= end;
    const own = ownClears.filter(({ seconds }) => seconds > from && (isOpen || seconds <= to));
    return {
      from,
      to,
      profiles,
      label: isOpen ? `Over ${end}s` : `${from + 1}-${to}s`,
      details: [
        profilesText(profiles),
        `Top ${formatRate(reached / cycle.profiles)} of the cycle`,
        ...own.map((clear) => clearsText([clear])),
      ],
      isOpen,
      isFast: getStygianMedal(difficulty, to) !== difficulty,
    };
  });
};

import { createContext } from "react";

// a build's fit rank, as getCalculationsForUser returns it in `ranks`
export type BuildRank = {
  ranking: number | string;
  outOf: number;
  calculationId: string;
  short: string;
  name: string;
  variant?: { name: string; displayName?: string };
};

// md5 -> rank; null while getCalculationsForUser is still loading
export const BuildRanksContext = createContext<Record<string, BuildRank> | null>(null);

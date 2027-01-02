import { useEffect, useState } from "react";

import axios from "axios";

export type StatShare = { key: string; builds: number; share: number }; // key: "ATK%"

type ShareRow = {
  key: string;
  builds: number;
  share: number;
  name: string | null; // null: the row of all 2-pc + 2-pc combinations
  icon: string | null;
  weaponId?: number | null; // only on weapons, for the tooltip
  // only on the 2-pc + 2-pc row: its most used combination
  topCombination?: {
    builds: number;
    sets: { key: string; name: string; icon: string | null }[];
  } | null;
};

export type BuildStats = {
  characterId: number;
  name: string;
  element: string; // "None" for the Traveler, whose builds have different ones
  icon: string;
  namecard?: string | null; // file name, null for the Traveler
  constellationIcons?: string[] | null; // C1 to C6, null for the Traveler
  builds: number;
  avgConstellation: number | null;
  constellations: { constellation: number; builds: number; share: number }[];
  // most used first
  weapons: ShareRow[];
  artifactSets: ShareRow[];
  mainStats: Record<"sands" | "goblet" | "circlet", StatShare[]>; // top 3
};

// null: the backend doesn't have these yet. Without a url it keeps loading
export const useBuildStats = (url: string | undefined, params: Record<string, string>) => {
  const [stats, setStats] = useState<BuildStats | null>();
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setStats(undefined);
    setIsError(false);
    if (!url) return;
    axios
      .get(url, { signal: controller.signal, params })
      .then(({ data: { data } }) => {
        setStats(data);
        setIsError(data === undefined); // a backend without this endpoint
      })
      .catch(() => {
        if (!controller.signal.aborted) setIsError(true);
      });
    return () => controller.abort();
  }, [url, JSON.stringify(params)]);

  return { stats, isError };
};

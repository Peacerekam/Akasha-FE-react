import { useState } from "react";

// Options of the tier list, kept in localStorage

type TierMode = "count" | "release";

type TierSettings = {
  mode: TierMode;
  withEminence: boolean;
  showConstellations: boolean;
};

const LS_KEY = "stygianTierSettings";

const readStoredSettings = (): TierSettings => {
  let stored: Partial<TierSettings> | null = null;
  try {
    stored = JSON.parse(localStorage.getItem(LS_KEY) ?? "{}");
  } catch {
    // not valid JSON: use the defaults
  }
  return {
    mode: stored?.mode === "release" ? "release" : "count",
    withEminence: stored?.withEminence === true,
    showConstellations: stored?.showConstellations !== false, // on by default
  };
};

export const useTierSettings = () => {
  const [settings, setSettings] = useState(readStoredSettings);
  const updateSettings = (changes: Partial<TierSettings>) => {
    const next = { ...settings, ...changes };
    setSettings(next);
    localStorage.setItem(LS_KEY, JSON.stringify(next));
  };
  return { ...settings, updateSettings };
};

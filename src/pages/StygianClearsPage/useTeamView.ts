import { useSyncExternalStore } from "react";

// How large the clears and teams tabs show their teams: shared by the toggle and
// the tables, and kept in localStorage

export type TeamView = "smaller" | "bigger";

export const BIGGER_TEAM_SCALE = 1.76; // of TeammatesCompact, 44px wide characters

const LS_KEY = "stygianTeamView";

let currentView: TeamView = localStorage.getItem(LS_KEY) === "bigger" ? "bigger" : "smaller";
const listeners = new Set<() => void>();

export const setTeamView = (view: TeamView) => {
  currentView = view;
  localStorage.setItem(LS_KEY, view);
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useTeamView = () => useSyncExternalStore(subscribe, () => currentView);

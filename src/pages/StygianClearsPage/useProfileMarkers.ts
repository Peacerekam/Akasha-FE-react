import { OwnClear } from "./distribution";
import { useSyncExternalStore } from "react";

// Whether the difficulty tab and the Stygian leaderboards mark the user's profiles in the chart
// and the tables: shared by the checkbox and all of them, and kept in localStorage

const LS_KEY = "stygianProfileMarkers";
const NO_CLEARS: OwnClear[] = [];

let isShown = localStorage.getItem(LS_KEY) !== "hidden";
const listeners = new Set<() => void>();

export const setProfileMarkers = (show: boolean) => {
  isShown = show;
  localStorage.setItem(LS_KEY, show ? "shown" : "hidden");
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useProfileMarkers = () => useSyncExternalStore(subscribe, () => isShown);

// the clears to mark, none while the markers are hidden
export const useMarkedClears = (ownClears: OwnClear[]) =>
  useProfileMarkers() ? ownClears : NO_CLEARS;

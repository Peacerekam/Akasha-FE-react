import { useSyncExternalStore } from "react";

// key - name of the red dot
// value - incrementable number
const NEW_FEATURES = {
  characters: 10,
};

export type NewFeature = keyof typeof NEW_FEATURES;
type SeenVersions = Partial<Record<NewFeature, number>>;

const LS_KEY = "seenFeatures";

const readSeenVersions = (): SeenVersions => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? "{}") ?? {};
  } catch {
    return {}; // not valid JSON: nothing was seen yet
  }
};

let seenVersions = readSeenVersions();
const listeners = new Set<() => void>();

const isNew = (feature: NewFeature) => (seenVersions[feature] ?? 0) < NEW_FEATURES[feature];

export const markAsSeen = (feature: NewFeature) => {
  if (!isNew(feature)) return;
  seenVersions = { ...readSeenVersions(), [feature]: NEW_FEATURES[feature] };
  localStorage.setItem(LS_KEY, JSON.stringify(seenVersions));
  listeners.forEach((listener) => listener());
};

// seen in another tab, e.g. the link was opened with a middle click
window.addEventListener("storage", (event) => {
  if (event.key !== LS_KEY) return;
  seenVersions = readSeenVersions();
  listeners.forEach((listener) => listener());
});

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

// whether the user hasn't seen at least one of the features yet
export const useHasNew = (features: NewFeature[]) =>
  useSyncExternalStore(subscribe, () => features.some(isNew));

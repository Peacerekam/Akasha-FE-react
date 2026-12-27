// Tabs of recently viewed profiles. The Akasha (/profile/:uid) and Stygian
// (/stygian/u/:uid) pages of one UID are separate tabs

type ProfileTab = {
  uid: string;
  isStygian?: boolean;
};

const normalizeUID = (uid: string) => ("" + uid).trim().toLowerCase();

export const isSameProfileTab = (a: ProfileTab, b: ProfileTab) =>
  normalizeUID(a.uid) === normalizeUID(b.uid) && !!a.isStygian === !!b.isStygian;

export const getProfileTabPath = ({ uid, isStygian }: ProfileTab) =>
  isStygian ? `/stygian/u/${uid}` : `/profile/${uid}`;

export const isProfileTabActive = (tab: ProfileTab, pathname: string) =>
  pathname.toLowerCase() === getProfileTabPath(tab).toLowerCase();

export const TAB_LIMITS = [10, 15, 20, 25];
export const DEFAULT_TAB_LIMIT = TAB_LIMITS[0];

export const isPinnedTab = (tab: { priority?: number }) => (tab.priority || 1) > 1;

// all pinned tabs, then the newest others that still fit in the limit. Tabs can be
// reordered, so their age comes from addedAt and not from the position
export const trimProfileTabs = <T extends { priority?: number; addedAt?: number }>(
  tabs: T[],
  limit: number,
) => {
  const pinned = tabs.filter(isPinnedTab);
  const rest = tabs.filter((tab) => !isPinnedTab(tab));
  const newest = new Set(
    [...rest]
      .reverse() // same age: the later one counts as newer
      .sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0))
      .slice(0, Math.max(0, limit - pinned.length)),
  );
  return [...pinned, ...rest.filter((tab) => newest.has(tab))];
};

// puts the tab right before another one, or last when there is none
export const moveProfileTab = <T extends ProfileTab>(
  tabs: T[],
  tab: ProfileTab,
  before?: ProfileTab,
) => {
  const moved = tabs.find((a) => isSameProfileTab(a, tab));
  if (!moved) return tabs;
  const others = tabs.filter((a) => a !== moved);
  const index = before ? others.findIndex((a) => isSameProfileTab(a, before)) : -1;
  others.splice(index === -1 ? others.length : index, 0, moved);
  return others;
};

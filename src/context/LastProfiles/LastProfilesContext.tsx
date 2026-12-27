import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  isPinnedTab,
  isSameProfileTab,
  moveProfileTab,
  trimProfileTabs,
} from "../../utils/profileTabs";

import { SettingsContext } from "../SettingsProvider/SettingsProvider";
import { useCanSeeStygian } from "../SessionData/useCanSeeStygian";

export type NicknameUidPair = {
  uid: string;
  nickname: string;
  priority?: number;
  profilePictureLink?: string;
  isStygian?: boolean; // tab of /stygian/u/:uid instead of /profile/:uid
  stygianMedal?: number; // highest one cleared, see utils/stygianMedal.ts
  addedAt?: number; // the oldest tabs are dropped first when over the limit
};

type LastProfilesContextType = {
  lastProfiles: NicknameUidPair[];
  addTab: (uid: string, nickname: string, account?: any, isStygian?: boolean) => void;
  favouriteTab: (uid: string, nickname: string, isStygian?: boolean) => void;
  removeTab: (uid: string, isStygian?: boolean) => void;
  moveTab: (tab: NicknameUidPair, before?: NicknameUidPair) => void;
  setStygianMedal: (uid: string, stygianMedal: number) => void;
};

const defaultValue = {
  lastProfiles: [],
  addTab: () => {},
  favouriteTab: () => {},
  removeTab: () => {},
  moveTab: () => {},
  setStygianMedal: () => {},
} as LastProfilesContextType;

const LastProfilesContext = createContext(defaultValue);

const LastProfilesContextProvider: React.FC<{ children: any }> = ({ children }) => {
  const [lastProfiles, setLastProfiles] = useState<NicknameUidPair[]>([]);

  const { tabLimit } = useContext(SettingsContext);
  const canSeeStygian = useCanSeeStygian();
  // for calls from requests that started before the setting was loaded or changed
  const tabLimitRef = useRef(tabLimit);
  tabLimitRef.current = tabLimit;

  // lowering the limit only hides tabs, so raising it back shows them again. They
  // are dropped once a tab is added or pinned; pinned ones are never dropped.
  // Stygian tabs saved earlier (e.g. by a former patron) are only hidden too
  const shownProfiles = useMemo(() => {
    const allowed = lastProfiles.filter((tab) => canSeeStygian || !tab.isStygian);
    return trimProfileTabs(allowed, tabLimit).slice(0, tabLimit);
  }, [lastProfiles, tabLimit, canSeeStygian]);

  const lsKey = "navbarTabs";

  // read from local storage
  useEffect(() => {
    const obj = JSON.parse(localStorage.getItem(lsKey) ?? "{}");

    // reset localStorage if old object is present
    if (obj.nicknameMap) {
      setLastProfiles([]);
      return;
    }

    // otherwise just do as usual
    if (obj.lastProfiles) {
      // tabs saved before addedAt existed are ordered from the oldest
      setLastProfiles(
        obj.lastProfiles.map((a: NicknameUidPair, index: number) => ({ addedAt: index, ...a })),
      );
    }
  }, []);

  // save to local storage
  useEffect(() => {
    const obj = { lastProfiles };
    localStorage.setItem(lsKey, JSON.stringify(obj));
  }, [lastProfiles]);

  const findTab = (elements: NicknameUidPair[], uid: string, isStygian: boolean) =>
    elements.findIndex((a) => isSameProfileTab(a, { uid, isStygian }));

  // add tab to state
  const addTab = (uid: string, nickname: string, account?: any, isStygian = false) => {
    setLastProfiles((prev) => {
      const limit = tabLimitRef.current;
      const existing = prev.find((a) => isSameProfileTab(a, { uid, isStygian }));
      const updated: NicknameUidPair = {
        priority: 1,
        ...existing,
        // the nickname and picture can change between visits
        uid: existing?.uid ?? uid,
        nickname,
        profilePictureLink: account?.profilePictureLink,
        isStygian,
      };

      const isShown = !!existing && trimProfileTabs(prev, limit).includes(existing);
      if (isShown) return prev.map((a) => (a === existing ? updated : a));

      // new, or hidden by a lowered tab limit: goes last
      if (prev.filter(isPinnedTab).length >= limit) return prev;
      const added = { ...updated, addedAt: Date.now() };
      return trimProfileTabs([...prev.filter((a) => a !== existing), added], limit);
    });
  };

  // favourite tab
  const favouriteTab = (uid: string, nickname: string, isStygian = false) => {
    setLastProfiles((prev) => {
      const limit = tabLimitRef.current;
      const existing = prev.find((a) => isSameProfileTab(a, { uid, isStygian }));

      // unpinned tabs go first among the not pinned ones
      if (existing && isPinnedTab(existing)) {
        const shown = trimProfileTabs(prev, limit);
        return trimProfileTabs(
          shown.map((a) => (a === existing ? { ...a, priority: 1 } : a)),
          limit,
        );
      }

      if (prev.filter(isPinnedTab).length >= limit) return prev;

      const pinned = {
        uid,
        nickname,
        isStygian,
        addedAt: Date.now(),
        ...existing,
        priority: 2,
      };
      const next = existing ? prev.map((a) => (a === existing ? pinned : a)) : [...prev, pinned];
      return trimProfileTabs(next, limit);
    });
  };

  // remove tab from state
  const removeTab = (uid: string, isStygian = false) => {
    setLastProfiles((prev) => {
      const arr = [...prev];
      const index = findTab(arr, uid, isStygian);
      if (index > -1) arr.splice(index, 1);
      return arr;
    });
  };

  // move tab before another one, or to the end; pinned tabs always stay in front
  const moveTab = (tab: NicknameUidPair, before?: NicknameUidPair) => {
    setLastProfiles((prev) => moveProfileTab(prev, tab, before));
  };

  // medal shown on a Stygian tab
  const setStygianMedal = (uid: string, stygianMedal: number) => {
    setLastProfiles((prev) =>
      prev.map((a) => (isSameProfileTab(a, { uid, isStygian: true }) ? { ...a, stygianMedal } : a)),
    );
  };

  const value = {
    lastProfiles: shownProfiles,
    addTab,
    favouriteTab,
    removeTab,
    moveTab,
    setStygianMedal,
  };

  return <LastProfilesContext.Provider value={value}>{children}</LastProfilesContext.Provider>;
};

export { LastProfilesContext, LastProfilesContextProvider };

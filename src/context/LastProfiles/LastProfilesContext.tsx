import React, { createContext, useEffect, useState } from "react";

import { isSameProfileTab } from "../../utils/profileTabs";

export type NicknameUidPair = {
  uid: string;
  nickname: string;
  priority?: number;
  profilePictureLink?: string;
  isStygian?: boolean; // tab of /stygian/u/:uid instead of /profile/:uid
  stygianMedal?: number; // highest one cleared, see utils/stygianMedal.ts
};

type LastProfilesContextType = {
  lastProfiles: NicknameUidPair[];
  addTab: (uid: string, nickname: string, account?: any, isStygian?: boolean) => void;
  favouriteTab: (uid: string, nickname: string, isStygian?: boolean) => void;
  removeTab: (uid: string, isStygian?: boolean) => void;
  setStygianMedal: (uid: string, stygianMedal: number) => void;
};

const defaultValue = {
  lastProfiles: [],
  addTab: () => {},
  favouriteTab: () => {},
  removeTab: () => {},
  setStygianMedal: () => {},
} as LastProfilesContextType;

const LastProfilesContext = createContext(defaultValue);

const LastProfilesContextProvider: React.FC<{ children: any }> = ({ children }) => {
  const [lastProfiles, setLastProfiles] = useState<NicknameUidPair[]>([]);

  const tabLimit = 10;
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
      setLastProfiles(obj.lastProfiles);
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
      const index = findTab(prev, uid, isStygian);
      if (index > -1) {
        // 1. update nickname if it was ever changed
        // 2. add (or update) profile picture link
        prev[index] = {
          ...prev[index],
          nickname,
          profilePictureLink: account?.profilePictureLink,
        };
        return [...prev];
      }

      const favourites = prev.filter((a) => (a.priority || 1) > 1);
      if (favourites.length >= 10) return prev;

      const rest = prev.filter((a) => (a.priority || 1) === 1);
      const sliceFrom = -tabLimit + favourites.length;
      const newProfile = {
        uid,
        nickname,
        priority: 1,
        profilePictureLink: account?.profilePictureLink,
        isStygian,
      };
      return favourites.concat([...rest, newProfile].slice(sliceFrom));
    });
  };

  // favourite tab
  const favouriteTab = (uid: string, nickname: string, isStygian = false) => {
    setLastProfiles((prev) => {
      const priority = 2;
      const index = findTab(prev, uid, isStygian);

      if (index > -1) {
        const newPriority = prev[index].priority === priority ? 1 : priority;
        prev[index] = {
          ...prev[index],
          priority: newPriority,
        };

        const favourites = prev.filter((a) => (a.priority || 1) > 1);
        const rest = prev.filter((a) => (a.priority || 1) === 1);

        return [...favourites, ...rest];
      }

      const newProfile = { uid, nickname, priority, isStygian };
      const _prev = [...prev, newProfile];
      const favourites = _prev.filter((a) => (a.priority || 1) > 1);

      if (favourites.length >= tabLimit) return prev;

      const rest = _prev.filter((a) => (a.priority || 1) === 1);
      const sliceFrom = -tabLimit + favourites.length;

      return [...favourites, ...rest.slice(sliceFrom)];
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

  // medal shown on a Stygian tab
  const setStygianMedal = (uid: string, stygianMedal: number) => {
    setLastProfiles((prev) =>
      prev.map((a) => (isSameProfileTab(a, { uid, isStygian: true }) ? { ...a, stygianMedal } : a)),
    );
  };

  const value = {
    lastProfiles,
    addTab,
    favouriteTab,
    removeTab,
    setStygianMedal,
  };

  return <LastProfilesContext.Provider value={value}>{children}</LastProfilesContext.Provider>;
};

export { LastProfilesContext, LastProfilesContextProvider };

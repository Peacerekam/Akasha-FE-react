import { useContext, useMemo } from "react";

import { LastProfilesContext } from "../../context/LastProfiles/LastProfilesContext";
import { OwnClear } from "./distribution";
import { ProfileClear } from "./statsTypes";
import { SessionDataContext } from "../../context/SessionData/SessionDataContext";
import { isPinnedTab } from "../../utils/profileTabs";
import { uidsToQuery } from "../../utils/helpers";
import { useStygianStats } from "./useStygianStats";

// by profile. The first one is the same as the selection
const OWN_COLORS = [
  "orange",
  "#a99bff",
  "#ff6fb5",
  "#7ee081",
  "#e8eff0",
  "#5cc8ff",
  "#ff6b5e",
  "#c8e05a",
];
const MAX_REQUESTED = 25; // of the endpoint
const MAX_MARKED = 5; // in one chart, more wouldn't fit

// as in the leaderboard and in uidsToQuery
const normalizeUID = (uid: string | number) => `${uid}`.toLowerCase().replace(/^@/, "");

// Clears of the bound accounts, then of the favourited tabs. The first 5 of each cycle and
// difficulty
export const useOwnClears = () => {
  const { boundAccounts } = useContext(SessionDataContext);
  const { lastProfiles } = useContext(LastProfilesContext);

  const profiles = useMemo(() => {
    const bound = boundAccounts.map(({ uid, playerInfo, profilePictureLink }) => ({
      uid: normalizeUID(uid),
      nickname: playerInfo?.nickname as string | undefined,
      picture: profilePictureLink as string | undefined,
      isBound: true,
    }));
    const favourites = lastProfiles
      .filter(isPinnedTab)
      .map(({ uid, nickname, profilePictureLink }) => ({
        uid: normalizeUID(uid),
        nickname,
        picture: profilePictureLink,
        isBound: false,
      }));
    // the Akasha and Stygian tabs of a profile share the uid
    const all = [...bound, ...favourites];
    return all
      .filter(({ uid }, i) => all.findIndex((other) => other.uid === uid) === i)
      .slice(0, MAX_REQUESTED);
  }, [boundAccounts, lastProfiles]);

  const uids = uidsToQuery(profiles.map(({ uid }) => uid));
  const { response } = useStygianStats<{ data: ProfileClear[] }>(
    "stats/distribution/profiles",
    uids ? { uids } : undefined,
  );

  return useMemo(() => {
    // in the order of the profiles; after logging out the last response is still there
    const shown = profiles
      .map((profile) => ({
        ...profile,
        clears: (response?.data || []).filter(({ uid }) => uid === profile.uid),
      }))
      .filter(({ clears }) => clears.length);
    const isOnlyBound = shown.filter(({ isBound }) => isBound).length === 1;

    const ownClears = shown.flatMap(({ uid, nickname, picture, isBound, clears }, i) => {
      const name = isBound && isOnlyBound ? "You" : nickname || uid;
      return clears.map(
        (clear): OwnClear => ({
          ...clear,
          name,
          color: OWN_COLORS[i % OWN_COLORS.length],
          picture: picture || undefined,
          isBound,
        }),
      );
    });

    const marked = new Map<string, number>();
    return ownClears.filter(({ scheduleId, difficulty }) => {
      const key = `${scheduleId}-${difficulty}`;
      const count = (marked.get(key) ?? 0) + 1;
      marked.set(key, count);
      return count <= MAX_MARKED;
    });
  }, [profiles, response]);
};

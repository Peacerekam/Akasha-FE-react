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

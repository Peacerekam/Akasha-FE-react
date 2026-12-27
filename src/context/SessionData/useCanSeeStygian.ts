import { IS_PRODUCTION } from "../../utils/maybeEnv";
import { SessionDataContext } from "./SessionDataContext";
import { useContext } from "react";

// The Stygian pages (/stygian, /stygian/u/:uid) are in testing: links, tabs and buttons
// leading to them are shown to patrons only. The pages themselves open for anyone with
// a link. To release them for everyone, return true here.
export const useCanSeeStygian = () => {
  const { profileObject } = useContext(SessionDataContext);
  return !IS_PRODUCTION || !!profileObject.isPatreon;
};

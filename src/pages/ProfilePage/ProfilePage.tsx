import "./style.scss";

import { ProfileSelector, StylizedContentBlock } from "../../components";
import React, { useContext, useEffect, useMemo, useState } from "react";

import { AkashaProfile } from "./ProfileTypes/AkashaProfile";
import { HoverElementContext } from "../../context/HoverElement/HoverElementContext";
import { HoyolabProfile } from "./ProfileTypes/HoyolabProfile";
import { StygianProfile } from "./ProfileTypes/StygianProfile";
import axios from "axios";
import { cssJoin } from "../../utils/helpers";
import { useCanSeeStygian } from "../../context/SessionData/useCanSeeStygian";
import { useParams } from "react-router-dom";

type TitleAndDescription = {
  title: string;
  description: string;
};

export type ResponseData = {
  account: any;
  bosses?: any;
  inventory?: any;
  error?: TitleAndDescription;
};

type ProfilePageProps = {
  // set by the route; "!uid" profiles are HoYoLAB, anything else is Akasha
  profileType?: "stygian";
};

export const ProfilePage: React.FC<ProfilePageProps> = ({ profileType }) => {
  const [allRelevantProfiles, setRelevantProfiles] = useState<any[]>([]);
  const [isFetchingProfiles, setIsFetchingProfiles] = useState(false);
  const [responseData, setResponseData] = useState<ResponseData>({
    account: null,
    bosses: null,
    inventory: null,
  });

  const [enkaErrorMessage, setEnkaErrorMessage] = useState<JSX.Element>();
  const [bindMessage, setBindMessage] = useState<JSX.Element>();
  const [tipMessage, setTipMessage] = useState<JSX.Element>();

  const { uid } = useParams();
  const { hoverElement } = useContext(HoverElementContext);
  const canSeeStygian = useCanSeeStygian();

  const relevantProfiles = useMemo(
    () => allRelevantProfiles.filter((profile) => canSeeStygian || !profile?.isStygian),
    [allRelevantProfiles, canSeeStygian],
  );

  const isStygian = profileType === "stygian";
  const isHoyolab = !isStygian && !!uid?.startsWith("!");

  const namecardIcon = responseData?.account?.nameCardLink?.split("/").slice(-1)[0].split(".")[0];
  const upscaledNamecardBg = `${axios.defaults.baseURL}/public/genshin_namecards/1280/${namecardIcon}.jpg`;

  const cssVariables = {
    "--name-card-url": `url(${
      isHoyolab ? responseData?.account?.hoyolab?.bg_url : upscaledNamecardBg // responseData?.account?.nameCardLink
    })`,
  } as React.CSSProperties;

  const hideSelector = useMemo(() => {
    const profilesWithCounts = relevantProfiles.filter((profile) => {
      if (uid === profile.uid) return true;
      const _count = profile?.buildsCount || profile?.stygianRunsCount || 0;
      return _count > 0;
    });

    const sameBuildCounts =
      profilesWithCounts[0]?.buildsCount === profilesWithCounts[1]?.buildsCount;

    return sameBuildCounts || profilesWithCounts.length < 2;
  }, [uid, relevantProfiles]);

  useEffect(() => {
    setEnkaErrorMessage(undefined);
    setBindMessage(undefined);
    setTipMessage(undefined);
    setIsFetchingProfiles(false);
    setResponseData({ account: null });
    // /profile/:uid <-> /stygian/u/:uid keeps this component mounted
  }, [uid, profileType]);

  if (responseData.error) {
    return (
      <div className="error-msg">
        <div className="error-title">{responseData.error.title}</div>
        <div className="error-desc">
          {responseData.error.description
            .split(".")
            .filter((d) => d)
            .map((block) => (
              <div key={block}>{block}</div>
            ))}
        </div>
      </div>
    );
  }

  const contentBlockClassNames = cssJoin([
    "content-block w-100",
    responseData.account?.patreon?.active ? "patreon-profile" : "",
  ]);

  const profilePageProps = {
    setEnkaErrorMessage,
    setBindMessage,
    setTipMessage,
    setRelevantProfiles,
    setIsFetchingProfiles,
    setResponseData,
  };

  return (
    <div style={cssVariables}>
      {hoverElement}
      {enkaErrorMessage}
      {bindMessage}
      {tipMessage}

      {!hideSelector ? (
        <div className={contentBlockClassNames}>
          <StylizedContentBlock
            variant="gradient-reverse"
            revealCondition={!!responseData.account}
          />
          <ProfileSelector
            uid={uid}
            isStygian={isStygian}
            profiles={relevantProfiles}
            isFetchingProfiles={isFetchingProfiles}
          />
        </div>
      ) : (
        <div style={{ marginTop: 30 }} />
      )}

      {isStygian ? (
        <StygianProfile {...profilePageProps} />
      ) : isHoyolab ? (
        <HoyolabProfile {...profilePageProps} />
      ) : (
        <AkashaProfile {...profilePageProps} />
      )}
    </div>
  );
};

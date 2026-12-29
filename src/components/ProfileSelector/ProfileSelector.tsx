import "./style.scss";

import { Link, useLocation } from "react-router-dom";

import { faEye, faEyeSlash } from "@fortawesome/free-solid-svg-icons";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import HoYoLAB from "../../assets/images/hoyolab_logo.png";
import { LastUpdated } from "../LastUpdated";
import { PatreonBorderInside } from "../FancyBuildBorder";
import React from "react";
import { Spinner } from "../Spinner";
import axios from "axios";
import { cssJoin } from "../../utils/helpers";

type ProfileSelectorProps = {
  uid?: string;
  // the page is /stygian/u/:uid (its tile shares the uid with the Akasha one)
  isStygian?: boolean;
  profiles: any[];
  isFetchingProfiles: boolean;
};

export const ProfileSelector: React.FC<ProfileSelectorProps> = ({
  uid,
  isStygian: isStygianPage = false,
  profiles,
  isFetchingProfiles,
}) => {
  const { state } = useLocation();

  const renderLink = (profile: any) => {
    const handle = profile?.uid; // ??
    const label = profile?.uid; // ??

    const profileUID = ("" + profile?.uid).toLowerCase();
    const pageUID = ("" + uid).toLowerCase();
    const defaultUID = profile?.defaultProfile?.toLowerCase();

    const isStygian = !!profile?.isStygian;
    const isActive = profileUID === pageUID && isStygian === isStygianPage;
    const isDefault = profileUID === defaultUID && !isStygian;

    const isCombined = ("" + handle).startsWith("@");
    const isHoyolab = ("" + handle).startsWith("!");

    const isEnkaProfile = !isStygian && !isCombined && !isHoyolab && isNaN(+handle);
    const isAkashaProfile = !isStygian && !isEnkaProfile && !isCombined && !isHoyolab;
    const isPatreon = profile?.patreon?.active;

    const classNamesItemWrapper = cssJoin([
      "profile-selection-item-wrapper",
      isActive ? "current-profile" : "",
      isPatreon ? "is-patreon" : "",
    ]);

    const classNamesItem = cssJoin([
      "profile-selection-item",
      isActive ? "current-profile" : "",
      isPatreon ? "is-patreon" : "",
    ]);

    const classNamesLabel = cssJoin([
      "profile-type",
      isEnkaProfile ? "enka-profile" : "",
      isAkashaProfile ? "enka-profile akasha-icon" : "",
      // isActive ? "current-profile" : "",
    ]);

    const _count = profile.buildsCount || profile?.stygianRunsCount || 0;
    const _type = isStygian ? "run" : "build";
    const _countStr = `${_count} ${_type}${_count === 1 ? "" : "s"}`;

    const displayAvatarLink = profile?.displayAvatarLink;

    const namecardIcon = profile?.namecardURL?.split("/").slice(-1)[0].split(".")[0];
    const upscaledNamecardBg = `${axios.defaults.baseURL}/public/genshin_namecards/1280/${namecardIcon}.jpg`;

    const styleObj = {
      "--name-card-url-pfp": `url(${upscaledNamecardBg})`,
    } as React.CSSProperties;

    const stygianIcon = isStygian
      ? `https://enka.network/ui/UI_LeyLineChallenge_Medal_${profile?.stygianHighestDifficulty}.png`
      : null;

    // only sent to the owner
    const isStygianHidden: boolean | undefined = profile?.isStygianHidden;

    return (
      <Link
        key={`${profile.uid}${isStygian ? "s" : ""}`}
        to={isStygian ? `/stygian/u/${handle}` : `/profile/${handle}`}
        className="profile-selector-tile"
        state={{ preventSpinner: true }}
      >
        <div className={classNamesItemWrapper} style={styleObj}>
          <div className="responsive-p1">
            {isStygian && isStygianHidden !== undefined ? (
              <div
                className={cssJoin(["profile-label", isStygianHidden ? "is-hidden" : ""])}
                title={
                  isStygianHidden
                    ? "Only you can see your Stygian profile"
                    : "Everyone can see your Stygian profile"
                }
              >
                <FontAwesomeIcon icon={isStygianHidden ? faEyeSlash : faEye} />{" "}
                {isStygianHidden ? "hidden" : "public"}
              </div>
            ) : (
              <div
                className="profile-label"
                title="Combined Profile will prioritize builds from this profile"
              >
                {isDefault ? "main" : ""}
              </div>
            )}
            <div className={classNamesItem}>
              {(stygianIcon || displayAvatarLink) && (
                <div className="relative">
                  {isPatreon && isActive && (
                    <PatreonBorderInside
                      classNames={[profile?.patreon?.active ? "" : "hide"]}
                      style={{
                        transform: "translate(-10px, -10px)",
                        width: "calc(100%)",
                        height: "calc(100% - 5px)",
                      }}
                      animationSpeedMultiplier={1}
                    />
                  )}
                  {isCombined ? (
                    <div className="combined-pfp">
                      <img
                        alt=""
                        className="profile-pfp"
                        src={profile?.uidAvatar || displayAvatarLink}
                      />
                      <img
                        alt=""
                        className="profile-pfp"
                        src={profile?.enkaAvatar || profile?.uidAvatar || displayAvatarLink}
                      />
                    </div>
                  ) : (
                    <img alt="" className="profile-pfp" src={stygianIcon || displayAvatarLink} />
                  )}
                </div>
              )}
              {isHoyolab ? "" : isStygian ? profile?.playerInfo?.nickname || label : label}
            </div>
          </div>
          <div className="responsive-p2">
            <LastUpdated
              lastProfileUpdate={profile?.stygianLastUploadedAt || profile?.lastProfileUpdate}
              // label="last update"
              // format="rawText"
            />
            <div className={classNamesLabel}>
              {isCombined ? "Combined" : ""}
              {isEnkaProfile ? "Enka.Network" : ""}
              {isAkashaProfile ? "Akasha System" : ""}
              {isStygian ? "Stygian Onslaught" : ""}
              {isHoyolab ? <img alt="HoYoLAB" src={HoYoLAB} /> : ""}
            </div>
            {_count !== null && (
              <div className="profile-type">{_countStr}</div>
              // @TODO: maybe show how many stygian cycles are on the profile
            )}
            {/* <div className="profile-type">99 artifacts</div> */}
          </div>
          {/* @TODO: */}
          {/* <div className="responsive-p3">TOGGLE HIDE/SHOW</div> */}
        </div>
      </Link>
    );
  };

  if (profiles.length === 0) {
    return null;
  }

  return (
    <div className="flex">
      <div className="profile-selection-wrapper">
        {isFetchingProfiles && !state?.preventSpinner ? (
          <div className="block-highlight w-100">
            <Spinner />
          </div>
        ) : (
          profiles.map(renderLink)
        )}
      </div>
    </div>
  );
};

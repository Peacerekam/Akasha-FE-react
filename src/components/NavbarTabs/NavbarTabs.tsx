import "./style.scss";

import { Link, useLocation } from "react-router-dom";
import React, { useContext, useEffect, useState } from "react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { LastProfilesContext } from "../../context/LastProfiles/LastProfilesContext";
import { cssJoin, toEnkaUrl } from "../../utils/helpers";
import { getProfileTabPath, isProfileTabActive } from "../../utils/profileTabs";
import { faStar } from "@fortawesome/free-solid-svg-icons";

export const NavbarTabs: React.FC = () => {
  const [animationStagger, setAnimationStagger] = useState(75);
  const { lastProfiles, removeTab } = useContext(LastProfilesContext);
  const location = useLocation();

  useEffect(() => {
    if (lastProfiles.length > 0) setAnimationStagger(0);
  }, [location.pathname]);

  return (
    <div className="navbar-tabs" translate="no">
      {lastProfiles.map((profile, index) => {
        const { uid, nickname, priority, profilePictureLink, isStygian, stygianMedal } = profile;

        const style = {
          "--slideDelay": `${index * animationStagger}ms`,
        } as React.CSSProperties;

        const isFav = priority === 2;
        const isActive = isProfileTabActive(profile, location.pathname);

        const classNames = cssJoin([
          "navbar-tab",
          isActive ? "active-tab" : "",
          isFav ? "is-favourited" : "",
        ]);

        const isEnkaProfile = !isStygian && isNaN(+uid);
        const isCombined = !isStygian && uid.startsWith("@");

        return (
          <div
            key={`tab-${uid}-${nickname}${isStygian ? "-stygian" : ""}`}
            className={classNames}
            style={style}
          >
            <Link to={getProfileTabPath(profile)}>
              {profilePictureLink && <img alt="" src={profilePictureLink} />}
              {nickname ?? uid}
              {!isCombined && isEnkaProfile && (
                <span
                  className={`enka-profile-tab ${!isEnkaProfile ? "" : ""}`}
                  title={isEnkaProfile ? "Enka.Network Profile" : "Akasha Profile"}
                />
              )}
              {isCombined && (
                <>
                  <span className={`enka-profile-tab akasha-icon`} title="Akasha Profile" />
                  <span className={`enka-profile-tab`} title="Enka.Network Profile" />
                </>
              )}
              {isStygian && (
                <img
                  alt=""
                  className="stygian-tab-icon"
                  src={toEnkaUrl(`UI_LeyLineChallenge_Medal_${stygianMedal || 0}`)}
                  title="Stygian Onslaught"
                />
              )}
              {isFav && <FontAwesomeIcon icon={faStar} size="1x" />}
              {/* {isCombined ? "[C]" : ""} */}
            </Link>
            {!isFav && (
              <span
                title="Close tab"
                className="close-tab"
                onClick={(event) => {
                  event.preventDefault();
                  removeTab(uid, isStygian);
                }}
              >
                ×
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};

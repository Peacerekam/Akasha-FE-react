import { cssJoin, revertModalBodyStyle, toEnkaUrl } from "../../utils/helpers";
import { faStar, faX } from "@fortawesome/free-solid-svg-icons";
import { getProfileTabPath, isProfileTabActive } from "../../utils/profileTabs";
import { useContext, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { LastProfilesContext } from "../../context/LastProfiles/LastProfilesContext";
import { NavElement } from "./Navbar";
import { NewDot } from "../NewDot";
import { markAsSeen } from "../../utils/newFeatures";

type HamburgerMenuProps = {
  isOpen: boolean;
  toggleHamburger: () => void;
  navigation: NavElement[];
};

export const HamburgerMenu: React.FC<HamburgerMenuProps> = ({
  isOpen,
  toggleHamburger,
  navigation,
}) => {
  const { lastProfiles } = useContext(LastProfilesContext);
  const navigate = useNavigate();
  const location = useLocation();

  const loginBtn = useMemo(() => navigation[navigation.length - 1], [navigation]);

  const languageBtn = {
    name: "language",
    path: "language",
  };

  const spacerIndex = useMemo(() => navigation.findIndex((x) => x.name === "spacer"), [navigation]);

  const socialsNav = useMemo(
    () => navigation.filter((x) => x.hideName).reverse(),
    [spacerIndex, navigation],
  );

  const pageNav = useMemo(() => navigation.slice(0, spacerIndex), [spacerIndex, navigation]);

  if (!isOpen) return null;

  const handleCloseHamburger = (event: React.MouseEvent<HTMLElement>, allowChildren = false) => {
    if (!allowChildren && event.target !== event.currentTarget) return;
    toggleHamburger();
    revertModalBodyStyle();
  };

  const closeDelay = 50; // honestly it might be useless anyways

  const displayNavElement = (nav: NavElement, i: number, delayClosing: boolean) => {
    // hash !== "/" && location.pathname === nav.path ? "active-tab" : ""
    const isActive = location.pathname !== "/" && location.pathname === nav.path;

    return (
      <a
        key={`${nav.name}-${i}`}
        className={isActive ? "active-tab" : ""}
        target={nav.external ? "_blank" : undefined}
        rel="noreferrer"
        href={nav.external ? nav.path : `${nav.path}`}
        onAuxClick={(event) => {
          // middle click opens the link in a new tab
          if (event.button === 1 && nav.newFeature) markAsSeen(nav.newFeature);
        }}
        onClick={(event) => {
          if (nav.external) return;
          event.preventDefault();
          if (nav.newFeature) markAsSeen(nav.newFeature);
          if (nav.path) navigate(nav.path);
          if (nav.onClick) nav.onClick(event);

          // timeout to give user better visual of what happened
          const _event = { ...event };
          const ms = delayClosing ? closeDelay : 0;
          setTimeout(() => {
            handleCloseHamburger(_event);
          }, ms);
        }}
      >
        {nav.icon ? <>{nav.icon}</> : ""}
        {nav.name}
        {nav.badge && <span className="nav-badge">{nav.badge}</span>}
        {nav.newFeature && <NewDot features={[nav.newFeature]} />}
        {/* {nav.name.includes("LootBar") ? "" : nav.name} */}
      </a>
    );
  };

  const getNavElement = (nav: NavElement, i: number, delayClosing: boolean = false) => {
    if (nav.name === "spacer") {
      return <div key={nav.name} className="navbar-spacer" />;
    }

    if (nav.name === "language") {
      return <LanguageSwitcher key={nav.name} />;
    }

    return displayNavElement(nav, i, delayClosing);
  };

  return (
    <div className="modal-wrapper justify-flex-end" onClick={handleCloseHamburger}>
      <div className="hamburger">
        <div className="hamburger-header">
          <button className="close-btn" onClick={(event) => handleCloseHamburger(event, true)}>
            <FontAwesomeIcon className="filter-icon" icon={faX} size="1x" />
          </button>
        </div>
        <div className="hamburger-list">
          <div className="login-auth-nav">
            {getNavElement(loginBtn, 0)}
            {getNavElement(languageBtn, 0)}
          </div>

          <div className="navbar-spacer with-label" data-label="navigation" />

          <div className="page-nav">{pageNav.map((nav, i) => getNavElement(nav, i, true))}</div>

          <div className="navbar-spacer with-label" data-label="recently viewed" />

          <div className="player-tabs-nav">
            {lastProfiles.map((profile) => {
              const { uid, nickname, priority, profilePictureLink, isStygian, stygianMedal } =
                profile;
              const isFav = priority === 2;
              const path = getProfileTabPath(profile);

              const classNames = cssJoin([
                "navbar-tab",
                isProfileTabActive(profile, location.pathname) ? "active-tab" : "",
                isFav ? "is-favourited" : "",
              ]);

              const isEnkaProfile = !isStygian && isNaN(+uid);
              const isCombined = !isStygian && uid.startsWith("@");

              return (
                <div
                  key={`hamburger-tab-${uid}-${nickname}${isStygian ? "-stygian" : ""}`}
                  className={classNames}
                >
                  <a
                    href={path}
                    onClick={(event) => {
                      event.preventDefault();
                      navigate(path);

                      // timeout to give user better visual of what happened
                      const _event = { ...event };
                      setTimeout(() => {
                        handleCloseHamburger(_event);
                      }, closeDelay);
                    }}
                  >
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
                  </a>
                  {/* <span
                    className="close-tab"
                    onClick={(event) => {
                      event.preventDefault();
                      removeTab(uid);
                    }}
                  >
                    ×
                  </span> */}
                </div>
              );
            })}
          </div>

          <div className="navbar-spacer with-label" data-label="other" />

          <div className="login-auth-nav">{socialsNav.map((nav, i) => getNavElement(nav, i))}</div>
        </div>
      </div>
    </div>
  );
};

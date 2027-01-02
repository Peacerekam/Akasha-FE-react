import "./style.scss";

import {
  DISCORD_URL,
  PATREON_URL,
  applyModalBodyStyle,
  cssJoin,
  getRelativeCoords,
} from "../../utils/helpers";
import React, { useContext, useEffect, useMemo, useState } from "react";
import { faBars, faRightFromBracket } from "@fortawesome/free-solid-svg-icons";
import { faDiscord, faPatreon } from "@fortawesome/free-brands-svg-icons";
import { useLocation, useNavigate } from "react-router-dom";

import { AdProviderContext } from "../../context/AdProvider/AdProviderContext";
import AkashaLogo from "../../assets/images/favicon.svg";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { HamburgerMenu } from "./HamburgerMenu";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { LogInModal } from "./LogInModal";
import { NewDot } from "../NewDot";
import { NewFeature, markAsSeen } from "../../utils/newFeatures";
import { SessionDataContext } from "../../context/SessionData/SessionDataContext";
import { Spinner } from "../Spinner";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
import { useCanSeeStygian } from "../../context/SessionData/useCanSeeStygian";

// import LootbarLogo from "../../assets/images/lootbar.png";

export type NavElement = {
  name: string;
  path?: string;
  icon?: JSX.Element;
  external?: boolean;
  onClick?: (event: React.MouseEvent<HTMLElement, MouseEvent>) => void;
  hideName?: boolean;
  badge?: string;
  newFeature?: NewFeature; // red dot until the user has seen it
};

export const Navbar: React.FC = () => {
  const { screenWidth } = useContext(AdProviderContext);
  const { profileObject, isAuthenticated, isFetching } = useContext(SessionDataContext);
  const canSeeStygian = useCanSeeStygian();

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showHamburger, setShowHamburger] = useState(false);
  const [stickyNav, setStickyNav] = useState(false);
  const [scrollDir, setScrollDir] = useState(0);
  const [scrolledLength, setScrolledLength] = useState(0);

  const { translate } = useContext(TranslationContext);
  const navigate = useNavigate();
  const location = useLocation();

  const { username, profilePicture } = profileObject;

  useEffect(() => {
    const threshold = 0;
    let lastScrollY = window.pageYOffset;
    let ticking = false;

    const updateScrollDir = () => {
      const scrollY = window.pageYOffset;

      if (Math.abs(scrollY - lastScrollY) < threshold) {
        ticking = false;
        return;
      }

      const thresholdY = 0;
      const belowY = window.scrollY > thresholdY;
      const dir = scrollY > lastScrollY ? -1 : 1;

      if (dir === scrollDir) {
        setScrolledLength((prev) => prev + Math.abs(dir));
      } else {
        setScrolledLength(0);
      }

      const isHorizontal = window.screen.availHeight < window.screen.availWidth;
      const scrollNeeded = isHorizontal ? 50 : 15;
      const scrolledEnough = scrolledLength > scrollNeeded;

      setScrollDir(dir);
      setStickyNav(!!(dir === 1 && belowY && scrolledEnough));

      lastScrollY = scrollY > 0 ? scrollY : 0;
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(updateScrollDir);
        ticking = true;
      }
    };

    window.addEventListener("scroll", onScroll);

    return () => window.removeEventListener("scroll", onScroll);
  }, [stickyNav, scrolledLength, scrollDir]);

  const handleToggleModal = (event: React.MouseEvent<HTMLElement>) => {
    setShowLoginModal((prev) => !prev);

    const offsets = getRelativeCoords(event);
    applyModalBodyStyle(offsets);
  };

  const handleToggleHamburger = () => {
    setShowHamburger((prev) => !prev);

    const _body = document.querySelector("body");
    _body?.classList.add("overflow-hidden");
  };

  const NAVIGATION: NavElement[] = useMemo(
    () => [
      {
        name: "Profiles",
        path: "/profiles",
      },
      {
        name: "Artifacts",
        path: "/artifacts",
      },
      {
        name: "Characters",
        path: "/characters",
        newFeature: "characters",
      },
      {
        name: "Leaderboards",
        path: "/leaderboards",
      },
      ...(canSeeStygian
        ? [
            {
              name: translate("Stygian Onslaught"),
              path: "/stygian",
              badge: "WIP",
            },
          ]
        : []),
      {
        name: "Settings",
        path: "/settings",
      },
      // {
      //   name: "FAQ",
      //   path: "/faq",
      // },
      {
        name: "spacer",
        path: "spacer",
      },
      // {
      //   icon: (
      //     <div className="navbar-lootbar-wrapper">
      //       <img
      //         className="navbar-lootbar"
      //         alt="LootBar.gg"
      //         title="LootBar.gg"
      //         src={LootbarLogo}
      //       />
      //     </div>
      //   ),
      //   name: "LootBar.gg",
      //   hideName: true,
      //   path: LOOTBAR_URL,
      //   external: true,
      // },
      {
        name: "language",
        path: "language",
      },
      {
        icon: <FontAwesomeIcon icon={faPatreon} size="1x" />,
        name: "Patreon",
        hideName: true,
        path: PATREON_URL,
        external: true,
      },
      {
        icon: <FontAwesomeIcon icon={faDiscord} size="1x" />,
        name: "Discord",
        hideName: true,
        path: DISCORD_URL,
        external: true,
      },
      isFetching
        ? { icon: <Spinner />, name: "", path: "" }
        : {
            icon: isAuthenticated ? (
              <img alt="avatar" className="navbar-img" src={profilePicture} />
            ) : (
              <FontAwesomeIcon icon={faRightFromBracket} size="1x" />
            ),
            name: isAuthenticated ? (username ?? "...") : "Log in",
            onClick: handleToggleModal,
            path: "",
          },
    ],
    [profileObject, isAuthenticated, isFetching, translate, canSeeStygian],
  );

  const displayNavElement = (nav: NavElement, i: number) => {
    return (
      <a
        key={`${nav.name}-${i}`}
        className={
          // hash !== "/" && location.pathname === nav.path ? "active-tab" : ""
          location.pathname !== "/" && location.pathname === nav.path ? "active-tab" : ""
        }
        title={nav.icon ? nav.name : undefined}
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
        }}
      >
        {nav.icon ? <>{nav.icon}</> : ""} {nav.hideName ? "" : nav.name}
        {nav.badge && <span className="nav-badge">{nav.badge}</span>}
        {nav.newFeature && <NewDot features={[nav.newFeature]} />}
      </a>
    );
  };

  const getNavElement = (nav: NavElement, i: number) => {
    if (nav.name === "spacer") {
      return <div key={nav.name} className="navbar-spacer" />;
    }

    if (nav.name === "language") {
      return <LanguageSwitcher key={nav.name} />;
    }

    return displayNavElement(nav, i);
  };

  const desktopNav = (
    <>
      <a
        href="/"
        className="logo-wrapper"
        onClick={(event) => {
          event.preventDefault();
          navigate("/");
        }}
      >
        <span className="logo">
          <span className="annotation">Genshin Leaderboards</span>
          <img alt="Akasha" src={AkashaLogo} className="tilted-logo" />
          <span className="logo-text">Akasha System</span>
        </span>
      </a>

      <LogInModal isOpen={showLoginModal} toggleModal={handleToggleModal} />

      {NAVIGATION.map((nav, i) => getNavElement(nav, i))}
    </>
  );

  const mobileNav = (
    <>
      <a
        href="/"
        className="logo-wrapper"
        onClick={(event) => {
          event.preventDefault();
          navigate("/");
        }}
      >
        <span className="logo">
          <span className="annotation">Genshin Leaderboards</span>
          <img alt="Akasha" src={AkashaLogo} className="tilted-logo" />
          <span className="logo-text">Akasha System</span>
        </span>
      </a>

      <div className="navbar-spacer" />

      <LogInModal isOpen={showLoginModal} toggleModal={handleToggleModal} />
      <HamburgerMenu
        isOpen={showHamburger}
        toggleHamburger={handleToggleHamburger}
        navigation={NAVIGATION}
      />

      <a
        className="hamburger-wrapper"
        onClick={(event) => {
          event.preventDefault();
          handleToggleHamburger();
        }}
      >
        <FontAwesomeIcon className="hamburger-icon" icon={faBars} size="1x" title="Menu" />
        <NewDot features={NAVIGATION.flatMap((nav) => nav.newFeature ?? [])} />
      </a>
    </>
  );

  const isTablet = screenWidth < 1130;

  const classNames = cssJoin([
    "navbar",
    isTablet ? "mobile-nav" : "desktop-nav",
    isTablet && stickyNav ? "sticky-nav" : "",
  ]);

  return <div className={classNames}>{isTablet ? mobileNav : desktopNav}</div>;
};

import "./style.scss";

import { Link, useLocation } from "react-router-dom";
import React, { useContext, useEffect, useState } from "react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { LastProfilesContext } from "../../context/LastProfiles/LastProfilesContext";
import { cssJoin, toEnkaUrl } from "../../utils/helpers";
import { getProfileTabPath, isPinnedTab, isProfileTabActive } from "../../utils/profileTabs";
import { faStar } from "@fortawesome/free-solid-svg-icons";

export const NavbarTabs: React.FC = () => {
  const [animationStagger, setAnimationStagger] = useState(75);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [wasReordered, setWasReordered] = useState(false);
  const { lastProfiles, removeTab, moveTab } = useContext(LastProfilesContext);
  const location = useLocation();

  useEffect(() => {
    if (lastProfiles.length > 0) setAnimationStagger(0);
  }, [location.pathname]);

  // favourites always come first, so a tab can only be moved within its own group
  const favCount = lastProfiles.filter(isPinnedTab).length;
  const isFavDragged = draggedIndex !== null && draggedIndex < favCount;
  const groupStart = isFavDragged ? 0 : favCount;
  const groupEnd = isFavDragged ? favCount : lastProfiles.length;

  // index of the tab the dragged one would be put before (groupEnd = last in the group),
  // null when it would stay in place
  const getDropIndex = (event: React.DragEvent<HTMLElement>) => {
    if (draggedIndex === null) return null;
    const { clientX: x, clientY: y } = event;
    const tabs = event.currentTarget.children;

    let index = groupStart;
    for (; index < groupEnd; index++) {
      if (index === draggedIndex) continue;
      const rect = tabs[index].getBoundingClientRect();
      // tabs wrap into multiple rows
      if (y < rect.top || (y < rect.bottom && x < rect.left + rect.width / 2)) break;
    }
    return index === draggedIndex + 1 ? null : index;
  };

  const handleDragStart = (event: React.DragEvent<HTMLElement>, index: number) => {
    // links only allow copying by default, which would block the drop
    event.dataTransfer.effectAllowed = "all";
    setDraggedIndex(index);
  };

  const handleDragOver = (event: React.DragEvent<HTMLElement>) => {
    if (draggedIndex === null) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDropIndex(getDropIndex(event));
  };

  const handleDragLeave = (event: React.DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDropIndex(null);
  };

  const handleDrop = (event: React.DragEvent<HTMLElement>) => {
    if (draggedIndex === null) return;
    event.preventDefault();
    const index = getDropIndex(event);
    if (index !== null) {
      setWasReordered(true);
      moveTab(lastProfiles[draggedIndex], index < groupEnd ? lastProfiles[index] : undefined);
    }
    handleDragEnd();
  };

  return (
    <div
      className={cssJoin(["navbar-tabs", wasReordered ? "was-reordered" : ""])}
      translate="no"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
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
          index === draggedIndex ? "is-dragged" : "",
          index === dropIndex && index < groupEnd ? "drop-before" : "",
          dropIndex === groupEnd && index === groupEnd - 1 ? "drop-after" : "",
        ]);

        const isEnkaProfile = !isStygian && isNaN(+uid);
        const isCombined = !isStygian && uid.startsWith("@");

        return (
          <div
            key={`tab-${uid}-${nickname}${isStygian ? "-stygian" : ""}`}
            className={classNames}
            style={style}
            onDragStart={(event) => handleDragStart(event, index)}
            onDragEnd={handleDragEnd}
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

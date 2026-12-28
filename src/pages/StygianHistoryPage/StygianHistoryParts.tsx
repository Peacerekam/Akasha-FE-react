import React, { useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { AssetFallback } from "../../components/AssetFallback";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { STAT_KEYS } from "../../components/StatIcon";
import { faX } from "@fortawesome/free-solid-svg-icons";
import { keepTabInside } from "../../utils/keyboard";
import { revertModalBodyStyle } from "../../utils/helpers";
import {
  ATTRIBUTION_INFO,
  DIFFICULTY_NAMES,
  getBossIconUrls,
  getTravelerElement,
} from "./stygianHistoryUtils";
import { ModalHostContext } from "../../context/ModalHost/ModalHostContext";
import { FAST_DIRE_TIME, getStygianMedal } from "../../utils/stygianMedal";
import { CharacterLike, useStygianTranslate } from "./useStygianTranslate";
import { StygianWeapon } from "./types";
import { WeaponIconsContext } from "./WeaponIconsContext";

type DifficultyBadgeProps = {
  difficulty: number;
  totalTime?: number; // omit to always show the plain difficulty medal
};

export const DifficultyBadge: React.FC<DifficultyBadgeProps> = ({ difficulty, totalTime }) => {
  const medal = getStygianMedal(difficulty, totalTime);
  const isFastDire = medal === 7;
  const name = DIFFICULTY_NAMES[difficulty] || `${difficulty}`;
  const title = isFastDire ? `${name} (${FAST_DIRE_TIME}s or faster)` : name;
  return (
    <img
      className="sh-difficulty"
      src={`https://enka.network/ui/UI_LeyLineChallenge_Medal_${medal}.png`}
      alt={title}
      title={title}
    />
  );
};

type BossIconProps = {
  boss?: { icon?: string | null; monsterIcon?: string | null } | null;
  className?: string;
  title?: string;
};

// tries each host in turn, then shows "?"
export const BossIcon: React.FC<BossIconProps> = ({ boss, className, title }) => {
  const urls = getBossIconUrls(boss);
  const urlsKey = urls.join("|");
  const [index, setIndex] = useState(0);

  useEffect(() => setIndex(0), [urlsKey]);

  if (index >= urls.length) return <span className="sh-icon-fallback">?</span>;

  return (
    <img
      alt=""
      className={className}
      title={title}
      src={urls[index]}
      referrerPolicy="no-referrer"
      onError={() => setIndex((i) => i + 1)}
    />
  );
};

type CharacterIconProps = {
  character: CharacterLike;
  icon?: string | null; // shown instead of the character's own icon
};

export const CharacterIcon: React.FC<CharacterIconProps> = ({
  character,
  icon = character.icon,
}) => {
  const { characterName } = useStygianTranslate();
  const name = characterName(character);
  if (!icon) {
    return <span className="sh-icon-fallback">{name}</span>;
  }
  return <AssetFallback src={icon} alt={character.key} title={name} />;
};

export const MiniCharacter: React.FC<
  CharacterIconProps & { size?: number; className?: string }
> = ({ size, className, ...props }) => (
  <span
    className={className ? `sh-mini ${className}` : "sh-mini"}
    style={size ? { width: size, height: size } : undefined}
  >
    <CharacterIcon {...props} />
  </span>
);

// tells the Traveler's tiles apart, they share one portrait
export const TravelerElement: React.FC<{ character: { key: string } }> = ({ character }) => {
  const element = getTravelerElement(character);
  if (!element || !STAT_KEYS[element]) return null;
  return <img className="sh-tier-element" src={STAT_KEYS[element]} alt={element} />;
};

// shown over a portrait, placed by the parent's styles; nothing at C0
export const ConstellationBadge: React.FC<{ constellation?: number }> = ({ constellation }) =>
  constellation ? (
    <span className={constellation === 6 ? "sh-const is-c6" : "sh-const"}>{constellation}</span>
  ) : null;

// icon and refinement, only inside a WeaponIconsContext (bigger team view)
export const CharacterWeapon: React.FC<{ weapon: StygianWeapon | null }> = ({ weapon }) => {
  const weaponIcons = useContext(WeaponIconsContext);
  const { translate, language } = useStygianTranslate();
  if (!weaponIcons) return null;

  if (!weapon) {
    return (
      <span className="sh-character-weapon" title="Weapon missing from the upload">
        ?
      </span>
    );
  }

  const icon = weaponIcons[weapon.name];
  const tooltip = weapon.weaponId
    ? {
        title: "", // keeps the card's own title from covering the tooltip
        "data-gi-type": "weapon",
        "data-gi-id": weapon.weaponId,
        "data-gi-level": weapon.level,
        "data-gi-index": weapon.refinement,
        "data-gi-lang": language,
      }
    : { title: `${translate(weapon.name)} R${weapon.refinement}` };

  return (
    <span className="sh-character-weapon" {...tooltip}>
      {/* keeps its place while the icons load */}
      <span className="sh-character-weapon-icon">{icon && <AssetFallback src={icon} />}</span>R
      {weapon.refinement}
    </span>
  );
};

export const AttributionTag: React.FC<{ attribution?: string }> = ({ attribution }) => {
  if (!attribution) return null;
  return (
    <span className={`sh-tag ${attribution}`} title={ATTRIBUTION_INFO[attribution] || attribution}>
      {attribution}
    </span>
  );
};

type ModalProps = {
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  // opened from another StygianModal: drawn over it, Escape closes only this
  // one and closing it keeps the body scroll lock of the parent
  nested?: boolean;
};

export const StygianModal: React.FC<ModalProps> = ({
  title,
  onClose,
  children,
  className,
  nested,
}) => {
  const host = useContext(ModalHostContext);
  const [wrapper, setWrapper] = useState<HTMLDivElement | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // focus goes into the modal, and back to what opened it on close
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    modalRef.current?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.key !== "Tab") return;
      // the nested modal listens in the capture phase, before its parent
      if (nested) event.stopImmediatePropagation();
      if (event.key === "Escape") onClose();
      else if (modalRef.current) keepTabInside(event, modalRef.current);
    };
    window.addEventListener("keydown", handleKey, nested);
    return () => window.removeEventListener("keydown", handleKey, nested);
  }, [onClose, nested]);

  // applyModalBodyStyle (called by openers) locks body scroll; release it on close
  useEffect(() => (nested ? undefined : revertModalBodyStyle), [nested]);

  const modal = (
    <div
      ref={setWrapper}
      className={nested ? "modal-wrapper sh-modal-nested" : "modal-wrapper"}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        className={["modal sh-modal", className].filter(Boolean).join(" ")}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="modal-header">
          <span className="modal-title" id={titleId}>
            {title}
          </span>
          <button className="close-btn" title="Close" aria-label="Close" onClick={onClose}>
            <FontAwesomeIcon className="filter-icon" icon={faX} size="1x" />
          </button>
        </div>
        <ModalHostContext.Provider value={wrapper}>
          <div className="modal-content">{children}</div>
        </ModalHostContext.Provider>
      </div>
    </div>
  );

  return nested ? createPortal(modal, host || document.body) : modal;
};

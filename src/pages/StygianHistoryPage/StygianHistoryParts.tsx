import React, { useContext, useEffect, useMemo, useState } from "react";

import { AssetFallback } from "../../components";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faX } from "@fortawesome/free-solid-svg-icons";
import { getGenderFromIcon, revertModalBodyStyle } from "../../utils/helpers";
import {
  ATTRIBUTION_INFO,
  DIFFICULTY_NAMES,
  getBossIconUrls,
  getBossName,
} from "./stygianHistoryUtils";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
import { StygianBattle, StygianCharacter } from "./types";

// enough of a character to show it; name is missing only when a damage
// stat's character is not in the battle's teams
export type CharacterLike = Pick<StygianCharacter, "key"> &
  Partial<Pick<StygianCharacter, "name" | "icon">>;

// The backend sends English names; this only passes them through translate().
export const useStygianTranslate = () => {
  const { translate, language } = useContext(TranslationContext);

  return useMemo(() => {
    const t = (text?: string | null, gender?: "M" | "F") =>
      text ? translate(text, gender) : "";

    return {
      language,
      translate: t,
      // the icon decides the Traveler's gender
      characterName: (character: CharacterLike) =>
        t(character.name || character.key, getGenderFromIcon(character.icon ?? undefined)),
      bossName: (battle: StygianBattle) => t(getBossName(battle)) || null,
    };
  }, [translate, language]);
};

// difficulty 6 cleared in 180s or less gets its own medal
const FAST_DIRE_TIME = 180;

type DifficultyBadgeProps = {
  difficulty: number;
  totalTime?: number; // omit to always show the plain difficulty medal
};

export const DifficultyBadge: React.FC<DifficultyBadgeProps> = ({
  difficulty,
  totalTime,
}) => {
  const isFastDire =
    difficulty === 6 && totalTime !== undefined && totalTime <= FAST_DIRE_TIME;
  const medal = isFastDire ? 7 : difficulty;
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

export const AttributionTag: React.FC<{ attribution?: string }> = ({
  attribution,
}) => {
  if (!attribution) return null;
  return (
    <span
      className={`sh-tag ${attribution}`}
      title={ATTRIBUTION_INFO[attribution] || attribution}
    >
      {attribution}
    </span>
  );
};

type ModalProps = {
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
};

export const StygianModal: React.FC<ModalProps> = ({ title, onClose, children, className }) => {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  // applyModalBodyStyle (called by openers) locks body scroll; release it on close
  useEffect(() => revertModalBodyStyle, []);

  return (
    <div
      className="modal-wrapper"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={["modal sh-modal", className].filter(Boolean).join(" ")}>
        <div className="modal-header">
          <span className="modal-title">{title}</span>
          <button className="close-btn" onClick={onClose}>
            <FontAwesomeIcon className="filter-icon" icon={faX} size="1x" />
          </button>
        </div>
        <div className="modal-content">{children}</div>
      </div>
    </div>
  );
};

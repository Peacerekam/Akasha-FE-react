import { AssetFallback } from "../AssetFallback";
import CrownOfInsight from "../../assets/images/Crown_of_Insight.webp";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
import { cssJoin } from "../../utils/helpers";
import { useContext } from "react";

type TalentProps = {
  talent: {
    boosted: boolean;
    level?: number; // missing when not known
    rawLevel?: number;
    icon?: string;
    id?: string;
    index?: number;
    showEnhanced?: boolean;
  };
  characterId?: string;
  element?: string;
};

// shown in the tooltip of talents with an unknown level
const DEFAULT_TOOLTIP_LEVEL = 10;

export const travelerIds = ["10000007", "10000005"];

export const TalentDisplay: React.FC<TalentProps> = ({ talent, characterId, element }) => {
  const { language } = useContext(TranslationContext);

  const isBoosted = !!talent?.boosted;
  const isCrowned = talent?.rawLevel
    ? talent?.rawLevel === 10
    : talent?.level === (isBoosted ? 13 : 10);

  const isTraveler = characterId ? travelerIds.includes("" + characterId) : false;

  const suffix = isTraveler ? `-${element === "None" ? "Anemo" : element}`.toLowerCase() : "";

  const charId = `${characterId}${suffix}`;

  const talentTooltip = talent
    ? {
        "data-gi-type": "talent",
        "data-gi-id": charId,
        "data-gi-level": talent.level || DEFAULT_TOOLTIP_LEVEL,
        "data-gi-index": talent.index,
        "data-gi-lang": language,
        "data-gi-args": talent.showEnhanced ? "enhanced" : "",
      }
    : {};

  const classNames = cssJoin([
    "talent-display",
    isCrowned ? "talent-crowned" : "",
    isBoosted ? "talent-boosted" : "",
  ]);

  return (
    <div {...talentTooltip} className={classNames}>
      {talent?.icon ? (
        <span>
          <AssetFallback alt="" src={talent?.icon} />
        </span>
      ) : (
        <span>
          <div className="talent-icon-placeholder opacity-5">×</div>
        </span>
      )}
      <div className={"talent-display-value"}>
        <span>{talent?.level || "-"}</span>
        {isCrowned && <img alt="crown" className="crown-of-insight" src={CrownOfInsight} />}
      </div>
    </div>
  );
};

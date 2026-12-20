import React, { Suspense, lazy, useContext, useMemo, useState } from "react";
import { StygianCard, StygianCharacter, StygianGear } from "./types";

import { AdProviderContext } from "../../context/AdProvider/AdProviderContext";
import { CalculationList } from "../../components/CalculationList";
import { DamageDistrubution } from "../../components/DamageDistrubution";
import { Spinner } from "../../components/Spinner";
import { SubstatPriorityTable } from "../../components/SubstatPriorityTable";
import { useStygianTranslate } from "./useStygianTranslate";

const CharacterCard = lazy(async () => ({
  default: (await import("../../components/CharacterCard")).CharacterCard,
}));

export const CardFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const adProvider = useContext(AdProviderContext);
  return (
    <div className="sh-saved-build build-preview custom-table-wrapper">
      {/* the card sizes its canvas drawing (e.g. the artifacts' namecard
          backgrounds) off contentWidth: the profile widens it to 1280
          while a build is open, at the default 1100 the backgrounds don't
          cover the artifact boxes and their black bg shows through */}
      <AdProviderContext.Provider value={{ ...adProvider, contentWidth: 1280 }}>
        <div className="custom-table">{children}</div>
      </AdProviderContext.Provider>
    </div>
  );
};

// the build in the format of /api/builds, as far as the card needs it
const toCardRow = (
  character: StygianCharacter,
  gear: StygianGear,
  card: StygianCard,
  id: string,
  buildName: string,
  uid?: string | number,
) => {
  const artifactSets: Record<string, { icon?: string | null; count: number }> = {};
  for (const { setName, setIcon } of character.artifacts) {
    artifactSets[setName] ??= { icon: setIcon, count: 0 };
    artifactSets[setName].count++;
  }

  const { weapon } = card;
  return {
    _id: id.replace(/\W+/g, "-"), // used in the name of the downloaded image
    md5: id,
    uid,
    type: buildName, // the card shows it instead of the character's name
    name: character.name,
    characterId: character.avatarId,
    icon: character.icon,
    costumeId: character.costumeId,
    constellation: character.constellation,
    owner: { nickname: card.nickname },
    propMap: { level: { val: character.level }, ascension: { val: card.ascension } },
    talentsLevelMap: card.talentsLevelMap,
    stats: card.stats,
    artifactSets,
    critValue: gear.artifacts.reduce((sum, artifact) => sum + artifact.critValue, 0),
    weapon: {
      name: weapon.name,
      weaponId: weapon.weaponId,
      icon: weapon.icon,
      weaponInfo: {
        level: weapon.level,
        promoteLevel: weapon.ascension,
        refinementLevel: { value: weapon.refinement - 1 },
      },
    },
  };
};

type UsedBuildCardProps = {
  character: StygianCharacter;
  gear: StygianGear;
  card: StygianCard;
  battleId: string;
  uid?: string | number;
  renderWeaponTag: () => React.ReactNode;
  renderArtifactTag: (artifact: any) => React.ReactNode;
};

// The gear of a battle as a character card. It is not a build saved in the database.
export const UsedBuildCard: React.FC<UsedBuildCardProps> = ({
  character,
  gear,
  card,
  battleId,
  uid,
  renderWeaponTag,
  renderArtifactTag,
}) => {
  const [calculationId, setCalculationId] = useState<string>();
  const [iterator, setIterator] = useState(0); // remounts the card when drawing it failed

  const { translate } = useStygianTranslate();
  const buildName = [translate("Stygian Onslaught"), card.version].filter(Boolean).join(" ");

  const row = useMemo(
    () => toCardRow(character, gear, card, `${battleId}|${character.avatarId}`, buildName, uid),
    [character, gear, card, battleId, buildName, uid],
  );
  const calculations = useMemo(
    () => ({
      calculations: card.calculations,
      chartsData: { ...card.chartsData, weaponMetadata: card.weapon },
    }),
    [card],
  );

  const getDataURL = (type: "damageDistribution" | "substatPriority") =>
    `/api/stygianHistory/${type}/${encodeURIComponent(battleId)}/${character.avatarId}`;

  return (
    <CardFrame>
      <div className="flex expanded-row">
        <Suspense fallback={<Spinner />}>
          <CharacterCard
            key={iterator}
            row={row}
            artifacts={gear.artifacts}
            _calculations={calculations}
            selectedCalculationId={calculationId}
            setSelectedCalculationId={setCalculationId}
            errorCallback={() => setIterator((prev) => prev + 1)}
            isSavedBuild={false}
            renderWeaponTag={renderWeaponTag}
            renderArtifactTag={renderArtifactTag}
          />
          <div className="responsive-components">
            {calculationId && (
              <>
                <DamageDistrubution
                  row={row}
                  selectedCalculationId={calculationId}
                  dataURL={getDataURL("damageDistribution")}
                />
                <SubstatPriorityTable
                  row={row}
                  selectedCalculationId={calculationId}
                  dataURL={getDataURL("substatPriority")}
                />
              </>
            )}
            <CalculationList
              row={row}
              calculations={card.calculations}
              selectedCalculationId={calculationId}
            />
          </div>
        </Suspense>
      </div>
    </CardFrame>
  );
};

import { AttributionTag, MiniCharacter, StygianModal } from "./StygianHistoryParts";
import { useStygianTranslate } from "./useStygianTranslate";
import {
  FETCH_BUILDS_URL,
  applyModalBodyStyle,
  ascensionToLevel,
  cssJoin,
  delay,
  equipTypeOrder,
  getArtifactsInOrder,
  getRelativeCoords,
  getSessionIdFromCookie,
  isPercent,
  optsHeadersSessionID,
} from "../../utils/helpers";
import React, { useCallback, useEffect, useState } from "react";
import { CardFrame, UsedBuildCard } from "./UsedBuildCard";
import { StygianCard, StygianCharacter, StygianGear, StygianGearWeapon } from "./types";

import { AssetFallback } from "../../components/AssetFallback";
import { CompactArtifact } from "../../components/ArtifactListCompact";
import { ExpandedRowBuilds } from "../../components/ExpandedRowBuilds";
import RarityStar from "../../assets/images/star.png";
import { RollList } from "../../components/RollList";
import { STAT_NAMES } from "../../utils/substats";
import { Spinner } from "../../components/Spinner";
import { StatIcon } from "../../components/StatIcon";
import axios from "axios";
import { useClosestBuild } from "./stygianRanks";

// how long the modal's reveal (transform) animation takes
const MODAL_REVEAL_MS = 0;

// A saved build as the profile page loads it (BuildPreview):
// undefined = loading, null = not found
const useSavedBuild = (uid?: string | number, md5?: string) => {
  const key = `${uid}|${md5}`;
  const [result, setResult] = useState<{ key: string; build: any | null }>();

  useEffect(() => {
    if (!md5 || !uid) return;

    const abortController = new AbortController();
    const request = axios
      .get(FETCH_BUILDS_URL, {
        params: { uid, md5 },
        signal: abortController.signal,
        headers: { Authorization: `Bearer ${getSessionIdFromCookie()}` },
      })
      .then((response) => response?.data?.data?.[0] || null);

    // fetch right away, but don't mount the card (canvas, charts) before the
    // modal's reveal animation ends, rendering during it breaks the card
    Promise.all([request, delay(MODAL_REVEAL_MS)])
      .then(([build]) => {
        if (!abortController.signal.aborted) setResult({ key, build });
      })
      .catch((err) => {
        if (axios.isCancel(err) || abortController.signal.aborted) return;
        console.log(err);
        setResult({ key, build: null });
      });

    return () => abortController.abort();
  }, [uid, md5, key]);

  if (!md5 || !uid) return null;
  return result?.key === key ? result.build : undefined;
};

// Data of one character of a battle, computed by the backend from its gear:
// undefined = loading, null = not available (or no battleId)
// - gear: the gear in the build pages' format
// - card: what the character card shows besides it, only for complete artifacts
const useBattleCharacter = <T,>(
  type: "gear" | "card",
  battleId: string | undefined,
  avatarId: number,
): T | null | undefined => {
  const key = `${battleId}|${avatarId}`;
  const [result, setResult] = useState<{ key: string; data: T | null }>();

  useEffect(() => {
    if (!battleId) return;

    const controller = new AbortController();
    axios
      .get(`/api/stygianHistory/${type}/${encodeURIComponent(battleId)}/${avatarId}`, {
        signal: controller.signal,
        ...optsHeadersSessionID(), // hidden histories are only for their owner
      })
      .then((response) => setResult({ key, data: response.data?.data ?? null }))
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key, data: null });
      });
    return () => controller.abort();
  }, [type, battleId, avatarId, key]);

  if (!battleId) return null;
  return result?.key === key ? result.data : undefined;
};

// a saved build as the profile page's character card
const SavedBuildCard: React.FC<{ build: any }> = ({ build }) => (
  <CardFrame>
    <ExpandedRowBuilds row={build} isProfile={true} />
  </CardFrame>
);

// where an artifact came from, nothing for the ones worn in the battle for sure
const renderArtifactTag = (artifact: any) =>
  artifact.attribution !== "snapshot" && <AttributionTag attribution={artifact.attribution} />;

const SLOT_NAMES: Record<string, string> = {
  EQUIP_BRACER: "Flower",
  EQUIP_NECKLACE: "Plume",
  EQUIP_SHOES: "Sands",
  EQUIP_RING: "Goblet",
  EQUIP_DRESS: "Circlet",
};

// an empty gear slot that has unassigned gear of the battle that could fit it
const CandidatesButton: React.FC<{ count: number; onClick: () => void; type?: string }> = ({
  count,
  onClick,
  type,
}) => (
  <button
    className={cssJoin(["sh-candidates-btn", type || ""])}
    onClick={(event) => {
      onClick();
      // the modal reveal animation starts from the click
      applyModalBodyStyle(getRelativeCoords(event));
    }}
  >
    {count} possible {count === 1 ? "match" : "matches"}
  </button>
);

// the weapon as the character card shows it
const WeaponBlock: React.FC<{ weapon: StygianGearWeapon }> = ({ weapon }) => {
  const { translate, language } = useStygianTranslate();
  const mainstatName = weapon.mainstat ? STAT_NAMES[weapon.mainstat.name] : "";
  const statIconSize = 16;

  const tooltip = weapon.weaponId
    ? {
        "data-gi-type": "weapon",
        "data-gi-id": weapon.weaponId,
        "data-gi-level": weapon.level,
        "data-gi-index": weapon.refinement,
        "data-gi-lang": language,
      }
    : {};

  return (
    <div className={`sh-weapon-card rarity-${weapon.rarity || 0}`} {...tooltip}>
      <div className="sh-weapon-header">
        <div className="sh-weapon-icon">
          {weapon.icon && <AssetFallback src={weapon.icon} alt="" />}
          <div className="sh-weapon-rarity">
            {[...Array(weapon.rarity || 0)].map((_, i) => (
              <img alt="*" key={`star-${i}`} src={RarityStar} />
            ))}
          </div>
        </div>
        <AttributionTag attribution={weapon.attribution} />
        <div className="sh-weapon-title">
          <div className="sh-weapon-name">{translate(weapon.name)}</div>
        </div>
      </div>
      <div className="sh-weapon-data">
        {weapon.baseAttack !== null && (
          <div className="sh-weapon-stats lighter">
            <div>
              <StatIcon sizeOverride={statIconSize} name="ATK" /> <span>{weapon.baseAttack}</span>
            </div>
            {weapon.mainstat && (
              <div>
                <StatIcon sizeOverride={statIconSize} name={mainstatName} />{" "}
                <span>
                  {weapon.mainstat.value}
                  {isPercent(mainstatName) ? "%" : ""}
                </span>
              </div>
            )}
          </div>
        )}
        <div className="sh-weapon-stats">
          <div>R{weapon.refinement}</div>
          <div>
            {translate("Lv.")} {weapon.level}
            <span className="opacity-5"> / </span>
            <span className="opacity-5">
              {ascensionToLevel(weapon.ascension, "weapon", weapon.level)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

// the artifacts as the /builds page's expanded rows show them; an empty slot
// with candidates (unassigned gear of the battle) opens them on click
const GearArtifacts: React.FC<{
  artifacts: any[];
  characterName: string;
  candidates?: any[];
  onShowCandidates?: (equipType: string) => void;
}> = ({ artifacts, characterName, candidates = [], onShowCandidates }) => {
  const row = { name: characterName };
  const ordered = getArtifactsInOrder(artifacts, true);
  // a second artifact of the same slot (should not happen) is shown after the rest
  const extra = artifacts.filter((artifact) => !ordered.includes(artifact));

  return (
    <div className="sh-gear-artifacts">
      <div className="artifacts-row">
        {[...ordered, ...extra].map((artifact, i) => {
          // getArtifactsInOrder fills empty slots in equipTypeOrder
          const emptySlot = artifact.equipType ? null : equipTypeOrder[i];
          const count = emptySlot ? candidates.filter((c) => c.equipType === emptySlot).length : 0;
          return (
            <div className="sh-gear-artifact" key={artifact._id}>
              <CompactArtifact artifact={artifact} row={row} />
              {artifact.attribution && artifact.attribution !== "snapshot" && (
                <AttributionTag attribution={artifact.attribution} />
              )}
              {emptySlot && count > 0 && onShowCandidates && (
                <CandidatesButton count={count} onClick={() => onShowCandidates(emptySlot)} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// the unassigned gear of the battle that could have been in one empty slot
type CandidatesSlot = { kind: "weapon" } | { kind: "artifact"; equipType: string };

const CandidatesModal: React.FC<{
  slot: CandidatesSlot;
  gear: StygianGear;
  characterName: string;
  onClose: () => void;
}> = ({ slot, gear, characterName, onClose }) => {
  const isWeapon = slot.kind === "weapon";
  const title = isWeapon ? "Weapon" : SLOT_NAMES[slot.equipType] || "Artifact";
  const weapons = isWeapon ? gear.unassignedGear?.weapons || [] : [];
  const artifacts =
    slot.kind === "artifact"
      ? (gear.unassignedGear?.artifacts || []).filter((a) => a.equipType === slot.equipType)
      : [];

  return (
    <StygianModal
      nested
      title={`Possible ${title.toLowerCase()} matches`}
      onClose={onClose}
      className="sh-modal-candidates"
    >
      <div className="sh-build-note">
        {isWeapon ? "Weapons" : "Artifacts"} used in this battle that Irminsul could not attribute
        to a character. Any of these could have been in this slot.
      </div>
      <div className="sh-candidates">
        {weapons.map((weapon, i) => (
          <WeaponBlock key={`${weapon.key}-${i}`} weapon={weapon} />
        ))}
        {artifacts.map((artifact) => (
          <div className="sh-gear-artifact" key={artifact._id}>
            <CompactArtifact artifact={artifact} row={{ name: characterName }} />
          </div>
        ))}
      </div>
    </StygianModal>
  );
};

type UnmatchedCharacterProps = {
  character: StygianCharacter;
  battleId?: string;
  uid?: string | number;
};

// A character without a saved build to show (no md5, or the matched build is
// hidden or deleted): its gear from the battle, then the closest saved build of
// the player (useClosestBuild).
const UnmatchedCharacter: React.FC<UnmatchedCharacterProps> = ({ character, battleId, uid }) => {
  const { translate } = useStygianTranslate();
  const gear = useBattleCharacter<StygianGear>("gear", battleId, character.avatarId);
  const hasAllArtifacts = new Set(character.artifacts?.map((a) => a.slotKey)).size === 5;
  const card = useBattleCharacter<StygianCard>(
    "card",
    hasAllArtifacts ? battleId : undefined,
    character.avatarId,
  );
  const closest = useClosestBuild(character, uid);
  const closestBuild = useSavedBuild(uid, closest?.build.md5);
  const [candidatesSlot, setCandidatesSlot] = useState<CandidatesSlot | null>(null);

  const gearAttributions = [
    character.weapon?.attribution,
    ...(character.artifacts || []).map((a) => a.attribution),
  ];
  const isExact =
    !!character.weapon &&
    gearAttributions.every((a) => a === "snapshot") &&
    (character.artifacts || []).length >= 5;

  const weaponAttribution = character.weapon?.attribution;
  const weaponCandidatesCount = gear?.unassignedGear?.weapons.length || 0;
  const renderWeaponTag = useCallback(() => {
    if (weaponCandidatesCount > 0) {
      return (
        <CandidatesButton
          count={weaponCandidatesCount}
          onClick={() => setCandidatesSlot({ kind: "weapon" })}
        />
      );
    }
    return weaponAttribution !== "snapshot" && <AttributionTag attribution={weaponAttribution} />;
  }, [weaponAttribution, weaponCandidatesCount]);

  const renderGear = () => {
    if (gear === undefined || card === undefined) return <Spinner />;
    if (!gear) return <p className="sh-muted">Could not load the gear.</p>;
    const ordered = getArtifactsInOrder(gear.artifacts, true);
    const weaponCandidates = gear.unassignedGear?.weapons || [];
    const artifactCandidates = gear.unassignedGear?.artifacts || [];
    const candidatesModal = candidatesSlot && (
      <CandidatesModal
        slot={candidatesSlot}
        gear={gear}
        characterName={character.name}
        onClose={() => setCandidatesSlot(null)}
      />
    );

    if (card && battleId) {
      return (
        <>
          {card.isWeaponUnknown && (
            <div className="sh-build-note">
              The weapon could not be matched, so the card shows a level 1 Dull Blade instead. This
              only affects the stats, the rankings do not depend on the equipped weapon.
            </div>
          )}
          <UsedBuildCard
            character={character}
            gear={gear}
            card={card}
            battleId={battleId}
            uid={uid}
            renderWeaponTag={renderWeaponTag}
            renderArtifactTag={renderArtifactTag}
          />
          {candidatesModal}
        </>
      );
    }

    return (
      <>
        <div className="sh-weapon-artifacts-wrapper">
          {gear.weapon ? (
            <WeaponBlock weapon={gear.weapon} />
          ) : weaponCandidates.length > 0 ? (
            <div className="sh-weapon-card sh-weapon-empty">
              <div className="sh-muted">Weapon could not be matched.</div>
              <CandidatesButton
                count={weaponCandidates.length}
                onClick={() => setCandidatesSlot({ kind: "weapon" })}
                type="weapon"
              />
            </div>
          ) : (
            <div className="sh-muted">Weapon could not be matched.</div>
          )}
          {gear.artifacts.length > 0 || artifactCandidates.length > 0 ? (
            <GearArtifacts
              artifacts={gear.artifacts}
              characterName={character.name}
              candidates={artifactCandidates}
              onShowCandidates={(equipType) => setCandidatesSlot({ kind: "artifact", equipType })}
            />
          ) : (
            <div className="sh-muted">Artifacts could not be matched.</div>
          )}
        </div>
        <RollList artifacts={ordered} character={character.name} />
        {candidatesModal}
      </>
    );
  };

  const renderClosestBuild = () => {
    if (closest === undefined || (closest && closestBuild === undefined)) return <Spinner />;
    if (!closest || !closestBuild) {
      return (
        <p className="sh-muted">
          No public ranked builds of this character are saved on the profile.
        </p>
      );
    }
    const weaponName = character.weapon ? translate(character.weapon.name) : "";
    return (
      <>
        <div className="sh-build-note">
          {closest.isSameWeapon
            ? `The best ranked build saved on the profile with ${weaponName}.`
            : weaponName
              ? `No build with ${weaponName} is saved on the profile, this is the best ranked one.`
              : "The best ranked build saved on the profile."}
        </div>
        <SavedBuildCard build={closestBuild} />
      </>
    );
  };

  return (
    <>
      <section className="sh-build">
        <h3 className="sh-modal-section-title">Build used in the fight</h3>
        {character.md5 && uid && (
          <div className="sh-build-note">
            This clear was matched to a build saved on the profile, but that build is hidden or no
            longer available.
          </div>
        )}
        {!isExact && (
          <div className="sh-build-note">
            This is not guaranteed to be the exact build used in the clear. Gear marked{" "}
            <AttributionTag attribution="equipped" /> is the right item with today's stats,{" "}
            <AttributionTag attribution="deduced" /> was inferred by elimination,{" "}
            <AttributionTag attribution="matched" /> was placed by Akasha based on the player's
            other gear, <AttributionTag attribution="guessed" /> was placed by Akasha to complete a
            4-piece set, and missing pieces could not be matched.
          </div>
        )}
        {renderGear()}
      </section>
      {uid && (
        <section className="sh-build">
          <h3 className="sh-modal-section-title">Best saved build</h3>
          {renderClosestBuild()}
        </section>
      )}
    </>
  );
};

type CharacterBuildModalProps = {
  character: StygianCharacter;
  battleId?: string; // the battle of the character, needed to load its gear
  uid?: string | number; // owner of the builds, needed to load saved builds
  onClose: () => void;
};

export const CharacterBuildModal: React.FC<CharacterBuildModalProps> = ({
  character,
  battleId,
  uid,
  onClose,
}) => {
  const savedBuild = useSavedBuild(uid, character.md5);
  const { talent } = character;
  const { translate, characterName } = useStygianTranslate();

  const title = (
    <span className="sh-modal-title">
      <MiniCharacter character={character} size={44} />
      <span>
        {characterName(character)}
        <span className="sh-muted sh-modal-subtitle">
          {translate("Lv.")} {character.level}
          {character.ascension !== undefined ? ` · A${character.ascension}` : ""} · C
          {character.constellation} · {character.element}
          {talent ? ` · Talents ${talent.auto}/${talent.skill}/${talent.burst}` : ""}
        </span>
      </span>
    </span>
  );

  // with a uid there is a saved build card to show (matched or closest), with a
  // battleId the card of the gear; the gear alone still needs more than the
  // default width for 5 artifacts
  return (
    <StygianModal
      title={title}
      onClose={onClose}
      className={uid || battleId ? "sh-modal-card" : "sh-modal-wide"}
    >
      {savedBuild === undefined ? (
        <Spinner />
      ) : savedBuild ? (
        <SavedBuildCard build={savedBuild} />
      ) : (
        <UnmatchedCharacter character={character} battleId={battleId} uid={uid} />
      )}
    </StygianModal>
  );
};

import {
  AttributionTag,
  MiniCharacter,
  StygianModal,
  useStygianTranslate,
} from "./StygianHistoryParts";
import {
  FETCH_BUILDS_URL,
  ascensionToLevel,
  delay,
  getArtifactsInOrder,
  getSessionIdFromCookie,
  isPercent,
} from "../../utils/helpers";
import React, { useContext, useEffect, useState } from "react";
import { StygianCharacter, StygianGear, StygianGearWeapon } from "./types";

import { AdProviderContext } from "../../context/AdProvider/AdProviderContext";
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

// The character's gear from the battle, converted by the backend to the build
// pages' format: undefined = loading, null = not available
const useStygianGear = (battleId: string | undefined, avatarId: number) => {
  const key = `${battleId}|${avatarId}`;
  const [result, setResult] = useState<{ key: string; gear: StygianGear | null }>();

  useEffect(() => {
    if (!battleId) return;

    const controller = new AbortController();
    axios
      .get(`/api/stygianHistory/gear/${encodeURIComponent(battleId)}/${avatarId}`, {
        signal: controller.signal,
      })
      .then((response) => setResult({ key, gear: response.data?.data ?? null }))
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key, gear: null });
      });
    return () => controller.abort();
  }, [battleId, avatarId, key]);

  if (!battleId) return null;
  return result?.key === key ? result.gear : undefined;
};

// a saved build as the profile page's character card
const SavedBuildCard: React.FC<{ build: any }> = ({ build }) => {
  const adProvider = useContext(AdProviderContext);
  return (
    <div className="sh-saved-build build-preview custom-table-wrapper">
      {/* the card sizes its canvas drawing (e.g. the artifacts' namecard
          backgrounds) off contentWidth: the profile widens it to 1280
          while a build is open, at the default 1100 the backgrounds don't
          cover the artifact boxes and their black bg shows through */}
      <AdProviderContext.Provider value={{ ...adProvider, contentWidth: 1280 }}>
        <div className="custom-table">
          <ExpandedRowBuilds row={build} isProfile={true} />
        </div>
      </AdProviderContext.Provider>
    </div>
  );
};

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

// the artifacts as the /builds page's expanded rows show them
const GearArtifacts: React.FC<{ artifacts: any[]; characterName: string }> = ({
  artifacts,
  characterName,
}) => {
  const row = { name: characterName };
  const ordered = getArtifactsInOrder(artifacts, true);
  // a second artifact of the same slot (should not happen) is shown after the rest
  const extra = artifacts.filter((artifact) => !ordered.includes(artifact));

  return (
    <div className="sh-gear-artifacts">
      <div className="artifacts-row">
        {[...ordered, ...extra].map((artifact) => (
          <div className="sh-gear-artifact" key={artifact._id}>
            <CompactArtifact artifact={artifact} row={row} />
            {artifact.attribution && artifact.attribution !== "snapshot" && (
              <AttributionTag attribution={artifact.attribution} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

type UnmatchedCharacterProps = {
  character: StygianCharacter;
  battleId?: string;
  uid?: string | number;
};

// A character without a matched saved build (no md5): its gear from the
// battle, then the closest saved build of the player (useClosestBuild).
const UnmatchedCharacter: React.FC<UnmatchedCharacterProps> = ({ character, battleId, uid }) => {
  const { translate } = useStygianTranslate();
  const gear = useStygianGear(battleId, character.avatarId);
  const closest = useClosestBuild(character, uid);
  const closestBuild = useSavedBuild(uid, closest?.build.md5);

  const gearAttributions = [
    character.weapon?.attribution,
    ...(character.artifacts || []).map((a) => a.attribution),
  ];
  const isExact =
    !!character.weapon &&
    gearAttributions.every((a) => a === "snapshot") &&
    (character.artifacts || []).length >= 5;

  const renderGear = () => {
    if (gear === undefined) return <Spinner />;
    if (!gear) return <p className="sh-muted">Could not load the gear.</p>;
    const ordered = getArtifactsInOrder(gear.artifacts, true);
    return (
      <>
        <div className="sh-weapon-artifacts-wrapper">
          {gear.weapon ? (
            <WeaponBlock weapon={gear.weapon} />
          ) : (
            <div className="sh-muted">Weapon could not be matched.</div>
          )}
          {gear.artifacts.length > 0 ? (
            <GearArtifacts artifacts={gear.artifacts} characterName={character.name} />
          ) : (
            <div className="sh-muted">Artifacts could not be matched.</div>
          )}
        </div>
        <RollList artifacts={ordered} character={character.name} />
      </>
    );
  };

  const renderClosestBuild = () => {
    if (closest === undefined || (closest && closestBuild === undefined)) return <Spinner />;
    if (!closest || !closestBuild) {
      return <p className="sh-muted">No ranked builds of this character are saved on the profile.</p>;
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
        <h3 className="sh-modal-section-title">Gear used in the fight</h3>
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

  // with a uid there is a saved build card to show (matched or closest); the
  // gear alone still needs more than the default width for 5 artifacts
  return (
    <StygianModal
      title={title}
      onClose={onClose}
      className={uid ? "sh-modal-card" : "sh-modal-wide"}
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

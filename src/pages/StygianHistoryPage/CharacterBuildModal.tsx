import { ARTIFACT_SLOTS, formatStatValue } from "./stygianHistoryUtils";
import {
  AttributionTag,
  MiniCharacter,
  StygianModal,
  useStygianTranslate,
} from "./StygianHistoryParts";
import { FETCH_BUILDS_URL, delay, getSessionIdFromCookie } from "../../utils/helpers";
import React, { useContext, useEffect, useState } from "react";
import { StygianArtifact, StygianCharacter, StygianWeapon } from "./types";

import { AdProviderContext } from "../../context/AdProvider/AdProviderContext";
import { ExpandedRowBuilds } from "../../components/ExpandedRowBuilds";
import { Spinner } from "../../components/Spinner";
import axios from "axios";

const stars = (rarity?: number) => "★".repeat(rarity || 0);

const WeaponBlock: React.FC<{ weapon: StygianWeapon | null }> = ({ weapon }) => {
  const { translate } = useStygianTranslate();
  if (!weapon) {
    return <div className="sh-weapon sh-muted">Weapon could not be matched.</div>;
  }

  return (
    <div className="sh-weapon">
      <b>{translate(weapon.name)}</b> <AttributionTag attribution={weapon.attribution} />
      <div className="sh-muted">
        {stars(weapon.rarity)} · {translate("Lv.")} {weapon.level} · A{weapon.ascension} · R
        {weapon.refinement}
      </div>
    </div>
  );
};

const ArtifactBlock: React.FC<{ artifact?: StygianArtifact; slot: string }> = ({
  artifact,
  slot,
}) => {
  const { translate } = useStygianTranslate();
  if (!artifact) {
    return (
      <div className="sh-artifact empty">
        <h4>{slot}</h4>
        <div className="sh-muted">not matched</div>
      </div>
    );
  }

  return (
    <div className="sh-artifact">
      <h4>
        {artifact.slotKey || slot} <AttributionTag attribution={artifact.attribution} />
      </h4>
      <div className="sh-set">
        {translate(artifact.setName)} · {stars(artifact.rarity)} · +{artifact.level}
      </div>
      <div className="sh-main-stat">{translate(artifact.mainStatName)}</div>
      <ul>
        {(artifact.substats || []).map((substat) => (
          <li key={substat.key}>
            <span>{translate(substat.name)}</span>
            <span>
              {formatStatValue(substat.key, substat.value)}
              {substat.initialValue !== undefined && substat.initialValue !== substat.value && (
                <span className="sh-muted">
                  {" "}
                  ({formatStatValue(substat.key, substat.initialValue)})
                </span>
              )}
            </span>
          </li>
        ))}
        {(artifact.unactivatedSubstats || []).map((substat) => (
          <li key={`un-${substat.key}`} className="inactive">
            <span>{translate(substat.name)} (inactive)</span>
            <span>{formatStatValue(substat.key, substat.value)}</span>
          </li>
        ))}
      </ul>
      <div className="sh-muted sh-artifact-footer">
        rolls: {artifact.totalRolls ?? "?"}
        {artifact.astralMark ? " · astral mark" : ""}
        {artifact.elixirCrafted ? " · elixir crafted" : ""}
      </div>
    </div>
  );
};

// how long the modal's reveal (transform) animation takes
const MODAL_REVEAL_MS = 0;

// the saved build matched by the clears endpoints (character.md5), as the
// profile page loads it (BuildPreview): undefined = loading, null = not found
const useSavedBuild = (uid?: string | number, md5?: string) => {
  const [build, setBuild] = useState<any | null>(md5 && uid ? undefined : null);

  useEffect(() => {
    if (!md5 || !uid) {
      setBuild(null);
      return;
    }

    const abortController = new AbortController();
    setBuild(undefined);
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
      .then(([data]) => {
        if (!abortController.signal.aborted) setBuild(data);
      })
      .catch((err) => {
        if (axios.isCancel(err) || abortController.signal.aborted) return;
        console.log(err);
        setBuild(null);
      });

    return () => abortController.abort();
  }, [uid, md5]);

  return build;
};

type CharacterBuildModalProps = {
  character: StygianCharacter;
  uid?: string | number; // owner of the build, needed to load character.md5
  onClose: () => void;
};

export const CharacterBuildModal: React.FC<CharacterBuildModalProps> = ({
  character,
  uid,
  onClose,
}) => {
  const savedBuild = useSavedBuild(uid, character.md5);
  const adProvider = useContext(AdProviderContext);
  const bySlot: Record<string, StygianArtifact> = {};
  const extra: StygianArtifact[] = [];
  for (const artifact of character.artifacts || []) {
    if (bySlot[artifact.slotKey]) extra.push(artifact);
    else bySlot[artifact.slotKey] = artifact;
  }

  const gear = [
    character.weapon?.attribution,
    ...(character.artifacts || []).map((a) => a.attribution),
  ];
  const isExact =
    !!character.weapon &&
    gear.every((a) => a === "snapshot") &&
    (character.artifacts || []).length >= 5;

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

  return (
    <StygianModal
      title={title}
      onClose={onClose}
      className={character.md5 && uid && savedBuild !== null ? "sh-modal-card" : undefined}
    >
      {savedBuild === undefined ? (
        <Spinner />
      ) : savedBuild ? (
        <div className="sh-saved-build build-preview custom-table-wrapper">
          {/* the card sizes its canvas drawing (e.g. the artifacts' namecard
              backgrounds) off contentWidth: the profile widens it to 1280
              while a build is open, at the default 1100 the backgrounds don't
              cover the artifact boxes and their black bg shows through */}
          <AdProviderContext.Provider value={{ ...adProvider, contentWidth: 1280 }}>
            <div className="custom-table">
            <ExpandedRowBuilds row={savedBuild} isProfile={true} />
            </div>
          </AdProviderContext.Provider>
        </div>
      ) : (
        <div className="sh-build">
          {!isExact && (
            <div className="sh-build-note">
              This is not guaranteed to be the exact build used in the clear. Gear marked{" "}
              <AttributionTag attribution="equipped" /> is the right item with today's stats,{" "}
              <AttributionTag attribution="deduced" /> was inferred by elimination, and missing
              pieces could not be matched.
            </div>
          )}
          <WeaponBlock weapon={character.weapon} />
          <div className="sh-artifacts">
            {ARTIFACT_SLOTS.map((slot) => (
              <ArtifactBlock key={slot} slot={slot} artifact={bySlot[slot]} />
            ))}
            {extra.map((artifact, i) => (
              <ArtifactBlock key={`extra-${i}`} slot={artifact.slotKey} artifact={artifact} />
            ))}
          </div>
        </div>
      )}
    </StygianModal>
  );
};

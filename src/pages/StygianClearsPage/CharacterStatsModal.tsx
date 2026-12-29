import { CharacterStats, CharactersResponse } from "./statsTypes";
import {
  RATE_FIELDS,
  RATE_LABELS,
  StatsFilters,
  formatRate,
  getClearsLink,
  plural,
} from "./statsFilters";
import { RateBar, RelativeTime, Times } from "./StatsParts";

import { AssetFallback } from "../../components/AssetFallback";
import { BossIcon, MiniCharacter, StygianModal } from "../StygianHistoryPage/StygianHistoryParts";
import { Link } from "react-router-dom";
import React from "react";
import { useStygianTranslate } from "../StygianHistoryPage/useStygianTranslate";

const MAX_BOSS_NAME_LENGTH = 36;

const shortenBossName = (name: string) =>
  name.length > MAX_BOSS_NAME_LENGTH ? `${name.slice(0, MAX_BOSS_NAME_LENGTH).trimEnd()}...` : name;

type CharacterStatsModalProps = {
  character: CharacterStats;
  data: CharactersResponse["data"];
  filters: StatsFilters;
  latestCycleId?: number;
  onClose: () => void;
};

export const CharacterStatsModal: React.FC<CharacterStatsModalProps> = ({
  character,
  data,
  filters,
  latestCycleId,
  onClose,
}) => {
  const { characterName, translate } = useStygianTranslate();
  const { characterKey, name, icon, runs, constellations, weapons, artifactSets = [] } = character;
  const key = { key: characterKey, name, icon };
  const rateField = RATE_FIELDS[filters.rate];
  const cycle = filters.scheduleId ?? latestCycleId;

  const bosses = [...character.bosses].sort(
    (a, b) => (b[rateField] ?? -1) - (a[rateField] ?? -1) || b.clears - a.clears,
  );

  return (
    <StygianModal
      className="sc-stats-modal"
      onClose={onClose}
      title={
        <span className="sh-modal-title">
          <MiniCharacter character={key} size={44} />
          <span>
            {characterName(key)}
            <span className="sh-muted sh-modal-subtitle">
              Used in {runs} of {plural(data.sample.runs, "run")} (
              {formatRate(character.appearanceRate)}) · use rate {formatRate(character.useRate)} ·
              owned in {formatRate(character.ownRate)}
            </span>
          </span>
        </span>
      }
    >
      <div className="sc-modal-sections">
        <section>
          <h4>Constellations</h4>
          <div className="sc-modal-scroll">
            <table className="sc-times-table">
              <thead>
                <tr>
                  <th />
                  <th>Share</th>
                  <th>Runs</th>
                  <th>Median time</th>
                  <th>Vs. median</th>
                </tr>
              </thead>
              <tbody>
                {constellations.map((c) => (
                  <tr key={c.constellation}>
                    <th scope="row">C{c.constellation}</th>
                    <td>
                      <RateBar rate={c.runs / runs} />
                    </td>
                    <td>{c.runs}</td>
                    <td>
                      <Times times={c.times} />
                    </td>
                    <td>
                      <RelativeTime
                        value={c.relativeTime}
                        clears={c.times.reduce((sum, t) => sum + t.clears, 0)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {weapons.length > 0 && (
          <section>
            <h4>Weapons</h4>
            <div className="sc-modal-scroll">
              <table className="sc-share-table">
                <tbody>
                  {weapons.map((weapon) => (
                    <tr key={weapon.key}>
                      <th scope="row">
                        <span className="table-icon-text-pair">
                          <AssetFallback
                            className="table-icon"
                            src={weapon.icon || undefined}
                            alt=""
                          />
                          {translate(weapon.name)}
                        </span>
                      </th>
                      <td>
                        <RateBar rate={weapon.share} title={plural(weapon.clears, "clear")} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {artifactSets.length > 0 && (
          <section>
            <h4>Artifact sets</h4>
            <div className="sc-modal-scroll">
              <table className="sc-share-table">
                <tbody>
                  {artifactSets.map((set) => (
                    <tr key={set.key}>
                      <th scope="row">
                        <span className="table-icon-text-pair">
                          {set.name ? (
                            <AssetFallback
                              className="table-icon"
                              src={set.icon || undefined}
                              alt=""
                              isArtifact
                            />
                          ) : (
                            <span
                              className="table-icon sc-set-pair"
                              title={
                                set.topCombination &&
                                `Most used: ${set.topCombination.sets.map((s) => translate(s.name)).join(" + ")} (${plural(set.topCombination.clears, "clear")})`
                              }
                            >
                              {set.topCombination?.sets.map((s) => (
                                <AssetFallback
                                  key={s.key}
                                  src={s.icon || undefined}
                                  alt=""
                                  isArtifact
                                />
                              ))}
                            </span>
                          )}
                          {set.name ? translate(set.name) : "2-pc + 2-pc"}
                        </span>
                      </th>
                      <td>
                        <RateBar rate={set.share} title={plural(set.clears, "clear")} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section>
          <h4>Bosses</h4>
          <div className="sc-modal-scroll">
            <table className="sc-times-table sc-bosses-table">
              <thead>
                <tr>
                  <th />
                  <th>{RATE_LABELS[filters.rate]}</th>
                  <th>Clears</th>
                  <th>Median time</th>
                </tr>
              </thead>
              <tbody>
                {bosses.map((b) => {
                  const boss = data.bosses.find(({ bossId }) => bossId === b.bossId);
                  const bossName = translate(boss?.name || b.bossId);
                  return (
                    <tr key={b.bossId}>
                      <th scope="row">
                        <span className="table-icon-text-pair" title={bossName}>
                          <BossIcon boss={boss} className="table-icon" />
                          {shortenBossName(bossName)}
                        </span>
                      </th>
                      <td>
                        <RateBar rate={b[rateField]} />
                      </td>
                      <td>
                        {/* clears can't be filtered by the Traveler of any element */}
                        {characterKey === "Traveler" ? (
                          b.clears
                        ) : (
                          <Link
                            title="Show the clears"
                            to={getClearsLink(filters, cycle, [characterKey], b.bossId)}
                            onClick={() => window.scrollTo(0, 0)}
                          >
                            {b.clears}
                          </Link>
                        )}
                      </td>
                      <td>
                        <Times times={b.times} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </StygianModal>
  );
};

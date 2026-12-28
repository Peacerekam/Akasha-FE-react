import { MiniCharacter, TravelerElement } from "../StygianHistoryPage/StygianHistoryParts";
import { RATE_FIELDS, RATE_LABELS, RateMode, formatRate, plural } from "./statsFilters";
import React, { useMemo } from "react";
import { getRarity, getTierColor } from "../StygianHistoryPage/stygianHistoryUtils";

import { CharactersResponse } from "./statsTypes";
import { cssJoin } from "../../utils/helpers";
import { useStygianTranslate } from "../StygianHistoryPage/useStygianTranslate";

// lowest rate (in %) of each tier
const TIERS = [
  { label: "S+", min: 70 },
  { label: "S", min: 35 },
  { label: "A", min: 20 },
  { label: "B", min: 5 },
  { label: "C", min: 1 },
  { label: "D", min: 0 },
];

// as precise as the shown rate, so "70.0%" is never below the 70% tier
const toPercent = (rate: number) => Math.round(rate * 1000) / 10;

type CharacterTierListProps = {
  data: CharactersResponse["data"];
  rate: RateMode;
  onOpen: (event: React.MouseEvent<HTMLElement>, characterKey: string) => void;
};

export const CharacterTierList: React.FC<CharacterTierListProps> = ({ data, rate, onOpen }) => {
  const { characterName } = useStygianTranslate();
  const rateField = RATE_FIELDS[rate];

  const tiers = useMemo(() => {
    const { characters, traveler, unused = [] } = data;
    // one tile for the Traveler, whichever element
    const used = traveler
      ? [...characters.filter((c) => !c.characterKey.startsWith("Traveler")), traveler]
      : characters;
    const sorted = [
      ...used,
      ...unused.map((c) => ({ ...c, runs: 0, appearanceRate: 0, useRate: 0 })),
    ]
      .map((c) => ({
        ...c,
        character: { key: c.characterKey, name: c.name, icon: c.icon, rarity: c.rarity },
      }))
      .sort(
        (a, b) =>
          (b[rateField] ?? 0) - (a[rateField] ?? 0) ||
          b.runs - a.runs ||
          getRarity(b.character) - getRarity(a.character) ||
          a.characterKey.localeCompare(b.characterKey),
      );
    const rows = TIERS.map(({ label, min }, i) => ({
      label,
      range: min ? `${min}%+` : `<${TIERS[i - 1].min}%`,
      color: getTierColor(TIERS.length - i, TIERS.length),
      items: sorted.filter((c) => {
        const value = c[rateField];
        if (value === null) return false;
        const percent = toPercent(value);
        return percent >= min && (i === 0 || percent < TIERS[i - 1].min);
      }),
    }));
    // the use rate isn't known without uploads of owners
    const unknown = {
      label: "?",
      range: "no owners",
      color: "#8a9191",
      items: sorted.filter((c) => c[rateField] === null),
    };
    return [...rows, unknown].filter(({ items }) => items.length);
  }, [data, rateField]);

  return (
    <div className="sh-tier sh-character-tier sc-tier-list">
      {tiers.map(({ label, range, color, items }) => (
        <div className="sh-tier-row" key={label}>
          <div className="sh-tier-label" style={{ background: color }}>
            <span>
              {label}
              <small>{range}</small>
            </span>
          </div>
          <div className="sh-tier-items">
            {items.map((c) => {
              const { character } = c;
              const share = formatRate(c[rateField]);
              return (
                <button
                  key={c.characterKey}
                  type="button"
                  className={cssJoin([
                    "sh-tier-tile",
                    getRarity(character) === 4 ? "r4" : "",
                    c.runs ? "" : "opacity-5",
                  ])}
                  disabled={!c.runs} // nothing to show in the modal
                  title={`${characterName(character)} · ${RATE_LABELS[rate]} ${share} · ${plural(c.runs, "run")}`}
                  aria-haspopup="dialog"
                  onClick={(event) => onOpen(event, c.characterKey)}
                >
                  <MiniCharacter character={character} />
                  <TravelerElement character={character} />
                  <span className="sh-tier-share">{share}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};

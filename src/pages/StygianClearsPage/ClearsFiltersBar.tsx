import {
  CharacterFilter,
  ClearsFilters,
  MAX_CHARACTERS,
} from "./clearsFilters";
import { DIFFICULTY_NAMES } from "../StygianHistoryPage/stygianHistoryUtils";
import React, { useContext, useMemo, useState } from "react";
import { StygianBossesData, StygianMode } from "../StygianHistoryPage/types";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
import { cssJoin } from "../../utils/helpers";
import { faX } from "@fortawesome/free-solid-svg-icons";

const MODES: { mode: StygianMode; label: string }[] = [
  { mode: "solo", label: "Solo" },
  { mode: "coop", label: "Co-Op" },
];

const CONSTELLATIONS = [0, 1, 2, 3, 4, 5, 6];
const MAX_SUGGESTIONS = 12;

const seasonLabel = (start?: string) => {
  const match = (start || "").match(/^(\d{4})-(\d{2})/);
  return match ? `${match[1]}/${+match[2]}` : "";
};

// character key -> translated name
type NameOf = (key: string) => string;

type CharacterChipProps = {
  character: CharacterFilter;
  nameOf: NameOf;
  onChange: (character: CharacterFilter) => void;
  onRemove: () => void;
};

const CharacterChip: React.FC<CharacterChipProps> = ({
  character,
  nameOf,
  onChange,
  onRemove,
}) => {
  const { key, min, max } = character;

  const setMin = (value: string) => {
    if (value === "") return onChange({ key });
    const next = +value;
    onChange({ key, min: next, max: max === undefined ? 6 : Math.max(next, max) });
  };

  const setMax = (value: string) => {
    const next = +value;
    onChange({ key, min: min === undefined ? 0 : Math.min(min, next), max: next });
  };

  return (
    <span className="sc-character-chip">
      <b>{nameOf(key)}</b>
      <select
        title="Lowest constellation"
        value={min ?? ""}
        onChange={(event) => setMin(event.target.value)}
      >
        <option value="">CX</option>
        {CONSTELLATIONS.map((c) => (
          <option key={c} value={c}>
            C{c}
          </option>
        ))}
      </select>
      {min !== undefined && (
        <>
          <span>to</span>
          <select
            title="Highest constellation"
            value={max ?? 6}
            onChange={(event) => setMax(event.target.value)}
          >
            {CONSTELLATIONS.map((c) => (
              <option key={c} value={c}>
                C{c}
              </option>
            ))}
          </select>
        </>
      )}
      <button title="Remove" onClick={onRemove}>
        <FontAwesomeIcon icon={faX} size="xs" />
      </button>
    </span>
  );
};

type CharacterSearchProps = {
  characterKeys: string[];
  nameOf: NameOf;
  exclude: string[];
  disabled: boolean;
  onAdd: (key: string) => void;
};

const CharacterSearch: React.FC<CharacterSearchProps> = ({
  characterKeys,
  nameOf,
  exclude,
  disabled,
  onAdd,
}) => {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const suggestions = useMemo(() => {
    const normalize = (text: string) => text.toLowerCase().replace(/\s/g, "");
    const q = normalize(query);
    // matches the key or the translated name
    return characterKeys
      .filter((key) => !exclude.includes(key))
      .filter(
        (key) => !q || normalize(key).includes(q) || normalize(nameOf(key)).includes(q)
      )
      .slice(0, MAX_SUGGESTIONS);
  }, [characterKeys, exclude, query, nameOf]);

  const add = (key: string) => {
    onAdd(key);
    setQuery("");
  };

  return (
    <div className="sc-character-search">
      <input
        type="text"
        value={query}
        disabled={disabled}
        placeholder={disabled ? `Up to ${MAX_CHARACTERS} characters` : "Add character..."}
        onChange={(event) => {
          setQuery(event.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        // let a click on a suggestion land before closing
        onBlur={() => setTimeout(() => setIsOpen(false), 150)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && suggestions[0]) add(suggestions[0]);
          if (event.key === "Escape") setIsOpen(false);
        }}
      />
      {isOpen && !disabled && suggestions.length > 0 && (
        <div className="sc-suggestions">
          {suggestions.map((key) => (
            <button key={key} onMouseDown={(event) => event.preventDefault()} onClick={() => add(key)}>
              {nameOf(key)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

type ClearsFiltersBarProps = {
  filters: ClearsFilters;
  bosses?: StygianBossesData;
  characterKeys: string[];
  characterNames: Record<string, string>; // key -> English name
  onChange: (filters: Partial<ClearsFilters>) => void;
  onReset: () => void;
};

export const ClearsFiltersBar: React.FC<ClearsFiltersBarProps> = ({
  filters,
  bosses,
  characterKeys,
  characterNames,
  onChange,
  onReset,
}) => {
  const { mode, difficulty, scheduleId, bossId, characters } = filters;
  const { translate } = useContext(TranslationContext);
  const nameOf = useMemo<NameOf>(
    () => (key) => translate(characterNames[key] || key),
    [translate, characterNames]
  );

  const rotations = useMemo(
    () =>
      Object.entries(bosses?.stages || {})
        .map(([id, stage]) => ({ id: +id, stage }))
        .sort((a, b) => b.id - a.id),
    [bosses]
  );

  // bosses of the chosen rotation, by battlefield, or every known boss
  const bossOptions = useMemo(() => {
    if (!bosses) return [];
    const stage = scheduleId ? bosses.stages?.[scheduleId] : undefined;
    if (stage) {
      return (stage[mode] || [])
        .map((id, i) => ({ id, label: `${i + 1}. ${bosses.bosses?.[id || ""]?.name || id}` }))
        .filter((option): option is { id: string; label: string } => !!option.id);
    }
    return Object.entries(bosses.bosses || {})
      .map(([id, boss]) => ({ id, label: boss.name }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [bosses, scheduleId, mode]);

  const setCharacters = (next: CharacterFilter[]) => onChange({ characters: next });

  const isDefault =
    mode === "solo" &&
    !difficulty &&
    !scheduleId &&
    !bossId &&
    characters.length === 0;

  return (
    <div className="sc-filters">
      <div className="sc-filters-row">
        <div className="sh-tabs">
          {MODES.map((m) => (
            <button
              key={m.mode}
              className={cssJoin([m.mode === mode ? "active" : ""])}
              onClick={() => {
                if (m.mode === mode) return;
                onChange({ mode: m.mode });
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        <label>
          <span>Difficulty</span>
          <select
            value={difficulty ?? ""}
            onChange={(event) =>
              onChange({
                difficulty: event.target.value ? +event.target.value : undefined,
              })
            }
          >
            <option value="">All difficulties</option>
            {DIFFICULTY_NAMES.map((name, i) =>
              i === 0 ? null : (
                <option key={i} value={i}>
                  {name}
                </option>
              )
            )}
          </select>
        </label>

        <label>
          <span>Rotation</span>
          <select
            value={scheduleId ?? ""}
            onChange={(event) => {
              const next = event.target.value ? +event.target.value : undefined;
              const stage = next ? bosses?.stages?.[next] : undefined;
              const keepBoss = !stage || stage[mode]?.includes(bossId || "");
              onChange({ scheduleId: next, bossId: keepBoss ? bossId : undefined });
            }}
          >
            <option value="">All cycles</option>
            {rotations.map(({ id, stage }) => (
              <option key={id} value={id}>
                {stage.version} · {seasonLabel(stage.start)}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Boss</span>
          <select
            value={bossId ?? ""}
            onChange={(event) => onChange({ bossId: event.target.value || undefined })}
          >
            <option value="">All bosses</option>
            {bossOptions.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>

        {!isDefault && (
          <button className="sc-reset" onClick={onReset}>
            Reset filters
          </button>
        )}
      </div>

      <div className="sc-filters-row">
        <span className="sc-filters-label">Team includes</span>
        {characters.map((character, i) => (
          <CharacterChip
            key={character.key}
            character={character}
            nameOf={nameOf}
            onChange={(next) => setCharacters(characters.map((c, j) => (j === i ? next : c)))}
            onRemove={() => setCharacters(characters.filter((_, j) => j !== i))}
          />
        ))}
        <CharacterSearch
          characterKeys={characterKeys}
          nameOf={nameOf}
          exclude={characters.map((c) => c.key)}
          disabled={characters.length >= MAX_CHARACTERS}
          onAdd={(key) => setCharacters([...characters, { key }])}
        />
      </div>
    </div>
  );
};

import {
  COST_FIELDS,
  COST_REGEX,
  CharacterFilter,
  ClearsFilters,
  CostField,
  MAX_CHARACTERS,
} from "./clearsFilters";
import React, { useContext, useEffect, useMemo, useState } from "react";
import { StygianBossesData, StygianMode } from "../StygianHistoryPage/types";

import { DIFFICULTY_NAMES } from "../StygianHistoryPage/stygianHistoryUtils";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { RankModeToggle } from "../StygianHistoryPage/stygianRanks";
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

const CharacterChip: React.FC<CharacterChipProps> = ({ character, nameOf, onChange, onRemove }) => {
  const { key, min, max } = character;

  const setMin = (value: string) => {
    if (value === "") return onChange({ key });
    const next = +value;
    onChange({
      key,
      min: next,
      max: max === undefined ? 6 : Math.max(next, max),
    });
  };

  const setMax = (value: string) => {
    const next = +value;
    onChange({
      key,
      min: min === undefined ? 0 : Math.min(min, next),
      max: next,
    });
  };

  return (
    <span className="sc-character-chip">
      <b>{nameOf(key)}</b>
      <select
        title="Lowest constellation"
        value={min ?? ""}
        onChange={(event) => setMin(event.target.value)}
      >
        <option value="">C#</option>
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
  max?: number; // most characters that can be chosen
  characterKeys: string[];
  nameOf: NameOf;
  exclude: string[];
  disabled: boolean;
  onAdd: (key: string) => void;
};

export const CharacterSearch: React.FC<CharacterSearchProps> = ({
  max = MAX_CHARACTERS,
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
      .filter((key) => !q || normalize(key).includes(q) || normalize(nameOf(key)).includes(q))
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
        placeholder={disabled ? `Up to ${max} characters` : "Add character..."}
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
            <button
              key={key}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => add(key)}
            >
              {nameOf(key)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

type CostInputProps = {
  value?: number;
  placeholder: string;
  onChange: (value?: number) => void;
};

// applied on Enter or blur, so "1." while typing "1.5" doesn't refetch;
// values the backend can't take go back to the last valid one
const CostInput: React.FC<CostInputProps> = ({ value, placeholder, onChange }) => {
  const [text, setText] = useState(value === undefined ? "" : `${value}`);
  useEffect(() => setText(value === undefined ? "" : `${value}`), [value]);

  const apply = () => {
    const trimmed = text.trim().replace(",", ".");
    if (trimmed === "") return onChange(undefined);
    if (COST_REGEX.test(trimmed)) return onChange(+trimmed);
    setText(value === undefined ? "" : `${value}`);
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      className="sc-cost-input"
      value={text}
      placeholder={placeholder}
      onChange={(event) => setText(event.target.value)}
      onBlur={apply}
      onKeyDown={(event) => {
        if (event.key === "Enter") apply();
      }}
    />
  );
};

type CostFilters = Partial<Record<CostField, number>>;

type CostRangeProps = {
  label: string;
  title: string;
  min: CostField;
  max: CostField;
  filters: CostFilters;
  onChange: (filters: CostFilters) => void;
};

const CostRange: React.FC<CostRangeProps> = ({ label, title, min, max, filters, onChange }) => (
  <label title={title}>
    <span>{label}</span>
    <CostInput
      value={filters[min]}
      placeholder="min"
      onChange={(value) => onChange({ [min]: value })}
    />
    <span>to</span>
    <CostInput
      value={filters[max]}
      placeholder="max"
      onChange={(value) => onChange({ [max]: value })}
    />
  </label>
);

export const CostRanges: React.FC<Pick<CostRangeProps, "filters" | "onChange">> = ({
  filters,
  onChange,
}) => (
  <div className="sc-filters-row">
    <CostRange
      label="Cost"
      title="Limited 5-stars: constellation + 1, refinement. Standard 5-stars: half. 4-stars, Traveler, Aloy: 0"
      min="minCost"
      max="maxCost"
      filters={filters}
      onChange={onChange}
    />
    <CostRange
      label="Limited cost"
      title="The cost of limited 5-stars only, standard 5-stars are 0"
      min="minLimitedCost"
      max="maxLimitedCost"
      filters={filters}
      onChange={onChange}
    />
  </div>
);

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
    [translate, characterNames],
  );

  const rotations = useMemo(
    () =>
      Object.entries(bosses?.stages || {})
        .map(([id, stage]) => ({ id: +id, stage }))
        .sort((a, b) => b.id - a.id),
    [bosses],
  );

  // bosses of the chosen rotation, by battlefield, or every known boss
  const bossOptions = useMemo(() => {
    if (!bosses) return [];
    const stage = scheduleId ? bosses.stages?.[scheduleId] : undefined;
    if (stage) {
      return (stage[mode] || [])
        .map((id, i) => ({
          id,
          label: `${i + 1}. ${bosses.bosses?.[id || ""]?.name || id}`,
        }))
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
    characters.length === 0 &&
    COST_FIELDS.every((field) => filters[field] === undefined);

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
        {mode === "solo" && <RankModeToggle />}
      </div>
      <div className="sc-filters-row">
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
              ),
            )}
          </select>
        </label>

        <label>
          <span>Cycle</span>
          <select
            value={scheduleId ?? ""}
            onChange={(event) => {
              const next = event.target.value ? +event.target.value : undefined;
              const stage = next ? bosses?.stages?.[next] : undefined;
              const keepBoss = !stage || stage[mode]?.includes(bossId || "");
              onChange({
                scheduleId: next,
                bossId: keepBoss ? bossId : undefined,
              });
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

      <CostRanges filters={filters} onChange={onChange} />
    </div>
  );
};

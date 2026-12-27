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
import {
  ANY_CONSTELLATION_OPTION,
  bossOption,
  constellationOption,
  cycleOption,
  difficultyOption,
} from "./selectOptions";

import { FilterSelect } from "./FilterSelect";
import { MiniCharacter } from "../StygianHistoryPage/StygianHistoryParts";
import { RankModeToggle } from "../StygianHistoryPage/stygianRanks";
import { SegmentedSwitch } from "../../components/SegmentedSwitch";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
import { components } from "react-select";
import { getTravelerElement } from "../StygianHistoryPage/stygianHistoryUtils";

const MODES: { value: StygianMode; label: string }[] = [
  { value: "solo", label: "Solo" },
  { value: "coop", label: "Co-Op" },
];

const CONSTELLATION_OPTIONS = [0, 1, 2, 3, 4, 5, 6].map(constellationOption);
const MIN_CONSTELLATION_OPTIONS = [ANY_CONSTELLATION_OPTION, ...CONSTELLATION_OPTIONS];

// character key -> translated name
type NameOf = (key: string) => string;
// character key -> icon, undefined while it isn't known
type IconOf = (key: string) => string | null | undefined;

const characterIcon = (key: string, nameOf: NameOf, iconOf: IconOf, size: number) => {
  const icon = iconOf(key);
  return icon ? <MiniCharacter character={{ key, name: nameOf(key), icon }} size={size} /> : null;
};

type CharacterChipProps = {
  character: CharacterFilter;
  nameOf: NameOf;
  iconOf: IconOf;
  onChange: (character: CharacterFilter) => void;
  onRemove: () => void;
};

const CharacterChip: React.FC<CharacterChipProps> = ({
  character,
  nameOf,
  iconOf,
  onChange,
  onRemove,
}) => {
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
      {characterIcon(key, nameOf, iconOf, 18)}
      <span className="sc-chip-name">{nameOf(key)}</span>
      <span className="sc-chip-constellations">
        <FilterSelect
          title="Lowest constellation"
          options={MIN_CONSTELLATION_OPTIONS}
          value={`${min ?? ""}`}
          onChange={setMin}
        />
        {min !== undefined && (
          <>
            <span className="sc-chip-to">to</span>
            <FilterSelect
              title="Highest constellation"
              options={CONSTELLATION_OPTIONS}
              value={`${max ?? 6}`}
              onChange={setMax}
            />
          </>
        )}
      </span>
      <button title="Remove" aria-label={`Remove ${nameOf(key)}`} onClick={onRemove}>
        <components.CrossIcon size={14} />
      </button>
    </span>
  );
};

type CharacterSearchProps = {
  max?: number; // most characters that can be chosen
  characterKeys: string[];
  nameOf: NameOf;
  iconOf: IconOf;
  exclude: string[];
  disabled: boolean;
  onAdd: (key: string) => void;
};

export const CharacterSearch: React.FC<CharacterSearchProps> = ({
  max = MAX_CHARACTERS,
  characterKeys,
  nameOf,
  iconOf,
  exclude,
  disabled,
  onAdd,
}) => (
  <FilterSelect
    className="sc-character-search"
    title="Add character"
    placeholder={disabled ? `Up to ${max} characters` : "Add character..."}
    options={characterKeys
      .filter((key) => !exclude.includes(key))
      .map((key) => ({
        value: key,
        label: nameOf(key),
        icon: characterIcon(key, nameOf, iconOf, 24),
      }))}
    value={null}
    isSearchable
    isDisabled={disabled}
    closeMenuOnSelect={false} // to add several at once
    onChange={onAdd}
  />
);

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
  <>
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
  </>
);

type ClearsFiltersBarProps = {
  filters: ClearsFilters;
  bosses?: StygianBossesData;
  characterKeys: string[];
  characterNames: Record<string, string>; // key -> English name
  characterIcons: Record<string, string>; // English name -> icon
  onChange: (filters: Partial<ClearsFilters>) => void;
  onReset: () => void;
};

export const ClearsFiltersBar: React.FC<ClearsFiltersBarProps> = ({
  filters,
  bosses,
  characterKeys,
  characterNames,
  characterIcons,
  onChange,
  onReset,
}) => {
  const { mode, difficulty, scheduleId, bossId, characters } = filters;
  const { translate } = useContext(TranslationContext);
  const nameOf = useMemo<NameOf>(
    () => (key) => {
      const name = translate(characterNames[key] || key);
      const element = getTravelerElement({ key });
      return element ? `${name} (${translate(element)})` : name;
    },
    [translate, characterNames],
  );
  const iconOf: IconOf = (key) => characterIcons[characterNames[key]];

  const difficultyOptions = useMemo(
    () => [
      { value: "", label: "All difficulties" },
      ...[6, 5, 4, 3, 2, 1].map((d) => difficultyOption(d, translate)),
    ],
    [translate],
  );

  const cycleOptions = useMemo(
    () => [
      { value: "", label: "All cycles" },
      ...Object.entries(bosses?.stages || {})
        .sort(([a], [b]) => +b - +a)
        .map(([id, stage]) => cycleOption(+id, stage)),
    ],
    [bosses],
  );

  // bosses of the chosen rotation, by battlefield, or every known boss
  const bossOptions = useMemo(() => {
    const all = { value: "", label: "All bosses" };
    if (!bosses) return [all];
    const toOption = (id: string, prefix = "") => {
      const boss = bosses.bosses[id];
      return bossOption(id, `${prefix}${translate(boss?.name || id)}`, boss);
    };
    const stage = scheduleId ? bosses.stages[scheduleId] : undefined;
    if (stage) {
      return [
        all,
        ...(stage[mode] || []).flatMap((id, i) => (id ? [toOption(id, `${i + 1}. `)] : [])),
      ];
    }
    return [
      all,
      ...Object.keys(bosses.bosses)
        .map((id) => toOption(id))
        .sort((a, b) => a.label.localeCompare(b.label)),
    ];
  }, [bosses, scheduleId, mode, translate]);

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
      <div className="sc-filters-panel">
        <div className="sc-filters-row sc-mode-row">
          <SegmentedSwitch
            label="Mode"
            options={MODES}
            value={mode}
            onChange={(next) => onChange({ mode: next })}
          />
          {mode === "solo" && <RankModeToggle />}
        </div>
        <div className="sc-filters-row">
          <FilterSelect
            label="Difficulty"
            className="sc-difficulty-select"
            options={difficultyOptions}
            value={`${difficulty ?? ""}`}
            onChange={(value) => onChange({ difficulty: value ? +value : undefined })}
          />

          <FilterSelect
            label="Cycle"
            className="sc-cycle-select"
            options={cycleOptions}
            value={`${scheduleId ?? ""}`}
            onChange={(value) => {
              const next = value ? +value : undefined;
              const stage = next ? bosses?.stages?.[next] : undefined;
              const keepBoss = !stage || stage[mode]?.includes(bossId || "");
              onChange({
                scheduleId: next,
                bossId: keepBoss ? bossId : undefined,
              });
            }}
          />

          <FilterSelect
            label="Boss"
            className="sc-boss-select"
            options={bossOptions}
            value={bossId ?? ""}
            isSearchable
            onChange={(value) => onChange({ bossId: value || undefined })}
          />

          {!isDefault && (
            <button className="sc-reset" onClick={onReset}>
              Reset filters
            </button>
          )}
        </div>

        <div className="sc-filters-row">
          <CostRanges filters={filters} onChange={onChange} />
        </div>
      </div>

      <div className="sc-filters-row sc-characters-row">
        <span className="sc-filters-label">Team includes</span>
        {characters.map((character, i) => (
          <CharacterChip
            key={character.key}
            character={character}
            nameOf={nameOf}
            iconOf={iconOf}
            onChange={(next) => setCharacters(characters.map((c, j) => (j === i ? next : c)))}
            onRemove={() => setCharacters(characters.filter((_, j) => j !== i))}
          />
        ))}
        <CharacterSearch
          characterKeys={characterKeys}
          nameOf={nameOf}
          iconOf={iconOf}
          exclude={characters.map((c) => c.key)}
          disabled={characters.length >= MAX_CHARACTERS}
          onAdd={(key) => setCharacters([...characters, { key }])}
        />
      </div>
    </div>
  );
};

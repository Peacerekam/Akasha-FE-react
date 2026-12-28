import {
  COST_FIELDS,
  COST_REGEX,
  CharacterFilter,
  ClearsFilters,
  CostField,
  MAX_CHARACTERS,
  MAX_EXCLUDED_CHARACTERS,
  getStartedCycles,
} from "./clearsFilters";
import React, { useContext, useEffect, useMemo, useState } from "react";
import { StygianBossesData, StygianMode } from "../StygianHistoryPage/types";
import { TeamViewToggle } from "./TeamViewToggle";
import {
  ANY_CONSTELLATION_OPTION,
  MAX_CONSTELLATION_OPTIONS,
  constellationOption,
  cycleOption,
  getDifficultyOptions,
} from "./selectOptions";

import { BossFilter } from "./BossFilter";
import { FilterSelect } from "./FilterSelect";
import { MiniCharacter } from "../StygianHistoryPage/StygianHistoryParts";
import { RankModeToggle } from "../StygianHistoryPage/stygianRanks";
import { SegmentedSwitch } from "../../components/SegmentedSwitch";
import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
import { components } from "react-select";
import { cssJoin } from "../../utils/helpers";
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
  title?: string;
  max?: number; // most characters that can be chosen
  characterKeys: string[];
  nameOf: NameOf;
  iconOf: IconOf;
  exclude: string[];
  disabled: boolean;
  onAdd: (key: string) => void;
};

export const CharacterSearch: React.FC<CharacterSearchProps> = ({
  title = "Add character",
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
    title={title}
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

type CharacterListProps = {
  label: string;
  searchTitle: string;
  className?: string;
  characters: CharacterFilter[];
  max: number;
  characterKeys: string[];
  nameOf: NameOf;
  iconOf: IconOf;
  taken: string[]; // chosen in either list
  onChange: (characters: CharacterFilter[]) => void;
};

const CharacterList: React.FC<CharacterListProps> = ({
  label,
  searchTitle,
  className,
  characters,
  max,
  characterKeys,
  nameOf,
  iconOf,
  taken,
  onChange,
}) => (
  <div className={cssJoin(["sc-character-list", className || ""])} role="group" aria-label={label}>
    <span className="sc-filters-label">{label}</span>
    {characters.map((character, i) => (
      <CharacterChip
        key={character.key}
        character={character}
        nameOf={nameOf}
        iconOf={iconOf}
        onChange={(next) => onChange(characters.map((c, j) => (j === i ? next : c)))}
        onRemove={() => onChange(characters.filter((_, j) => j !== i))}
      />
    ))}
    <CharacterSearch
      title={searchTitle}
      max={max}
      characterKeys={characterKeys}
      nameOf={nameOf}
      iconOf={iconOf}
      exclude={taken}
      disabled={characters.length >= max}
      onAdd={(key) => onChange([...characters, { key }])}
    />
  </div>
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

type MaxLimitedConstellationProps = {
  value?: number;
  onChange: (filters: { maxLimitedConstellation?: number }) => void;
};

export const MaxLimitedConstellation: React.FC<MaxLimitedConstellationProps> = ({
  value,
  onChange,
}) => (
  <FilterSelect
    label="Limited 5★"
    title="Highest constellation of any limited 5-star in the team. Standard 5-stars, 4-stars, Traveler and Aloy can have any"
    options={MAX_CONSTELLATION_OPTIONS}
    value={`${value ?? ""}`}
    onChange={(next) => onChange({ maxLimitedConstellation: next === "" ? undefined : +next })}
  />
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
  const { mode, difficulty, scheduleId, bossId, characters, excludedCharacters = [] } = filters;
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

  const cycles = useMemo(() => getStartedCycles(bosses), [bosses]);
  // without the boss data the latest cycle isn't known, all of them are shown then
  const cycleId = scheduleId ?? cycles[0]?.id ?? "all";
  const stage = cycles.find(({ id }) => id === cycleId)?.stage;

  const difficultyOptions = useMemo(() => getDifficultyOptions(translate), [translate]);

  const cycleOptions = useMemo(
    () => [
      { value: "all", label: "All cycles" },
      ...cycles.map(({ id, stage: cycleStage }) => cycleOption(id, cycleStage)),
    ],
    [cycles],
  );

  const listProps = {
    characterKeys,
    nameOf,
    iconOf,
    taken: [...characters, ...excludedCharacters].map((c) => c.key),
  };

  const isDefault =
    mode === "solo" &&
    !difficulty &&
    (!scheduleId || scheduleId === cycles[0]?.id) &&
    !bossId &&
    characters.length === 0 &&
    excludedCharacters.length === 0 &&
    filters.maxLimitedConstellation === undefined &&
    COST_FIELDS.every((field) => filters[field] === undefined);

  return (
    <div className="sc-filters">
      <div className="sc-filters-panel">
        <div className="sc-fields">
          <div className="sc-field-group sc-selects">
            <FilterSelect
              label="Cycle"
              options={cycleOptions}
              value={`${cycleId}`}
              onChange={(value) => {
                const next = value === "all" ? "all" : +value;
                const nextStage = cycles.find(({ id }) => id === next)?.stage;
                const keepBoss = !nextStage || nextStage[mode]?.includes(bossId || "");
                onChange({
                  scheduleId: next === cycles[0]?.id ? undefined : next,
                  bossId: keepBoss ? bossId : undefined,
                });
              }}
            />
            <FilterSelect
              label="Difficulty"
              options={difficultyOptions}
              value={difficulty ?? ""}
              onChange={(value) => onChange({ difficulty: value || undefined })}
            />
          </div>

          <div className="sc-field-group sc-costs">
            <CostRanges filters={filters} onChange={onChange} />
            <MaxLimitedConstellation value={filters.maxLimitedConstellation} onChange={onChange} />
          </div>

          <div className="sc-field-group sc-switches sc-modes">
            <div className="sc-field">
              <span>Mode</span>
              <SegmentedSwitch
                label="Mode"
                options={MODES}
                value={mode}
                onChange={(next) => onChange({ mode: next })}
              />
            </div>
            {mode === "solo" && <RankModeToggle label="Top % ranks" />}
            <TeamViewToggle biggerTitle="Bigger character icons with weapons" />
          </div>
        </div>

        <BossFilter
          bosses={bosses}
          stageBosses={stage?.[mode]}
          bossId={bossId}
          onChange={(next) => onChange({ bossId: next })}
        />
      </div>

      <div className="sc-filters-row sc-characters-row">
        <CharacterList
          label="Team includes"
          searchTitle="Add included character"
          characters={characters}
          max={MAX_CHARACTERS}
          onChange={(next) => onChange({ characters: next })}
          {...listProps}
        />
        <CharacterList
          label="Team excludes"
          searchTitle="Add excluded character"
          className="sc-excluded"
          characters={excludedCharacters}
          max={MAX_EXCLUDED_CHARACTERS}
          onChange={(next) => onChange({ excludedCharacters: next })}
          {...listProps}
        />
        {!isDefault && (
          <button className="sc-reset" onClick={onReset}>
            Reset filters
          </button>
        )}
      </div>
    </div>
  );
};

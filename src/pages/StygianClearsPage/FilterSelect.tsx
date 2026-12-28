import ReactSelect, { StylesConfig, createFilter } from "react-select";
import React, { useId, useMemo, useState } from "react";
import Highlighter from "react-highlight-words";

import { getSearchRank, normalize } from "../../utils/searchRank";

import { cssJoin } from "../../utils/helpers";

export type SelectOption = {
  value: string;
  label: string; // also what the search and screen readers use
  icon?: React.ReactNode;
  text?: string; // shown next to the icon instead of the label, "" = only the icon
  nicknames?: string[]; // other names the search finds, shown muted after the label
};

// "hutao" finds "Hu Tao", the value ("hydro_tulpa") is there for the English name in
// other languages
const withoutSpaces = (text: string) => text.replace(/[\s_]/g, "");
const matchesSearch = createFilter<SelectOption>({
  stringify: ({ label, value, data }) =>
    withoutSpaces([label, value, ...(data.nicknames || [])].join("|")),
});

// the search as a pattern that also finds "Hu Tao" with "hutao"
const getHighlightPattern = (input: string) =>
  Array.from(withoutSpaces(input), (char) => char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(
    "\\s*",
  );

// " battle hardened glacial wolf ", to compare whole words
const toWords = (text: string) => ` ${text.toLowerCase().replace(/[\s:-]+/g, " ")} `;

// without those the label already has: "Wolf" of "Battle-Hardened Glacial Wolf", but
// not "Bat" of "Battle-Hardened Iktomisaurus"
const getShownNicknames = ({ label, nicknames }: SelectOption) =>
  (nicknames || []).filter((name) => !toWords(label).includes(toWords(name))).join(", ");

// Best matches first, as in the filters of the tables: names that start with the search,
// then those with a later word that does. The others keep their order.
const sortBySearch = (options: SelectOption[], input: string) => {
  const query = normalize(input);
  const spacelessQuery = withoutSpaces(query);
  if (!spacelessQuery) return options;

  const rankOf = (name: string) =>
    Math.min(getSearchRank(name, query), getSearchRank(withoutSpaces(name), spacelessQuery));

  return options
    .map((option) => {
      const nicknameRank = Math.min(3, ...(option.nicknames || []).map(rankOf));
      return {
        option: { ...option }, // a new object, so that the focus goes back to the first one
        rank: Math.min(nicknameRank, rankOf(option.label), rankOf(option.value)),
        nicknameRank, // "bat" is a nickname, but also the start of every "Battle-Hardened ..."
      };
    })
    .sort((a, b) => a.rank - b.rank || a.nicknameRank - b.nicknameRank)
    .map(({ option }) => option);
};

// only the layout of react-select's own styles, the look is in style.scss (.sc-select)
const valueArea = { gridArea: "1 / 1 / 2 / 3", overflow: "hidden" };
const LAYOUT_ONLY_STYLES: StylesConfig<SelectOption, false> = {
  control: () => ({ display: "flex", alignItems: "center" }),
  valueContainer: () => ({
    display: "grid",
    flex: 1,
    alignItems: "center",
    minWidth: 0,
    overflow: "hidden",
  }),
  singleValue: () => valueArea,
  placeholder: () => valueArea,
  input: (base) => ({ ...base, margin: 0, padding: 0, color: "inherit" }),
  indicatorSeparator: () => ({ display: "none" }),
  dropdownIndicator: () => ({ display: "flex" }),
  menu: (base) => ({ ...base, borderRadius: 0 }),
  menuList: (base) => ({ ...base, padding: 0 }),
  option: () => ({}),
  noOptionsMessage: () => ({}),
};

type FilterSelectProps = {
  options: SelectOption[];
  value: string | null; // null = nothing is chosen, only the placeholder shows
  onChange: (value: string) => void;
  label?: string; // shown in front of the select
  title?: string; // the name of selects without a label, a tooltip for the others
  className?: string;
  placeholder?: string;
  isSearchable?: boolean;
  isDisabled?: boolean;
  closeMenuOnSelect?: boolean;
};

export const FilterSelect: React.FC<FilterSelectProps> = ({
  options,
  value,
  onChange,
  label,
  title,
  className,
  placeholder,
  isSearchable = false,
  isDisabled,
  closeMenuOnSelect = true,
}) => {
  const inputId = useId();
  const [input, setInput] = useState("");
  const sortedOptions = useMemo(() => sortBySearch(options, input), [options, input]);

  const highlightPattern = getHighlightPattern(input);
  const highlight = (text: string) => (
    <Highlighter
      highlightClassName="text-highlight-class"
      searchWords={[highlightPattern]}
      textToHighlight={text}
    />
  );

  const select = (
    <ReactSelect
      styles={LAYOUT_ONLY_STYLES}
      inputId={inputId}
      aria-label={label ? undefined : title}
      className={cssJoin(["sc-select", isSearchable ? "sc-searchable" : "", className || ""])}
      classNamePrefix="sc-select"
      options={sortedOptions}
      value={options.find((option) => option.value === value) ?? null}
      onChange={(option) => option && onChange(option.value)}
      onInputChange={(value) => setInput(value)}
      filterOption={(option, search) => matchesSearch(option, withoutSpaces(search))}
      formatOptionLabel={(option) => {
        const { label: optionLabel, icon, text = optionLabel } = option;
        const nicknames = getShownNicknames(option);
        return (
          <span className="react-select-custom-option">
            {icon}
            {text && (
              <span className="sc-select-text">
                {highlight(text)}
                {nicknames && <span className="sc-select-nickname"> {highlight(nicknames)}</span>}
              </span>
            )}
          </span>
        );
      }}
      noOptionsMessage={() => "Nothing found"}
      placeholder={placeholder}
      isSearchable={isSearchable}
      isDisabled={isDisabled}
      closeMenuOnSelect={closeMenuOnSelect}
      menuPlacement="auto"
      maxMenuHeight={350}
    />
  );

  if (!label) return title ? <span title={title}>{select}</span> : select;

  return (
    <div className="sc-field" title={title}>
      <label htmlFor={inputId}>{label}</label>
      {select}
    </div>
  );
};

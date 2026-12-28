import ReactSelect, { StylesConfig, createFilter } from "react-select";
import React, { useId, useMemo, useState } from "react";

import { cssJoin } from "../../utils/helpers";

export type SelectOption = {
  value: string;
  label: string; // also what the search and screen readers use
  icon?: React.ReactNode;
  text?: string; // shown next to the icon instead of the label, "" = only the icon
  nicknames?: string[]; // other names the search finds, not shown
};

// "hutao" finds "Hu Tao", the value ("hydro_tulpa") is there for the English name in
// other languages
const withoutSpaces = (text: string) => text.replace(/[\s_]/g, "");
const matchesSearch = createFilter<SelectOption>({
  stringify: ({ label, value, data }) =>
    withoutSpaces([label, value, ...(data.nicknames || [])].join("|")),
});

// "bat" is a nickname, but also the start of every "Battle-Hardened ..."
const hasNickname = ({ nicknames }: SelectOption, search: string) =>
  !!nicknames?.some((name) => withoutSpaces(name).toLowerCase().startsWith(search));

const nicknamesFirst = (options: SelectOption[], input: string) => {
  const search = withoutSpaces(input).toLowerCase();
  if (!search) return options;
  return [...options].sort(
    (a, b) => Number(hasNickname(b, search)) - Number(hasNickname(a, search)),
  );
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
  const sortedOptions = useMemo(() => nicknamesFirst(options, input), [options, input]);

  const select = (
    <ReactSelect
      styles={LAYOUT_ONLY_STYLES}
      inputId={inputId}
      aria-label={label ? undefined : title}
      className={cssJoin(["sc-select", className || ""])}
      classNamePrefix="sc-select"
      options={sortedOptions}
      value={options.find((option) => option.value === value) ?? null}
      onChange={(option) => option && onChange(option.value)}
      onInputChange={(value) => setInput(value)}
      filterOption={(option, search) => matchesSearch(option, withoutSpaces(search))}
      formatOptionLabel={({ label: optionLabel, icon, text = optionLabel }) => (
        <span className="react-select-custom-option">
          {icon}
          {text && <span className="sc-select-text">{text}</span>}
        </span>
      )}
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

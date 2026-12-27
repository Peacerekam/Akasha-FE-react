import "./style.scss";

import React from "react";

import { cssJoin } from "../../utils/helpers";

type SegmentedSwitchProps<T extends string> = {
  label: string; // for screen readers
  options: { value: T; label: React.ReactNode; title?: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

// One of a few options, the highlight slides to the chosen one
export const SegmentedSwitch = <T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedSwitchProps<T>) => {
  const index = options.findIndex((option) => option.value === value);

  return (
    <div
      className={cssJoin(["segmented-switch", className || ""])}
      role="group"
      aria-label={label}
      style={{ "--count": options.length, "--index": index } as React.CSSProperties}
    >
      {index !== -1 && <span className="switch-thumb" />}
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={cssJoin([option.value === value ? "active" : ""])}
          aria-pressed={option.value === value}
          title={option.title}
          disabled={option.disabled}
          onClick={() => option.value !== value && onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
};

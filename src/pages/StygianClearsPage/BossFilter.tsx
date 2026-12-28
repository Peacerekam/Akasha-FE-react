import React, { useMemo } from "react";

import { BossIcon } from "../StygianHistoryPage/StygianHistoryParts";
import { FilterSelect } from "./FilterSelect";
import { SegmentedSwitch } from "../../components/SegmentedSwitch";
import { StygianBossesData } from "../StygianHistoryPage/types";
import { bossOption } from "./selectOptions";
import { getRecentBossIds } from "./clearsFilters";
import { useStygianTranslate } from "../StygianHistoryPage/useStygianTranslate";

type BossFilterProps = {
  bosses?: StygianBossesData;
  stageBosses?: (string | null)[]; // the chosen cycle's, by battlefield; unset = every boss
  bossId?: string;
  onChange: (bossId?: string) => void;
};

// The last row of the filters: a switch between the bosses of a cycle, or a
// select of all of them, both as wide as the filters
export const BossFilter: React.FC<BossFilterProps> = ({
  bosses,
  stageBosses,
  bossId,
  onChange,
}) => {
  const { translate } = useStygianTranslate();

  const allOptions = useMemo(() => {
    const recentIds = getRecentBossIds(bosses);
    // bosses that haven't appeared yet go last
    const position = (id: string) => {
      const index = recentIds.indexOf(id);
      return index === -1 ? recentIds.length : index;
    };
    return [
      { value: "", label: "All bosses" },
      ...Object.entries(bosses?.bosses || {})
        .map(([id, boss]) => bossOption(id, translate(boss.name), boss))
        .sort((a, b) => position(a.value) - position(b.value) || a.label.localeCompare(b.label)),
    ];
  }, [bosses, translate]);

  if (!bosses || !stageBosses) {
    return (
      <FilterSelect
        title="Boss"
        className="sc-boss-select"
        options={allOptions}
        value={bossId ?? ""}
        isSearchable
        onChange={(value) => onChange(value || undefined)}
      />
    );
  }

  return (
    <SegmentedSwitch
      className="sc-boss-switch"
      label="Boss"
      options={[
        { value: "", label: "All bosses" },
        ...stageBosses.flatMap((id) =>
          id
            ? [
                {
                  value: id,
                  label: (
                    <>
                      <BossIcon boss={bosses.bosses[id]} />
                      <span>{translate(bosses.bosses[id]?.name || id)}</span>
                    </>
                  ),
                },
              ]
            : [],
        ),
      ]}
      value={bossId ?? ""}
      onChange={(value) => onChange(value || undefined)}
    />
  );
};

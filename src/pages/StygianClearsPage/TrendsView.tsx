import { CharacterName, StatsNote, StatsState } from "./StatsParts";
import {
  RATE_FIELDS,
  RATE_LABELS,
  StatsFilters,
  formatRate,
  plural,
  statsFiltersToApiParams,
} from "./statsFilters";
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TrendsCharacter, TrendsResponse } from "./statsTypes";

import { CharacterSearch } from "./ClearsFiltersBar";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { MiniCharacter } from "../StygianHistoryPage/StygianHistoryParts";
import { components } from "react-select";
import { cssJoin } from "../../utils/helpers";
import { faChevronUp } from "@fortawesome/free-solid-svg-icons";
import { getTravelerElement } from "../StygianHistoryPage/stygianHistoryUtils";
import { useStygianStats } from "./useStygianStats";
import { useStygianTranslate } from "../StygianHistoryPage/useStygianTranslate";

const UsageChart = lazy(() => import("./UsageChart").then((m) => ({ default: m.UsageChart })));

// Lines of the chart and backgrounds of the chips: dark enough for white text (4:1),
// light enough for a line on the chart's background (3:1).
// Neighbors are checked for color blindness in this order
const SERIES_COLORS = [
  "#0d79db",
  "#e94203",
  "#008e86",
  "#ae6d02",
  "#e9249c",
  "#118e13",
  "#9f48fb",
  "#bc607b",
];
const DEFAULT_SERIES = 5;
// the characters used the most lately come first
const RECENT_CYCLES = 3;

const recentRuns = (character: TrendsCharacter) =>
  character.runs.slice(-RECENT_CYCLES).reduce((sum, runs) => sum + runs, 0);

export const TrendsView: React.FC<{ filters: StatsFilters }> = ({ filters }) => {
  const { rate } = filters;
  const rateField = RATE_FIELDS[rate];
  const { translate, characterName } = useStygianTranslate();
  const { scheduleId, ...params } = statsFiltersToApiParams(filters);
  const { response, isLoading, isError } = useStygianStats<TrendsResponse>("stats/trends", params);
  const data = response?.data;

  const characters = useMemo(
    () =>
      [...(data?.characters || [])].sort(
        (a, b) => recentRuns(b) - recentRuns(a) || b.totalRuns - a.totalRuns,
      ),
    [data],
  );

  // A place per color, so that a character keeps its own while others are removed.
  // undefined until the first change: the most used characters
  const [picked, setPicked] = useState<(string | null)[]>();
  const slots = useMemo(() => {
    const keys =
      picked ?? characters.slice(0, DEFAULT_SERIES).map((c): string | null => c.characterKey);
    return SERIES_COLORS.map((color, i) => ({ color, key: keys[i] ?? null }));
  }, [picked, characters]);

  const colorOf = (key: string) => slots.find((slot) => slot.key === key)?.color;
  const isFull = slots.every((slot) => slot.key);

  const toggle = (key: string) => {
    const keys = slots.map((slot) => slot.key);
    const index = keys.indexOf(colorOf(key) ? key : null);
    if (index === -1) return;
    keys[index] = keys[index] ? null : key;
    setPicked(keys);
  };

  const byKey = useMemo(() => new Map(characters.map((c) => [c.characterKey, c])), [characters]);
  const nameOf = useCallback(
    (key: string) => {
      const character = byKey.get(key);
      const name = character ? characterName({ ...character, key }) : translate(key);
      const element = getTravelerElement({ key });
      return element ? `${name} (${translate(element)})` : name;
    },
    [byKey, characterName, translate],
  );
  const shown = useMemo(
    () =>
      slots.flatMap(({ key, color }) => {
        const character = key ? byKey.get(key) : undefined;
        return character ? [{ character, color }] : [];
      }),
    [slots, byKey],
  );

  const cycles = data?.cycles || [];

  // The rows by their rate in a cycle, undefined: the most used lately first.
  // The chart's default characters don't depend on it
  const [sort, setSort] = useState<{ scheduleId: number; order: 1 | -1 }>();
  const sortIndex = cycles.findIndex((c) => c.scheduleId === sort?.scheduleId);
  const rows = useMemo(() => {
    if (!sort || sortIndex === -1) return characters;
    return [...characters].sort((a, b) => {
      const rateA = a[rateField][sortIndex];
      const rateB = b[rateField][sortIndex];
      // empty cells stay at the bottom in both directions
      if (rateA === null || rateB === null) return Number(rateA === null) - Number(rateB === null);
      return (rateA - rateB) * sort.order;
    });
  }, [characters, rateField, sort, sortIndex]);
  const sortBy = (scheduleId: number) =>
    setSort((prev) => ({
      scheduleId,
      order: prev?.scheduleId === scheduleId && prev.order === -1 ? 1 : -1,
    }));

  const chartCycles = useMemo(() => (data?.cycles || []).map((c) => c.version || "?"), [data]);
  const series = useMemo(
    () =>
      shown.map(({ character, color }) => ({
        key: character.characterKey,
        name: nameOf(character.characterKey),
        color,
        rates: character[rateField],
      })),
    [shown, nameOf, rateField],
  );

  // The character whose chip or row is pointed at or has keyboard focus, in the chart or not:
  // a row that gets added stands out right away
  const [active, setActive] = useState<string>();
  const highlighted = shown.some(({ character }) => character.characterKey === active)
    ? active
    : undefined;
  const highlightProps = (key: string) => ({
    // a tap has no "leave", the other lines would stay faded
    onPointerEnter: (e: React.PointerEvent) => e.pointerType !== "touch" && setActive(key),
    onPointerLeave: () => setActive(undefined),
    onFocus: (e: React.FocusEvent) => e.target.matches(":focus-visible") && setActive(key),
    onBlur: () => setActive(undefined),
  });

  // the newest cycles are on the right
  const tableRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tableRef.current) tableRef.current.scrollLeft = tableRef.current.scrollWidth;
  }, [cycles.length]);

  return (
    <StatsState
      isLoading={isLoading}
      isError={isError}
      isEmpty={!characters.length}
      hasData={!!data}
    >
      <StatsNote sample={{ runs: cycles.reduce((sum, c) => sum + c.runs, 0) }} />

      <div className="sc-chart-panel">
        <div className="sc-series">
          {shown.map(({ character, color }) => (
            <span
              key={character.characterKey}
              className="sc-series-chip"
              style={{ background: color }}
              {...highlightProps(character.characterKey)}
            >
              <MiniCharacter character={{ ...character, key: character.characterKey }} size={18} />
              <span className="sc-chip-name">{nameOf(character.characterKey)}</span>
              <button
                title="Remove from the chart"
                aria-label={`Remove ${nameOf(character.characterKey)} from the chart`}
                onClick={() => {
                  toggle(character.characterKey);
                  setActive(undefined); // the chip is gone before the pointer leaves it
                }}
              >
                <components.CrossIcon size={14} />
              </button>
            </span>
          ))}
          <CharacterSearch
            max={SERIES_COLORS.length}
            characterKeys={characters.map((c) => c.characterKey)}
            nameOf={nameOf}
            iconOf={(key) => byKey.get(key)?.icon}
            exclude={shown.map(({ character }) => character.characterKey)}
            disabled={isFull}
            onAdd={toggle}
          />
        </div>

        <div className="sc-chart">
          <Suspense fallback={null}>
            <UsageChart
              label={`${RATE_LABELS[rate]} of the chosen characters in each cycle, the values are in the table below`}
              cycles={chartCycles}
              series={series}
              highlighted={highlighted}
            />
          </Suspense>
        </div>
      </div>

      <div className="sh-table-wrap" ref={tableRef}>
        <table className="sc-trends-table">
          <thead>
            <tr>
              <th className="corner">
                <button title="Reset sorting" onClick={() => setSort(undefined)}>
                  {RATE_LABELS[rate]}
                </button>
              </th>
              {cycles.map((c) => {
                const runs = rate === "use" ? c.ownershipRuns : c.runs;
                const order = c.scheduleId === sort?.scheduleId ? sort.order : undefined;
                return (
                  <th
                    key={c.scheduleId}
                    className={cssJoin([order ? "sorted" : ""])}
                    aria-sort={order && (order === -1 ? "descending" : "ascending")}
                  >
                    <button onClick={() => sortBy(c.scheduleId)}>
                      <span className="version">
                        {c.version || "?"}
                        {order && (
                          <FontAwesomeIcon
                            className={cssJoin(["sort-icon", order === -1 ? "descending" : ""])}
                            icon={faChevronUp}
                          />
                        )}
                      </span>
                      <small>{plural(runs, "run")}</small>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const color = colorOf(c.characterKey);
              return (
                <tr key={c.characterKey} {...highlightProps(c.characterKey)}>
                  <th className="name" scope="row">
                    <button
                      aria-pressed={!!color}
                      disabled={!color && isFull}
                      style={{ color: color }}
                      title={
                        color
                          ? "Remove from the chart"
                          : isFull
                            ? `The chart fits up to ${SERIES_COLORS.length} characters`
                            : "Add to the chart"
                      }
                      onClick={() => toggle(c.characterKey)}
                    >
                      <i style={{ background: color }} />
                      <CharacterName character={c} />
                    </button>
                  </th>
                  {c[rateField].map((value, i) => (
                    <td
                      key={cycles[i].scheduleId}
                      className={cssJoin([value ? "filled" : "empty"])}
                      style={{ "--rate": value ?? 0 } as React.CSSProperties}
                      title={
                        value === null && rate === "appearance"
                          ? "Not released yet"
                          : value === null
                            ? "No known owners"
                            : `Used in ${plural(c.runs[i], "run")}`
                      }
                    >
                      {value === null ? "" : formatRate(value, 0)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </StatsState>
  );
};

import {
  BATTLEFIELD_COLORS,
  BATTLE_TIME_LIMIT,
  CharacterUsage,
  DIFFICULTY_NAMES,
  PairsData,
  chronological,
  getCharacterUsage,
  getPairs,
  getPlayerCharacters,
  getRematches,
  getSeasonMonth,
  getVersion,
  pairKey,
} from "./stygianHistoryUtils";
import {
  BossIcon,
  DifficultyBadge,
  MiniCharacter,
  StygianModal,
  useStygianTranslate,
} from "./StygianHistoryParts";
import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { StygianBattle, StygianBossesData, StygianRun } from "./types";
import {
  applyModalBodyStyle,
  getRelativeCoords,
  splitStygianEnemyName,
} from "../../utils/helpers";

import { cssJoin } from "../../utils/helpers";

type StatsViewProps = {
  runs: StygianRun[]; // solo runs
  bosses?: StygianBossesData;
  onGoToRun: (run: StygianRun) => void;
};

const seasonLabel = (bosses: StygianBossesData | undefined, run: StygianRun) => {
  const version = getVersion(bosses, run);
  // return `${getSeasonMonth(bosses, run)}${version ? ` · ${version}` : ""}`;
  return `${version}${version ? ` · ${getSeasonMonth(bosses, run)}` : ""}`;
};

const TeamMinis: React.FC<{ battle: StygianBattle }> = ({ battle }) => (
  <span className="sh-mini-team">
    {getPlayerCharacters(battle).map((c) => (
      <MiniCharacter key={c.key} character={c} size={28} />
    ))}
  </span>
);

const ModalBossIcon: React.FC<{ battle: StygianBattle }> = ({ battle }) => {
  const { bossName } = useStygianTranslate();
  return battle.boss ? (
    <span className="sh-uses-boss" title={bossName(battle) || undefined}>
      <BossIcon boss={battle.boss} />
    </span>
  ) : null;
};

// ------------------------------------------------------------------
// Tier list: in how many rotations each character was used
// ------------------------------------------------------------------

// Bottom (1 rotation) -> top (most rotations): muted grays warming up
// through cool blues and violets into pink, orange and bright gold.
const TIER_COLOR_STOPS: [number, number, number][] = [
  [0xc8, 0xc8, 0xc8], // gray
  [0xb4, 0xbe, 0xcc], // blue-gray
  [0x8f, 0xc4, 0xf2], // sky blue
  [0xa8, 0x9c, 0xff], // periwinkle
  [0xd8, 0x8c, 0xf8], // violet
  [0xff, 0x8a, 0xc8], // pink
  [0xff, 0xa8, 0x70], // orange
  [0xff, 0xd8, 0x4a], // gold
];

const getTierColor = (n: number, max: number) => {
  const t = max > 1 ? (n - 1) / (max - 1) : 1;
  const pos = t * (TIER_COLOR_STOPS.length - 1);
  const i = Math.min(Math.floor(pos), TIER_COLOR_STOPS.length - 2);
  const f = pos - i;
  const [a, b] = [TIER_COLOR_STOPS[i], TIER_COLOR_STOPS[i + 1]];
  const mix = (k: number) => Math.round(a[k] + (b[k] - a[k]) * f);
  const base = `rgb(${mix(0)}, ${mix(1)}, ${mix(2)})`;
  // a soft sheen that grows stronger toward the top tiers
  const sheen = `rgba(255, 255, 255, ${(0.55 * t).toFixed(2)})`;
  return `linear-gradient(135deg, ${sheen} 0%, transparent 55%), ${base}`;
};

// the scaled list never gets smaller than this (unless it's smaller at full size)
const TIER_MIN_WIDTH = 500;
const TIER_MIN_HEIGHT = 450;

// The tier list can be scaled down with a drag handle pinned to its
// bottom-right corner. The list always keeps its full-size layout (pinned to
// the page width) and is only scaled visually with `transform: scale()`, so it
// shrinks like an image, keeping its aspect ratio. The wrapper's height
// follows the scaled list, so nothing below is left with a gap.
const useFitTierTiles = (deps: unknown[]) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef(1);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const content = contentRef.current;
    const handle = handleRef.current;
    const parent = box?.parentElement;
    if (!box || !content || !handle || !parent) return;

    let fullWidth = 0;
    let fullHeight = 0;
    let minScale = 1;

    const apply = () => {
      const s = Math.max(minScale, Math.min(1, scaleRef.current));
      scaleRef.current = s;
      content.style.transform = s < 1 ? `scale(${s})` : "";
      box.style.height = `${fullHeight * s}px`;
      handle.style.left = `${fullWidth * s}px`;
      handle.style.top = `${fullHeight * s}px`;
    };

    // full-size layout: as wide as the page allows
    const layout = () => {
      const style = getComputedStyle(parent);
      fullWidth =
        parent.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      content.style.width = `${fullWidth}px`;
      fullHeight = content.offsetHeight;
      minScale = Math.min(
        1,
        Math.max(TIER_MIN_WIDTH / fullWidth, TIER_MIN_HEIGHT / fullHeight)
      );
      apply();
    };

    layout();

    // dragging the handle: project the pointer onto the list's diagonal, so
    // the corner follows the pointer as closely as the aspect ratio allows
    const onPointerDown = (event: PointerEvent) => {
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      document.body.classList.add("sh-tier-resizing");
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!handle.hasPointerCapture(event.pointerId)) return;
      const rect = box.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      scaleRef.current =
        (x * fullWidth + y * fullHeight) /
        (fullWidth * fullWidth + fullHeight * fullHeight);
      apply();
    };
    const onPointerUp = (event: PointerEvent) => {
      if (handle.hasPointerCapture(event.pointerId)) {
        handle.releasePointerCapture(event.pointerId);
      }
      document.body.classList.remove("sh-tier-resizing");
    };
    handle.addEventListener("pointerdown", onPointerDown);
    handle.addEventListener("pointermove", onPointerMove);
    handle.addEventListener("pointerup", onPointerUp);
    handle.addEventListener("pointercancel", onPointerUp);

    // re-layout when the page width changes (deferred a frame to avoid
    // ResizeObserver loops, since the layout changes the parent's height)
    let frame = 0;
    let lastParentWidth = parent.clientWidth;
    const parentObserver = new ResizeObserver(() => {
      if (parent.clientWidth === lastParentWidth) return;
      lastParentWidth = parent.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(layout);
    });
    parentObserver.observe(parent);

    return () => {
      parentObserver.disconnect();
      cancelAnimationFrame(frame);
      handle.removeEventListener("pointerdown", onPointerDown);
      handle.removeEventListener("pointermove", onPointerMove);
      handle.removeEventListener("pointerup", onPointerUp);
      handle.removeEventListener("pointercancel", onPointerUp);
      document.body.classList.remove("sh-tier-resizing");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { boxRef, contentRef, handleRef };
};

export const TierView: React.FC<StatsViewProps> = ({ runs, bosses, onGoToRun }) => {
  const [opened, setOpened] = useState<CharacterUsage>();
  const { characterName, bossName: getBossName } = useStygianTranslate();
  // difficulties toggled off; anything not listed here is included, so
  // difficulties that show up later (new upload) default to "on"
  const [hiddenDifficulties, setHiddenDifficulties] = useState<Set<number>>(
    () => new Set()
  );
  const difficultyCounts = useMemo(() => {
    const counts = new Map<number, number>();
    runs.forEach((r) => counts.set(r.difficulty, (counts.get(r.difficulty) || 0) + 1));
    return counts;
  }, [runs]);
  const filteredRuns = useMemo(
    () => runs.filter((r) => !hiddenDifficulties.has(r.difficulty)),
    [runs, hiddenDifficulties]
  );
  const toggleDifficulty = (difficulty: number) =>
    setHiddenDifficulties((prev) => {
      const next = new Set(prev);
      if (next.has(difficulty)) next.delete(difficulty);
      else next.add(difficulty);
      return next;
    });

  const usage = useMemo(
    () => Object.values(getCharacterUsage(filteredRuns)),
    [filteredRuns]
  );
  const { boxRef, contentRef, handleRef } = useFitTierTiles([usage]);

  const max = Math.max(0, ...usage.map((u) => u.seasons.size));
  const latest = (u: CharacterUsage) =>
    Math.max(...Array.from(u.seasons.keys()));

  const tiers = [];
  for (let n = max; n >= 1; n--) {
    const items = usage
      .filter((u) => u.seasons.size === n)
      .sort(
        (a, b) =>
          (b.character.rarity || 0) - (a.character.rarity || 0) ||
          latest(b) - latest(a) ||
          a.character.key.localeCompare(b.character.key)
      );
    tiers.push({ n, items });
  }

  return (
    <>
      <div className="sh-view-header">
        <span>Tier List · cycles used (solo)</span>
        <span>{filteredRuns.length} cycles</span>
      </div>
      <p className="sh-note">
        Each character counts once per cycle, whichever battlefield they were on.
        Click a character to see which cycles.
      </p>
      <div className="sh-chips sh-difficulty-chips">
        Difficulties:
        {[6, 5, 4, 3, 2, 1].map((d) => {
          const count = difficultyCounts.get(d) || 0;
          const available = count > 0;
          return (
            <button
              key={d}
              className={cssJoin([
                available && !hiddenDifficulties.has(d) ? "active" : "",
              ])}
              disabled={!available}
              title={available ? undefined : "No records at this difficulty"}
              onClick={() => toggleDifficulty(d)}
            >
              <DifficultyBadge difficulty={d} />
              {DIFFICULTY_NAMES[d]} {count > 0 ? `(${count})` : ""}
            </button>
          );
        })}
      </div>
      <div className="sh-tier" ref={boxRef}>
        <div className="sh-tier-content" ref={contentRef}>
        {tiers.map(({ n, items }) => (
          <div className="sh-tier-row" key={n}>
            <div
              className="sh-tier-label"
              style={{ background: getTierColor(n, max) }}
            >
              {n}
            </div>
            <div className="sh-tier-items">
              {items.map((u) => (
                <button
                  key={u.character.key}
                  className="sh-tier-tile"
                  title={`${characterName(u.character)} · ${n} rotation${n > 1 ? "s" : ""}`}
                  onClick={(event) => {
                    setOpened(u);
                    const offsets = getRelativeCoords(event);
                    applyModalBodyStyle(offsets);
                  }}
                >
                  <MiniCharacter character={u.character} />
                </button>
              ))}
            </div>
          </div>
        ))}
        {!tiers.length && (
          <p className="sh-muted sh-empty">
            {runs.length ? "No solo records for selected difficulties." : "No solo records."}
          </p>
        )}
        </div>
        <div
          className="sh-tier-handle"
          ref={handleRef}
          title="Drag to resize"
        />
      </div>

      {opened && (
        <StygianModal
          onClose={() => setOpened(undefined)}
          title={
            <span className="sh-modal-title">
              <MiniCharacter character={opened.character} size={44} />
              <span>
                {characterName(opened.character)}
                <span className="sh-muted sh-modal-subtitle">
                  Used in {opened.seasons.size} of {runs.length} solo rotations
                </span>
              </span>
            </span>
          }
        >
          <ul className="sh-uses">
            {Array.from(opened.seasons.values())
              .sort((a, b) => b.run.scheduleId - a.run.scheduleId)
              .flatMap(({ run, battlefields }) =>
                battlefields
                  .map((bf) => run.battles.find((b) => b.battlefield === bf))
                  .filter((b): b is StygianBattle => !!b)
                  .map((battle) => ({ run, battle }))
              )
              .map(({ run, battle }) => {
                const bossName = getBossName(battle);
                return (
                  <li
                    key={`${run.scheduleId}-${battle.battlefield}`}
                    className="clickable"
                    onClick={() => {
                      setOpened(undefined);
                      onGoToRun(run);
                    }}
                  >
                    <span className="sh-uses-main">
                      <DifficultyBadge
                        difficulty={run.difficulty}
                        totalTime={run.totalTime}
                      />
                      <ModalBossIcon battle={battle} />
                      <span>
                        {seasonLabel(bosses, run)} · {battle.battleTime}s
                        <span className="sh-muted sh-block">
                          {/* {translate("Battlefield")} {battle.battlefield} */}
                          {/* {bossName ? ` · ${bossName}` : ""} */}
                          {bossName ? `${bossName}` : ""}
                        </span>
                      </span>
                    </span>
                    <TeamMinis battle={battle} />
                  </li>
                );
              })}
          </ul>
        </StygianModal>
      )}
    </>
  );
};

// ------------------------------------------------------------------
// Rematches: same boss, same difficulty, different rotation
// ------------------------------------------------------------------

export const RematchView: React.FC<StatsViewProps> = ({ runs, bosses, onGoToRun }) => {
  const groups = useMemo(() => getRematches(runs), [runs]);
  const { translate, language } = useStygianTranslate();

  let faster = 0;
  let slower = 0;
  for (const group of groups) {
    const first = group.fights[0].battle.battleTime;
    const last = group.fights[group.fights.length - 1].battle.battleTime;
    if (last < first) faster++;
    else if (last > first) slower++;
  }

  return (
    <>
      <div className="sh-view-header">
        <span>Rematches · same boss, different version (solo)</span>
        <span>{groups.length} bosses</span>
      </div>
      <p className="sh-note">
        {faster} faster on the latest attempt than the first, {slower} slower. Bars are
        battle time out of the {BATTLE_TIME_LIMIT}s limit; gold is the best attempt.
        Change is against the previous attempt. Click a row to open that cycle.
      </p>
      <div className="sh-rematches">
        {groups.map((group) => {
          const times = group.fights.map((f) => f.battle.battleTime);
          const best = Math.min(...times);
          const diff = times[times.length - 1] - times[0];
          // "Boss: Epithet" -> name on top, epithet below, as in the stygian tables
          const [baseName, nameCont] = splitStygianEnemyName(
            translate(group.boss.levelName || group.boss.name),
            language
          );

          return (
            <section className="sh-rematch" key={`${group.bossId}:${group.difficulty}`}>
              <header>
                <div className="sh-boss small">
                  <BossIcon boss={group.boss} />
                </div>
                <h4>
                  <b>{baseName}</b>
                  {nameCont && <span className="sh-boss-subname">{nameCont}</span>}
                </h4>
                <div className="sh-rematch-summary">
                  <DifficultyBadge difficulty={group.difficulty} />
                  <br />
                  {group.fights.length} attempts
                  <br />
                  {diff === 0 ? "same time" : `${diff < 0 ? "" : "+"}${diff}s first → latest`}
                </div>
              </header>
              {group.fights.map(({ run, battle }, i) => {
                const prev = i > 0 ? group.fights[i - 1].battle.battleTime : null;
                const delta = prev === null ? null : battle.battleTime - prev;
                const deltaClass =
                  delta === null || delta === 0 ? "eq" : delta < 0 ? "up" : "dn";

                return (
                  <div
                    className="sh-rematch-row clickable"
                    key={`${run.scheduleId}-${battle.battlefield}`}
                    onClick={() => onGoToRun(run)}
                  >
                    <div className="sh-when">
                      <b>v{getVersion(bosses, run) || "?"}</b>
                      {getSeasonMonth(bosses, run)} · BF{battle.battlefield}
                    </div>
                    <div>
                      <div className="sh-bar">
                        <i
                          className={battle.battleTime === best ? "best" : ""}
                          style={{
                            width: `${Math.min(100, (battle.battleTime / BATTLE_TIME_LIMIT) * 100)}%`,
                          }}
                        />
                        <span>{battle.battleTime}s</span>
                      </div>
                      <TeamMinis battle={battle} />
                    </div>
                    <div className={`sh-delta ${deltaClass}`}>
                      {delta === null
                        ? "first"
                        : delta === 0
                        ? "±0s"
                        : `${delta < 0 ? "−" : "+"}${Math.abs(delta)}s`}
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
        {!groups.length && (
          <p className="sh-muted sh-empty">No boss appears in more than one rotation yet.</p>
        )}
      </div>
    </>
  );
};

// ------------------------------------------------------------------
// Heatmap: characters x rotations, cell = battlefield
// ------------------------------------------------------------------

export const HeatmapView: React.FC<StatsViewProps> = ({ runs, bosses, onGoToRun }) => {
  const seasons = useMemo(() => chronological(runs), [runs]);
  const { translate, characterName, bossName: getBossName } = useStygianTranslate();

  const rows = useMemo(() => {
    const byKey: Record<
      string,
      {
        character: StygianBattle["teams"][number]["characters"][number];
        cells: Record<number, { battle: StygianBattle; isTop: boolean }>;
        count: number;
      }
    > = {};

    seasons.forEach((run, si) => {
      for (const battle of run.battles) {
        const top = [battle.strongestSingleStrike?.character, battle.highestTotalDamage?.character];
        for (const character of getPlayerCharacters(battle)) {
          if (!byKey[character.key]) byKey[character.key] = { character, cells: {}, count: 0 };
          const row = byKey[character.key];
          if (!row.cells[si]) row.count++;
          row.cells[si] = { battle, isTop: top.includes(character.key) };
        }
      }
    });

    const lastSeason = (cells: Record<number, unknown>) =>
      Math.max(...Object.keys(cells).map(Number));

    return Object.values(byKey).sort(
      (a, b) =>
        b.count - a.count ||
        lastSeason(b.cells) - lastSeason(a.cells) ||
        a.character.key.localeCompare(b.character.key)
    );
  }, [seasons]);

  return (
    <>
      <div className="sh-view-header">
        <span>Heatmap · characters by rotation (solo)</span>
        <span>
          {rows.length} characters · {seasons.length} cycles
        </span>
      </div>
      <div className="sh-legend">
        {[1, 2, 3].map((bf) => (
          <span key={bf}>
            <i style={{ background: BATTLEFIELD_COLORS[bf] }} />
            {translate("Battlefield")} {bf}
          </span>
        ))}
        <span>Icon: the boss they fought</span>
        <span>★ strongest strike or highest total damage in that battle</span>
        <span>Click a cell to open that rotation.</span>
      </div>
      <div className="sh-table-wrap">
        <table className="sh-heatmap">
          <thead>
            <tr>
              <th className="corner" />
              {seasons.map((run) => (
                <th key={run.scheduleId}>
                  v{getVersion(bosses, run) || "?"}
                  <small>{getSeasonMonth(bosses, run)}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.character.key}>
                <td className="name">
                  <div>
                    <MiniCharacter character={row.character} size={30} />
                    {characterName(row.character)}
                    <em>{row.count}</em>
                  </div>
                </td>
                {seasons.map((run, si) => {
                  const cell = row.cells[si];
                  if (!cell) return <td key={si} className="cell empty" />;
                  const { battle, isTop } = cell;
                  const bossName = getBossName(battle);
                  return (
                    <td
                      key={si}
                      className="cell filled"
                      style={{ background: BATTLEFIELD_COLORS[battle.battlefield] || "#999" }}
                      title={`${characterName(row.character)} · v${getVersion(bosses, run) || "?"} · ${translate("Battlefield")} ${battle.battlefield}${bossName ? ` · ${bossName}` : ""}`}
                      onClick={() => onGoToRun(run)}
                    >
                      <div className="sh-cell-boss">
                        {battle.boss ? <BossIcon boss={battle.boss} /> : battle.battlefield}
                      </div>
                      {isTop && <sup>★</sup>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

// ------------------------------------------------------------------
// Pairs: in how many rotations two characters shared a team
// ------------------------------------------------------------------

export const PairsView: React.FC<StatsViewProps> = ({ runs, bosses, onGoToRun }) => {
  const [minUses, setMinUses] = useState(2);
  const [openedPair, setOpenedPair] = useState<string>();
  const { characterName, bossName: getBossName } = useStygianTranslate();
  const data: PairsData = useMemo(() => getPairs(runs), [runs]);
  const { used, pairs } = data;
  const characterOf = (key: string) => used[key]?.character ?? { key };
  const nameOf = (key: string) => characterName(characterOf(key));

  const characters = Object.values(used)
    .filter((u) => u.count >= minUses)
    .sort((a, b) => b.count - a.count || a.character.key.localeCompare(b.character.key));
  const max = Math.max(1, ...Object.values(pairs).map((p) => p.length));
  const top = Object.entries(pairs)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .slice(0, 12);

  const cell = (a: (typeof characters)[number], b: (typeof characters)[number]) => {
    if (a.character.key === b.character.key) {
      return (
        <td key={b.character.key} className="pair self" title={`${nameOf(a.character.key)}: ${a.count} cycles`}>
          {a.count}
        </td>
      );
    }
    const key = pairKey(a.character.key, b.character.key);
    const n = pairs[key]?.length || 0;
    if (!n) return <td key={b.character.key} className="pair" />;

    const k = n / max;
    const background = `rgba(${Math.round(66 + 189 * k)},${Math.round(106 + 105 * k)},${Math.round(116 - 39 * k)},${0.35 + 0.65 * k})`;
    return (
      <td
        key={b.character.key}
        className="pair filled"
        style={{ background, color: k > 0.5 ? "#101414" : "#fff" }}
        title={`${nameOf(a.character.key)} + ${nameOf(b.character.key)}: ${n} rotation${n > 1 ? "s" : ""} together`}
        onClick={(event) => {
          setOpenedPair(key);
          const offsets = getRelativeCoords(event);
          applyModalBodyStyle(offsets);
        }}
      >
        {n}
      </td>
    );
  };

  const opened = openedPair ? openedPair.split("|") : null;
  const openedFights = openedPair ? pairs[openedPair] || [] : [];

  return (
    <>
      <div className="sh-view-header">
        <span>Pairs · cycles two characters shared a team (solo)</span>
        <span>{characters.length} characters</span>
      </div>
      {top.length > 0 && (
        <aside className="sh-top-pairs">
          <h4>Most common pairs</h4>
          <div className="sh-top-pairs-grid">
            {top.map(([key, fights]) => {
              const [a, b] = key.split("|");
              return (
                <button
                  key={key}
                  onClick={(event) => {
                    setOpenedPair(key);
                    const offsets = getRelativeCoords(event);
                    applyModalBodyStyle(offsets);
                  }}
                >
                  <span className="sh-two">
                    <MiniCharacter character={characterOf(a)} size={30} />
                    <MiniCharacter character={characterOf(b)} size={30} />
                  </span>
                  <span>
                    {nameOf(a)} + {nameOf(b)}
                  </span>
                  <b>{fights.length}</b>
                </button>
              );
            })}
          </div>
        </aside>
      )}
      <div className="sh-chips">
        Show characters used in at least
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            className={cssJoin([n === minUses ? "active" : ""])}
            onClick={() => setMinUses(n)}
          >
            {n}
          </button>
        ))}
        rotation(s). The diagonal is each character's own total. Click a cell to see
        those cycles.
      </div>
      <div className="sh-table-wrap">
        <table className="sh-pairs">
          <thead>
            <tr>
              <th className="corner" />
              {characters.map((u) => (
                <th key={u.character.key} title={nameOf(u.character.key)}>
                  <MiniCharacter character={u.character} size={32} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {characters.map((a) => (
              <tr key={a.character.key}>
                <td className="name">
                  <div>
                    <MiniCharacter character={a.character} size={28} />
                    {nameOf(a.character.key)}
                  </div>
                </td>
                {characters.map((b) => cell(a, b))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {opened && (
        <StygianModal
          onClose={() => setOpenedPair(undefined)}
          title={
            <span className="sh-modal-title">
              {opened.map((key) => (
                <MiniCharacter key={key} character={characterOf(key)} size={44} />
              ))}
              <span>
                {nameOf(opened[0])} + {nameOf(opened[1])}
                <span className="sh-muted sh-modal-subtitle">
                  Same team in {openedFights.length} solo rotation
                  {openedFights.length > 1 ? "s" : ""}
                </span>
              </span>
            </span>
          }
        >
          <ul className="sh-uses">
            {[...openedFights].reverse().map(({ run, battle }) => {
              const bossName = getBossName(battle);
              return (
                <li
                  key={`${run.scheduleId}-${battle.battlefield}`}
                  className="clickable"
                  onClick={() => {
                    setOpenedPair(undefined);
                    onGoToRun(run);
                  }}
                >
                  <span className="sh-uses-main">
                    <DifficultyBadge
                      difficulty={run.difficulty}
                      totalTime={run.totalTime}
                    />
                    <ModalBossIcon battle={battle} />
                    <span>
                      {seasonLabel(bosses, run)} · {battle.battleTime}s
                      {bossName && <span className="sh-muted sh-block">{bossName}</span>}
                    </span>
                  </span>
                  <TeamMinis battle={battle} />
                </li>
              );
            })}
          </ul>
        </StygianModal>
      )}
    </>
  );
};

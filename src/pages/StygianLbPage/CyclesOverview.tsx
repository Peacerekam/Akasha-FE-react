import { ClearTimes, CyclesTable } from "../StygianClearsPage/DistributionParts";
import React, { useMemo, useState } from "react";

import { DIRE } from "../StygianClearsPage/distribution";
import { DistributionCycle } from "../StygianClearsPage/statsTypes";
import { Spinner } from "../../components";
import { useDistribution } from "../StygianClearsPage/useDistribution";
import { useNavigate } from "react-router-dom";
import { useOwnClears } from "../StygianClearsPage/useOwnClears";

const getCycleLink = ({ version }: { version: string }) =>
  `/leaderboards/stygian/${version.replace(".", "_")}`;

// a leaderboard without entries yet, or newer than the cached statistics
const toEmptyCycle = (version: string, index: number): DistributionCycle => ({
  scheduleId: -index - 1, // not known here, only has to be unique
  version,
  start: null,
  profiles: 0,
  difficulties: [6, 5, 4, 3, 2, 1].map((difficulty) => ({
    difficulty,
    profiles: 0,
    medianTime: null,
    top10Time: null,
    bins: [],
  })),
});

type CyclesOverviewProps = {
  version?: string; // "5.8", of the leaderboard
  versions: string[]; // of all leaderboards, oldest first
  help: React.ReactNode;
  fallback: React.ReactNode; // plain links to the leaderboards, if the statistics can't be loaded
};

// The clear times of the current cycle next to the help text. Below them the leaderboards of all
// cycles, with the share of each difficulty: a click on a cycle goes to its leaderboard.
export const CyclesOverview: React.FC<CyclesOverviewProps> = ({
  version,
  versions,
  help,
  fallback,
}) => {
  const navigate = useNavigate();
  const { data, isError } = useDistribution();
  const ownClears = useOwnClears();
  const [picked, setPicked] = useState<number>();

  const cycles = useMemo(
    () =>
      versions.map(
        (v, i) => data?.cycles.find((cycle) => cycle.version === v) ?? toEmptyCycle(v, i),
      ),
    [versions, data],
  );
  const cycle = cycles.find((c) => c.version === version);

  if (isError) {
    return (
      <div
        className="relative block-highlight highlight-tile-container flex alternate-sizing"
        style={{ flexWrap: "wrap" }}
      >
        {help}
        {fallback}
      </div>
    );
  }

  // where the user is, until they pick another one
  const ownDifficulty = ownClears.find(
    (c) => c.isBound && c.scheduleId === cycle?.scheduleId,
  )?.difficulty;
  const difficulty = picked ?? ownDifficulty ?? DIRE;

  return (
    <div className="stygian-history-page stygian-clears-page stygian-cycles-overview">
      <div className="cycle-times">
        <div className="relative block-highlight">{help}</div>
        <div className="relative block-highlight">
          {data && cycle && (
            <ClearTimes
              cycle={cycle}
              difficulty={difficulty}
              ownClears={ownClears}
              binSize={data.binSize}
            />
          )}
        </div>
      </div>
      <div className="relative block-highlight cycles-navigation">
        {data && cycle ? (
          <CyclesTable
            cycles={cycles}
            cycle={cycle}
            difficulty={difficulty}
            ownClears={ownClears}
            getCycleLink={getCycleLink}
            onSelect={(nextDifficulty, scheduleId) => {
              setPicked(nextDifficulty);
              const next = cycles.find((c) => c.scheduleId === scheduleId);
              if (next && next !== cycle) navigate(getCycleLink(next));
            }}
          />
        ) : (
          <Spinner />
        )}
      </div>
    </div>
  );
};

import "../../pages/StygianHistoryPage/style.scss";
import "./style.scss";

import { OpenedCharacter, StygianRun } from "../../pages/StygianHistoryPage/types";
import { RankModeToggle, StygianRanksProvider } from "../../pages/StygianHistoryPage/stygianRanks";
import React, { useEffect, useState } from "react";

import { BattleSection } from "../../pages/StygianHistoryPage/RunsView";
import { CharacterBuildModal } from "../../pages/StygianHistoryPage/CharacterBuildModal";
import { DifficultyBadge } from "../../pages/StygianHistoryPage/StygianHistoryParts";
import { Link } from "react-router-dom";
import { Spinner } from "../Spinner";
import axios from "axios";
import { createPortal } from "react-dom";

type ExpandedRowStygianLbProps = {
  // a /api/leaderboards/stygian row
  row: {
    uid: string;
    stygianId?: number;
    hasDetails?: boolean;
    playerInfo?: { nickname?: string };
  };
};

// Expanded row of the Stygian leaderboard: the fights of the player's solo run
// of that rotation, if they uploaded it (hasDetails, set by the backend on upload).
export const ExpandedRowStygianLb: React.FC<ExpandedRowStygianLbProps> = ({ row }) => {
  // undefined = loading, null = nothing found
  const [run, setRun] = useState<StygianRun | null>();
  const [error, setError] = useState<string>();
  const [openedCharacter, setOpenedCharacter] = useState<OpenedCharacter>();

  const canFetch = !!row.hasDetails && !!row.stygianId;

  useEffect(() => {
    if (!canFetch) return;
    setRun(undefined);
    setError(undefined);

    const controller = new AbortController();
    axios
      .get(`/api/stygianHistory/player/${encodeURIComponent(row.uid)}`, {
        params: { scheduleId: row.stygianId, mode: "solo" },
        signal: controller.signal,
      })
      .then((response) => {
        const { data, error } = response.data;
        if (error) setError(error);
        setRun(data?.solo?.[0] ?? null);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("Could not load the fights, try again later.");
      });
    return () => controller.abort();
  }, [canFetch, row.uid, row.stygianId]);

  const renderContent = () => {
    if (!canFetch) {
      return <p className="sh-empty">No fight details uploaded for this clear.</p>;
    }
    if (error) return <p className="sh-empty">{error}</p>;
    if (run === undefined) {
      return (
        <div className="sh-loading">
          <Spinner />
        </div>
      );
    }
    if (!run) {
      return <p className="sh-empty">No fight details uploaded for this clear.</p>;
    }

    return (
      <>
        <div className="sh-best">
          <span>Uploaded Record</span>
          <span className="sl-best-right">
            <span>
              <DifficultyBadge difficulty={run.difficulty} totalTime={run.totalTime} />{" "}
              {run.totalTime}s
            </span>
            <Link className="sl-history-link" to={`/stygian/u/${row.uid}?season=${run.scheduleId}`}>
              All records
            </Link>
          </span>
        </div>
        <StygianRanksProvider uid={row.uid} battles={run.battles}>
          {run.battles.map((battle) => (
            <BattleSection
              key={battle.battlefield}
              battle={battle}
              playerName={row.playerInfo?.nickname}
              onOpenCharacter={setOpenedCharacter}
            />
          ))}
        </StygianRanksProvider>
        <RankModeToggle />
      </>
    );
  };

  return (
    <div className="expanded-row stygian-history-page sl-expanded-fights">
      {renderContent()}
      {/* outside the table, a fixed modal in a table cell can end up clipped or offset */}
      {openedCharacter &&
        createPortal(
          <CharacterBuildModal
            character={openedCharacter.character}
            battleId={openedCharacter.battleId}
            uid={row.uid}
            onClose={() => setOpenedCharacter(undefined)}
          />,
          document.body,
        )}
    </div>
  );
};

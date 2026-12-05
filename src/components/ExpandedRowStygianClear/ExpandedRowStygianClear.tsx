import "../../pages/StygianHistoryPage/style.scss";

import { RankModeToggle, StygianRanksProvider } from "../../pages/StygianHistoryPage/stygianRanks";
import React, { useMemo, useState } from "react";
import { OpenedCharacter, StygianBattle } from "../../pages/StygianHistoryPage/types";

import { BattleSection } from "../../pages/StygianHistoryPage/RunsView";
import { CharacterBuildModal } from "../../pages/StygianHistoryPage/CharacterBuildModal";
import { createPortal } from "react-dom";

type ExpandedRowStygianClearProps = {
  row: StygianBattle & { playerUids?: number[] };
};

// Expanded row of a Stygian Onslaught clear (/api/stygianHistory/clears):
// the same battlefield view as the /stygian/u/:uid page.
export const ExpandedRowStygianClear: React.FC<ExpandedRowStygianClearProps> = ({ row }) => {
  const [openedCharacter, setOpenedCharacter] = useState<OpenedCharacter>();
  const uid = row.teams[0]?.uid ?? row.playerUids?.[0];
  const battles = useMemo(() => [row], [row]);

  return (
    <div className="expanded-row stygian-history-page sc-expanded-clear">
      {row.mode === "solo" && <RankModeToggle />}
      <StygianRanksProvider uid={uid} battles={battles}>
        <BattleSection battle={row} onOpenCharacter={setOpenedCharacter} />
      </StygianRanksProvider>
      {/* outside the table, a fixed modal in a table cell can end up clipped or offset */}
      {openedCharacter &&
        createPortal(
          <CharacterBuildModal
            character={openedCharacter.character}
            battleId={openedCharacter.battleId}
            uid={uid}
            onClose={() => setOpenedCharacter(undefined)}
          />,
          document.body
        )}
    </div>
  );
};

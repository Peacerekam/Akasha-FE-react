import "../../pages/StygianHistoryPage/style.scss";

import React, { useState } from "react";
import { StygianBattle, StygianCharacter } from "../../pages/StygianHistoryPage/types";

import { BattleSection } from "../../pages/StygianHistoryPage/RunsView";
import { CharacterBuildModal } from "../../pages/StygianHistoryPage/CharacterBuildModal";
import { createPortal } from "react-dom";

type ExpandedRowStygianClearProps = {
  row: StygianBattle;
};

// Expanded row of a Stygian Onslaught clear (/api/stygianHistory/clears):
// the same battlefield view as the /stygian/u/:uid page.
export const ExpandedRowStygianClear: React.FC<ExpandedRowStygianClearProps> = ({ row }) => {
  const [openedCharacter, setOpenedCharacter] = useState<StygianCharacter>();

  return (
    <div className="expanded-row stygian-history-page sc-expanded-clear">
      <BattleSection battle={row} onOpenCharacter={setOpenedCharacter} />
      {/* outside the table, a fixed modal in a table cell can end up clipped or offset */}
      {openedCharacter &&
        createPortal(
          <CharacterBuildModal
            character={openedCharacter}
            onClose={() => setOpenedCharacter(undefined)}
          />,
          document.body
        )}
    </div>
  );
};

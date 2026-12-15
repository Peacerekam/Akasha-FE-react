import React, { useContext } from "react";
import { getRainbowTextStyle, toShortThousands } from "../../utils/helpers";

import { BuildRanksContext } from "./BuildRanksContext";
import { SettingsContext } from "../../context/SettingsProvider/SettingsProvider";

// reads the ranks from context: CustomTable does not re-render cells when
// only the columns change
export const BuildRankCell: React.FC<{ md5: string; showTopPercent?: boolean }> = ({
  md5,
  showTopPercent,
}) => {
  const buildRanks = useContext(BuildRanksContext);
  const { getTopRanking } = useContext(SettingsContext);

  if (!buildRanks) {
    return <div className="build-rank-cell build-rank-placeholder">···</div>;
  }

  const rank = buildRanks[md5];
  if (!rank)
    return (
      <div
        className="build-rank-cell opacity-5"
        style={{ display: "inline-block", width: 34, textAlign: "right" }}
      >
        -
      </div>
    );

  const {
    ranking,
    outOf,
    name,
    // short,
    // variant
  } = rank;

  const _ranking = +(ranking + "").replace(/\D+/g, "");
  const displayRank = _ranking > 99_999 ? toShortThousands(_ranking) : ranking;
  // const shortName = variant?.displayName ? `${short} ${variant.displayName}` : short;

  const topPercentInteger = Math.min(100, Math.ceil((_ranking / outOf) * 100));
  let rankColor = "gray";

  // if (_cv >= 300) return "rainbow";
  // if (_cv >= 260) return "cyan";
  // if (_cv >= 240) return "rgb(255, 217, 0)";
  // if (_cv >= 220) return "orange";
  // if (_cv >= 200) return "rgb(194, 102, 255)";
  // if (_cv >= 180) return "rgb(102, 163, 255)";

  let style = {
    color: "white",
  } as React.CSSProperties;

  if (_ranking === 1 && topPercentInteger === 1) {
    style = getRainbowTextStyle();
  } else if (topPercentInteger === 1) {
    style.color = "cyan";
  } else if (topPercentInteger <= 5) {
    style.color = "rgb(255, 217, 0)";
  } else if (topPercentInteger <= 10) {
    style.color = "orange";
  } else if (topPercentInteger <= 20) {
    style.color = "rgb(194, 102, 255)";
  } else if (topPercentInteger <= 50) {
    style.color = "rgb(102, 163, 255)";
  }

  return (
    <div className="build-rank-cell" title={name} style={style}>
      {/* <span className="build-rank-pill">{shortName}</span> */}
      {showTopPercent ? (
        <div style={{ display: "inline-block", minWidth: 55, textAlign: "center" }}>
          top {getTopRanking(_ranking, outOf) || "?"}%
        </div>
      ) : (
        <div>
          <span style={{ display: "inline-block", minWidth: 30, textAlign: "right" }}>
            {displayRank}
          </span>
          <span className="opacity-5">/{toShortThousands(outOf)}</span>
        </div>
      )}
    </div>
  );
};

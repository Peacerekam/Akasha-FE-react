import { CharacterStats } from "./statsTypes";
import React from "react";

// average constellation and a thin bar split by the share of each one, C0 the darkest
export const ConstellationSplit: React.FC<{ character: CharacterStats }> = ({
  character: { avgConstellation, constellations, runs },
}) => {
  const title = constellations
    .map((c) => `C${c.constellation}: ${Math.round((c.runs / runs) * 100)}%`)
    .join(", ");
  return (
    <span className="sc-constellations" title={title}>
      <span>C{avgConstellation.toFixed(1)}</span>
      <span className="sc-split" role="img" aria-label={title}>
        {constellations.map((c) => (
          <i key={c.constellation} className={`c${c.constellation}`} style={{ flexGrow: c.runs }} />
        ))}
      </span>
    </span>
  );
};

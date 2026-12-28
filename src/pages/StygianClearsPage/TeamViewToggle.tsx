import React from "react";
import { SegmentedSwitch } from "../../components/SegmentedSwitch";
import { setTeamView, useTeamView } from "./useTeamView";

export const TeamViewToggle: React.FC<{ biggerTitle: string }> = ({ biggerTitle }) => (
  <div className="sc-field sc-team-view">
    <span>Team view</span>
    <SegmentedSwitch
      label="Team view"
      options={[
        { value: "smaller", label: "Smaller", title: "Small character icons" },
        { value: "bigger", label: "Bigger", title: biggerTitle },
      ]}
      value={useTeamView()}
      onChange={setTeamView}
    />
  </div>
);

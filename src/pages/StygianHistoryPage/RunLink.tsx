import { Link, LinkProps } from "react-router-dom";

import React from "react";
import { StygianRun } from "./types";
import { scrollToTopOnClick } from "../../utils/scrollToTop";

// URL parameters that open the run on the Solo or Co-Op tab
export type GetRunSearch = (run: StygianRun) => string;

type RunLinkProps = Omit<LinkProps, "to" | "onClick"> & { search: string };

// opens a run from another tab of the profile (or from a modal there, which
// closes with its tab)
export const RunLink: React.FC<RunLinkProps> = ({ search, ...props }) => (
  <Link {...props} to={{ search }} onClick={scrollToTopOnClick} />
);

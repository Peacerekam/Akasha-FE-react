import { useEffect, useState } from "react";

import { StygianComparisons } from "./types";
import axios from "axios";
import { optsHeadersSessionID } from "../../utils/helpers";

// /api/stygianHistory/compare/:uid. A new refreshKey loads it again (after an upload), the
// previous comparisons stay until then.
export const useStygianCompare = (uid?: string, refreshKey?: unknown) => {
  const [result, setResult] = useState<{ uid: string; comparisons: StygianComparisons }>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!uid) return;
    setError(undefined);
    const controller = new AbortController();
    axios
      .get(`/api/stygianHistory/compare/${encodeURIComponent(uid)}`, {
        signal: controller.signal,
        ...optsHeadersSessionID(),
      })
      .then((response) => {
        const { data, error } = response.data;
        if (data) setResult({ uid, comparisons: data });
        else setError(error || "No data");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError("Could not load the comparison, try again later.");
        }
      });
    return () => controller.abort();
  }, [uid, refreshKey]);

  return { comparisons: result?.uid === uid ? result?.comparisons : undefined, error };
};

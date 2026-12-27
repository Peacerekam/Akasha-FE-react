import { useEffect, useState } from "react";

import axios from "axios";

// The last response stays while the next one loads. Without params nothing is fetched.
export const useStygianStats = <Response>(path: string, params?: Record<string, unknown>) => {
  const [response, setResponse] = useState<Response>();
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (!params) return;
    const controller = new AbortController();
    setIsLoading(true);
    setIsError(false);
    axios
      .get(`/api/stygianHistory/${path}`, { signal: controller.signal, params })
      .then((res) => setResponse(res.data))
      .catch(() => {
        if (!controller.signal.aborted) setIsError(true);
      })
      .then(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [path, JSON.stringify(params)]);

  return { response, isLoading, isError };
};

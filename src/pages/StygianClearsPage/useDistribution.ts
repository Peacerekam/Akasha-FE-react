import { DistributionResponse } from "./statsTypes";
import { useStygianStats } from "./useStygianStats";

const NO_PARAMS = {};

// every cycle and difficulty at once
export const useDistribution = () => {
  const { response, isLoading, isError } = useStygianStats<DistributionResponse>(
    "stats/distribution",
    NO_PARAMS,
  );
  return { data: response?.data, isLoading, isError };
};

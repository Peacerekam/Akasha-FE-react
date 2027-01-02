import "./style.scss";

import { NewFeature, useHasNew } from "../../utils/newFeatures";

type NewDotProps = {
  features: NewFeature[];
};

// red dot next to a link, shown until the user has seen all of the features behind it
export const NewDot: React.FC<NewDotProps> = ({ features }) => {
  const hasNew = useHasNew(features);
  if (!hasNew) return null;
  return <span className="new-dot" role="img" aria-label="New" />;
};

import { createFilter } from "react-select";

/**
 * For selects whose labels are JSX and that use `getOptionValue={(o) => o.rawLabel}`.
 * The default filter also searches the stringified label, so "[object Object]" matches "e", "ob", etc.
 */
export const reactSelectRawLabelFilter = createFilter<any>({ stringify: (option) => option.value });

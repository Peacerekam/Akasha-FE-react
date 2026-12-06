export type TableColumn<T> = {
  name?: string | number | React.ReactNode;
  sortField?: string;
  sortFields?: string[]; // several sort keys picked from the header (e.g. Crit Ratio)
  sortable?: boolean;
  width?: string;
  cell?: (row: T, rowIndex: number) => React.ReactNode;
};

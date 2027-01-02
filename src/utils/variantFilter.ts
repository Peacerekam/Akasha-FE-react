// a sub-category of a leaderboard, with the MongoDB conditions of its builds
export type LeaderboardVariant = {
  name: string;
  displayName: string;
  displayGroup: string;
  query?: { field: string; operator: string; value: any };
  $and?: Record<string, any>[];
};

const MAX_CONSTELLATION = 6;

// [field, values] of CustomTable's filters, null for conditions those can't express
const toTableFilter = (field: string, condition: any): [string, string[]] | null => {
  const { $eq, $gte } = typeof condition === "object" ? condition : { $eq: condition };

  if (field === "artifactSets_v2.4p" && $eq) return ["artifactSets_4", [$eq]];

  // older sub-categories count the pieces
  const countedSet = field.match(/^artifactSets\.(.+)\.count$/)?.[1];
  if (countedSet && $gte === 4) return ["artifactSets_4", [countedSet]];

  if (field === "constellation") {
    if ($eq !== undefined) return [field, [`${$eq}`]];
    if ($gte !== undefined) {
      const count = MAX_CONSTELLATION - $gte + 1;
      return [field, Array.from({ length: count }, (_, i) => `${$gte + i}`)];
    }
  }
  return null;
};

// Adds the sub-category to the filters of its table ("[name]Arlecchino[constellation]6"), as if its
// artifact set or constellation was picked there. Anything else, e.g. ER, is left as "[variant]name"
export const addVariantToFilter = (filter: string, name = "", variant?: LeaderboardVariant) => {
  if (!name) return filter;

  const { query, $and } = variant ?? {};
  const conditions = query
    ? [[query.field, { [query.operator]: query.value }] as const]
    : ($and ?? []).flatMap((condition) => Object.entries(condition));
  const variantFilters = conditions.map(([field, condition]) => toTableFilter(field, condition));

  let filters = Array.from(filter.matchAll(/\[([^\]]+)\]([^[]+)/g), ([, field, value]) => ({
    field,
    value,
  }));
  for (const variantFilter of variantFilters) {
    if (!variantFilter) continue;
    const [field, values] = variantFilter;
    // like in the table: a $and narrows down its filters, a query replaces them
    const narrowed = query
      ? []
      : values.filter((value) => filters.some((f) => f.field === field && f.value === value));
    filters = [
      ...filters.filter((f) => f.field !== field),
      ...(narrowed.length > 0 ? narrowed : values).map((value) => ({ field, value })),
    ];
  }

  const isComplete = variantFilters.length > 0 && variantFilters.every(Boolean);
  if (!isComplete) filters.push({ field: "variant", value: name });
  return filters.map(({ field, value }) => `[${field}]${value}`).join("");
};

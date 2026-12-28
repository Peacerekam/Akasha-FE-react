// same normalization as react-select's default filter: case, accents and outer spaces are ignored
export const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

// 0 = text starts with the query, 1 = a later word does, 2 = match inside a word, 3 = no match
export const getSearchRank = (text: string, normalizedQuery: string) => {
  const normalizedText = normalize(text);
  let index = normalizedText.indexOf(normalizedQuery);
  if (index === -1) return 3;
  if (index === 0) return 0;

  while (index !== -1) {
    if (!/[\p{L}\p{N}]/u.test(normalizedText[index - 1])) return 1;
    index = normalizedText.indexOf(normalizedQuery, index + 1);
  }
  return 2;
};

/**
 * Orders options inside each group, and the groups themselves, by how well they match the query.
 * Equally good matches keep their original order.
 */
export const sortOptionGroupsBySearch = <
  Option extends { rawLabel: string },
  Group extends { options: Option[] },
>(
  groups: Group[],
  query: string,
): Group[] => {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) return groups;

  return groups
    .map((group) => {
      const ranked = group.options
        .map((option) => ({ option, rank: getSearchRank(option.rawLabel, normalizedQuery) }))
        .sort((a, b) => a.rank - b.rank);

      return {
        group: { ...group, options: ranked.map((x) => x.option) },
        bestRank: ranked[0]?.rank ?? 3,
      };
    })
    .sort((a, b) => a.bestRank - b.bestRank)
    .map((x) => x.group);
};

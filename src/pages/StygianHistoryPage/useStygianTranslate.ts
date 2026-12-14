import { StygianBattle, StygianCharacter } from "./types";
import { useContext, useMemo } from "react";

import { TranslationContext } from "../../context/TranslationProvider/TranslationProviderContext";
import { getBossName } from "./stygianHistoryUtils";
import { getGenderFromIcon } from "../../utils/helpers";

// enough of a character to show it; name is missing only when a damage
// stat's character is not in the battle's teams
export type CharacterLike = Pick<StygianCharacter, "key"> &
  Partial<Pick<StygianCharacter, "name" | "icon">>;

// The backend sends English names; this only passes them through translate().
export const useStygianTranslate = () => {
  const { translate, language } = useContext(TranslationContext);

  return useMemo(() => {
    const t = (text?: string | null, gender?: "M" | "F") => (text ? translate(text, gender) : "");

    return {
      language,
      translate: t,
      // the icon decides the Traveler's gender
      characterName: (character: CharacterLike) =>
        t(character.name || character.key, getGenderFromIcon(character.icon ?? undefined)),
      bossName: (battle: StygianBattle) => t(getBossName(battle)) || null,
    };
  }, [translate, language]);
};

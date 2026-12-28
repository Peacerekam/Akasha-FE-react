import { createContext } from "react";

// English weapon name -> icon. Set around lists with a bigger team view, the
// characters show their weapons there; null (the default) hides them
export const WeaponIconsContext = createContext<Record<string, string> | null>(null);

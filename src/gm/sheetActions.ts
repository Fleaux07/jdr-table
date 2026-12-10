// Actions de la fiche MJ faites par le serveur (équipement de départ, attaques d'armes) : la fiche enregistre d'abord ce
// qui est en cours, puis reprend la fiche renvoyée. Fournies par CharacterSheet aux panneaux qu'elle affiche.

import { createContext, useContext } from 'react';

export interface SheetActions {
  startingGear: (sourceKind: 'classe' | 'historique', sourceId: string) => Promise<void>;
  weaponAttacks: () => Promise<void>;
}

export const SheetActionsContext = createContext<SheetActions | null>(null);
export const useSheetActions = () => useContext(SheetActionsContext);

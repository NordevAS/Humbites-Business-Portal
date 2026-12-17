'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { FoodTruck } from '@/domain';
import { api } from '@/lib/booking/client';

type CatalogueContextValue = {
  catalogue: FoodTruck[];
  reloadCatalogue: () => void;
};
const CatalogueContext = createContext<CatalogueContextValue | null>(null);

export function CatalogueProvider({ children }: { children: ReactNode }) {
  const [catalogue, setCatalogue] = useState<FoodTruck[]>([]);
  const reloadCatalogue = useCallback(() => {
    void api<{ trucks: FoodTruck[] }>('catalogue')
      .then(({ trucks }) => setCatalogue(trucks))
      .catch(() => setCatalogue([]));
  }, []);
  useEffect(() => {
    reloadCatalogue();
  }, [reloadCatalogue]);
  return (
    <CatalogueContext.Provider value={{ catalogue, reloadCatalogue }}>
      {children}
    </CatalogueContext.Provider>
  );
}
export function useCatalogue() {
  const context = useContext(CatalogueContext);
  if (!context) throw new Error('CatalogueProvider missing');
  return context;
}

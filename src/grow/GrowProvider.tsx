import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type GrowFeatures = {
  whatsapp: boolean;
  popup: boolean;
  newsletter: boolean;
  favorites: boolean;
  related: boolean;
  stockAlert: boolean;
  abandonCart: boolean;
  orderTrack: boolean;
  bulkDiscount: boolean;
  hepsiburada: boolean;
  einvoice: boolean;
  members: boolean;
};

const DEFAULT: GrowFeatures = {
  whatsapp: true,
  popup: true,
  newsletter: true,
  favorites: true,
  related: true,
  stockAlert: true,
  abandonCart: true,
  orderTrack: true,
  bulkDiscount: true,
  hepsiburada: false,
  einvoice: true,
  members: true,
};

const Ctx = createContext<GrowFeatures>(DEFAULT);

export function GrowProvider({ children }: { children: ReactNode }) {
  const [features, setFeatures] = useState<GrowFeatures>(DEFAULT);

  useEffect(() => {
    fetch("/api/grow/popup")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.features) setFeatures({ ...DEFAULT, ...d.features });
      })
      .catch(() => {});
  }, []);

  return <Ctx.Provider value={features}>{children}</Ctx.Provider>;
}

export function useGrow() {
  return useContext(Ctx);
}

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type MemberAddr = {
  id: string;
  title: string;
  line: string;
  city: string;
  zip: string;
  phone: string;
  isDefault?: boolean;
};

export type WalletRow = { at: string; delta: number; balance: number; note: string; orderId: string };

export type ShopMember = {
  id: string;
  email: string;
  phone: string;
  name: string;
  firstName: string;
  lastName: string;
  activated: boolean;
  google: boolean;
  hasPassword?: boolean;
  credit: number;
  addresses?: MemberAddr[];
  wallet?: { credit: number; log: WalletRow[] };
};

type Cfg = { members: boolean; google: boolean; clientId: string; googleRedirect: boolean };

type Ctx = {
  ready: boolean;
  cfg: Cfg;
  member: ShopMember | null;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const DEFAULT: Cfg = { members: true, google: false, clientId: "", googleRedirect: false };

const CtxVal = createContext<Ctx>({
  ready: false,
  cfg: DEFAULT,
  member: null,
  refresh: async () => {},
  logout: async () => {},
});

export function MemberProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [cfg, setCfg] = useState<Cfg>(DEFAULT);
  const [member, setMember] = useState<ShopMember | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [c, m] = await Promise.all([
        fetch("/api/member/config").then((r) => r.json()),
        fetch("/api/member/me", { credentials: "include" }).then((r) => r.json()),
      ]);
      setCfg({
        members: c.members !== false,
        google: !!c.google,
        clientId: c.clientId || "",
        googleRedirect: !!c.googleRedirect,
      });
      setMember(m.ok && m.member ? m.member : null);
    } catch {
      /* */
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await fetch("/api/member/logout", { method: "POST", credentials: "include" });
    setMember(null);
  }, []);

  return <CtxVal.Provider value={{ ready, cfg, member, refresh, logout }}>{children}</CtxVal.Provider>;
}

export function useMember() {
  return useContext(CtxVal);
}

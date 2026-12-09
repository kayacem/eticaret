import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { EMPTY_CMS, type Cms } from "./types";

type Ctx = Cms & { reload: () => void; ready: boolean };

const CmsCtx = createContext<Ctx>({ ...EMPTY_CMS, reload: () => {}, ready: false });

export function CmsProvider({ children }: { children: ReactNode }) {
  const [cms, setCms] = useState<Cms>(EMPTY_CMS);
  const [ready, setReady] = useState(false);

  const reload = useCallback(() => {
    fetch(`/api/cms?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setCms({
          ...EMPTY_CMS,
          ...data,
          hero: { ...EMPTY_CMS.hero, ...data.hero },
          sections: { ...EMPTY_CMS.sections, ...data.sections },
          about: { ...EMPTY_CMS.about, ...data.about },
          contact: { ...EMPTY_CMS.contact, ...data.contact },
          terms: { ...EMPTY_CMS.terms, ...data.terms },
          privacy: { ...EMPTY_CMS.privacy, ...data.privacy },
          kvkk: { ...EMPTY_CMS.kvkk, ...data.kvkk },
          distance: { ...EMPTY_CMS.distance, ...data.distance },
          shipping: { ...EMPTY_CMS.shipping, ...data.shipping },
          returns: { ...EMPTY_CMS.returns, ...data.returns },
          footer: { ...EMPTY_CMS.footer, ...data.footer, links: data.footer?.links || EMPTY_CMS.footer.links },
          slides: Array.isArray(data.slides) ? data.slides : [],
          values: Array.isArray(data.values) ? data.values : [],
          banners: Array.isArray(data.banners) ? data.banners : [],
          faq: Array.isArray(data.faq) ? data.faq : [],
          posts: Array.isArray(data.posts) ? data.posts : [],
          menu: Array.isArray(data.menu) ? data.menu : EMPTY_CMS.menu,
        });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(reload, [reload]);

  return <CmsCtx.Provider value={{ ...cms, reload, ready }}>{children}</CmsCtx.Provider>;
}

export function useCms() {
  return useContext(CmsCtx);
}

import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useMember } from "./MemberProvider";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (opts: { client_id: string; callback: (r: { credential: string }) => void }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export default function GoogleBtn({ onErr }: { onErr: (s: string) => void }) {
  const { cfg, refresh } = useMember();
  const nav = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const onErrRef = useRef(onErr);
  onErrRef.current = onErr;

  useEffect(() => {
    if (!cfg.google || !cfg.clientId || !box.current) return;
    const host = box.current;
    let gone = false;

    async function onCred(r: { credential: string }) {
      const res = await fetch("/api/member/google", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: r.credential }),
      });
      const d = await res.json();
      if (!d.ok) {
        onErrRef.current(d.error === "dogrulama" ? "Google e-postası doğrulanmamış" : "Google ile giriş olmadı");
        return;
      }
      await refresh();
      nav("/hesap");
    }

    function boot() {
      if (gone || !window.google?.accounts?.id || !host) return;
      window.google.accounts.id.initialize({ client_id: cfg.clientId, callback: onCred });
      host.innerHTML = "";
      window.google.accounts.id.renderButton(host, {
        theme: "outline",
        size: "large",
        width: 320,
        text: "continue_with",
        locale: "tr",
        shape: "pill",
      });
    }

    if (window.google?.accounts?.id) {
      boot();
      return () => {
        gone = true;
      };
    }
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = boot;
    document.head.appendChild(s);
    return () => {
      gone = true;
    };
  }, [cfg.google, cfg.clientId, nav, refresh]);

  if (!cfg.google) return null;

  return (
    <div className="mt-5">
      <div className="flex items-center gap-3 text-[11px] tracking-[0.16em] uppercase text-mute my-4">
        <span className="flex-1 h-px bg-sand" />
        veya
        <span className="flex-1 h-px bg-sand" />
      </div>
      <div ref={box} className="flex justify-center min-h-[40px]" />
      {cfg.googleRedirect && (
        <a
          href="/api/member/google/start"
          className="mt-3 block text-center text-sm text-sage underline underline-offset-4"
        >
          Google ile yönlendirerek giriş
        </a>
      )}
    </div>
  );
}

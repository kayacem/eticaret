import { MapPin, ShoppingBag, Wallet } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { money } from "../data/shop";
import { useMember, type MemberAddr } from "../member/MemberProvider";
import { useGrow } from "../grow/GrowProvider";

type Ord = {
  id: string;
  status: string;
  total: number;
  payment: string;
  paid: boolean;
  createdAt: string;
  items: { name: string; qty: number }[];
};

const ST: Record<string, string> = {
  pending: "Alındı",
  packing: "Hazırlanıyor",
  shipping: "Kargoda",
  complete: "Tamamlandı",
  cancel: "İptal",
  return: "İade",
};

const TITLES = ["Ev", "İş", "Yazlık"];

const EMPTY_ADDR = (): MemberAddr => ({
  id: "",
  title: "Ev",
  line: "",
  city: "",
  zip: "",
  phone: "",
  isDefault: false,
});

const inp = "w-full border border-sand rounded-full px-4 py-2.5 bg-paper outline-none text-sm";
const card = "bg-cream rounded-2xl p-4 border border-sand";

function errText(code: string) {
  if (code === "mevcut") return "Mevcut şifre hatalı";
  if (code === "sifre") return "Yeni şifre en az 8 karakter";
  if (code === "sifre-yok") return "E-posta değiştirmek için önce bir şifre belirleyin";
  if (code === "email") return "Geçerli bir e-posta girin";
  if (code === "var") return "Bu e-posta başka bir hesapta kayıtlı";
  return "Kaydedilemedi";
}

async function saveMe(body: Record<string, unknown>) {
  const r = await fetch("/api/member/me", {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return r.json();
}

export default function Hesap() {
  const { members } = useGrow();
  const { member, logout, refresh } = useMember();
  const [sp] = useSearchParams();
  const [name, setName] = useState(member?.name || "");
  const [phone, setPhone] = useState(member?.phone || "");
  const [email, setEmail] = useState(member?.email || "");
  const [emailPass, setEmailPass] = useState("");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [msg, setMsg] = useState(
    sp.get("aktivasyon") === "ok" ? "Hesabınız aktif." : sp.get("google") === "ok" ? "Google ile giriş yapıldı." : "",
  );
  const [err, setErr] = useState("");
  const [orders, setOrders] = useState<Ord[]>([]);
  const [busy, setBusy] = useState("");
  const [addrs, setAddrs] = useState<MemberAddr[]>([]);
  const [draft, setDraft] = useState<MemberAddr | null>(null);
  const [customTitle, setCustomTitle] = useState(false);

  useEffect(() => {
    if (!member) return;
    setName(member.name);
    setPhone(member.phone || "");
    setEmail(member.email);
    setAddrs(member.addresses || []);
  }, [member]);

  useEffect(() => {
    if (!member) return;
    fetch("/api/member/orders", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setOrders(d.orders || []))
      .catch(() => {});
  }, [member]);

  const wallet = member?.wallet;
  const credit = member?.credit || 0;
  const initial = useMemo(() => {
    const s = (member?.name || member?.email || "?").trim();
    return s.slice(0, 1).toLocaleUpperCase("tr");
  }, [member]);

  if (!members) return <Navigate to="/" replace />;
  if (!member) return <Navigate to="/giris" replace />;

  function flash(ok: string, fail?: string) {
    setErr(fail || "");
    setMsg(fail ? "" : ok);
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setBusy("profil");
    const d = await saveMe({ name, phone });
    setBusy("");
    if (!d.ok) return flash("", errText(d.error));
    flash("Profil kaydedildi.");
    await refresh();
  }

  async function saveEmail(e: FormEvent) {
    e.preventDefault();
    if (!member.hasPassword) {
      flash("", "E-posta değiştirmek için önce bir şifre belirleyin.");
      return;
    }
    setBusy("email");
    const d = await saveMe({ email, current: emailPass });
    setBusy("");
    if (!d.ok) return flash("", errText(d.error));
    setEmailPass("");
    flash("E-posta güncellendi.");
    await refresh();
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    if (password !== password2) {
      flash("", "Yeni şifreler eşleşmiyor");
      return;
    }
    setBusy("sifre");
    const d = await saveMe({ password, current: member.hasPassword ? current : undefined });
    setBusy("");
    if (!d.ok) return flash("", errText(d.error));
    setCurrent("");
    setPassword("");
    setPassword2("");
    flash("Şifre güncellendi.");
    await refresh();
  }

  async function persistAddrs(next: MemberAddr[], ok = "Adresler kaydedildi.") {
    setBusy("adres");
    const d = await saveMe({ addresses: next });
    setBusy("");
    if (!d.ok) {
      flash("", errText(d.error));
      return false;
    }
    setAddrs(d.member?.addresses || next);
    setDraft(null);
    setCustomTitle(false);
    flash(ok);
    await refresh();
    return true;
  }

  function openNew() {
    setCustomTitle(false);
    setDraft({ ...EMPTY_ADDR(), isDefault: addrs.length === 0 });
  }

  function openEdit(a: MemberAddr) {
    setCustomTitle(!TITLES.includes(a.title));
    setDraft({ ...a });
  }

  async function saveDraft(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    if (!draft.line.trim() || !draft.city.trim()) {
      flash("", "Adres ve il gerekli");
      return;
    }
    const row: MemberAddr = {
      ...draft,
      id: draft.id || `adr-${Date.now().toString(36)}`,
      title: draft.title.trim() || "Adres",
    };
    let next = draft.id ? addrs.map((a) => (a.id === draft.id ? row : a)) : [...addrs, row];
    if (row.isDefault) next = next.map((a) => ({ ...a, isDefault: a.id === row.id }));
    await persistAddrs(next, draft.id ? "Adres güncellendi." : "Adres eklendi.");
  }

  async function removeAddr(id: string) {
    const next = addrs.filter((a) => a.id !== id);
    if (next.length && !next.some((a) => a.isDefault)) next[0].isDefault = true;
    await persistAddrs(next, "Adres silindi.");
  }

  async function makeDefault(id: string) {
    await persistAddrs(addrs.map((a) => ({ ...a, isDefault: a.id === id })), "Varsayılan adres güncellendi.");
  }

  return (
    <div className="max-w-5xl mx-auto px-5 py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-full bg-forest text-cream grid place-items-center font-display text-2xl shrink-0">
            {initial}
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-4xl uppercase">Hesabım</h1>
            <p className="mt-1 text-sm text-mute truncate">{member.email}</p>
            <p className="mt-1 text-sm text-forest">Bakiye: {money(credit)}</p>
          </div>
        </div>
        <button type="button" className="text-sm underline text-mute" onClick={() => logout()}>
          Çıkış
        </button>
      </div>

      {msg && <p className="text-sm text-sage mt-4">{msg}</p>}
      {err && <p className="text-sm text-earth mt-4">{err}</p>}

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        <a href="#siparislerim" className={`${card} hover:border-forest transition-colors`}>
          <ShoppingBag size={18} className="text-forest" />
          <p className="mt-3 font-medium text-forest">Siparişlerim</p>
          <p className="text-xs text-mute mt-1">{orders.length ? `${orders.length} sipariş` : "Henüz sipariş yok"}</p>
        </a>
        <a href="#adreslerim" className={`${card} hover:border-forest transition-colors`}>
          <MapPin size={18} className="text-forest" />
          <p className="mt-3 font-medium text-forest">Adreslerim</p>
          <p className="text-xs text-mute mt-1">
            {addrs.length ? `${addrs.length} kayıtlı adres` : "Ev, iş… başlıklı adres ekleyin"}
          </p>
        </a>
        <a href="#bakiyem" className={`${card} hover:border-forest transition-colors`}>
          <Wallet size={18} className="text-forest" />
          <p className="mt-3 font-medium text-forest">Bakiyem</p>
          <p className="text-xs text-mute mt-1">{money(credit)}</p>
        </a>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-3">
        <section id="siparislerim" className="scroll-mt-24">
          <h2 className="font-display text-2xl uppercase">Siparişlerim</h2>
          {!orders.length && <p className="mt-3 text-sm text-mute">Henüz sipariş yok.</p>}
          <ul className="mt-4 space-y-3">
            {orders.slice(0, 8).map((o) => (
              <li key={o.id} className={`${card} text-sm`}>
                <p className="font-medium text-forest">
                  #{o.id} · {ST[o.status] || o.status}
                </p>
                <p className="text-mute mt-1">
                  {money(o.total)} · {o.payment} · {o.paid ? "Ödendi" : "Ödenmedi"}
                </p>
                <ul className="mt-2 text-mute">
                  {o.items.map((i, n) => (
                    <li key={n}>
                      {i.qty}× {i.name}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-mute">
            <Link to="/siparis-takip" className="underline">
              Sipariş takip
            </Link>
            {" · "}
            <Link to="/iade" className="underline">
              İade talebi
            </Link>
          </p>
        </section>

        <section id="adreslerim" className="scroll-mt-24">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl uppercase">Adreslerim</h2>
            <button type="button" className="text-sm underline text-sage" onClick={openNew}>
              Adres ekle
            </button>
          </div>
          {!addrs.length && !draft && (
            <p className="mt-3 text-sm text-mute">Ev, iş veya özel başlıklı teslimat adresi ekleyin.</p>
          )}
          <ul className="mt-4 space-y-3">
            {addrs.map((a) => (
              <li key={a.id} className={`${card} text-sm`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-forest">
                      {a.title}
                      {a.isDefault ? <span className="ml-2 text-[10px] uppercase tracking-wide text-sage">Varsayılan</span> : null}
                    </p>
                    <p className="text-mute mt-1">
                      {a.line}
                      {a.city ? ` · ${a.city}` : ""}
                      {a.zip ? ` ${a.zip}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <button type="button" className="underline text-xs" onClick={() => openEdit(a)}>
                      Düzenle
                    </button>
                    {!a.isDefault && (
                      <button type="button" className="underline text-xs text-mute" onClick={() => makeDefault(a.id)}>
                        Varsayılan
                      </button>
                    )}
                    <button type="button" className="underline text-xs text-earth" onClick={() => removeAddr(a.id)}>
                      Sil
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {draft && (
            <form className={`${card} mt-4 space-y-3`} onSubmit={saveDraft}>
              <p className="text-sm font-medium text-forest">{draft.id ? "Adresi düzenle" : "Yeni adres"}</p>
              <div className="flex flex-wrap gap-2">
                {TITLES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={
                      "px-3 py-1.5 rounded-full text-xs border " +
                      (draft.title === t && !customTitle ? "border-forest bg-forest text-cream" : "border-sand")
                    }
                    onClick={() => {
                      setCustomTitle(false);
                      setDraft({ ...draft, title: t });
                    }}
                  >
                    {t}
                  </button>
                ))}
                <button
                  type="button"
                  className={
                    "px-3 py-1.5 rounded-full text-xs border " + (customTitle ? "border-forest bg-forest text-cream" : "border-sand")
                  }
                  onClick={() => {
                    setCustomTitle(true);
                    if (TITLES.includes(draft.title)) setDraft({ ...draft, title: "" });
                  }}
                >
                  Başka
                </button>
              </div>
              {customTitle && (
                <input
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder="Başlık (ör. Annem, Depo)"
                  className={inp}
                  maxLength={40}
                />
              )}
              <input
                value={draft.line}
                onChange={(e) => setDraft({ ...draft, line: e.target.value })}
                placeholder="Adres"
                className={inp}
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={draft.city}
                  onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                  placeholder="İl"
                  className={inp}
                  required
                />
                <input
                  value={draft.zip}
                  onChange={(e) => setDraft({ ...draft, zip: e.target.value })}
                  placeholder="Posta kodu"
                  className={inp}
                />
              </div>
              <input
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                placeholder="Bu adresteki telefon (isteğe bağlı)"
                className={inp}
              />
              <label className="flex items-center gap-2 text-sm text-mute">
                <input
                  type="checkbox"
                  checked={!!draft.isDefault}
                  onChange={(e) => setDraft({ ...draft, isDefault: e.target.checked })}
                />
                Varsayılan teslimat adresi
              </label>
              <div className="flex gap-2">
                <button type="submit" disabled={busy === "adres"} className="flex-1 bg-forest text-cream rounded-full py-2.5 text-sm">
                  Kaydet
                </button>
                <button type="button" className="px-4 text-sm underline text-mute" onClick={() => setDraft(null)}>
                  Vazgeç
                </button>
              </div>
            </form>
          )}
        </section>

        <section id="bakiyem" className="scroll-mt-24">
          <h2 className="font-display text-2xl uppercase">Bakiyem</h2>
          <p className="mt-3 text-2xl text-forest font-medium">{money(credit)}</p>
          <p className="text-xs text-mute mt-1">Siparişte bakiyeyle ödeyebilirsiniz.</p>
          {!(wallet?.log || []).length && <p className="mt-3 text-sm text-mute">Hareket yok.</p>}
          <ul className="mt-4 space-y-2">
            {(wallet?.log || []).map((x, i) => (
              <li key={x.at + i} className="text-sm flex justify-between gap-3 border-b border-sand/70 py-2">
                <span>
                  <span className="text-forest">{x.note || "Hareket"}</span>
                  {x.orderId ? <span className="text-mute"> · #{x.orderId}</span> : null}
                </span>
                <span className={x.delta >= 0 ? "text-sage" : "text-earth"}>
                  {x.delta >= 0 ? "+" : ""}
                  {money(x.delta)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section id="uyelik" className="mt-12 max-w-xl scroll-mt-24">
        <h2 className="font-display text-2xl uppercase">Üyelik</h2>
        <p className="mt-2 text-sm text-mute">Ad, telefon, e-posta ve şifrenizi buradan güncelleyin.</p>

        <form className="mt-6 space-y-3" onSubmit={saveProfile}>
          <p className="text-sm font-medium text-forest">Hesap bilgileri</p>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ad soyad" className={inp} autoComplete="name" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Telefon" className={inp} autoComplete="tel" />
          <button type="submit" disabled={busy === "profil"} className="w-full bg-forest text-cream rounded-full py-3 text-sm">
            Profili kaydet
          </button>
        </form>

        <form className="mt-8 space-y-3" onSubmit={saveEmail}>
          <p className="text-sm font-medium text-forest">E-posta güncelle</p>
          {member.google && <p className="text-xs text-mute">Google ile bağlı hesap. E-posta değiştirmek mevcut şifre ister.</p>}
          {!member.hasPassword && (
            <p className="text-xs text-mute">Önce aşağıdaki formdan bir şifre belirleyin, sonra e-postayı değiştirebilirsiniz.</p>
          )}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Yeni e-posta"
            className={inp}
            autoComplete="email"
            required
          />
          <input
            type="password"
            value={emailPass}
            onChange={(e) => setEmailPass(e.target.value)}
            placeholder="Mevcut şifre"
            className={inp}
            autoComplete="current-password"
            required={!!member.hasPassword}
          />
          <button type="submit" disabled={busy === "email" || !member.hasPassword} className="w-full bg-forest text-cream rounded-full py-3 text-sm disabled:opacity-50">
            E-postayı güncelle
          </button>
        </form>

        <form className="mt-8 space-y-3" onSubmit={savePassword}>
          <p className="text-sm font-medium text-forest">{member.hasPassword ? "Şifre değiştir" : "Şifre belirle"}</p>
          {member.google && !member.hasPassword && (
            <p className="text-xs text-mute">Google ile bağlı. İsterseniz e-posta şifresi de ekleyin.</p>
          )}
          {member.hasPassword && (
            <input
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              placeholder="Mevcut şifre"
              className={inp}
              autoComplete="current-password"
              required
            />
          )}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Yeni şifre (en az 8 karakter)"
            className={inp}
            minLength={8}
            autoComplete="new-password"
            required
          />
          <input
            type="password"
            value={password2}
            onChange={(e) => setPassword2(e.target.value)}
            placeholder="Yeni şifre (tekrar)"
            className={inp}
            minLength={8}
            autoComplete="new-password"
            required
          />
          <button type="submit" disabled={busy === "sifre"} className="w-full bg-forest text-cream rounded-full py-3 text-sm">
            Şifreyi kaydet
          </button>
        </form>
      </section>
    </div>
  );
}

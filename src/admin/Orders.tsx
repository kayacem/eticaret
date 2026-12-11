import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutList,
  List,
  MoreHorizontal,
  Printer,
  Search,
  SlidersHorizontal,
  Truck,
} from "lucide-react";
import { day, STATUS, tl, when } from "./format";
import { addr, itemCount, type ShopOrder } from "./orderTypes";

const PAGE = 10;
const VIEW_KEY = "ps-orders-view";

const TABS = [
  { id: "all", label: "Tümü" },
  { id: "pending", label: "Bekliyor" },
  { id: "packing", label: "Hazırlanıyor" },
  { id: "shipping", label: "Kargoda" },
  { id: "complete", label: "Teslim" },
] as const;

export default function Orders() {
  const nav = useNavigate();
  const [all, setAll] = useState<ShopOrder[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [paid, setPaid] = useState("all");
  const [sort, setSort] = useState("new");
  const [page, setPage] = useState(1);
  const [menu, setMenu] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "cards">(() => {
    try {
      return localStorage.getItem(VIEW_KEY) === "list" ? "list" : "cards";
    } catch {
      return "cards";
    }
  });
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/dashboard", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setAll(d.orders || []))
      .catch(() => {});
  }, []);

  function changeView(next: "list" | "cards") {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* ignore */
    }
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: all.length };
    for (const o of all) c[o.status] = (c[o.status] || 0) + 1;
    return c;
  }, [all]);

  const filtered = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    let list = all.filter((o) => {
      if (status !== "all" && o.status !== status) return false;
      if (paid === "yes" && !o.paid) return false;
      if (paid === "no" && o.paid) return false;
      if (!s) return true;
      return (
        o.id.includes(s) ||
        (o.customer?.name || "").toLocaleLowerCase("tr").includes(s) ||
        (o.items || []).some((i) => i.name.toLocaleLowerCase("tr").includes(s)) ||
        addr(o).toLocaleLowerCase("tr").includes(s) ||
        (o.cargo?.tracking || "").includes(s)
      );
    });
    list = [...list].sort((a, b) => {
      if (sort === "old") return a.createdAt.localeCompare(b.createdAt);
      if (sort === "amount") return (b.total || 0) - (a.total || 0);
      return b.createdAt.localeCompare(a.createdAt);
    });
    return list;
  }, [all, q, status, paid, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const safePage = Math.min(page, pages);
  const slice = filtered.slice((safePage - 1) * PAGE, safePage * PAGE);
  const sliceIds = slice.map((o) => o.id);
  const allPicked = sliceIds.length > 0 && sliceIds.every((id) => picked.includes(id));

  function exportFile(kind: "csv" | "xls") {
    const a = document.createElement("a");
    a.href = kind === "csv" ? "/api/orders.csv" : "/api/orders.xls";
    a.download = kind === "csv" ? "siparisler.csv" : "siparisler.xls";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function togglePick(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  function toggleAll() {
    setPicked(allPicked ? picked.filter((id) => !sliceIds.includes(id)) : [...new Set([...picked, ...sliceIds])]);
  }

  function pickFiltered() {
    setPicked(filtered.slice(0, 80).map((o) => o.id));
  }

  function printLabels(kind: "order" | "items" | "slip") {
    const ids = picked.length ? picked : sliceIds;
    if (!ids.length) return;
    window.open(`/api/labels/orders?ids=${encodeURIComponent(ids.join(","))}&kind=${kind}`, "_blank", "noopener");
  }

  return (
    <div className="ps-page" onClick={() => setMenu(null)}>
      <div className="ps-head">
        <div>
          <h1>Siparişler</h1>
          <p className="ps-sub">Tüm siparişler, ödeme ve kargo takibi</p>
        </div>
        <div className="ps-head-actions">
          <div className="ps-view-toggle">
            <button type="button" className={view === "list" ? "is-on" : ""} onClick={() => changeView("list")}>
              <List size={15} /> Liste
            </button>
            <button type="button" className={view === "cards" ? "is-on" : ""} onClick={() => changeView("cards")}>
              <LayoutList size={15} /> Genişletilmiş
            </button>
          </div>
          <button type="button" className="ps-btn" disabled={!picked.length && !slice.length} onClick={() => printLabels("order")}>
            <Printer size={15} /> Barkod bas
          </button>
          <button type="button" className="ps-btn" onClick={() => exportFile("csv")}>
            <Download size={15} /> CSV
          </button>
          <button type="button" className="ps-btn ps-btn-dark" onClick={() => exportFile("xls")}>
            <Download size={15} /> Excel
          </button>
        </div>
      </div>

      <article className="ps-card">
        <div className="ps-status-tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={"ps-stab" + (status === t.id ? " is-on" : "")}
              onClick={() => {
                setStatus(t.id);
                setPage(1);
              }}
            >
              {t.label}
              <em>{counts[t.id] || 0}</em>
            </button>
          ))}
        </div>

        <div className="ps-toolbar">
          <label className="ps-search">
            <Search size={16} />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Sipariş, müşteri, ürün, kargo…"
            />
          </label>
          <div className="ps-filters">
            <SlidersHorizontal size={14} />
            <select
              value={paid}
              onChange={(e) => {
                setPaid(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Ödeme</option>
              <option value="yes">Ödendi</option>
              <option value="no">Ödenmedi</option>
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="new">Yeniden eskiye</option>
              <option value="old">Eskiden yeniye</option>
              <option value="amount">Tutara göre</option>
            </select>
          </div>
        </div>

        <div className="ps-ocard-bar">
          <label className="ps-check" style={{ margin: 0 }}>
            <input type="checkbox" checked={allPicked} onChange={toggleAll} />
            Sayfadakiler
          </label>
          <button type="button" className="ps-btn" onClick={pickFiltered}>
            Filtrelenenleri seç
          </button>
          {picked.length > 0 && <span className="ps-sub">{picked.length} seçili</span>}
        </div>
        {picked.length > 0 && (
          <div className="ps-bulk">
            <span>{picked.length} sipariş · yazıcıya gönder</span>
            <button type="button" className="ps-btn ps-btn-dark" onClick={() => printLabels("order")}>
              <Printer size={14} /> Sipariş barkodu
            </button>
            <button type="button" className="ps-btn" onClick={() => printLabels("items")}>
              Ürün etiketleri
            </button>
            <button type="button" className="ps-btn" onClick={() => printLabels("slip")}>
              Paket fişi
            </button>
          </div>
        )}

        {view === "list" ? (
          <div className="ps-table-wrap">
            <table className="ps-table ps-table-click">
              <thead>
                <tr>
                  <th />
                  <th>#</th>
                  <th>Sipariş</th>
                  <th>Tarih</th>
                  <th>Adet</th>
                  <th>Tutar</th>
                  <th>Ödendi</th>
                  <th>Adres</th>
                  <th>Durum</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {slice.length === 0 && (
                  <tr>
                    <td colSpan={10} className="ps-empty">
                      Kayıt yok
                    </td>
                  </tr>
                )}
                {slice.map((o, i) => {
                  const st = STATUS[o.status] || STATUS.pending;
                  return (
                    <tr key={o.id} onClick={() => nav(`/ps-admin/siparisler/${o.id}`)}>
                      <td onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={picked.includes(o.id)} onChange={() => togglePick(o.id)} />
                      </td>
                      <td className="ps-mute">{(safePage - 1) * PAGE + i + 1}</td>
                      <td className="ps-mono">
                        #{o.id}
                        {o.invoice?.type === "kurumsal" ? <div className="ps-sub">Kurumsal</div> : null}
                        {o.einvoice?.parasutId ? <div className="ps-sub">Paraşüt</div> : o.einvoice?.no ? <div className="ps-sub">e-Fatura</div> : null}
                      </td>
                      <td>{day(o.createdAt)}</td>
                      <td>{itemCount(o)}</td>
                      <td>{tl(o.total)}</td>
                      <td>
                        <span className={o.paid ? "ps-paid yes" : "ps-paid no"}>{o.paid ? "Evet" : "Hayır"}</span>
                      </td>
                      <td className="ps-addr">{addr(o) || "—"}</td>
                      <td>
                        <span className={st.cls}>{st.label}</span>
                      </td>
                      <td className="ps-act" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="ps-dots"
                          aria-label="işlem"
                          onClick={() => setMenu(menu === o.id ? null : o.id)}
                        >
                          <MoreHorizontal size={16} />
                        </button>
                        {menu === o.id && (
                          <div className="ps-menu">
                            <Link to={`/ps-admin/siparisler/${o.id}`}>Sipariş detayı</Link>
                            <Link to={`/ps-admin/siparisler/${o.id}#fatura`}>Fatura</Link>
                            <button type="button" onClick={() => exportFile("csv")}>
                              CSV indir
                            </button>
                            {o.status !== "cancel" && (
                              <Link to={`/ps-admin/siparisler/${o.id}#iptal`} className="is-danger">
                                İptal / iade
                              </Link>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ps-ocards">
            {slice.length === 0 && <p className="ps-empty">Kayıt yok</p>}
            {slice.map((o) => {
              const st = STATUS[o.status] || STATUS.pending;
              const items = o.items || [];
              const shown = items.slice(0, 3);
              const rest = items.length - shown.length;
              return (
                <article key={o.id} className={"ps-ocard" + (picked.includes(o.id) ? " is-on" : "")}>
                  <div className="ps-ocard-top">
                    <label className="ps-ocard-check" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={picked.includes(o.id)} onChange={() => togglePick(o.id)} />
                    </label>
                    <div className="ps-ocard-head">
                      <div className="ps-ocard-id">
                        <strong>Sipariş #{o.id}</strong>
                        <span className={o.paid ? "ps-pill ps-pill-ok" : "ps-pill ps-pill-wait"}>
                          {o.paid ? "Ödendi" : "Ödeme bekliyor"}
                        </span>
                        {o.einvoice?.parasutId ? <span className="ps-pill ps-pill-ok">Paraşüt</span> : o.einvoice?.no ? <span className="ps-pill ps-pill-prog">e-Fatura</span> : null}
                      </div>
                      <div className="ps-ocard-meta">
                        <span>{when(o.createdAt)}</span>
                        {o.cargo?.tracking && (
                          <span>
                            Kargo no: <b>{o.cargo.tracking}</b>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="ps-ocard-sum">{tl(o.total)}</div>
                  </div>

                  <div className="ps-ocard-flags">
                    <span className={st.cls}>{st.label}</span>
                    {o.cargo?.company && (
                      <span className="ps-mini">
                        <Truck size={12} /> {o.cargo.company}
                      </span>
                    )}
                    {o.customer?.name && <span className="ps-mini">{o.customer.name}</span>}
                    {o.invoice?.type === "kurumsal" && (
                      <span className="ps-mini">Kurumsal{o.invoice?.name ? ` · ${o.invoice.name}` : ""}</span>
                    )}
                  </div>

                  {shown.length > 0 && (
                    <div className={"ps-ocard-items" + (shown.length === 1 ? " is-one" : shown.length === 2 ? " is-two" : "")}>
                      {shown.map((it, i) => (
                        <div key={`${it.slug}-${i}`} className="ps-ocard-item">
                          {it.image ? <img src={it.image} alt="" /> : <span className="ps-thumb-empty" />}
                          <div>
                            <div className="ps-ocard-pname">{it.name}{it.gift || it.price === 0 ? " · Hediye" : ""}</div>
                            <div className="ps-sub">Adet: {it.qty}</div>
                          </div>
                          <div className="ps-ocard-iprice">{it.gift || it.price === 0 ? "Hediye" : tl(it.price * it.qty)}</div>
                        </div>
                      ))}
                      {rest > 0 && (
                        <Link to={`/ps-admin/siparisler/${o.id}`} className="ps-ocard-rest">
                          +{rest} devamı var
                        </Link>
                      )}
                    </div>
                  )}

                  <div className="ps-ocard-actions">
                    <button
                      type="button"
                      className="ps-btn"
                      onClick={() => window.open(`/api/labels/orders?ids=${encodeURIComponent(o.id)}&kind=order`, "_blank", "noopener")}
                    >
                      Barkod
                    </button>
                    <Link to={`/ps-admin/siparisler/${o.id}`} className="ps-btn">
                      Detay
                    </Link>
                    <Link to={`/ps-admin/siparisler/${o.id}#fatura`} className="ps-btn">
                      Fatura
                    </Link>
                    <Link to={`/ps-admin/siparisler/${o.id}`} className="ps-btn ps-btn-dark">
                      Görüntüle
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="ps-pager">
          <span>
            Gösterilen {(safePage - 1) * PAGE + (slice.length ? 1 : 0)}–{(safePage - 1) * PAGE + slice.length} /{" "}
            {filtered.length}
          </span>
          <div className="ps-pager-btns">
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft size={14} /> Geri
            </button>
            {Array.from({ length: pages }, (_, n) => n + 1)
              .filter((n) => n === 1 || n === pages || Math.abs(n - safePage) <= 2)
              .map((n, idx, arr) => (
                <span key={n}>
                  {idx > 0 && arr[idx - 1] !== n - 1 && <em>…</em>}
                  <button type="button" className={n === safePage ? "is-on" : ""} onClick={() => setPage(n)}>
                    {n}
                  </button>
                </span>
              ))}
            <button type="button" disabled={safePage >= pages} onClick={() => setPage((p) => p + 1)}>
              İleri <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}

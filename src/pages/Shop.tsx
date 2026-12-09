import { useMemo } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb";
import ProductCard from "../components/ProductCard";
import { useCatalog } from "../catalog/CatalogProvider";

export default function Shop() {
  const { catUrl } = useParams();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const q = sp.get("cat") || "";
  const { shop, menuCats, products, catByUrl, catById } = useCatalog();
  const cat = catUrl ? catByUrl(catUrl) : q ? catById(q) || catByUrl(q) : undefined;

  const list = useMemo(() => {
    if (!cat) return shop;
    return shop.filter((p) => {
      const raw = products.find((x) => x.slug === p.slug);
      if (raw) {
        return raw.categoryId === cat.id || raw.subcategoryId === cat.id || raw.kind === cat.id;
      }
      return p.kind === cat.id;
    });
  }, [cat, shop, products]);

  if (!catUrl && q && cat) {
    return <Navigate to={`/magaza/${cat.seoUrl || cat.id}`} replace />;
  }

  return (
    <div className="px-5 md:px-8 py-10">
      <Breadcrumb
        items={
          cat
            ? [{ to: "/", label: "Ana sayfa" }, { to: "/magaza", label: "Mağaza" }, { label: cat.title }]
            : [{ to: "/", label: "Ana sayfa" }, { label: "Mağaza" }]
        }
      />
      <p className="text-[11px] tracking-[0.2em] uppercase text-sage">Mağaza</p>
      <h1 className="font-display text-4xl md:text-5xl mt-1 uppercase">{cat?.title || "Tüm ürünler"}</h1>
      {cat?.seoDesc || cat?.description ? (
        <p className="text-mute mt-3 max-w-2xl">{cat.seoDesc || cat.description}</p>
      ) : null}
      <div className="flex flex-wrap gap-2 mt-6">
        <button
          type="button"
          onClick={() => nav("/magaza")}
          className={`px-4 py-1.5 rounded-full text-sm ${!cat ? "bg-forest text-cream" : "bg-cream border border-sand"}`}
        >
          Tümü
        </button>
        {menuCats.map((c) => (
          <Link
            key={c.id}
            to={`/magaza/${c.seoUrl || c.id}`}
            className={`px-4 py-1.5 rounded-full text-sm ${cat?.id === c.id ? "bg-forest text-cream" : "bg-cream border border-sand"}`}
          >
            {c.title}
          </Link>
        ))}
      </div>
      <p className="text-sm text-mute mt-4">{list.length} ürün</p>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 mt-6">
        {list.map((p) => (
          <ProductCard key={p.slug} p={p} />
        ))}
      </div>
    </div>
  );
}

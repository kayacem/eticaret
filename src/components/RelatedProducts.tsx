import ProductCard from "./ProductCard";
import { useCatalog } from "../catalog/CatalogProvider";
import { useGrow } from "../grow/GrowProvider";

export default function RelatedProducts({ slug, title = "Birlikte alınanlar" }: { slug: string; title?: string }) {
  const { related } = useGrow();
  const { shop, products } = useCatalog();
  if (!related) return null;
  const raw = products.find((p) => p.slug === slug);
  const list = shop
    .filter((p) => {
      if (p.slug === slug) return false;
      const r = products.find((x) => x.slug === p.slug);
      if (!r || !raw) return p.kind === shop.find((x) => x.slug === slug)?.kind;
      return r.categoryId === raw.categoryId || r.kind === raw.kind;
    })
    .slice(0, 4);
  if (!list.length) return null;
  return (
    <section className="px-5 md:px-8 py-10">
      <h2 className="font-display text-2xl uppercase mb-6">{title}</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        {list.map((p) => (
          <ProductCard key={p.slug} p={p} />
        ))}
      </div>
    </section>
  );
}

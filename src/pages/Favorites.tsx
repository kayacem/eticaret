import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { useCatalog } from "../catalog/CatalogProvider";
import { useFav } from "../fav";
import { useGrow } from "../grow/GrowProvider";

export default function Favorites() {
  const { favorites } = useGrow();
  const { slugs } = useFav();
  const { bySlug } = useCatalog();
  const items = slugs.map(bySlug).filter(Boolean);
  if (!favorites) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <h1 className="font-display text-3xl uppercase">Favoriler</h1>
        <p className="mt-3 text-mute">Bu özellik kapalı.</p>
        <Link to="/magaza" className="inline-block mt-6 bg-forest text-cream rounded-full px-6 py-2.5 text-sm">Mağazaya dön</Link>
      </div>
    );
  }
  if (!items.length) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <h1 className="font-display text-3xl uppercase">Favoriler</h1>
        <p className="mt-3 text-mute">Henüz ürün eklemediniz.</p>
        <Link to="/magaza" className="inline-block mt-6 bg-forest text-cream rounded-full px-6 py-2.5 text-sm">Mağazaya dön</Link>
      </div>
    );
  }
  return (
    <div className="px-5 md:px-8 py-10">
      <h1 className="font-display text-4xl uppercase mb-8">Favoriler</h1>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        {items.map((p) => p && <ProductCard key={p.slug} p={p} />)}
      </div>
    </div>
  );
}

import { Link } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb";
import { useCms } from "../cms/CmsProvider";

export default function Blog() {
  const { posts, ready } = useCms();
  return (
    <div className="px-5 md:px-8 py-14 max-w-5xl mx-auto">
      <Breadcrumb items={[{ to: "/", label: "Ana sayfa" }, { label: "Blog" }]} />
      <p className="text-[11px] tracking-[0.2em] uppercase text-sage">Blog</p>
      <h1 className="font-display text-4xl md:text-5xl uppercase mt-2">Bakım notları</h1>
      <div className="grid md:grid-cols-2 gap-6 mt-10">
        {posts.map((p) => (
          <Link key={p.slug} to={`/blog/${p.slug}`} className="rounded-[1.4rem] overflow-hidden bg-cream group">
            {p.image && (
              <div className="aspect-[16/10] overflow-hidden bg-foam">
                <img src={p.image} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
              </div>
            )}
            <div className="p-6">
              {p.at && <p className="text-[11px] tracking-wide uppercase text-mute">{p.at}</p>}
              <h2 className="font-display text-2xl mt-1 text-forest">{p.title}</h2>
              {p.excerpt && <p className="mt-2 text-sm text-mute leading-relaxed">{p.excerpt}</p>}
            </div>
          </Link>
        ))}
        {ready && posts.length === 0 && <p className="text-mute">Henüz yazı yok.</p>}
      </div>
    </div>
  );
}

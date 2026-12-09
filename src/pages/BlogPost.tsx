import { Link, useParams } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb";
import { useCms } from "../cms/CmsProvider";

export default function BlogPost() {
  const { slug } = useParams();
  const { posts, ready } = useCms();
  const p = posts.find((x) => x.slug === slug);
  if (!ready) return <div className="px-5 md:px-8 py-16" />;
  if (!p) {
    return (
      <div className="px-5 md:px-8 py-16 max-w-2xl">
        <p className="text-mute">Yazı bulunamadı.</p>
        <Link to="/blog" className="text-sage underline mt-4 inline-block">Blog’a dön</Link>
      </div>
    );
  }
  return (
    <article className="px-5 md:px-8 py-14 max-w-3xl mx-auto">
      <Breadcrumb items={[{ to: "/", label: "Ana sayfa" }, { to: "/blog", label: "Blog" }, { label: p.title }]} />
      <Link to="/blog" className="text-[11px] tracking-[0.2em] uppercase text-sage">← Blog</Link>
      {p.at && <p className="text-[11px] tracking-wide uppercase text-mute mt-4">{p.at}</p>}
      <h1 className="font-display text-4xl md:text-5xl uppercase mt-2">{p.title}</h1>
      {p.image && (
        <div className="mt-8 rounded-[1.4rem] overflow-hidden aspect-[16/9] bg-foam">
          <img src={p.image} alt={p.title} className="w-full h-full object-cover" />
        </div>
      )}
      <div className="mt-8 space-y-4 text-mute leading-relaxed whitespace-pre-wrap">{p.body}</div>
    </article>
  );
}
